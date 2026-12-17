'use strict';
// Backup export/restore and import from the Base44 cloud app.

const fs = require('fs');

const IMPORT_ENTITIES = ['EnergyAudit', 'MVPlan', 'FieldData', 'ECMDatabase', 'HVACModel', 'LightingModel', 'ApplianceModel', 'HVACReferenceMonth'];

function exportBackup(store) {
  store.flush();
  return { app: 'Green Audit Pro', format: 1, exported_at: new Date().toISOString(), entities: store.exportAll() };
}

// Merges records by id: existing records with the same id are replaced.
function importRecords(store, entities) {
  const counts = {};
  for (const [name, records] of Object.entries(entities || {})) {
    if (!Array.isArray(records) || !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name)) continue;
    const existing = new Map(store.load(name).map((d) => [d.id, d]));
    for (const r of records) {
      if (!r || typeof r !== 'object') continue;
      if (r.id) existing.set(String(r.id), { ...r, id: String(r.id) });
      else store.create(name, r);
    }
    const merged = [...existing.values()];
    const created = store.load(name).filter((d) => !existing.has(d.id));
    store.replaceAll(name, [...merged, ...created]);
    counts[name] = records.length;
  }
  store.flush();
  return counts;
}

function restoreFromFile(store, file) {
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  // Accept our own backup format, or a bare { Entity: [...] } map, or a
  // plain array (treated as EnergyAudit records).
  const entities = Array.isArray(parsed) ? { EnergyAudit: parsed } : parsed.entities || parsed;
  return importRecords(store, entities);
}

// Runs inside the signed-in Base44 web app and reads every entity through
// the same REST API the app itself uses.
function cloudExportScript(entityNames) {
  return `(async () => {
    const token = localStorage.getItem('base44_access_token');
    const appId = localStorage.getItem('base44_app_id');
    if (!token || !appId) return { ready: false };
    const server = (localStorage.getItem('base44_server_url') || 'https://base44.app').replace(/\\/$/, '');
    const out = {}; const errors = {};
    for (const name of ${JSON.stringify(entityNames)}) {
      try {
        const all = [];
        for (let skip = 0; skip < 100000; skip += 500) {
          const url = server + '/api/apps/' + appId + '/entities/' + name + '?limit=500&skip=' + skip;
          const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token, 'X-App-Id': appId } });
          if (res.status === 401 || res.status === 403) return { ready: false, auth: res.status };
          if (!res.ok) { errors[name] = 'HTTP ' + res.status; break; }
          const page = await res.json();
          const items = Array.isArray(page) ? page : (page.items || page.data || []);
          all.push(...items);
          if (items.length < 500) break;
        }
        out[name] = all;
      } catch (e) { errors[name] = String(e && e.message || e); }
    }
    return { ready: true, entities: out, errors };
  })()`;
}

module.exports = { exportBackup, importRecords, restoreFromFile, cloudExportScript, IMPORT_ENTITIES };
