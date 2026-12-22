/**
 * Measurement & Verification savings: baseline (from the audit's annual utility data,
 * scaled to the plan's measurement interval) minus measured use, annualized.
 */

import { endUses } from './savings.js';

export const PERIODS_PER_YEAR = { daily: 365, weekly: 52, monthly: 12, quarterly: 4, annually: 1 };

const num = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

export function periodsPerYear(plan) {
  return PERIODS_PER_YEAR[plan?.mv_plan_details?.measurement_interval] || 12;
}

/** Baseline use and cost for one measurement period, or null when the audit has no annual data. */
export function baselinePerPeriod(plan, audit) {
  const ed = audit?.energy_data || {};
  const kwh = num(ed.annual_electricity_kwh);
  const therms = num(ed.annual_gas_therms);
  if (!kwh && !therms) return null;
  const elecRate = num(ed.electricity_cost_per_kwh) || 0.12;
  const gasRate = num(ed.gas_cost_per_therm) || 1.25;
  const n = periodsPerYear(plan);
  return {
    kwh: kwh / n,
    therms: therms / n,
    cost: (kwh * elecRate + therms * gasRate) / n,
  };
}

/** Target cost per period: baseline cost minus the predicted savings for one period. */
export function targetCostPerPeriod(plan, audit) {
  const base = baselinePerPeriod(plan, audit);
  if (!base) return null;
  const predicted = num(plan?.predicted_savings?.annual_cost_savings) / periodsPerYear(plan);
  return Math.max(0, base.cost - predicted);
}

/** Cost of one measurement at the audit's rates, so a price change doesn't look like savings. */
export function measurementCost(m, audit) {
  const ed = audit?.energy_data || {};
  const energy = num(m?.kwh_consumption) * (num(ed.electricity_cost_per_kwh) || 0.12) + num(m?.therm_consumption) * (num(ed.gas_cost_per_therm) || 1.25);
  return m?.expected_kwh != null || !num(m?.cost) ? energy : num(m.cost);
}

/** Target cost for one measurement: weather-adjusted when the measurement carries expected use. */
export function targetCost(plan, audit, m) {
  if (m?.expected_kwh == null) return targetCostPerPeriod(plan, audit);
  const expected = measurementCost({ expected_kwh: 0, kwh_consumption: m.expected_kwh, therm_consumption: m.expected_therms }, audit);
  const days = daysBetween(m.period_start, m.measurement_date);
  return Math.max(0, expected - (num(plan?.predicted_savings?.annual_cost_savings) * days) / 365);
}

/** Computes the plan's actual_savings object from its measurements. */
export function computeActualSavings(plan, audit, measurements = plan?.measurement_data || []) {
  const base = baselinePerPeriod(plan, audit);
  const predictedAnnual = num(plan?.predicted_savings?.annual_cost_savings);
  if (!base || measurements.length === 0) {
    return {
      total_kwh_savings: 0,
      total_therm_savings: 0,
      total_cost_savings: 0,
      average_demand_reduction_kw: 0,
      savings_realization_rate: 0,
    };
  }
  const n = periodsPerYear(plan);
  const avg = (key) => measurements.reduce((s, m) => s + num(m[key]), 0) / measurements.length;
  const elecRate = num(audit?.energy_data?.electricity_cost_per_kwh) || 0.12;
  const gasRate = num(audit?.energy_data?.gas_cost_per_therm) || 1.25;
  const avgKwh = avg('kwh_consumption');
  const avgTherms = avg('therm_consumption');
  // A measurement without a cost is priced at the audit's rates
  const costOf = (m) => num(m.cost) || num(m.kwh_consumption) * elecRate + num(m.therm_consumption) * gasRate;
  const avgCost = measurements.reduce((s, m) => s + costOf(m), 0) / measurements.length;
  const kwhSavings = (base.kwh - avgKwh) * n;
  const thermSavings = (base.therms - avgTherms) * n;
  const costSavings = (base.cost - avgCost) * n;
  const baselinePeak = num(audit?.energy_data?.peak_demand_kw);
  const peaks = measurements.map(m => num(m.peak_demand_kw)).filter(v => v > 0);
  const demandReduction = baselinePeak && peaks.length ? baselinePeak - peaks.reduce((a, b) => a + b, 0) / peaks.length : 0;
  return {
    total_kwh_savings: Math.round(kwhSavings),
    total_therm_savings: Math.round(thermSavings),
    total_cost_savings: Math.round(costSavings),
    average_demand_reduction_kw: Math.round(demandReduction * 10) / 10,
    savings_realization_rate: predictedAnnual > 0 ? Math.round((costSavings / predictedAnnual) * 1000) / 10 : 0,
  };
}

// ------------------------------------------------------------ weather-adjusted savings

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const daysBetween = (start, end) => Math.round((Date.parse(end) - Date.parse(start)) / DAY) + 1;
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && Number.isFinite(Date.parse(v));

/** First day covered by a measurement: as entered, or one interval before its date. */
export function measurementStart(plan, date) {
  if (!isDate(date)) return null;
  const interval = plan?.mv_plan_details?.measurement_interval;
  const d = new Date(Date.parse(date));
  if (interval === 'daily') return date;
  if (interval === 'weekly') return iso(d.getTime() - 6 * DAY);
  const months = { quarterly: 3, annually: 12 }[interval] || 1;
  // A period that ends on a month's last day starts on a month's first day
  const next = new Date(d.getTime() + DAY);
  const day = next.getUTCDate();
  const start = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() - months, 1));
  const last = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  start.setUTCDate(Math.min(day, last));
  return iso(start.getTime());
}

/** The 12 months the audit's bills stand for: the plan's baseline period, or the full months before the audit. */
export function baselineMonths(plan, audit) {
  const details = plan?.mv_plan_details || {};
  const { baseline_period_start: from, baseline_period_end: to } = details;
  let first;
  if (isDate(from) && isDate(to) && Math.abs(daysBetween(from, to) - 365) <= 35) {
    const d = new Date(Date.parse(from));
    // Starting late in a month means the first bill is mostly the next month
    first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + (d.getUTCDate() > 15 ? 1 : 0), 1);
  } else {
    const ref = [audit?.audit_date, plan?.implementation_date, iso(Date.now())].find(isDate);
    const d = new Date(Date.parse(ref));
    first = Date.UTC(d.getUTCFullYear() - 1, d.getUTCMonth(), 1);
  }
  const f = new Date(first);
  return Array.from({ length: 12 }, (_, i) => ({
    start: iso(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + i, 1)),
    end: iso(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + i + 1, 0)),
  }));
}

/** Periods whose degree days are needed: 12 baseline months, then one per measurement. */
export function weatherPeriods(plan, audit, measurements) {
  return [
    ...baselineMonths(plan, audit),
    ...measurements.map((m) => ({ start: isDate(m.period_start) && m.period_start <= m.measurement_date ? m.period_start : measurementStart(plan, m.measurement_date), end: m.measurement_date })),
  ];
}

function leastSquares(rows, y) {
  const n = rows[0].length;
  const a = Array.from({ length: n }, (_, i) => [...Array.from({ length: n }, (_, j) => rows.reduce((s, r) => s + r[i] * r[j], 0)), rows.reduce((s, r, k) => s + r[i] * y[k], 0)]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
    if (Math.abs(a[p][i]) < 1e-9) return null;
    [a[i], a[p]] = [a[p], a[i]];
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = a[r][i] / a[i][i];
      for (let c = i; c <= n; c++) a[r][c] -= f * a[i][c];
    }
  }
  return a.map((row, i) => row[n] / row[i]);
}

/** Daily use = base + heat × HDD/day + cool × CDD/day, with no negative terms. */
export function fitUse(use, periods, factors) {
  const y = use.map((u, i) => u / periods[i].days);
  const mean = y.reduce((s, v) => s + v, 0) / y.length;
  const total = y.reduce((s, v) => s + (v - mean) ** 2, 0);
  let best = { base: mean, heat: 0, cool: 0, r2: 0, sse: total };
  const sets = factors.length === 2 ? [['hdd'], ['cdd'], ['hdd', 'cdd']] : [factors];
  for (const set of sets) {
    const fit = leastSquares(periods.map((p) => [1, ...set.map((k) => p[k] / p.days)]), y);
    if (!fit || fit.some((v) => v < 0)) continue;
    const sse = y.reduce((s, v, i) => s + (v - fit[0] - set.reduce((t, k, j) => t + fit[j + 1] * (periods[i][k] / periods[i].days), 0)) ** 2, 0);
    if (sse < best.sse) {
      best = { base: fit[0], heat: 0, cool: 0, r2: total > 0 ? 1 - sse / total : 0, sse };
      set.forEach((k, j) => { best[k === 'hdd' ? 'heat' : 'cool'] = fit[j + 1]; });
    }
  }
  return best;
}

/** Baseline model for one fuel, from 12 monthly bills or, without them, from the annual total and typical shares. */
function fuelModel({ audit, key, annualKey, base, heating, cooling, factors }) {
  const ed = audit?.energy_data || {};
  const bills = Object.fromEntries((ed.monthly_utility_data || []).map((m) => [String(m?.month || '').toLowerCase().slice(0, 3), num(m?.[key])]));
  const use = base.map((p) => bills[MONTHS[+p.start.slice(5, 7) - 1].slice(0, 3)] || 0);
  const annual = num(ed[annualKey]) || use.reduce((s, v) => s + v, 0);
  if (!(annual > 0)) return null;
  // Summer gas bills can be zero, so count months entered rather than months with use
  const months = base.filter((p) => MONTHS[+p.start.slice(5, 7) - 1].slice(0, 3) in bills).length;
  if (months === 12 && use.filter((v) => v > 0).length >= 6) return { ...fitUse(use, base, factors), annual: use.reduce((s, v) => s + v, 0), monthly: true };
  const sum = (k) => base.reduce((s, p) => s + p[k], 0);
  const heat = factors.includes('hdd') && sum('hdd') > 0 ? Math.min(heating, annual) / sum('hdd') : 0;
  const cool = factors.includes('cdd') && sum('cdd') > 0 ? Math.min(cooling, annual) / sum('cdd') : 0;
  const rest = annual - heat * sum('hdd') - cool * sum('cdd');
  return { base: Math.max(0, rest) / sum('days'), heat, cool, r2: null, annual, monthly: false };
}

/**
 * Savings corrected for weather: what the old building would have used in each measured
 * period's weather, minus what was measured. `weather` is the getDegreeDays result for
 * weatherPeriods(). Returns { actual_savings, measurement_data } ready to save on the plan.
 */
export function weatherAdjustedSavings(plan, audit, measurements, weather) {
  const plain = () => ({
    actual_savings: { ...computeActualSavings(plan, audit, measurements), method: 'simple' },
    measurement_data: measurements,
  });
  const all = weather?.periods || [];
  const base = all.slice(0, 12);
  const measured = all.slice(12);
  if (base.length < 12 || measured.length !== measurements.length || !measurements.length || base.some((p) => !p.covered)) return plain();

  const uses = endUses(audit);
  const kwhModel = fuelModel({ audit, key: 'electricity_kwh', annualKey: 'annual_electricity_kwh', base, heating: uses.heatingKwh, cooling: uses.cooling, factors: ['hdd', 'cdd'] });
  const thermModel = fuelModel({ audit, key: 'gas_therms', annualKey: 'annual_gas_therms', base, heating: uses.therms.hvac, cooling: 0, factors: ['hdd'] });
  if (!kwhModel && !thermModel) return plain();

  const elecRate = num(audit?.energy_data?.electricity_cost_per_kwh) || 0.12;
  const gasRate = num(audit?.energy_data?.gas_cost_per_therm) || 1.25;
  const sum = { kwh: 0, therms: 0, expKwh: 0, expTherms: 0, days: 0, used: 0 };
  let partial = false;
  const rows = measurements.map((m, i) => {
    const p = measured[i];
    if (!p?.covered) { partial = true; return { ...m, expected_kwh: null, expected_therms: null }; }
    if (p.covered < p.days) partial = true;
    // Days not published yet are taken to be like the rest of the period
    const scale = p.days / p.covered;
    const at = (model) => (model ? model.base * p.days + (model.heat * p.hdd + model.cool * p.cdd) * scale : 0);
    const expKwh = at(kwhModel);
    const expTherms = at(thermModel);
    sum.expKwh += expKwh; sum.expTherms += expTherms;
    sum.kwh += kwhModel ? expKwh - num(m.kwh_consumption) : 0;
    sum.therms += thermModel ? expTherms - num(m.therm_consumption) : 0;
    sum.days += p.days; sum.used += 1;
    return { ...m, period_start: p.start, hdd: Math.round(p.hdd * scale), cdd: Math.round(p.cdd * scale), expected_kwh: Math.round(expKwh), expected_therms: Math.round(expTherms) };
  });
  if (!sum.used) return plain();

  const kwh = sum.expKwh > 0 ? (sum.kwh / sum.expKwh) * kwhModel.annual : 0;
  const therms = sum.expTherms > 0 ? (sum.therms / sum.expTherms) * thermModel.annual : 0;
  const cost = kwh * elecRate + therms * gasRate;
  const predicted = num(plan?.predicted_savings?.annual_cost_savings);
  return {
    measurement_data: rows,
    actual_savings: {
      ...computeActualSavings(plan, audit, measurements), // demand reduction isn't weather-adjusted
      total_kwh_savings: Math.round(kwh),
      total_therm_savings: Math.round(therms),
      total_cost_savings: Math.round(cost),
      savings_realization_rate: predicted > 0 ? Math.round((cost / predicted) * 1000) / 10 : 0,
      method: 'weather_adjusted',
      weather_source: weather.source,
      weather_label: weather.label,
      weather_partial: partial,
      baseline_start: base[0].start,
      baseline_end: base[11].end,
      baseline_from: kwhModel?.monthly || thermModel?.monthly ? 'monthly bills' : 'annual totals',
      fit_kwh: kwhModel?.r2 == null ? null : Math.round(kwhModel.r2 * 100),
      fit_therms: thermModel?.r2 == null ? null : Math.round(thermModel.r2 * 100),
      days_measured: sum.days,
    },
  };
}
