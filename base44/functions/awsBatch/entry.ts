import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { secrets } from 'base44:runtime';
import { signAwsRequest } from '../../shared/awsSigV4.ts';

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
    jobQueue: readSecret('AWS_BATCH_JOB_QUEUE'),
    jobDefinition: readSecret('AWS_BATCH_JOB_DEFINITION'),
  };
  const missing = [];
  if (!cfg.accessKeyId) missing.push('AWS_ACCESS_KEY_ID');
  if (!cfg.secretAccessKey) missing.push('AWS_SECRET_ACCESS_KEY');
  if (!cfg.region) missing.push('AWS_REGION');
  if (!cfg.jobQueue) missing.push('AWS_BATCH_JOB_QUEUE');
  if (!cfg.jobDefinition) missing.push('AWS_BATCH_JOB_DEFINITION');
  return { ...cfg, missing };
}

async function batchCall(cfg, path, payload) {
  const url = `https://batch.${cfg.region}.amazonaws.com${path}`;
  const body = JSON.stringify(payload);
  const signed = await signAwsRequest({
    method: 'POST',
    url,
    body,
    service: 'batch',
    region: cfg.region,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    headers: { 'content-type': 'application/json' },
  });

  const res = await fetch(url, {
    method: 'POST',
    headers: signed.headers,
    body,
    signal: AbortSignal.timeout(30000),
  });

  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch (_e) {
    data = { raw: text };
  }

  if (!res.ok) {
    const message = data?.message || data?.Message || data?.raw || `AWS Batch returned ${res.status}`;
    throw new Error(message);
  }
  return data;
}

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
        { error: `AWS Batch is not configured yet. Missing: ${cfg.missing.join(', ')}. Add them in Settings > Integrations.` },
        { status: 400 }
      );
    }

    if (action === 'submit') {
      const { audit_id, idf_s3_key } = body;
      if (!audit_id) return Response.json({ error: 'audit_id is required' }, { status: 400 });

      const audit = await base44.entities.EnergyAudit.get(audit_id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!audit) return Response.json({ error: 'Audit not found' }, { status: 404 });

      const jobName = `energyplus-${String(audit_id).slice(-8)}-${Date.now()}`;
      const data = await batchCall(cfg, '/v1/submitjob', {
        jobName,
        jobQueue: cfg.jobQueue,
        jobDefinition: cfg.jobDefinition,
        containerOverrides: {
          environment: [
            { name: 'AUDIT_ID', value: String(audit_id) },
            { name: 'PROJECT_NAME', value: String(audit.project_name || '') },
            { name: 'IDF_S3_KEY', value: String(idf_s3_key || '') },
            { name: 'OUTPUT_S3_PREFIX', value: `simulations/${audit_id}/` },
          ],
        },
      });

      return Response.json({
        ok: true,
        job_id: data.jobId,
        job_arn: data.jobArn,
        job_name: data.jobName || jobName,
        job_queue: cfg.jobQueue,
      });
    }

    if (action === 'status') {
      const { job_id } = body;
      if (!job_id) return Response.json({ error: 'job_id is required' }, { status: 400 });

      const data = await batchCall(cfg, '/v1/describejobs', { jobs: [job_id] });
      const job = (data.jobs || [])[0];
      if (!job) return Response.json({ error: 'Job not found' }, { status: 404 });

      return Response.json({
        ok: true,
        job_id: job.jobId,
        status: job.status,
        status_reason: job.statusReason || null,
        created_at: job.createdAt || null,
        started_at: job.startedAt || null,
        stopped_at: job.stoppedAt || null,
        logs: job.container?.logStreamName || null,
      });
    }

    return Response.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message || 'AWS Batch request failed' }, { status: 500 });
  }
}