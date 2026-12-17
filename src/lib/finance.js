/**
 * Shared financial helpers for energy conservation measures.
 *
 * Conventions:
 *  - rates are decimals (0.05 = 5%)
 *  - annualSavings is the first-year saving; it grows each year by `escalation`
 *  - cash flows are end-of-year
 */

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Reads the audit's financial_assumptions with sane defaults (all as decimals / years). */
export function getFinancialAssumptions(audit) {
  const fa = audit?.financial_assumptions || {};
  const pct = (v, d) => (isNum(Number(v)) && v !== '' && v !== null && v !== undefined ? Number(v) / 100 : d);
  const period = Number(fa.analysis_period_years);
  return {
    // Older audits stored 0 when the field was left blank, so 0 falls back to the 5% default
    discountRate: Number(fa.discount_rate_percent) > 0 ? Number(fa.discount_rate_percent) / 100 : 0.05,
    escalationRate: pct(fa.energy_escalation_rate_percent, 0.02),
    analysisPeriod: isNum(period) && period > 0 ? Math.round(period) : null,
  };
}

/** Present value of a growing annuity of `annualSavings` over `years`. Works for rate = 0. */
export function pvOfSavings(annualSavings, years, discountRate = 0.05, escalation = 0) {
  if (!isNum(annualSavings) || !isNum(years) || years <= 0) return 0;
  let pv = 0;
  for (let t = 1; t <= Math.round(years); t++) {
    pv += (annualSavings * Math.pow(1 + escalation, t - 1)) / Math.pow(1 + discountRate, t);
  }
  return pv;
}

/** Net present value: -cost + PV(savings). */
export function npv(annualSavings, initialCost, years, discountRate = 0.05, escalation = 0) {
  const cost = isNum(initialCost) ? initialCost : 0;
  return pvOfSavings(annualSavings, years, discountRate, escalation) - cost;
}

/**
 * Internal rate of return in percent (e.g. 12.3), found by bisection.
 * Returns null when there is no meaningful IRR (no cost, no savings, never pays back).
 */
export function irr(annualSavings, initialCost, years, escalation = 0) {
  if (!isNum(annualSavings) || !isNum(initialCost) || !isNum(years)) return null;
  if (annualSavings <= 0 || initialCost <= 0 || years <= 0) return null;
  const f = (r) => npv(annualSavings, initialCost, years, r, escalation);
  if (f(0) <= 0) return null; // undiscounted savings never cover the cost
  let lo = 0;
  let hi = 1;
  while (f(hi) > 0 && hi < 1000) hi *= 2;
  if (f(hi) > 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) lo = mid; else hi = mid;
    if (hi - lo < 1e-7) break;
  }
  return ((lo + hi) / 2) * 100;
}

/** Simple payback in years, or null when it never pays back. */
export function simplePayback(annualSavings, initialCost) {
  if (!isNum(annualSavings) || annualSavings <= 0) return null;
  if (!isNum(initialCost) || initialCost <= 0) return 0;
  return initialCost / annualSavings;
}

/** Savings-to-investment ratio. */
export function sir(annualSavings, initialCost, years, discountRate = 0.05, escalation = 0) {
  if (!isNum(initialCost) || initialCost <= 0) return null;
  return pvOfSavings(annualSavings, years, discountRate, escalation) / initialCost;
}

const round = (v, digits = 0) => {
  if (!isNum(v)) return v;
  const m = Math.pow(10, digits);
  return Math.round(v * m) / m;
};

/**
 * Convenience: all the financial fields a recommendation record carries.
 * `lifespan` is the measure life; the analysis period from the audit (if any) caps it.
 */
export function financialFields(annualSavings, implementationCost, lifespan, audit) {
  const { discountRate, escalationRate, analysisPeriod } = getFinancialAssumptions(audit);
  const years = analysisPeriod ? Math.min(lifespan, analysisPeriod) : lifespan;
  const payback = simplePayback(annualSavings, implementationCost);
  const irrPct = irr(annualSavings, implementationCost, years, escalationRate);
  return {
    simple_payback_years: payback === null ? null : round(payback, 1),
    npv: round(npv(annualSavings, implementationCost, years, discountRate, escalationRate)),
    irr_percent: irrPct === null ? null : round(irrPct, 1),
    lifespan_years: lifespan,
  };
}
