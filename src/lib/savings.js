/**
 * Combined savings of several measures.
 *
 * Each recommendation is estimated as if it were the only one. They overlap in practice:
 * a new furnace saves less once the walls are insulated, and nothing can save more energy than
 * the building uses. So measures acting on the same end use are combined as fractions of
 * what is left (1 − Π(1 − share)), and the same upgrade suggested twice is counted once.
 */

const num = (v) => { const n = typeof v === 'string' ? parseFloat(v) : v; return Number.isFinite(n) ? n : 0; };
const MAX_SHARE = 0.9;

// Rough US averages per sq ft, only used when the audit has no utility bills
const TYPICAL_USE = { residential: { kwh: 6, therms: 0.25 }, other: { kwh: 12, therms: 0.3 } };

export function usesElectricHeat(audit) {
  const systems = audit?.hvac_systems || [];
  const heating = systems.find((s) => ['furnace', 'boiler', 'radiant'].includes(s.system_type))
    || systems.find((s) => s.system_type === 'heat_pump')
    || systems.find((s) => s.fuel_type && s.fuel_type !== 'electricity');
  if (!heating) return false;
  return heating.system_type === 'heat_pump' || heating.fuel_type === 'electricity';
}

/** Annual use and cost before any upgrade, from the bills when the audit has them. */
export function energyBaseline(audit) {
  const ed = audit?.energy_data || {};
  const months = Array.isArray(ed.monthly_utility_data) ? ed.monthly_utility_data : [];
  const total = (annual, key) => num(ed[annual]) || months.reduce((s, m) => s + num(m?.[key]), 0);
  const meteredKwh = total('annual_electricity_kwh', 'electricity_kwh');
  const meteredTherms = total('annual_gas_therms', 'gas_therms');
  const area = num(audit?.floor_area);
  const typical = TYPICAL_USE[audit?.building_type] || TYPICAL_USE.other;
  const electricityRate = num(ed.electricity_cost_per_kwh) || 0.12;
  const gasRate = num(ed.gas_cost_per_therm) || 1.25;
  const kwh = meteredKwh || area * typical.kwh;
  const therms = meteredTherms || (usesElectricHeat(audit) ? 0 : area * typical.therms);
  return {
    kwh, therms, electricityRate, gasRate,
    metered: meteredKwh > 0 || meteredTherms > 0,
    kwhMetered: meteredKwh > 0,
    thermsMetered: meteredTherms > 0,
    // An unmetered fuel isn't part of the known bill
    cost: (meteredKwh > 0 || meteredTherms > 0)
      ? meteredKwh * electricityRate + meteredTherms * gasRate
      : kwh * electricityRate + therms * gasRate,
  };
}

/** How the baseline splits over end uses. */
export function endUses(audit, base = energyBaseline(audit)) {
  const ed = audit?.energy_data || {};
  const residential = audit?.building_type === 'residential';
  const electricHeat = usesElectricHeat(audit);
  const occ = audit?.occupancy_hours || {};
  const days = (Math.min(7, num(occ.days_per_week)) || 5) * (Math.min(52, num(occ.weeks_per_year)) || 52);
  const lightingListed = (audit?.lighting_systems || []).reduce((s, l) => {
    const always = l.fixture_type === 'exit_sign' || l.fixture_type === 'emergency';
    return s + (num(l.wattage_per_fixture) * num(l.quantity) * (num(l.hours_per_day) || (always ? 24 : 10)) * (always ? 365 : days)) / 1000;
  }, 0);
  const cooling = num(ed.hvac_cooling_kwh) || base.kwh * (residential ? 0.18 : 0.15);
  const heatingKwh = num(ed.hvac_heating_kwh) || (electricHeat ? base.kwh * 0.3 : 0);
  const fans = residential ? 0 : base.kwh * 0.15;
  const hvac = Math.min(base.kwh * 0.8, cooling + heatingKwh + fans);
  const lighting = Math.min(base.kwh - hvac, num(ed.lighting_kwh) || lightingListed || base.kwh * 0.2);
  return {
    kwh: { hvac, lighting, other: Math.max(0, base.kwh - hvac - lighting) },
    therms: { hvac: base.therms * 0.75, other: base.therms * 0.25 },
    cooling, heatingKwh,
  };
}

/** Priority of a calculated measure: how fast it pays back, not just how big it is. */
export const paybackPriority = (years) => (years == null ? 'Low' : years <= 5 ? 'High' : years <= 12 ? 'Medium' : 'Low');

const KINDS = [
  ['solar', /solar (pv|panel|electric|array)|photovolt|\bpv\b/i],
  ['water', /water heat|hot water|low.?flow|faucet|shower/i],
  ['wall', /wall.*insul|insul.*wall/i],
  ['roof', /(roof|attic|ceiling).*insul|insul.*(roof|attic|ceiling)/i],
  ['window', /window|glazing/i],
  ['airseal', /air.?seal|weather.?strip|infiltration/i],
  ['lightcontrol', /(light|occupancy|daylight).*(control|sensor)|sensor.*light/i],
  ['lighting', /\bled\b|lighting|lamp|fixture/i],
  ['hvaccontrol', /thermostat|setback|economizer|commission|building automation|\bvfd\b|variable (speed|frequency)|hvac.*control/i],
  ['heating', /furnace|boiler/i],
  ['cooling', /hvac|air condition|\bac\b|rooftop unit|\brtu\b|chiller|heat pump|cooling/i],
];
const HVAC_KINDS = ['wall', 'roof', 'window', 'airseal', 'hvaccontrol', 'heating', 'cooling'];
// Two sources naming one of these describe the same upgrade
const SINGLE_KINDS = ['solar', 'wall', 'roof', 'window', 'airseal', 'lighting', 'heating', 'cooling'];

export function measureKind(rec) {
  const hit = KINDS.find(([, re]) => re.test(rec?.title || ''));
  if (hit) return hit[0];
  const cat = String(rec?.category || '').toLowerCase();
  if (cat === 'lighting') return 'lightcontrol';
  if (cat === 'hvac' || cat === 'envelope') return 'hvaccontrol';
  if (cat === 'water heating') return 'water';
  return 'other';
}

const isAi = (rec) => rec.ai_generated === true || rec.source === 'ai';
const trust = (rec) => (isAi(rec) ? 0 : rec.source === 'estimate' ? 1 : 2);

/** Combined result for a list of recommendations on one audit. */
export function combineMeasures(recommendations, audit) {
  const base = energyBaseline(audit);
  const uses = endUses(audit, base);
  const list = (Array.isArray(recommendations) ? recommendations : []).filter(Boolean);
  const best = {};
  for (const r of list) {
    const k = measureKind(r);
    if (SINGLE_KINDS.includes(k)) best[k] = Math.max(best[k] ?? 0, trust(r));
  }

  const measures = list.map((rec) => {
    const kind = measureKind(rec);
    const kwh = Math.max(0, num(rec.annual_kwh_savings ?? rec.savings_kwh ?? rec.energy_savings_kwh));
    const therms = Math.max(0, num(rec.annual_therms_savings ?? rec.savings_therms ?? rec.energy_savings_therms));
    const savings = Math.max(0, num(rec.estimated_savings));
    const energyValue = kwh * base.electricityRate + therms * base.gasRate;
    return {
      rec, kind, kwh, therms, savings,
      cost: Math.max(0, num(rec.implementation_cost)),
      // Demand charges, upkeep and side effects that aren't part of the energy figures
      extra: energyValue > 0 && !isAi(rec) ? savings - energyValue : 0,
      dollarsOnly: energyValue <= 0,
      included: !(SINGLE_KINDS.includes(kind) && trust(rec) < best[kind]),
    };
  });
  const active = measures.filter((m) => m.included);

  // Shares out what a group really saves together over its members
  const combine = (group, field, pool, out) => {
    const sum = group.reduce((s, m) => s + m[field], 0);
    if (!(sum > 0)) return;
    const left = pool > 0 ? group.reduce((l, m) => l * (1 - Math.min(MAX_SHARE, m[field] / pool)), 1) : 1;
    const together = Math.min(sum, pool * (1 - left));
    for (const m of group) m[out] = m[field] * (together / sum);
  };
  for (const m of measures) { m.netKwh = 0; m.netTherms = 0; }
  const poolOf = (kind, fuel) => {
    if (HVAC_KINDS.includes(kind)) return 'hvac';
    return fuel === 'kwh' && (kind === 'lighting' || kind === 'lightcontrol') ? 'lighting' : 'other';
  };
  const loadMeasures = active.filter((m) => m.kind !== 'solar' && !m.dollarsOnly);
  for (const [fuel, out] of [['kwh', 'netKwh'], ['therms', 'netTherms']]) {
    for (const [name, pool] of Object.entries(uses[fuel])) {
      combine(loadMeasures.filter((m) => poolOf(m.kind, fuel) === name), fuel, pool, out);
    }
  }
  // Solar comes last: panels can only offset what the building still uses
  const kwhLeft = Math.max(0, base.kwh - active.reduce((s, m) => s + m.netKwh, 0));
  const solar = active.filter((m) => m.kind === 'solar' && !m.dollarsOnly);
  const solarSum = solar.reduce((s, m) => s + m.kwh, 0);
  for (const m of solar) m.netKwh = m.kwh * Math.min(1, solarSum > 0 ? kwhLeft / solarSum : 0);

  for (const m of measures) {
    const energy = m.kwh * base.electricityRate + m.therms * base.gasRate;
    const net = m.netKwh * base.electricityRate + m.netTherms * base.gasRate;
    m.netSavings = m.dollarsOnly || !m.included ? 0 : Math.max(0, net + (energy > 0 ? m.extra * (net / energy) : 0));
  }
  // Older records carry dollars only: take them as shares of the bill that remains
  const dollarOnly = active.filter((m) => m.dollarsOnly);
  const billLeft = Math.max(0, base.cost - active.reduce((s, m) => s + m.netSavings, 0));
  combine(dollarOnly, 'savings', billLeft, 'netSavings');

  const sum = (field) => active.reduce((s, m) => s + m[field], 0);
  const savings = base.cost > 0 ? Math.min(base.cost, sum('netSavings')) : sum('netSavings');
  const cost = sum('cost');
  const co2 = active.reduce((s, m) => s + (m.savings > 0 ? num(m.rec.co2_reduction_tons) * Math.min(1, m.netSavings / m.savings) : 0), 0);
  return {
    totalSavings: Math.round(savings),
    totalKwh: Math.round(sum('netKwh')),
    totalTherms: Math.round(sum('netTherms')),
    totalCost: Math.round(cost),
    totalCO2: Math.round(co2 * 100) / 100,
    overallPayback: savings > 0 ? cost / savings : null,
    addedUp: Math.round(measures.reduce((s, m) => s + m.savings, 0)),
    duplicates: measures.filter((m) => !m.included).map((m) => m.rec.title || m.rec.category || 'Measure'),
    measures: measures.map((m) => ({
      rec: m.rec, included: m.included,
      savings: Math.round(m.netSavings), kwh: Math.round(m.netKwh), therms: Math.round(m.netTherms),
    })),
    baseline: base,
  };
}

/** Combined totals of the recommendations saved on an audit. */
export const auditSavings = (audit) => combineMeasures(audit?.recommendations, audit);
