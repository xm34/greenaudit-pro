import { financialFields } from '@/lib/finance';

/**
 * Energy Calculations using EnergyPlus Heat Transfer Formulas
 * Based on ASHRAE Fundamentals and EnergyPlus Engineering Reference
 */

// Climate data - Heating/Cooling Degree Days by climate zone
const CLIMATE_DATA = {
  '1A': { HDD65: 200, CDD65: 5000, designTemp: { winter: 45, summer: 95 } },
  '1B': { HDD65: 300, CDD65: 4500, designTemp: { winter: 45, summer: 105 } },
  '2A': { HDD65: 1500, CDD65: 3000, designTemp: { winter: 32, summer: 92 } },
  '2B': { HDD65: 1000, CDD65: 3500, designTemp: { winter: 35, summer: 98 } },
  '3A': { HDD65: 2500, CDD65: 1500, designTemp: { winter: 22, summer: 92 } },
  '3B': { HDD65: 2000, CDD65: 2000, designTemp: { winter: 25, summer: 95 } },
  '3C': { HDD65: 2500, CDD65: 500, designTemp: { winter: 32, summer: 82 } },
  '4A': { HDD65: 4500, CDD65: 1000, designTemp: { winter: 10, summer: 88 } },
  '4B': { HDD65: 4000, CDD65: 800, designTemp: { winter: 15, summer: 90 } },
  '4C': { HDD65: 4500, CDD65: 300, designTemp: { winter: 25, summer: 78 } },
  '5A': { HDD65: 5500, CDD65: 800, designTemp: { winter: 0, summer: 88 } },
  '5B': { HDD65: 5000, CDD65: 1000, designTemp: { winter: 5, summer: 92 } },
  '6A': { HDD65: 6500, CDD65: 600, designTemp: { winter: -10, summer: 86 } },
  '6B': { HDD65: 6000, CDD65: 700, designTemp: { winter: -5, summer: 88 } },
  '7': { HDD65: 8000, CDD65: 400, designTemp: { winter: -20, summer: 83 } },
  '8': { HDD65: 10000, CDD65: 200, designTemp: { winter: -35, summer: 75 } },
  'default': { HDD65: 4500, CDD65: 1000, designTemp: { winter: 10, summer: 88 } }
};

/**
 * Calculate conduction heat transfer through building envelope
 * Q = U × A × ΔT × 24 hours × degree days
 * Where U = 1/R (BTU/hr·ft²·°F)
 */
function calculateConductionHeatTransfer(area, rValue, degDays, isHeating = true) {
  if (!area || !rValue || rValue === 0) return 0;
  
  const uFactor = 1 / rValue; // BTU/hr·ft²·°F
  const heatTransferBTU = uFactor * area * degDays * 24; // BTU
  
  // Convert to appropriate units
  if (isHeating) {
    // For heating, typically gas (therms)
    return heatTransferBTU / 100000; // 1 therm = 100,000 BTU
  } else {
    // For cooling, electricity (kWh) - assume SEER 13
    const coolingKwh = heatTransferBTU / (13 * 1000); // SEER 13 = 13 BTU/Wh
    return coolingKwh;
  }
}

/**
 * Calculate window solar heat gain
 * Q_solar = A × SHGC × Solar_Radiation × Shading_Factor
 */
function calculateSolarHeatGain(windowArea, shgc, orientation, climateZone) {
  if (!windowArea || !shgc) return 0;
  
  // Solar radiation by orientation (BTU/ft²/day average)
  const solarRadiation = {
    'north': 500,
    'south': 1500,
    'east': 1200,
    'west': 1200
  };
  
  const radiation = solarRadiation[orientation?.toLowerCase()] || 1000;
  const annualSolarBTU = windowArea * shgc * radiation * 365;
  
  // Convert to cooling kWh (SEER 13)
  return annualSolarBTU / (13 * 1000);
}

/**
 * Calculate infiltration heat loss
 * Q_infiltration = 1.08 × CFM × ΔT × hours
 * Or: Q = 0.018 × ACH × Volume × ΔT × hours
 */
function calculateInfiltrationLoss(floorArea, ceilingHeight, ach, degDays, isHeating = true) {
  if (!floorArea || !ach) return 0;
  
  const volume = floorArea * (ceilingHeight || 10); // cubic feet
  const cfm = (ach * volume) / 60; // cubic feet per minute
  
  // Q = 1.08 × CFM × degree days × 24 hours (simplified for degree days)
  const heatLossBTU = 1.08 * cfm * degDays * 24;
  
  if (isHeating) {
    return heatLossBTU / 100000; // therms
  } else {
    return heatLossBTU / (13 * 1000); // kWh
  }
}

/**
 * Calculate internal heat gains (people, lights, equipment)
 * Based on ASHRAE 90.1 values
 */
function calculateInternalGains(floorArea, buildingType, occupancyHours) {
  // Internal heat gain densities (Watts/sqft)
  const gainDensities = {
    'residential': 0.5,
    'commercial': 1.2,
    'industrial': 2.0,
    'institutional': 1.0
  };
  
  const density = gainDensities[buildingType] || 1.0;
  const hoursPerYear = (occupancyHours?.hours_per_day || 10) * 
                       (occupancyHours?.days_per_week || 5) * 
                       (occupancyHours?.weeks_per_year || 50);
  
  // Annual internal gains (kWh)
  const internalGainsKwh = (density * floorArea * hoursPerYear) / 1000;
  
  // For cooling load calculation (internal gains add to cooling load)
  return internalGainsKwh;
}

// ---------------------------------------------------------------------------
// Helpers for the recommendation engine
// ---------------------------------------------------------------------------

// Emission factors (metric tons CO2e)
const CO2_TONS_PER_KWH = 0.417 / 1000; // US grid average
const CO2_TONS_PER_THERM = { natural_gas: 5.3 / 1000, propane: 5.75 / 1000, oil: 7.4 / 1000 };

function climateFor(zone) {
  if (!zone) return CLIMATE_DATA.default;
  const z = String(zone).toUpperCase().replace(/ZONE|\s/g, '');
  return CLIMATE_DATA[z] || CLIMATE_DATA[z.replace(/[ABC]$/, '')] || CLIMATE_DATA[z.replace(/[ABC]$/, '') + 'A'] || CLIMATE_DATA.default;
}

/**
 * Parses an efficiency rating string like "13 SEER", "80% AFUE", "10 EER", "8.2 HSPF", "3.1 COP".
 * When no unit is written, infers it from the number and the system type.
 */
export function parseEfficiency(rating, systemType) {
  if (rating === null || rating === undefined || rating === '') return null;
  const str = String(rating);
  const m = str.match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const value = parseFloat(m[1]);
  const u = str.toUpperCase();
  let unit = null;
  if (u.includes('SEER')) unit = 'SEER';
  else if (u.includes('EER')) unit = 'EER';
  else if (u.includes('HSPF')) unit = 'HSPF';
  else if (u.includes('AFUE') || u.includes('%')) unit = 'AFUE';
  else if (u.includes('COP')) unit = 'COP';
  else if (u.includes('KW/TON') || u.includes('KW / TON')) unit = 'KW_TON';
  else if (value > 40) unit = 'AFUE';
  else if (value > 0 && value <= 1) unit = 'AFUE_FRACTION';
  else if (['furnace', 'boiler', 'radiant'].includes(systemType) && value <= 1.0) unit = 'AFUE_FRACTION';
  else if (value <= 6) unit = 'COP';
  else unit = 'SEER';
  if (unit === 'AFUE_FRACTION') return { value: value * 100, unit: 'AFUE' };
  return { value, unit };
}

/** Converts a cooling rating to an equivalent SEER. */
function toSeer(eff) {
  if (!eff) return null;
  if (eff.unit === 'SEER') return eff.value;
  if (eff.unit === 'EER') return eff.value * 1.12;
  if (eff.unit === 'COP') return eff.value * 3.412 * 1.12;
  if (eff.unit === 'KW_TON' && eff.value > 0) return (12 / eff.value) * 1.12;
  return null;
}

/** Describes how the building is heated, for converting heat loss into fuel use. */
function heatingProfile(audit) {
  const systems = audit.hvac_systems || [];
  const heating = systems.find(s => ['furnace', 'boiler', 'radiant'].includes(s.system_type))
    || systems.find(s => s.system_type === 'heat_pump')
    || systems.find(s => s.fuel_type && s.fuel_type !== 'electricity');
  if (!heating) return { fuel: 'natural_gas', efficiency: 0.8, electric: false };
  const eff = parseEfficiency(heating.efficiency_rating, heating.system_type);
  if (heating.system_type === 'heat_pump') {
    let cop = 2.5;
    if (eff?.unit === 'HSPF') cop = eff.value / 3.412;
    else if (eff?.unit === 'COP') cop = eff.value;
    return { fuel: 'electricity', efficiency: Math.max(1, cop), electric: true };
  }
  if (heating.fuel_type === 'electricity') return { fuel: 'electricity', efficiency: 1, electric: true };
  const afue = eff?.unit === 'AFUE' ? eff.value / 100 : 0.8;
  const fuel = ['propane', 'oil'].includes(heating.fuel_type) ? heating.fuel_type : 'natural_gas';
  return { fuel, efficiency: Math.min(0.99, Math.max(0.5, afue)), electric: false };
}

/** Cooling efficiency (SEER) of the building's main cooling system, default 13. */
function coolingSeer(audit) {
  for (const s of audit.hvac_systems || []) {
    if (['furnace', 'boiler', 'radiant'].includes(s.system_type)) continue;
    const seer = toSeer(parseEfficiency(s.efficiency_rating, s.system_type));
    if (seer) return Math.min(30, Math.max(8, seer));
  }
  return 13;
}

export function annualOperatingHours(audit, hoursPerDay) {
  const occ = audit.occupancy_hours || {};
  const days = Number(occ.days_per_week) > 0 ? Math.min(7, Number(occ.days_per_week)) : 5;
  const weeks = Number(occ.weeks_per_year) > 0 ? Math.min(52, Number(occ.weeks_per_year)) : 52;
  return hoursPerDay * days * weeks;
}

/** Fraction of today's wattage an LED replacement uses, by lamp type. */
export function ledWattageFactor(lampType) {
  if (lampType === 'incandescent' || lampType === 'halogen') return 0.15;
  if (lampType === 'cfl') return 0.6;
  return 0.5;
}

/** Annual operating hours of one lighting system (exit/emergency lights run all year). */
export function lightingAnnualHours(audit, sys) {
  const isAlwaysOn = sys.fixture_type === 'exit_sign' || sys.fixture_type === 'emergency';
  const hoursPerDay = Number(sys.hours_per_day) || (isAlwaysOn ? 24 : 10);
  return isAlwaysOn ? hoursPerDay * 365 : annualOperatingHours(audit, hoursPerDay);
}

export const CO2_METRIC_TONS_PER_KWH = CO2_TONS_PER_KWH;
export const CO2_METRIC_TONS_PER_THERM = CO2_TONS_PER_THERM.natural_gas;

/**
 * Builds a recommendation record. Savings are given as energy (kWh/therms);
 * dollars and CO2 are derived from them so the numbers stay consistent.
 */
function makeRec(ctx, { category, title, description, specificModel, kwhSaved = 0, thermsSaved = 0, fuel = 'natural_gas', cost, lifespan, priority }) {
  const kwh = Math.max(0, kwhSaved || 0);
  const therms = Math.max(0, thermsSaved || 0);
  const annualSavings = kwh * ctx.electricityRate + therms * ctx.gasRate;
  const co2 = kwh * CO2_TONS_PER_KWH + therms * (CO2_TONS_PER_THERM[fuel] || CO2_TONS_PER_THERM.natural_gas);
  return {
    source: 'calculated',
    category,
    title,
    description,
    specificModel,
    estimated_savings: Math.round(annualSavings),
    annual_kwh_savings: Math.round(kwh),
    annual_therms_savings: Math.round(therms),
    co2_reduction_tons: Math.round(co2 * 100) / 100,
    implementation_cost: Math.round(cost),
    ...financialFields(annualSavings, cost, lifespan, ctx.audit),
    priority: priority || (annualSavings > 1000 ? 'High' : annualSavings > 300 ? 'Medium' : 'Low'),
  };
}

/** Splits a heat flow (BTU/yr) into fuel use, given the building's heating profile. */
function heatingEnergy(btu, profile) {
  if (profile.electric) return { kwh: btu / 3412 / profile.efficiency, therms: 0 };
  return { kwh: 0, therms: btu / 100000 / profile.efficiency };
}

/**
 * Main recommendation engine: envelope, windows, lighting and HVAC measures
 * computed from the audit data with degree-day heat transfer.
 */
export const getEquipmentRecommendations = async (auditData) => {
  const audit = auditData || {};
  const recommendations = [];
  const ctx = {
    audit,
    electricityRate: Number(audit.energy_data?.electricity_cost_per_kwh) || 0.12,
    gasRate: Number(audit.energy_data?.gas_cost_per_therm) || 1.25,
  };
  const floorArea = Number(audit.floor_area) > 0 ? Number(audit.floor_area) : 1000;
  const stories = Math.max(1, Math.round(Number(audit.number_of_stories) || 1));
  const storyHeight = 10;
  const footprint = floorArea / stories;
  const perimeter = 4 * Math.sqrt(footprint);
  const grossWallArea = perimeter * storyHeight * stories;
  const windows = audit.windows_doors?.windows || [];
  const windowArea = windows.reduce((sum, w) => sum + (Number(w.total_area_sqft) || (Number(w.quantity) || 0) * 15), 0) || grossWallArea * 0.15;
  const netWallArea = Math.max(grossWallArea * 0.3, grossWallArea - windowArea);
  const roofArea = footprint;
  const volume = floorArea * storyHeight;
  const climate = climateFor(audit.location?.climate_zone);
  const heat = heatingProfile(audit);
  const seer = coolingSeer(audit);

  // Conduction: BTU/yr through an area with the given R-value
  const conductionBTU = (area, r, dd) => (area > 0 && r > 0 ? (area / r) * dd * 24 : 0);
  const coolingKwh = (btu) => btu / (seer * 1000);

  const envelopeMeasure = (area, currentR, targetR) => {
    const heatBTU = conductionBTU(area, currentR, climate.HDD65) - conductionBTU(area, targetR, climate.HDD65);
    const coolBTU = conductionBTU(area, currentR, climate.CDD65) - conductionBTU(area, targetR, climate.CDD65);
    const h = heatingEnergy(heatBTU, heat);
    return { kwhSaved: h.kwh + coolingKwh(coolBTU), thermsSaved: h.therms };
  };

  const envelope = audit.building_envelope || {};

  // Wall insulation
  const wallR = Number(envelope.wall_construction?.insulation_r_value);
  if (wallR > 0 && wallR < 20) {
    const targetR = 20;
    const s = envelopeMeasure(netWallArea, wallR, targetR);
    const rec = makeRec(ctx, {
      category: 'Envelope',
      title: 'Wall Insulation Upgrade',
      description: `Upgrade wall insulation from R-${wallR} to R-${targetR} over ~${Math.round(netWallArea).toLocaleString()} sq ft of opaque wall`,
      specificModel: `Spray foam, blown-in or continuous exterior insulation to reach R-${targetR}`,
      ...s, fuel: heat.fuel, cost: netWallArea * 2.5, lifespan: 30,
    });
    if (rec.estimated_savings > 100) recommendations.push(rec);
  }

  // Roof insulation
  const roofR = Number(envelope.roof_construction?.insulation_r_value);
  if (roofR > 0 && roofR < 38) {
    const targetR = 38;
    const s = envelopeMeasure(roofArea, roofR, targetR);
    const rec = makeRec(ctx, {
      category: 'Envelope',
      title: 'Attic/Roof Insulation Upgrade',
      description: `Increase roof insulation from R-${roofR} to R-${targetR} over ~${Math.round(roofArea).toLocaleString()} sq ft`,
      specificModel: 'Blown fiberglass or cellulose (attic) or rigid board (low-slope roof)',
      ...s, fuel: heat.fuel, cost: roofArea * 1.8, lifespan: 30,
    });
    if (rec.estimated_savings > 100) recommendations.push(rec);
  }

  // Air sealing. The audit records blower-door ACH50; natural ACH ≈ ACH50 / 20.
  const ach50 = Number(envelope.air_sealing?.air_changes_per_hour);
  const targetAch50 = 3.0;
  if (ach50 > targetAch50) {
    const deltaNatAch = (ach50 - targetAch50) / 20;
    const cfm = (deltaNatAch * volume) / 60;
    const heatBTU = 1.08 * cfm * climate.HDD65 * 24;
    const coolBTU = 1.08 * cfm * climate.CDD65 * 24 * 1.3; // sensible + latent
    const h = heatingEnergy(heatBTU, heat);
    const rec = makeRec(ctx, {
      category: 'Air Sealing',
      title: 'Comprehensive Air Sealing',
      description: `Reduce air leakage from ${ach50.toFixed(1)} to ${targetAch50} ACH50`,
      specificModel: 'Caulk, weatherstripping and foam sealant at penetrations; verify with blower door',
      kwhSaved: h.kwh + coolingKwh(coolBTU), thermsSaved: h.therms, fuel: heat.fuel,
      cost: floorArea * 0.5, lifespan: 20,
    });
    if (rec.estimated_savings > 100) recommendations.push(rec);
  }

  // Windows
  const uFactorMap = { single_pane: 1.04, double_pane: 0.48, triple_pane: 0.25, low_e: 0.30, argon_filled: 0.28 };
  const shgcMap = { single_pane: 0.76, double_pane: 0.62, triple_pane: 0.45, low_e: 0.40, argon_filled: 0.40 };
  const solarByOrientation = { north: 500, south: 1500, east: 1200, west: 1200 }; // BTU/ft²/day
  windows.forEach((w) => {
    const currentU = uFactorMap[w.window_type] || 0.48;
    const targetU = 0.27;
    const targetSHGC = 0.27;
    if (currentU <= targetU) return;
    const area = Number(w.total_area_sqft) || (Number(w.quantity) || 0) * 15;
    if (!area) return;
    const heatBTU = area * (currentU - targetU) * climate.HDD65 * 24;
    const coolBTU = area * (currentU - targetU) * climate.CDD65 * 24;
    // Solar gain only matters during the cooling season (~ CDD share of the year)
    const coolingSeasonFraction = Math.min(0.6, climate.CDD65 / (climate.CDD65 + climate.HDD65 + 1));
    const solarBTU = area * Math.max(0, (shgcMap[w.window_type] || 0.6) - targetSHGC) * (solarByOrientation[w.orientation] || 1000) * 365 * coolingSeasonFraction;
    const h = heatingEnergy(heatBTU, heat);
    const rec = makeRec(ctx, {
      category: 'Windows',
      title: `Window Replacement - ${w.location || 'Windows'}`,
      description: `Replace ${String(w.window_type || 'existing').replace(/_/g, ' ')} windows (${Math.round(area)} sq ft) with high-performance units`,
      specificModel: `Low-E insulated glazing, U-${targetU}, SHGC ${targetSHGC}`,
      kwhSaved: h.kwh + coolingKwh(coolBTU + solarBTU), thermsSaved: h.therms, fuel: heat.fuel,
      cost: area * 45, lifespan: 25,
    });
    if (rec.estimated_savings > 50) recommendations.push(rec);
  });

  // Lighting
  (audit.lighting_systems || []).forEach((sys) => {
    if (sys.lamp_type === 'led') return;
    const watts = Number(sys.wattage_per_fixture) || 0;
    const quantity = Number(sys.quantity) || 0;
    if (!watts || !quantity) return;
    const annualHours = lightingAnnualHours(audit, sys);
    const ledFactor = ledWattageFactor(sys.lamp_type);
    const ledWatts = watts * ledFactor;
    const kwhSaved = ((watts - ledWatts) * quantity * annualHours) / 1000;
    // Interactive effects: less cooling, a little more heating
    const coolingBonus = (kwhSaved * 3412 * (climate.CDD65 / (climate.CDD65 + climate.HDD65 + 1))) / (seer * 1000) * 0.5;
    const heatPenaltyBTU = kwhSaved * 3412 * (climate.HDD65 / (climate.CDD65 + climate.HDD65 + 1)) * 0.5;
    const hp = heatingEnergy(heatPenaltyBTU, heat);
    const rec = makeRec(ctx, {
      category: 'Lighting',
      title: `LED Retrofit - ${sys.location || 'Lighting Zone'}`,
      description: `Replace ${quantity} ${String(sys.lamp_type || '').replace(/_/g, ' ')} fixtures (${watts}W) with ${Math.round(ledWatts)}W LED`,
      specificModel: `${Math.round(ledWatts)}W LED fixtures or lamps (${quantity} units)`,
      kwhSaved: kwhSaved + coolingBonus - hp.kwh,
      thermsSaved: -hp.therms,
      cost: quantity * (sys.fixture_type === 'high_bay' ? 250 : 75),
      lifespan: 15,
    });
    // A heating penalty in therms is a cost, not a saving
    if (hp.therms > 0) {
      const penalty = hp.therms * ctx.gasRate;
      rec.estimated_savings = Math.round(rec.estimated_savings - penalty);
      Object.assign(rec, financialFields(rec.estimated_savings, rec.implementation_cost, 15, audit));
    }
    if (rec.estimated_savings > 0) recommendations.push(rec);
  });

  // HVAC equipment. Loads come from the building's actual consumption when it is known,
  // otherwise from a simple envelope estimate. Each rating is compared in its own unit.
  const systems = audit.hvac_systems || [];
  if (systems.length > 0) {
    const ed = audit.energy_data || {};
    const annualKwh = Number(ed.annual_electricity_kwh) || 0;
    const annualTherms = Number(ed.annual_gas_therms) || 0;
    const residential = audit.building_type === 'residential';
    const coolingKwhTotal = Number(ed.hvac_cooling_kwh) || annualKwh * (residential ? 0.18 : 0.15);
    const envelopeUA = netWallArea / Math.max(wallR || 11, 1) + roofArea / Math.max(roofR || 19, 1) + windowArea * 0.5 + 1.08 * ((Math.max(ach50 || 10, 1) / 20) * volume) / 60;
    const estHeatBTU = envelopeUA * climate.HDD65 * 24;
    let heatingThermsTotal = 0;
    let heatingKwhTotal = Number(ed.hvac_heating_kwh) || 0;
    if (!heat.electric) heatingThermsTotal = annualTherms > 0 ? annualTherms * 0.75 : estHeatBTU / 100000 / heat.efficiency;
    else if (!heatingKwhTotal) heatingKwhTotal = estHeatBTU / 3412 / heat.efficiency;

    const totalCapacity = systems.reduce((s, x) => s + (Number(x.capacity_btu) || 0), 0);
    const share = (sys) => (totalCapacity > 0 && Number(sys.capacity_btu) > 0 ? Number(sys.capacity_btu) / totalCapacity : 1 / systems.length);

    systems.forEach((sys) => {
      const eff = parseEfficiency(sys.efficiency_rating, sys.system_type);
      if (!eff) return;
      const capacity = Number(sys.capacity_btu) || floorArea * 30 * share(sys);
      const name = sys.system_name || String(sys.system_type || 'System').replace(/_/g, ' ');
      const isHeatingOnly = ['furnace', 'boiler', 'radiant'].includes(sys.system_type);

      if (eff.unit === 'AFUE') {
        const target = 95;
        if (eff.value >= target) return;
        const fuel = ['propane', 'oil'].includes(sys.fuel_type) ? sys.fuel_type : 'natural_gas';
        const therms = heatingThermsTotal * share(sys) * (1 - eff.value / target);
        const rec = makeRec(ctx, {
          category: 'HVAC',
          title: `High-Efficiency ${sys.system_type === 'boiler' ? 'Boiler' : 'Furnace'} - ${name}`,
          description: `Replace ${eff.value}% AFUE ${sys.system_type || 'heating'} equipment with a ${target}% AFUE condensing unit`,
          specificModel: `Condensing ${sys.system_type === 'boiler' ? 'boiler' : 'furnace'}, ${target}% AFUE`,
          thermsSaved: therms, fuel, cost: capacity * 0.04, lifespan: 20,
        });
        if (rec.estimated_savings > 100) recommendations.push(rec);
        return;
      }

      if (isHeatingOnly) return; // a cooling rating on a heating-only system can't be acted on

      const currentSeer = toSeer(eff) || (eff.unit === 'HSPF' ? null : eff.value);
      const isHeatPump = sys.system_type === 'heat_pump';
      const targetSeer = isHeatPump ? 18 : 16;
      let kwh = 0;
      if (currentSeer && currentSeer < targetSeer) kwh += coolingKwhTotal * share(sys) * (1 - currentSeer / targetSeer);
      if (isHeatPump && heat.electric && heatingKwhTotal > 0) {
        const currentHspf = eff.unit === 'HSPF' ? eff.value : 8.2;
        const targetHspf = 10;
        if (currentHspf < targetHspf) kwh += heatingKwhTotal * share(sys) * (1 - currentHspf / targetHspf);
      }
      if (kwh <= 0) return;
      const rec = makeRec(ctx, {
        category: 'HVAC',
        title: `HVAC Efficiency Upgrade - ${name}`,
        description: `Replace ${eff.value} ${eff.unit} equipment with a ${targetSeer} SEER ${isHeatPump ? 'heat pump' : 'unit'}`,
        specificModel: `${isHeatPump ? 'High-efficiency heat pump' : 'High-efficiency AC / packaged unit'} - ${targetSeer} SEER`,
        kwhSaved: kwh, cost: capacity * 0.08, lifespan: 18,
      });
      if (rec.estimated_savings > 100) recommendations.push(rec);
    });
  }

  recommendations.sort((a, b) => (b.estimated_savings || 0) - (a.estimated_savings || 0));
  return recommendations;
};
