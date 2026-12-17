'use strict';
const fs = require('fs');
const path = require('path');

// Fill the reference tables (ECMs, lighting, appliances, HVAC) so the equipment
// pickers and ECM engine have something to work with. Bump SEED_VERSION when the
// seed files change: records that came from an older seed are replaced, while
// records the user added themselves are left alone.
const SEED_VERSION = 2;

function isSeedRecord(entity, record) {
  if (record.seed_version !== undefined) return true;
  // Version 1 seeds carried no marker; recognise them by their generic origin
  if (entity === 'ECMDatabase') return typeof record.ecm_id === 'string' && record.ecm_id.startsWith('ECM-');
  return record.manufacturer === 'Generic';
}

function seedReferenceData(store, seedDir) {
  for (const file of fs.readdirSync(seedDir)) {
    if (!file.endsWith('.json')) continue;
    const entity = path.basename(file, '.json');
    const existing = store.list(entity);
    const stale = existing.filter(r => isSeedRecord(entity, r) && r.seed_version !== SEED_VERSION);
    const current = existing.filter(r => r.seed_version === SEED_VERSION);
    if (existing.length > 0 && stale.length === 0) continue; // up to date, or user-curated
    for (const r of stale) store.delete(entity, r.id);
    if (current.length === 0) {
      const records = JSON.parse(fs.readFileSync(path.join(seedDir, file), 'utf8'));
      store.bulkCreate(entity, records.map(r => ({ ...r, seed_version: SEED_VERSION })));
    }
  }
  store.flush();
}

module.exports = { SEED_VERSION, seedReferenceData, isSeedRecord };
