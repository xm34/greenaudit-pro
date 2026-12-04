// Shared input validation and result sanity checks for building energy audits.
// Used by backend functions so every analysis runs on physically plausible numbers.

export function toNumber(value, fallback = null) {
  const n = typeof value === 'string' ? parseFloat(value) : typeof value === 'number' ? value : NaN;
  return Number.isFinite(n) ? n : fallback;
}

export function validateAuditInputs(audit) {
  const errors = [];
  const warnings = [];
  const add = (list, field, message) => list.push({ field, message });

  const floorArea = toNumber(audit?.floor_area, null);
  if (!(floorArea > 0)) {
    add(errors, 'floor_area', 'Floor area is missing or zero, so envelope and load calculations cannot run.');
  } else if (floorArea > 5000000) {
    add(errors, 'floor_area', 'Floor area is above 5,000,000 sq ft, which is outside the supported range.');
  }

  const yearBuilt = toNumber(audit?.year_built, null);
  if (yearBuilt != null && (yearBuilt < 1700 || yearBuilt > new Date().getFullYear() + 1)) {
    add(errors, 'year_built', `Construction year ${yearBuilt} is not a valid year.`);
  }

  const stories = toNumber(audit?.number_of_stories, null);
  if (stories != null && (stories < 1 || stories > 200)) {
    add(errors, 'number_of_stories', 'Number of stories must be between 1 and 200.');
  }

  const wallR = toNumber(audit?.building_envelope?.wall_construction?.insulation_r_value, null);
  if (wallR != null && (wallR < 1 || wallR > 80)) {
    add(errors, 'wall_r_value', `Wall insulation R-${wallR} is outside the plausible range of R-1 to R-80.`);
  }

  const roofR = toNumber(audit?.building_envelope?.roof_construction?.insulation_r_value, null);
  if (roofR != null && (roofR < 1 || roofR > 100)) {
    add(errors, 'roof_r_value', `Roof insulation R-${roofR} is outside the plausible range of R-1 to R-100.`);
  }

  const ach = toNumber(audit?.building_envelope?.air_sealing?.air_changes_per_hour, null);
  if (ach != null && (ach < 0.05 || ach > 20)) {
    add(errors, 'air_changes_per_hour', `Air changes per hour (${ach}) is outside the plausible range of 0.05 to 20.`);
  }

  const electricityRate = toNumber(audit?.energy_data?.electricity_cost_per_kwh, null);
  if (electricityRate != null && (electricityRate < 0 || electricityRate > 2)) {
    add(errors, 'electricity_cost_per_kwh', 'Electricity rate should be between $0.00 and $2.00 per kWh.');
  }

  const gasRate = toNumber(audit?.energy_data?.gas_cost_per_therm, null);
  if (gasRate != null && (gasRate < 0 || gasRate > 10)) {
    add(errors, 'gas_cost_per_therm', 'Gas rate should be between $0.00 and $10.00 per therm.');
  }

  const hoursPerDay = toNumber(audit?.occupancy_hours?.hours_per_day, null);
  if (hoursPerDay != null && (hoursPerDay < 0 || hoursPerDay > 24)) {
    add(errors, 'hours_per_day', 'Occupied hours per day must be between 0 and 24.');
  }

  const daysPerWeek = toNumber(audit?.occupancy_hours?.days_per_week, null);
  if (daysPerWeek != null && (daysPerWeek < 0 || daysPerWeek > 7)) {
    add(errors, 'days_per_week', 'Occupied days per week must be between 0 and 7.');
  }

  const weeksPerYear = toNumber(audit?.occupancy_hours?.weeks_per_year, null);
  if (weeksPerYear != null && (weeksPerYear < 0 || weeksPerYear > 52)) {
    add(errors, 'weeks_per_year', 'Occupied weeks per year must be between 0 and 52.');
  }

  const lat = toNumber(audit?.location?.latitude, null);
  if (lat != null && (lat < -90 || lat > 90)) {
    add(errors, 'latitude', 'Latitude must be between -90 and 90.');
  }

  const lon = toNumber(audit?.location?.longitude, null);
  if (lon != null && (lon < -180 || lon > 180)) {
    add(errors, 'longitude', 'Longitude must be between -180 and 180.');
  }

  // Cross-field consistency: energy use intensity and peak demand
  const annualKwh = toNumber(audit?.energy_data?.annual_electricity_kwh, 0) || 0;
  const annualTherms = toNumber(audit?.energy_data?.annual_gas_therms, 0) || 0;
  const peakKw = toNumber(audit?.energy_data?.peak_demand_kw, 0) || 0;

  let eui = null;
  if (floorArea > 0 && (annualKwh > 0 || annualTherms > 0)) {
    const kBtu = annualKwh * 3.412 + annualTherms * 100;
    eui = kBtu / floorArea;
    if (eui > 800) {
      add(warnings, 'site_eui', `Site energy use intensity of ${eui.toFixed(0)} kBtu/sq ft is unusually high; verify floor area and annual usage.`);
    }
    if (eui < 3) {
      add(warnings, 'site_eui', `Site energy use intensity of ${eui.toFixed(1)} kBtu/sq ft is unusually low; verify the annual usage figures.`);
    }
  }

  if (peakKw > 0 && annualKwh > 0) {
    if (annualKwh > peakKw * 8760) {
      add(warnings, 'peak_demand_kw', `Annual electricity of ${Math.round(annualKwh)} kWh exceeds what a ${peakKw} kW peak could deliver in a year; the peak demand looks too low.`);
    } else if (annualKwh < peakKw * 200) {
      add(warnings, 'peak_demand_kw', `Peak demand of ${peakKw} kW is very high relative to ${Math.round(annualKwh)} kWh of annual use.`);
    }
  }

  return {
    errors,
    warnings,
    blocking: errors.length > 0,
    site_eui_kbtu_sqft: eui != null ? Math.round(eui * 10) / 10 : null,
  };
}

export function checkAnalysisResults(audit, results) {
  const warnings = [];
  const add = (field, message) => warnings.push({ field, message });
  const floorArea = toNumber(audit?.floor_area, 0) || 0;
  const measuredKwh = toNumber(audit?.energy_data?.annual_electricity_kwh, 0) || 0;

  const bin = results?.bin_analysis;
  if (bin) {
    const heating = toNumber(bin.heating_kwh, 0) || 0;
    const cooling = toNumber(bin.cooling_kwh, 0) || 0;
    const heatingTherms = toNumber(bin.heating_therms, 0) || 0;
    if (heating < 0 || cooling < 0 || heatingTherms < 0) {
      add('bin_analysis', 'A negative energy value was produced by the model.');
    }
    const bp = toNumber(bin.balance_point_f, null);
    if (bp != null && (bp < 30 || bp > 90)) {
      add('balance_point_f', `Balance point of ${bp} °F is outside the typical 30 to 90 °F range.`);
    }
    if (measuredKwh > 0 && heating + cooling > measuredKwh * 2) {
      add('bin_analysis', 'Modeled HVAC electricity is more than twice the metered annual use; the estimate is uncalibrated.');
    }
    if (floorArea > 0 && heating + cooling > floorArea * 60) {
      add('bin_analysis', 'Modeled HVAC electricity per square foot is unusually high; check envelope inputs.');
    }
  }

  const interval = results?.interval_analysis;
  if (interval) {
    const lf = toNumber(interval.load_factor_percent, null);
    if (lf != null && (lf < 0 || lf > 100)) {
      add('load_factor_percent', 'Load factor is outside the 0 to 100 percent range.');
    }
    if ((toNumber(interval.peak_demand_kw, 0) || 0) <= 0) {
      add('peak_demand_kw', 'Peak demand could not be established from the interval data.');
    }
  }

  return { warnings };
}

export function sanitizeRecommendations(recommendations, baselineAnnualCost) {
  const baseline = toNumber(baselineAnnualCost, 0) || 0;
  return (Array.isArray(recommendations) ? recommendations : []).map((rec) => {
    const out = { ...rec };
    const flags = Array.isArray(out.data_quality_flags) ? [...out.data_quality_flags] : [];
    let savings = toNumber(out.estimated_savings, 0) || 0;
    let cost = toNumber(out.implementation_cost, 0) || 0;

    if (savings < 0) {
      savings = 0;
      flags.push('Negative savings removed');
    }
    if (cost < 0) {
      cost = 0;
      flags.push('Negative cost removed');
    }
    if (baseline > 0 && savings > baseline) {
      savings = Math.round(baseline);
      flags.push('Savings capped at the building total annual energy cost');
    }

    out.estimated_savings = Math.round(savings);
    out.implementation_cost = Math.round(cost);
    out.simple_payback_years = savings > 0 ? Math.round((cost / savings) * 10) / 10 : null;
    if (flags.length) out.data_quality_flags = flags;
    return out;
  });
}