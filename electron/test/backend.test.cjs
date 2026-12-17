'use strict';
// Backend tests: run with `npm run test:backend` (after `npm run build:functions`).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { Store } = require('../backend/store.cjs');
const { Files } = require('../backend/files.cjs');
const { Settings } = require('../backend/settings.cjs');
const { LLM, parseJson } = require('../backend/llm.cjs');
const { makeServerClient } = require('../backend/client.cjs');
const { FunctionRuntime } = require('../backend/functions.cjs');
const { importRecords, exportBackup } = require('../backend/backup.cjs');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ga-test-'));

test('store supports the query operators the app uses', () => {
  const s = new Store(tmp());
  s.create('EnergyAudit', { project_name: 'A', status: 'completed', floor_area: 5000, location: { city: 'Austin' } });
  s.create('EnergyAudit', { project_name: 'B', status: 'draft', floor_area: 100 });
  s.create('EnergyAudit', { project_name: 'C', status: 'analysis', floor_area: 900 });
  assert.equal(s.count('EnergyAudit', {}), 3);
  assert.equal(s.count('EnergyAudit', { status: { $ne: 'completed' } }), 2);
  assert.equal(s.count('EnergyAudit', { status: { $in: ['completed', 'analysis'] } }), 2);
  assert.deepEqual(s.list('EnergyAudit', '-floor_area', 2).map((d) => d.project_name), ['A', 'C']);
  assert.equal(s.filter('EnergyAudit', { 'location.city': 'Austin' }).length, 1);
  assert.equal(s.filter('EnergyAudit', { floor_area: { $gte: 900 } }).length, 2);
});

test('store persists to disk and survives a reload', () => {
  const dir = tmp();
  const s = new Store(dir);
  const a = s.create('MVPlan', { ecm_title: 'LED' });
  s.update('MVPlan', a.id, { status: 'active' });
  s.flush();
  const again = new Store(dir);
  assert.equal(again.get('MVPlan', a.id).status, 'active');
  assert.ok(again.get('MVPlan', a.id).created_date);
});

test('files round-trip through file_url and file_uri', async () => {
  const f = new Files(tmp());
  const saved = f.save(Buffer.from('hello'), '../../evil name.txt', 'text/plain');
  assert.ok(saved.file_url.startsWith('app://local/files/'));
  assert.equal((await f.read(saved.file_url)).bytes.toString(), 'hello');
  assert.equal((await f.read(saved.file_uri)).bytes.toString(), 'hello');
  assert.equal(f.resolve('app://local/files/../../etc/passwd'), null);
});

test('parseJson pulls JSON out of model replies', () => {
  assert.deepEqual(parseJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJson('Result: {"b":[1,2]} done'), { b: [1, 2] });
});

test('backup import keeps ids so links between records survive', () => {
  const s = new Store(tmp());
  importRecords(s, { EnergyAudit: [{ id: 'abc', project_name: 'X' }], MVPlan: [{ id: 'p1', audit_id: 'abc', ecm_title: 'LED' }] });
  importRecords(s, { EnergyAudit: [{ id: 'abc', project_name: 'X2' }] });
  assert.equal(s.count('EnergyAudit'), 1);
  assert.equal(s.get('EnergyAudit', 'abc').project_name, 'X2');
  assert.equal(s.get('MVPlan', 'p1').audit_id, 'abc');
  assert.ok(exportBackup(s).entities.EnergyAudit.length === 1);
});

const FUNCTIONS_DIR = path.join(__dirname, '..', 'build', 'functions');
test('bundled analysis functions run locally', { skip: !fs.existsSync(FUNCTIONS_DIR) && 'run npm run build:functions first' }, async () => {
  const dir = tmp();
  const settings = new Settings(path.join(dir, 'settings.json'), null);
  const store = new Store(path.join(dir, 'data'), { getUser: () => settings.user() });
  const files = new Files(path.join(dir, 'files'));
  const llm = new LLM({ settings, files });
  let rt;
  const client = makeServerClient({ store, files, llm, settings, invokeFunction: (n, p) => rt.invoke(n, p) });
  rt = new FunctionRuntime({ dir: FUNCTIONS_DIR, env: (n) => settings.env(n), client, files });
  // No network in the analysis path below: weather falls back to built-in bins.

  const seeded = await rt.invoke('seedHvacModels', {});
  assert.equal(seeded.data.success, true);

  const audit = store.create('EnergyAudit', { project_name: 'T', building_name: 'B', building_type: 'office', floor_area: 20000, energy_data: { annual_electricity_kwh: 300000, annual_gas_therms: 8000 } });
  const idf = await rt.invoke('buildEnergyPlusIdf', { audit_id: audit.id });
  assert.match(idf.data.idf_content, /Version,/);

  await assert.rejects(rt.invoke('calculateBenchmarks', { floor_area: 1 }), /Anthropic API key/);
  await assert.rejects(rt.invoke('nope', {}), /Unknown function/);
});

test('seed data is installed once and old seed records are upgraded', () => {
  const { seedReferenceData, SEED_VERSION } = require('../backend/seed.cjs');
  const seedDir = path.join(__dirname, '..', 'seed');
  const s = new Store(tmp());
  // An install from the first release: unmarked generic records plus one the user added
  s.create('HVACModel', { name: 'old seed', manufacturer: 'Generic', system_type: 'rooftop' });
  s.create('HVACModel', { name: 'my unit', manufacturer: 'Carrier' });
  s.create('ECMDatabase', { ecm_id: 'ECM-LT-01', name: 'old ecm' });
  seedReferenceData(s, seedDir);
  const hvac = s.list('HVACModel');
  assert.ok(!hvac.some((r) => r.name === 'old seed'), 'stale seed record removed');
  assert.ok(hvac.some((r) => r.name === 'my unit'), 'user record kept');
  assert.ok(hvac.filter((r) => r.seed_version === SEED_VERSION).length > 0);
  assert.ok(!s.list('ECMDatabase').some((r) => r.name === 'old ecm'));
  const before = s.count('HVACModel', {});
  seedReferenceData(s, seedDir); // idempotent
  assert.equal(s.count('HVACModel', {}), before);
});
