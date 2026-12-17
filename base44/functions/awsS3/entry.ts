import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { secrets } from 'base44:runtime';
import { signAwsRequest, presignS3Url, encodeKeyPath } from '../../shared/awsSigV4.ts';

function readSecret(name) {
  try {
    const value = secrets.get(name);
    if (value) return value;
  } catch (_e) {
    // fall through to the environment
  }
  return Deno.env.get(name) || null;
}

function awsConfig() {
  const cfg = {
    accessKeyId: readSecret('AWS_ACCESS_KEY_ID'),
    secretAccessKey: readSecret('AWS_SECRET_ACCESS_KEY'),
    region: readSecret('AWS_REGION'),
    bucket: readSecret('AWS_S3_BUCKET'),
  };
  const missing = [];
  if (!cfg.accessKeyId) missing.push('AWS_ACCESS_KEY_ID');
  if (!cfg.secretAccessKey) missing.push('AWS_SECRET_ACCESS_KEY');
  if (!cfg.region) missing.push('AWS_REGION');
  if (!cfg.bucket) missing.push('AWS_S3_BUCKET');
  return { ...cfg, missing };
}

function byteLength(body) {
  return typeof body === 'string' ? new TextEncoder().encode(body).length : body.byteLength;
}

async function putObject(cfg, key, body, contentType) {
  const url = `https://${cfg.bucket}.s3.${cfg.region}.amazonaws.com/${encodeKeyPath(key)}`;
  const signed = await signAwsRequest({
    method: 'PUT',
    url,
    body,
    service: 's3',
    region: cfg.region,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    headers: {
      'content-type': contentType,
      'content-length': String(byteLength(body)),
    },
  });

  const res = await fetch(url, {
    method: 'PUT',
    headers: signed.headers,
    body,
    signal: AbortSignal.timeout(45000),
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`S3 upload failed (${res.status}). ${detail.slice(0, 300)}`);
  }
}

function contentTypeFor(name) {
  const lower = String(name || '').toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.csv')) return 'text/csv';
  if (lower.endsWith('.json')) return 'application/json';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.xlsx')) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  return 'application/octet-stream';
}

function safeName(name) {
  return String(name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
}

const ATHENA_DDL = (bucket) => `CREATE EXTERNAL TABLE IF NOT EXISTS energy_audits (
  audit_id string,
  project_name string,
  building_name string,
  client_name string,
  status string,
  building_type string,
  audit_date string,
  floor_area double,
  year_built int,
  annual_electricity_kwh double,
  annual_gas_therms double,
  annual_savings_usd double,
  recommendation_count int,
  location struct<address:string,city:string,state:string,zip_code:string>
)
ROW FORMAT SERDE 'org.openx.data.jsonserde.JsonSerDe'
LOCATION 's3://${bucket}/exports/energy_audits/';`;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { action } = body || {};
    if (!action) {
      return Response.json({ error: 'action is required' }, { status: 400 });
    }

    const cfg = awsConfig();
    if (cfg.missing.length > 0) {
      return Response.json(
        { error: `AWS is not configured yet. Missing: ${cfg.missing.join(', ')}. Add them in Settings > Integrations.` },
        { status: 400 }
      );
    }

    if (action === 'archive_audit') {
      const { audit_id } = body;
      if (!audit_id) return Response.json({ error: 'audit_id is required' }, { status: 400 });

      const audit = await base44.entities.EnergyAudit.get(audit_id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!audit) return Response.json({ error: 'Audit not found' }, { status: 404 });

      const key = `audits/${audit_id}/${Date.now()}.json`;
      const payload = JSON.stringify(
        { exported_at: new Date().toISOString(), exported_by: user.email, audit },
        null,
        2
      );
      await putObject(cfg, key, payload, 'application/json');

      const download_url = await presignS3Url({
        bucket: cfg.bucket,
        key,
        region: cfg.region,
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
        expiresIn: 3600,
      });

      return Response.json({
        ok: true,
        bucket: cfg.bucket,
        key,
        s3_uri: `s3://${cfg.bucket}/${key}`,
        bytes: byteLength(payload),
        download_url,
      });
    }

    if (action === 'archive_file') {
      const { file_uri, audit_id, filename } = body;
      if (!file_uri) return Response.json({ error: 'file_uri is required' }, { status: 400 });

      const signed = await base44.integrations.Core.CreateFileSignedUrl({ file_uri });
      const fileRes = await fetch(signed.signed_url, { signal: AbortSignal.timeout(45000) });
      if (!fileRes.ok) {
        return Response.json({ error: `Could not read the stored file (${fileRes.status}).` }, { status: 400 });
      }
      const bytes = new Uint8Array(await fileRes.arrayBuffer());
      const name = safeName(filename || file_uri.split('/').pop());
      const key = `audits/${audit_id || 'unfiled'}/files/${Date.now()}-${name}`;

      await putObject(cfg, key, bytes, contentTypeFor(name));

      const download_url = await presignS3Url({
        bucket: cfg.bucket,
        key,
        region: cfg.region,
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
        expiresIn: 3600,
      });

      return Response.json({
        ok: true,
        bucket: cfg.bucket,
        key,
        s3_uri: `s3://${cfg.bucket}/${key}`,
        bytes: bytes.byteLength,
        download_url,
      });
    }

    if (action === 'export_audits') {
      const rows = [];
      let cursor = null;
      for (let page = 0; page < 25; page++) {
        const result = await base44.entities.EnergyAudit.filter({}, { limit: 200, cursor });
        rows.push(...result.items);
        if (!result.has_more) break;
        cursor = result.next_cursor;
      }

      if (rows.length === 0) {
        return Response.json({ error: 'There are no audits to export yet.' }, { status: 400 });
      }

      const lines = rows.map((audit) =>
        JSON.stringify({
          audit_id: audit.id,
          project_name: audit.project_name || null,
          building_name: audit.building_name || null,
          client_name: audit.client_name || null,
          status: audit.status || null,
          building_type: audit.building_type || null,
          audit_date: audit.audit_date || null,
          floor_area: audit.floor_area ?? null,
          year_built: audit.year_built ?? null,
          annual_electricity_kwh: audit.energy_data?.annual_electricity_kwh ?? null,
          annual_gas_therms: audit.energy_data?.annual_gas_therms ?? null,
          annual_savings_usd: Array.isArray(audit.recommendations)
            ? Math.round(audit.recommendations.reduce((sum, rec) => sum + (rec?.estimated_savings || 0), 0))
            : null,
          recommendation_count: Array.isArray(audit.recommendations) ? audit.recommendations.length : 0,
          location: audit.location || null,
        })
      );

      const key = `exports/energy_audits/dt=${new Date().toISOString().slice(0, 10)}/${Date.now()}.jsonl`;
      const payload = lines.join('\n') + '\n';
      await putObject(cfg, key, payload, 'application/x-ndjson');

      return Response.json({
        ok: true,
        bucket: cfg.bucket,
        key,
        s3_uri: `s3://${cfg.bucket}/${key}`,
        rows: rows.length,
        athena_ddl: ATHENA_DDL(cfg.bucket),
      });
    }

    if (action === 'presign') {
      const { key, expires_in } = body;
      if (!key) return Response.json({ error: 'key is required' }, { status: 400 });
      const download_url = await presignS3Url({
        bucket: cfg.bucket,
        key,
        region: cfg.region,
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
        expiresIn: Math.min(Math.max(Number(expires_in) || 3600, 60), 604800),
      });
      return Response.json({ ok: true, download_url });
    }

    return Response.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message || 'AWS request failed' }, { status: 500 });
  }
}