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

  await assert.rejects(rt.invoke('calculateBenchmarks', { floor_area: 1 }), /Gemini API key/);
  await assert.rejects(rt.invoke('nope', {}), /Unknown function/);
});

test('Gemini provider: JSON output, files and the assistant tool loop', async () => {
  const dir = tmp();
  const settings = new Settings(path.join(dir, 'settings.json'), null);
  settings.update({ aiProvider: 'gemini', geminiApiKey: 'AIza-test' });
  const files = new Files(dir);
  const calls = [];
  const replies = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    const next = replies.shift();
    return { ok: next.status === undefined, status: next.status || 200, json: async () => next.body };
  };
  const llm = new LLM({ settings, files, fetchImpl });

  // Structured output
  replies.push({ body: { candidates: [{ content: { parts: [{ text: '{"kwh": 1200}' }] }, finishReason: 'STOP' }] } });
  const out = await llm.invoke({ prompt: 'read bill', response_json_schema: { type: 'object' } });
  assert.deepEqual(out, { kwh: 1200 });
  assert.match(calls[0].url, /models\/gemini-flash-latest:generateContent$/);
  assert.equal(calls[0].headers['x-goog-api-key'], 'AIza-test');
  assert.equal(calls[0].body.generationConfig.responseMimeType, 'application/json');
  assert.ok(calls[0].body.systemInstruction.parts[0].text.includes('energy auditor'));

  // Tool loop through the Energy Assistant
  const { Agents } = require('../backend/agents.cjs');
  const store = new Store(dir);
  store.create('EnergyAudit', { project_name: 'Library', status: 'completed' });
  const agentsDir = path.join(__dirname, '..', '..', 'base44', 'agents');
  const agents = new Agents({ store, llm, agentsDir });
  const conv = agents.createConversation({ agent_name: 'energy_expert' });
  replies.push({ body: { candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'list_records', args: { entity: 'EnergyAudit' } }, thoughtSignature: 'sig1' }] }, finishReason: 'STOP' }] } });
  replies.push({ body: { candidates: [{ content: { role: 'model', parts: [{ text: 'You have 1 audit: Library.' }] }, finishReason: 'STOP' }] } });
  const after = await agents.addMessage(conv.id, { content: 'How many audits?' });
  assert.equal(after.messages.at(-1).content, 'You have 1 audit: Library.');
  const second = calls[2].body;
  assert.ok(second.tools[0].functionDeclarations.some((f) => f.name === 'list_records'));
  assert.equal(second.contents[1].role, 'model');
  assert.equal(second.contents[1].parts[0].thoughtSignature, 'sig1');
  const fr = second.contents[2].parts[0].functionResponse;
  assert.equal(fr.name, 'list_records');
  assert.equal(fr.response.result[0].project_name, 'Library');

  // Free-tier limit gives a readable error
  replies.push({ status: 429, body: { error: { message: 'Quota exceeded' } } });
  await assert.rejects(llm.invoke({ prompt: 'hi' }), /free-tier limit/);
});

test('old settings with an Anthropic key keep using Claude', () => {
  const dir = tmp();
  const file = path.join(dir, 'settings.json');
  fs.writeFileSync(file, JSON.stringify({ anthropicApiKey: 'sk-ant-x' }));
  const llm = new LLM({ settings: new Settings(file, null), files: null });
  assert.equal(llm.provider(), 'anthropic');
  const fresh = new LLM({ settings: new Settings(path.join(dir, 'none.json'), null), files: null });
  assert.equal(fresh.provider(), 'gemini');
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

test('advanced analysis: savings stay within the bills and the weather source is reported', { skip: !fs.existsSync(FUNCTIONS_DIR) && 'run npm run build:functions first' }, async (t) => {
  const realFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = realFetch; });
  globalThis.fetch = async () => { throw new Error('offline'); };
  const dir = tmp();
  const settings = new Settings(path.join(dir, 'settings.json'), null);
  const store = new Store(path.join(dir, 'data'), { getUser: () => settings.user() });
  const files = new Files(path.join(dir, 'files'));
  const llm = new LLM({ settings, files });
  let rt;
  const client = makeServerClient({ store, files, llm, settings, invokeFunction: (n, p) => rt.invoke(n, p) });
  rt = new FunctionRuntime({ dir: FUNCTIONS_DIR, env: (n) => settings.env(n), client, files });
  const audit = store.create('EnergyAudit', {
    project_name: 'T', building_name: 'B', building_type: 'commercial', floor_area: 20000, number_of_stories: 2,
    location: { city: 'Chicago', state: 'IL', climate_zone: '5A' },
    occupancy_hours: { hours_per_day: 10, days_per_week: 5, weeks_per_year: 52 },
    energy_data: { annual_electricity_kwh: 240000, annual_gas_therms: 6000, electricity_cost_per_kwh: 0.12, gas_cost_per_therm: 1.1 },
    building_envelope: { wall_construction: { insulation_r_value: 4 }, roof_construction: { insulation_r_value: 10 }, air_sealing: { air_changes_per_hour: 12 } },
    lighting_systems: [{ lamp_type: 'fluorescent', wattage_per_fixture: 96, quantity: 250, hours_per_day: 11, location: 'Office' }],
    hvac_systems: [
      { system_name: 'RTU 1', system_type: 'packaged_unit', efficiency_rating: '10 SEER', capacity_btu: 300000 },
      { system_name: 'RTU 2', system_type: 'packaged_unit', efficiency_rating: '10 SEER', capacity_btu: 300000 },
      { system_name: 'Boiler', system_type: 'boiler', efficiency_rating: '78% AFUE', capacity_btu: 800000, fuel_type: 'natural_gas' },
    ],
  });
  const { data } = await rt.invoke('runAdvancedAnalysis', { audit_id: audit.id });
  assert.ok(data.success !== false, data.error);
  const saved = store.get('EnergyAudit', audit.id);
  const recs = saved.recommendations;
  assert.ok(recs.length >= 3);
  if (process.env.SHOW) console.log(JSON.stringify(data, null, 1).slice(0, 6000), recs.map((r) => [r.title, r.estimated_savings, r.annual_kwh_savings, r.annual_therms_savings, r.implementation_cost]));
  assert.ok(data.combined.totalTherms <= 6000 && data.combined.totalKwh <= 240000);
  assert.ok(data.combined.totalSavings < 240000 * 0.12 + 6000 * 1.1);
  for (const r of recs) assert.ok((r.annual_therms_savings || 0) <= 6000 && (r.annual_kwh_savings || 0) <= 240000, r.title);
  assert.ok(data.validation.results.warnings.some((w) => /weather/i.test(w.message)), 'warns that typical weather was used');
});
