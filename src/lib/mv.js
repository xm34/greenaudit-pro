/**
 * Measurement & Verification savings: baseline (from the audit's annual utility data,
 * scaled to the plan's measurement interval) minus measured use, annualized.
 */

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
