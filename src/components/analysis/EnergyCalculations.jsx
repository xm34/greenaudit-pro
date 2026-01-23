/**
 * Energy Calculations using EnergyPlus Heat Transfer Formulas
 * Based on ASHRAE Fundamentals and EnergyPlus Engineering Reference
 */

// Climate data - Heating/Cooling Degree Days by climate zone
const CLIMATE_DATA = {
  '1A': { HDD65: 200, CDD65: 5000, designTemp: { winter: 45, summer: 95 } },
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

/**
 * Main calculation engine using EnergyPlus methodology
 */
export const getEquipmentRecommendations = async (auditData) => {
  const recommendations = [];
  const electricityRate = auditData.energy_data?.electricity_cost_per_kwh || 0.12;
  const gasRate = auditData.energy_data?.gas_cost_per_therm || 1.25;
  const floorArea = auditData.floor_area || 1000;
  const climateZone = auditData.location?.climate_zone || 'default';
  const climate = CLIMATE_DATA[climateZone] || CLIMATE_DATA.default;

  // ENVELOPE HEAT TRANSFER CALCULATIONS
  if (auditData.building_envelope) {
    const envelope = auditData.building_envelope;
    
    // Wall heat loss/gain
    if (envelope.wall_construction?.insulation_r_value) {
      const wallArea = floorArea * 0.4; // Approximate wall area
      const currentR = envelope.wall_construction.insulation_r_value;
      const recommendedR = 20; // IECC recommendation
      
      if (currentR < recommendedR) {
        const currentHeatingLoss = calculateConductionHeatTransfer(wallArea, currentR, climate.HDD65, true);
        const currentCoolingGain = calculateConductionHeatTransfer(wallArea, currentR, climate.CDD65, false);
        
        const improvedHeatingLoss = calculateConductionHeatTransfer(wallArea, recommendedR, climate.HDD65, true);
        const improvedCoolingGain = calculateConductionHeatTransfer(wallArea, recommendedR, climate.CDD65, false);
        
        const thermsSaved = currentHeatingLoss - improvedHeatingLoss;
        const kwhSaved = currentCoolingGain - improvedCoolingGain;
        const annualSavings = (thermsSaved * gasRate) + (kwhSaved * electricityRate);
        
        const implementationCost = wallArea * 2.5; // $2.50/sqft
        // CO2 emissions: 0.417 kg/kWh electricity (US grid avg), 5.3 kg/therm gas => convert to metric tons
        // Use absolute values to ensure positive reduction
        const co2ReductionKg = (Math.abs(kwhSaved) * 0.417) + (Math.abs(thermsSaved) * 5.3);
        const co2ReductionTons = co2ReductionKg / 1000;
        
        if (annualSavings > 100) {
          // Calculate kWh equivalent from annual savings using national average rate
          const nationalAvgElecRate = 0.12; // $/kWh national average
          const estimatedKwhSaved = annualSavings / nationalAvgElecRate;
          // CO2: 0.85 lbs/kWh (US grid average) => metric tons (1 metric ton = 2204.6 lbs)
          const co2FromSavings = (estimatedKwhSaved * 0.85) / 2204.6;
          
          recommendations.push({
            category: 'Envelope',
            title: 'Wall Insulation Upgrade',
            description: `Upgrade wall insulation from R-${currentR} to R-${recommendedR}`,
            specificModel: `Spray foam or blown-in insulation to achieve R-${recommendedR}`,
            estimated_savings: Math.round(annualSavings),
            co2_reduction_tons: Math.round(co2FromSavings * 100) / 100,
            implementation_cost: Math.round(implementationCost),
            simple_payback_years: Math.round((implementationCost / annualSavings) * 10) / 10,
            npv: calculateNPV(annualSavings, implementationCost, 30, 0.05),
            irr_percent: calculateIRR(annualSavings, implementationCost, 30),
            lifespan_years: 30,
            priority: annualSavings > 500 ? 'High' : 'Medium'
          });
        }
      }
    }

    // Roof/attic heat transfer
    if (envelope.roof_construction?.insulation_r_value) {
      const roofArea = floorArea;
      const currentR = envelope.roof_construction.insulation_r_value;
      const recommendedR = 38; // IECC recommendation
      
      if (currentR < recommendedR) {
        const currentHeatingLoss = calculateConductionHeatTransfer(roofArea, currentR, climate.HDD65, true);
        const currentCoolingGain = calculateConductionHeatTransfer(roofArea, currentR, climate.CDD65, false);
        
        const improvedHeatingLoss = calculateConductionHeatTransfer(roofArea, recommendedR, climate.HDD65, true);
        const improvedCoolingGain = calculateConductionHeatTransfer(roofArea, recommendedR, climate.CDD65, false);
        
        const thermsSaved = currentHeatingLoss - improvedHeatingLoss;
        const kwhSaved = currentCoolingGain - improvedCoolingGain;
        const annualSavings = (thermsSaved * gasRate) + (kwhSaved * electricityRate);
        
        const implementationCost = roofArea * 1.8;
        const co2ReductionKg = (Math.abs(kwhSaved) * 0.417) + (Math.abs(thermsSaved) * 5.3);
        const co2ReductionTons = co2ReductionKg / 1000;
        
        if (annualSavings > 100) {
          // Calculate kWh equivalent from annual savings
          const nationalAvgElecRate = 0.12;
          const estimatedKwhSaved = annualSavings / nationalAvgElecRate;
          // CO2: 0.85 lbs/kWh => metric tons (1 metric ton = 2204.6 lbs)
          const co2FromSavings = (estimatedKwhSaved * 0.85) / 2204.6;
          
          recommendations.push({
            category: 'Envelope',
            title: 'Attic/Roof Insulation Upgrade',
            description: `Increase attic insulation from R-${currentR} to R-${recommendedR}`,
            specificModel: `Blown fiberglass or cellulose insulation`,
            estimated_savings: Math.round(annualSavings),
            co2_reduction_tons: Math.round(co2FromSavings * 100) / 100,
            implementation_cost: Math.round(implementationCost),
            simple_payback_years: Math.round((implementationCost / annualSavings) * 10) / 10,
            npv: calculateNPV(annualSavings, implementationCost, 30, 0.05),
            irr_percent: calculateIRR(annualSavings, implementationCost, 30),
            lifespan_years: 30,
            priority: 'High'
          });
        }
      }
    }

    // Air sealing - infiltration reduction
    if (envelope.air_sealing?.air_changes_per_hour) {
      const currentACH = envelope.air_sealing.air_changes_per_hour;
      const targetACH = 3.0; // Tight building target
      
      if (currentACH > targetACH) {
        const ceilingHeight = 10;
        const currentHeatingLoss = calculateInfiltrationLoss(floorArea, ceilingHeight, currentACH, climate.HDD65, true);
        const currentCoolingLoss = calculateInfiltrationLoss(floorArea, ceilingHeight, currentACH, climate.CDD65, false);
        
        const improvedHeatingLoss = calculateInfiltrationLoss(floorArea, ceilingHeight, targetACH, climate.HDD65, true);
        const improvedCoolingLoss = calculateInfiltrationLoss(floorArea, ceilingHeight, targetACH, climate.CDD65, false);
        
        const thermsSaved = currentHeatingLoss - improvedHeatingLoss;
        const kwhSaved = currentCoolingLoss - improvedCoolingLoss;
        const annualSavings = (thermsSaved * gasRate) + (kwhSaved * electricityRate);
        
        const implementationCost = floorArea * 0.5;
        const co2ReductionKg = (Math.abs(kwhSaved) * 0.417) + (Math.abs(thermsSaved) * 5.3);
        const co2ReductionTons = co2ReductionKg / 1000;
        
        if (annualSavings > 100) {
          // Calculate kWh equivalent from annual savings
          const nationalAvgElecRate = 0.12;
          const estimatedKwhSaved = annualSavings / nationalAvgElecRate;
          // CO2: 0.85 lbs/kWh => metric tons
          const co2FromSavings = (estimatedKwhSaved * 0.85) / 2204.6;
          
          recommendations.push({
            category: 'Air Sealing',
            title: 'Comprehensive Air Sealing',
            description: `Reduce air infiltration from ${currentACH.toFixed(1)} to ${targetACH} ACH50`,
            specificModel: 'Caulk, weatherstripping, foam sealant at penetrations',
            estimated_savings: Math.round(annualSavings),
            co2_reduction_tons: Math.round(co2FromSavings * 100) / 100,
            implementation_cost: Math.round(implementationCost),
            simple_payback_years: Math.round((implementationCost / annualSavings) * 10) / 10,
            npv: calculateNPV(annualSavings, implementationCost, 25, 0.05),
            irr_percent: calculateIRR(annualSavings, implementationCost, 25),
            lifespan_years: 25,
            priority: 'High'
          });
        }
      }
    }
  }

  // WINDOW RECOMMENDATIONS with proper heat transfer
  const windows = auditData.windows_doors?.windows || [];
  if (windows.length > 0) {
    windows.forEach((window) => {
      // Estimate U-factor from window type
      const uFactorMap = {
        'single_pane': 1.04,
        'double_pane': 0.48,
        'triple_pane': 0.25,
        'low_e': 0.30,
        'argon_filled': 0.28
      };
      
      const currentUFactor = uFactorMap[window.window_type] || 0.48;
      const recommendedUFactor = 0.27; // High-performance windows
      const recommendedSHGC = 0.27;
      
      if (currentUFactor > recommendedUFactor) {
        const windowArea = window.total_area_sqft || window.quantity * 15;
        const currentR = 1 / currentUFactor;
        const recommendedR = 1 / recommendedUFactor;
        
        // Conduction heat transfer
        const conductionHeatingLoss = calculateConductionHeatTransfer(windowArea, currentR, climate.HDD65, true) -
                                     calculateConductionHeatTransfer(windowArea, recommendedR, climate.HDD65, true);
        
        const conductionCoolingGain = calculateConductionHeatTransfer(windowArea, currentR, climate.CDD65, false) -
                                      calculateConductionHeatTransfer(windowArea, recommendedR, climate.CDD65, false);
        
        // Solar heat gain (reduced with low-E, low-SHGC glass)
        const solarGainReduction = calculateSolarHeatGain(windowArea, 0.30, window.orientation, climateZone) * 0.5;
        
        const thermsSaved = conductionHeatingLoss;
        const kwhSaved = conductionCoolingGain + solarGainReduction;
        const annualSavings = (thermsSaved * gasRate) + (kwhSaved * electricityRate);
        
        const implementationCost = windowArea * 45; // $45/sqft for quality windows
        const co2ReductionKg = (Math.abs(kwhSaved) * 0.417) + (Math.abs(thermsSaved) * 5.3);
        const co2ReductionTons = co2ReductionKg / 1000;
        
        if (annualSavings > 50) {
          // Calculate kWh equivalent from annual savings
          const nationalAvgElecRate = 0.12;
          const estimatedKwhSaved = annualSavings / nationalAvgElecRate;
          // CO2: 0.85 lbs/kWh => metric tons
          const co2FromSavings = (estimatedKwhSaved * 0.85) / 2204.6;
          
          recommendations.push({
            category: 'Windows',
            title: `Window Replacement - ${window.location || 'Windows'}`,
            description: `Replace ${window.window_type} windows with high-performance triple-pane`,
            specificModel: `Low-E triple-pane, U-${recommendedUFactor}, SHGC ${recommendedSHGC}`,
            estimated_savings: Math.round(annualSavings),
            co2_reduction_tons: Math.round(co2FromSavings * 100) / 100,
            implementation_cost: Math.round(implementationCost),
            simple_payback_years: Math.round((implementationCost / annualSavings) * 10) / 10,
            npv: calculateNPV(annualSavings, implementationCost, 25, 0.05),
            irr_percent: calculateIRR(annualSavings, implementationCost, 25),
            lifespan_years: 25,
            priority: annualSavings > 300 ? 'Medium' : 'Low'
          });
        }
      }
    });
  }

  // LIGHTING - Use actual wattage calculations
  const lightingSystems = auditData.lighting_systems || [];
  if (lightingSystems.length > 0) {
    lightingSystems.forEach((system) => {
      if (system.lamp_type !== 'led') {
        const watts = parseFloat(system.wattage_per_fixture) || 0;
        const quantity = parseInt(system.quantity) || 0;
        const hours = parseFloat(system.hours_per_day) || 8;
        
        const currentAnnualKwh = (watts * quantity * hours * 365) / 1000;
        const ledWatts = watts * 0.25; // LED 75% reduction
        const newAnnualKwh = (ledWatts * quantity * hours * 365) / 1000;
        const kwhSaved = currentAnnualKwh - newAnnualKwh;
        
        // Cooling benefit: lighting heat reduction
        const coolingBenefit = kwhSaved * 0.25; // 25% of lighting reduction reduces cooling
        const totalKwhSaved = kwhSaved + coolingBenefit;
        
        const annualSavings = totalKwhSaved * electricityRate;
        const implementationCost = quantity * 50;
        // CO2: 0.417 kg/kWh (US grid average)
        const co2ReductionKg = Math.abs(totalKwhSaved) * 0.417;
        const co2ReductionTons = co2ReductionKg / 1000;

        if (annualSavings > 0) {
          // For lighting, we already have kWh saved directly
          // CO2: 0.85 lbs/kWh => metric tons (1 metric ton = 2204.6 lbs)
          const co2FromSavings = (totalKwhSaved * 0.85) / 2204.6;
          
          recommendations.push({
            category: 'Lighting',
            title: `LED Retrofit - ${system.location || 'Lighting Zone'}`,
            description: `Replace ${system.lamp_type} with LED (${ledWatts.toFixed(0)}W)`,
            specificModel: `${Math.round(ledWatts)}W LED fixtures (${quantity} units)`,
            estimated_savings: Math.round(annualSavings),
            co2_reduction_tons: Math.round(co2FromSavings * 100) / 100,
            implementation_cost: implementationCost,
            simple_payback_years: Math.round((implementationCost / annualSavings) * 10) / 10,
            npv: calculateNPV(annualSavings, implementationCost, 15, 0.05),
            irr_percent: calculateIRR(annualSavings, implementationCost, 15),
            lifespan_years: 15,
            priority: annualSavings > 300 ? 'High' : 'Medium'
          });
        }
      }
    });
  }

  // HVAC - Heat pump replacement based on actual loads
  if (auditData.hvac_systems?.length > 0) {
    auditData.hvac_systems.forEach((system) => {
      const currentEfficiency = parseEfficiencyFromString(system.efficiency_rating);
      let recommendedEfficiency;
      let systemType;
      
      if (system.system_type?.includes('heat_pump')) {
        recommendedEfficiency = 18; // SEER
        systemType = 'High-efficiency heat pump';
      } else if (system.fuel_type === 'electricity') {
        recommendedEfficiency = 16; // SEER
        systemType = 'High-efficiency AC';
      } else {
        recommendedEfficiency = 95; // AFUE
        systemType = 'Condensing furnace';
      }
      
      if (currentEfficiency && currentEfficiency < recommendedEfficiency) {
        // Calculate actual HVAC load based on envelope
        const heatingLoad = calculateInfiltrationLoss(floorArea, 10, 0.5, climate.HDD65, true);
        const coolingLoad = calculateInfiltrationLoss(floorArea, 10, 0.5, climate.CDD65, false);
        
        // Efficiency improvement
        const efficiencyRatio = currentEfficiency / recommendedEfficiency;
        const thermsSaved = heatingLoad * (1 - efficiencyRatio);
        const kwhSaved = coolingLoad * (1 - efficiencyRatio);
        
        const annualSavings = (thermsSaved * gasRate) + (kwhSaved * electricityRate);
        const implementationCost = (system.capacity_btu || floorArea * 30) * 0.05;
        // CO2: 0.417 kg/kWh electricity, 5.3 kg/therm natural gas
        const co2ReductionKg = (Math.abs(kwhSaved) * 0.417) + (Math.abs(thermsSaved) * 5.3);
        const co2ReductionTons = co2ReductionKg / 1000;
        
        if (annualSavings > 100) {
          // Calculate kWh equivalent from annual savings
          const nationalAvgElecRate = 0.12;
          const estimatedKwhSaved = annualSavings / nationalAvgElecRate;
          // CO2: 0.85 lbs/kWh => metric tons
          const co2FromSavings = (estimatedKwhSaved * 0.85) / 2204.6;
          
          recommendations.push({
            category: 'HVAC',
            title: `HVAC Efficiency Upgrade - ${system.system_name || 'System'}`,
            description: `Replace with ${systemType}`,
            specificModel: `${systemType} - ${recommendedEfficiency}${system.fuel_type === 'electricity' ? ' SEER' : ' AFUE'}`,
            estimated_savings: Math.round(annualSavings),
            co2_reduction_tons: Math.round(co2FromSavings * 100) / 100,
            implementation_cost: Math.round(implementationCost),
            simple_payback_years: Math.round((implementationCost / annualSavings) * 10) / 10,
            npv: calculateNPV(annualSavings, implementationCost, 20, 0.05),
            irr_percent: calculateIRR(annualSavings, implementationCost, 20),
            lifespan_years: 20,
            priority: 'High'
          });
        }
      }
    });
  }

  // Sort by savings
  recommendations.sort((a, b) => (b.estimated_savings || 0) - (a.estimated_savings || 0));
  return recommendations;
};

function parseEfficiencyFromString(efficiencyString) {
  if (!efficiencyString) return null;
  const match = efficiencyString.match(/(\d+(?:\.\d+)?)/);
  return match ? parseFloat(match[1]) : null;
}

function calculateNPV(annualSavings, initialCost, lifespan, discountRate) {
  let npv = -initialCost;
  for (let year = 1; year <= lifespan; year++) {
    npv += annualSavings / Math.pow(1 + discountRate, year);
  }
  return Math.round(npv);
}

function calculateIRR(annualSavings, initialCost, lifespan) {
  if (annualSavings <= 0 || initialCost <= 0) return 0;
  const simplePayback = initialCost / annualSavings;
  if (simplePayback >= lifespan) return 0;
  const approximateIRR = (1 / simplePayback) * 100;
  return Math.min(approximateIRR, 50);
}