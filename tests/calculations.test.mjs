// Frontend calculation tests. Run with `npm run test:calc` (bundles with esbuild, then node --test).
import test from 'node:test';
import assert from 'node:assert';
import { npv, irr, simplePayback, financialFields } from '../src/lib/finance.js';
import { baselineMonths, computeActualSavings, measurementStart, targetCostPerPeriod, weatherAdjustedSavings, weatherPeriods } from '../src/lib/mv.js';
import { benchmark } from '../src/lib/benchmarks.js';
import { auditReport, mvReport, newNumbers } from '../src/lib/report.js';
import { cleanNameplate } from '../src/lib/nameplate.js';
import { getEquipmentRecommendations, parseEfficiency } from '../src/components/analysis/EnergyCalculations.jsx';
import { combineMeasures } from '../src/lib/savings.js';
import { climateFor, typicalYear, summarizeHours } from '../src/lib/climate.js';
import { hourlyWeather, degreeDays } from '../src/lib/weather.js';

const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} not within ${tol} of ${b}`);

test('NPV handles a 0% discount rate and escalation', () => {
  assert.equal(npv(1000, 5000, 10, 0), 5000);
  close(npv(1000, 5000, 10, 0.05), 2721.7, 0.5);
  assert.ok(npv(1000, 5000, 10, 0.05, 0.03) > npv(1000, 5000, 10, 0.05));
});

test('IRR is a real rate of return, not simple ROI', () => {
  // $5,000 cost, $1,000/yr for 10 years -> IRR ≈ 15.1%
  close(irr(1000, 5000, 10), 15.1, 0.1);
  assert.equal(irr(100, 5000, 10), null); // never pays back
  assert.equal(irr(1000, 0, 10), null);
});

test('payback is null instead of Infinity when there are no savings', () => {
  assert.equal(simplePayback(0, 1000), null);
  assert.equal(simplePayback(500, 1000), 2);
  const f = financialFields(0, 1000, 10, {});
  assert.equal(f.simple_payback_years, null);
});

test('financial fields use the audit assumptions', () => {
  const a = financialFields(1000, 5000, 20, { financial_assumptions: { discount_rate_percent: 8, energy_escalation_rate_percent: 0, analysis_period_years: 10 } });
  close(a.npv, npv(1000, 5000, 10, 0.08), 1);
});

test('efficiency ratings are read with their units', () => {
  assert.deepEqual(parseEfficiency('10 EER'), { value: 10, unit: 'EER' });
  assert.deepEqual(parseEfficiency('80% AFUE'), { value: 80, unit: 'AFUE' });
  assert.deepEqual(parseEfficiency('0.8', 'furnace'), { value: 80, unit: 'AFUE' });
  assert.equal(parseEfficiency('13').unit, 'SEER');
});

test('an EER rating on a gas packaged unit is not compared against furnace AFUE', async () => {
  const recs = await getEquipmentRecommendations({
    floor_area: 10000, energy_data: { annual_electricity_kwh: 150000, annual_gas_therms: 4000 },
    hvac_systems: [{ system_name: 'RTU', system_type: 'packaged_unit', fuel_type: 'natural_gas', efficiency_rating: '10 EER', capacity_btu: 240000 }],
  });
  const rtu = recs.find((r) => r.title.includes('RTU'));
  assert.ok(rtu, 'cooling upgrade suggested');
  assert.equal(rtu.annual_therms_savings, 0);
  assert.ok(rtu.annual_kwh_savings < 150000 * 0.15, 'savings bounded by the cooling share');
});

test('calculated recommendations carry consistent dollars and CO2', async () => {
  const recs = await getEquipmentRecommendations({
    floor_area: 20000, number_of_stories: 2,
    energy_data: { electricity_cost_per_kwh: 0.15, gas_cost_per_therm: 1 },
    lighting_systems: [{ location: 'Office', lamp_type: 'fluorescent_t8', wattage_per_fixture: 64, quantity: 100, hours_per_day: 10 }],
    occupancy_hours: { days_per_week: 5, weeks_per_year: 52 },
  });
  const led = recs.find((r) => r.category === 'Lighting');
  assert.equal(led.source, 'calculated');
  // 32 W saved x 100 fixtures x 2,600 h = 8,320 kWh before interactive effects
  close(led.annual_kwh_savings, 8320, 1500);
  close(led.co2_reduction_tons, led.annual_kwh_savings * 0.000417, 0.05);
});

test('M&V savings are baseline minus measured, annualized', () => {
  const audit = { energy_data: { annual_electricity_kwh: 120000, electricity_cost_per_kwh: 0.1 } };
  const plan = { mv_plan_details: { measurement_interval: 'monthly' }, predicted_savings: { annual_cost_savings: 2400 } };
  // Baseline is 10,000 kWh / $1,000 a month; measured 8,000 kWh / $800 a month
  const s = computeActualSavings(plan, audit, [{ kwh_consumption: 8000, cost: 800 }, { kwh_consumption: 8000, cost: 800 }]);
  assert.equal(s.total_kwh_savings, 24000);
  assert.equal(s.total_cost_savings, 2400);
  assert.equal(s.savings_realization_rate, 100);
  assert.equal(targetCostPerPeriod(plan, audit), 800);
  assert.equal(computeActualSavings(plan, {}, [{ cost: 1 }]).total_cost_savings, 0);
});

const office = (over = {}) => ({
  building_type: 'commercial', floor_area: 20000, number_of_stories: 2,
  location: { climate_zone: '5A' },
  occupancy_hours: { hours_per_day: 10, days_per_week: 5, weeks_per_year: 52 },
  energy_data: { annual_electricity_kwh: 240000, annual_gas_therms: 6000, electricity_cost_per_kwh: 0.12, gas_cost_per_therm: 1.1 },
  building_envelope: { wall_construction: { insulation_r_value: 4 }, roof_construction: { insulation_r_value: 10 }, air_sealing: { air_changes_per_hour: 12 } },
  windows_doors: { windows: [{ window_type: 'single_pane', total_area_sqft: 2000, orientation: 'south' }] },
  lighting_systems: [{ lamp_type: 'fluorescent', wattage_per_fixture: 96, quantity: 250, hours_per_day: 11, location: 'Office' }],
  hvac_systems: [
    { system_type: 'packaged_unit', efficiency_rating: '10 SEER', capacity_btu: 600000 },
    { system_type: 'boiler', efficiency_rating: '78% AFUE', capacity_btu: 800000, fuel_type: 'natural_gas' },
  ],
  ...over,
});

test('measures together never save more than the building is billed for', async () => {
  for (const zone of ['3B', '4A', '5A', '6A']) {
    const audit = office({ location: { climate_zone: zone } });
    const recs = await getEquipmentRecommendations(audit);
    const c = combineMeasures(recs, audit);
    assert.ok(recs.length >= 4);
    assert.ok(c.totalTherms > 0 && c.totalTherms < 6000 * 0.75, `${zone}: ${c.totalTherms} therms`);
    assert.ok(c.totalKwh > 0 && c.totalKwh < 240000, `${zone}: ${c.totalKwh} kWh`);
    assert.ok(c.totalSavings <= c.addedUp);
    assert.equal(c.totalSavings, Math.round(c.totalSavings));
  }
});

test('one measure keeps its own savings, and overlapping ones combine to less than their sum', () => {
  const audit = office();
  const wall = { title: 'Wall insulation', category: 'envelope', annual_kwh_savings: 0, annual_therms_savings: 1000, estimated_savings: 1100, implementation_cost: 9000 };
  const boiler = { title: 'Replace boiler', category: 'HVAC', annual_kwh_savings: 0, annual_therms_savings: 900, estimated_savings: 990, implementation_cost: 8000 };
  assert.equal(combineMeasures([wall], audit).totalSavings, 1100);
  const c = combineMeasures([wall, boiler], audit);
  // Heating pool is 4,500 therms: 4,500 × (1 − (1 − 1000/4500)(1 − 900/4500)) = 1,700
  assert.equal(c.totalTherms, 1700);
  assert.equal(c.addedUp, 2090);
  assert.equal(c.totalCost, 17000);
});

test('the same upgrade from the AI and from the calculator is counted once', () => {
  const audit = office();
  const mine = { title: 'LED lighting retrofit', category: 'lighting', annual_kwh_savings: 20000, estimated_savings: 2400, implementation_cost: 5000 };
  const ai = { title: 'Upgrade to LED fixtures', category: 'lighting', annual_kwh_savings: 30000, estimated_savings: 3600, implementation_cost: 7000, ai_generated: true };
  const c = combineMeasures([ai, mine], audit);
  assert.equal(c.totalSavings, 2400);
  assert.equal(c.totalCost, 5000);
  assert.deepEqual(c.duplicates, ['Upgrade to LED fixtures']);
});

test('solar only offsets what is left, and older dollar-only records stay under the bill', () => {
  const audit = office();
  const c = combineMeasures([
    { title: 'Rooftop solar PV', category: 'renewable', annual_kwh_savings: 900000, estimated_savings: 108000, implementation_cost: 1 },
    { title: 'Something old', estimated_savings: 50000 },
  ], audit);
  assert.ok(c.totalKwh <= 240000);
  assert.ok(c.totalSavings <= 240000 * 0.12 + 6000 * 1.1);
});

test('typical weather matches the degree days it is built from', () => {
  for (const loc of [{ climate_zone: '5A' }, { state: 'TX' }, { city: 'Phoenix', state: 'AZ' }, {}]) {
    const c = climateFor(loc);
    const hours = typicalYear(c);
    assert.equal(hours.length, 8760);
    const s = summarizeHours(hours);
    close(s.hdd65, c.HDD65, Math.max(150, c.HDD65 * 0.1));
    close(s.cdd65, c.CDD65, Math.max(150, c.CDD65 * 0.1));
  }
});

test('weather uses recorded hours when they load and says so when they do not', async (t) => {
  const real = globalThis.fetch;
  t.after(() => { globalThis.fetch = real; });
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(String(url));
    const u = new URL(url);
    if (u.hostname.includes('nominatim')) return { ok: true, json: async () => [{ lat: '39.7', lon: '-105.0', display_name: 'Denver' }] };
    const time = []; const temp = [];
    for (let d = Date.parse(u.searchParams.get('start_date')); d <= Date.parse(u.searchParams.get('end_date')); d += 86400000) {
      for (let h = 0; h < 24; h++) { time.push(`${new Date(d).toISOString().slice(0, 10)}T${String(h).padStart(2, '0')}:00`); temp.push(d < Date.parse('2025-02-01') ? 35 : 75); }
    }
    return { ok: true, json: async () => ({ hourly: { time, temperature_2m: temp } }) };
  };
  const dd = await degreeDays({ city: 'Denver', state: 'CO' }, [{ start: '2025-01-01', end: '2025-01-31' }, { start: '2025-02-01', end: '2025-02-28' }]);
  assert.equal(dd.source, 'open-meteo_era5');
  assert.deepEqual(dd.periods.map((p) => [p.days, p.hdd, p.cdd, p.complete]), [[31, 930, 0, true], [28, 0, 280, true]]);

  globalThis.fetch = async () => { throw new Error('offline'); };
  const w = await hourlyWeather({ city: 'Boise', state: 'ID' });
  assert.notEqual(w.source, 'open-meteo_era5');
  assert.match(w.label, /typical/i);
  assert.equal(w.hours.length, 8760);
});

test('a mild winter is not counted as savings', () => {
  // Building uses 20 therms/day + 0.5 therm per HDD, and 500 kWh/day + 10 kWh per CDD
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const hdd = [1200, 1000, 800, 450, 200, 20, 0, 0, 80, 400, 750, 1100];
  const cdd = [0, 0, 0, 10, 60, 200, 320, 290, 120, 10, 0, 0];
  const plan = { mv_plan_details: { measurement_interval: 'monthly', baseline_period_start: '2024-01-01', baseline_period_end: '2024-12-31' }, predicted_savings: { annual_cost_savings: 1000 } };
  const base = baselineMonths(plan, {});
  assert.equal(base[0].start, '2024-01-01');
  assert.equal(base[11].end, '2024-12-31');
  const days = base.map((p) => (Date.parse(p.end) - Date.parse(p.start)) / 86400000 + 1);
  const monthly = months.map((month, i) => ({ month, gas_therms: 20 * days[i] + 0.5 * hdd[i], electricity_kwh: 500 * days[i] + 10 * cdd[i] }));
  const total = (k) => monthly.reduce((s, m) => s + m[k], 0);
  const audit = { building_type: 'commercial', floor_area: 20000, energy_data: { annual_electricity_kwh: total('electricity_kwh'), annual_gas_therms: total('gas_therms'), electricity_cost_per_kwh: 0.1, gas_cost_per_therm: 1, monthly_utility_data: monthly } };
  const dd = (p, i, h, c) => ({ ...p, days: days[i], hdd: h, cdd: c, covered: days[i] });
  const mild = { measurement_date: '2025-01-31', kwh_consumption: 500 * 31, therm_consumption: 20 * 31 + 0.5 * 800 };
  assert.deepEqual(weatherPeriods(plan, audit, [mild]).at(-1), { start: '2025-01-01', end: '2025-01-31' });

  const weather = { source: 'open-meteo_era5', label: 'recorded', periods: [...base.map((p, i) => dd(p, i, hdd[i], cdd[i])), { start: '2025-01-01', end: '2025-01-31', days: 31, hdd: 800, cdd: 0, covered: 31 }] };
  const same = weatherAdjustedSavings(plan, audit, [mild], weather);
  assert.equal(same.actual_savings.method, 'weather_adjusted');
  close(same.actual_savings.total_cost_savings, 0, 5);
  assert.equal(same.actual_savings.fit_therms, 100);

  // 20% less gas than expected in that weather is 20% of a year's gas
  const saved = weatherAdjustedSavings(plan, audit, [{ ...mild, therm_consumption: 0.8 * (20 * 31 + 400) }], weather);
  close(saved.actual_savings.total_therm_savings, 0.2 * total('gas_therms'), 5);
  close(saved.measurement_data[0].expected_therms, 1020, 1);

  // No weather at all still gives the simple comparison, and says so
  assert.equal(weatherAdjustedSavings(plan, audit, [mild], null).actual_savings.method, 'simple');
});

test('measurement periods follow month ends', () => {
  const plan = { mv_plan_details: { measurement_interval: 'monthly' } };
  assert.equal(measurementStart(plan, '2025-02-28'), '2025-02-01');
  assert.equal(measurementStart(plan, '2025-03-15'), '2025-02-16');
  assert.equal(measurementStart({ mv_plan_details: { measurement_interval: 'quarterly' } }, '2025-03-31'), '2025-01-01');
});

test('benchmarks use the published figure and the building\'s own bills', () => {
  const b = benchmark({ floor_area: 10000, energy_data: { annual_electricity_kwh: 100000, annual_gas_therms: 2000 }, benchmarking_data: { building_archetype: 'Office' } });
  close(b.eui.site, 54.1, 0.05); // (341.2 + 200) MBtu / 10,000 ft²
  close(b.eui.source, 116.5, 0.1);
  assert.equal(b.percent, 2);
  assert.equal(benchmark({ floor_area: 10000, energy_data: {} }), null);
});

test('report: escapes text, matches the combined total and lists every measure', async () => {
  const audit = office({ project_name: 'P <script>alert(1)</script>', building_name: 'Main & Co', client_name: 'Client "A"', location: { climate_zone: '5A', city: 'Chicago', state: 'IL' }, benchmarking_data: { building_archetype: 'Office' } });
  audit.recommendations = await getEquipmentRecommendations(audit);
  const total = combineMeasures(audit.recommendations, audit);
  const visits = [{ session_date: '2025-03-01T15:00:00Z', photos: [{ url: 'app://local/files/abc/x.jpg', category: 'hvac' }, { url: 'javascript:alert(1)' }], measurements: [{ type: 'temperature', location: 'Lobby', value: 71, unit: '°F' }] }];
  const html = auditReport({ audit, visits, profile: { company_name: 'ACME', company_logo: 'https://evil.example/x.png' }, reportDate: '2025-03-05' });
  assert.ok(!/<script/i.test(html));
  assert.ok(!html.includes('evil.example') && !html.includes('javascript:'));
  assert.ok(html.includes('P &lt;script&gt;') && html.includes('Main &amp; Co') && html.includes('March 5, 2025'));
  assert.ok(html.includes(`$${total.totalSavings.toLocaleString('en-US')}`));
  assert.ok(html.includes('Lobby') && html.includes('app://local/files/abc/x.jpg'));
  for (const r of audit.recommendations) assert.ok(html.includes(r.title.replace(/&/g, '&amp;')), r.title);
  assert.ok(!/undefined|NaN|Infinity|null/.test(html.replace(/<style>.*?<\/style>/s, '')));
  // An almost empty audit still makes a readable report
  const bare = auditReport({ audit: { project_name: 'X' } });
  assert.ok(!/undefined|NaN|Infinity|null/.test(bare.replace(/<style>.*?<\/style>/s, '')), bare);
  assert.ok(!/undefined|NaN|Infinity|null/.test(mvReport({ plan: { ecm_title: 'LED' }, audit }).replace(/<style>.*?<\/style>/s, '')));
});

test('AI rewording that changes a figure is caught', () => {
  assert.deepEqual(newNumbers('Saves $12,345 a year, 4.0 years', 'It saves $12,345 with 4 years payback'), []);
  assert.deepEqual(newNumbers('Saves $12,500', 'Saves $12,345'), ['12500']);
});

test('nameplate readings drop invented or impossible values', () => {
  const n = cleanNameplate({ system_type: 'packaged_unit', fuel_type: 'unknown', manufacturer: ' Trane ', model: 'N/A', capacity_btu: 5, efficiency_rating: '13 SEER', year_made: 3000 }, 2026);
  assert.deepEqual([n.system_type, n.fuel_type, n.manufacturer, n.model, n.capacity_btu, n.age_years], ['packaged_unit', '', 'Trane', '', '', '']);
  assert.equal(cleanNameplate({ year_made: 2010 }, 2026).age_years, 16);
});
