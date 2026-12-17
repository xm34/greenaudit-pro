// Frontend calculation tests. Run with `npm run test:calc` (bundles with esbuild, then node --test).
import test from 'node:test';
import assert from 'node:assert';
import { npv, irr, simplePayback, financialFields } from '../src/lib/finance.js';
import { computeActualSavings, targetCostPerPeriod } from '../src/lib/mv.js';
import { getEquipmentRecommendations, parseEfficiency } from '../src/components/analysis/EnergyCalculations.jsx';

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
