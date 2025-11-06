
// Enhanced equipment recommendations with calculations matching comparison components
export const getEquipmentRecommendations = async (auditData) => {
  const recommendations = [];
  const electricityRate = auditData.energy_data?.electricity_cost_per_kwh || 0.12;
  const gasRate = auditData.energy_data?.gas_cost_per_therm || 1.25;
  const floorArea = auditData.floor_area || 1000;

  // LIGHTING CALCULATIONS - Exact same logic as LightingComparison component
  const lightingSystems = auditData.lighting_systems || [];
  if (lightingSystems.length > 0) {
    lightingSystems.forEach((system) => {
      if (system.lamp_type !== 'led') {
        const watts = parseFloat(system.wattage_per_fixture) || 0;
        const quantity = parseInt(system.quantity) || 0;
        const hours = parseFloat(system.hours_per_day) || 8;
        
        const currentAnnualKwh = (watts * quantity * hours * 365) / 1000;
        const newWatts = watts * 0.25; // LED uses 75% less energy (75% reduction)
        const newAnnualKwh = (newWatts * quantity * hours * 365) / 1000;
        const kwhSaved = currentAnnualKwh - newAnnualKwh;
        const annualSavings = kwhSaved * electricityRate;
        const implementationCost = quantity * 50; // $50 per fixture
        // Fixed CO2 calculation: Use proper metric tons conversion (0.000386 metric tons CO2/kWh)
        const co2Reduction = kwhSaved * 0.000386;

        if (annualSavings > 0) {
          recommendations.push({
            category: 'Lighting',
            title: `LED Retrofit - ${system.location || 'Lighting Zone'}`,
            description: `Replace ${system.lamp_type} fixtures with LED equivalents`,
            specificModel: `${Math.round(newWatts)}W LED fixtures (${quantity} units)`,
            estimated_savings: Math.round(annualSavings),
            co2_reduction_tons: Math.round(co2Reduction * 1000) / 1000, // Round to 3 decimal places
            implementation_cost: implementationCost,
            simple_payback_years: Math.round((implementationCost / annualSavings) * 10) / 10,
            npv: calculateNPV(annualSavings, implementationCost, 15, 0.05),
            irr_percent: calculateIRR(annualSavings, implementationCost, 15),
            lifespan_years: 15,
            priority: annualSavings > 300 ? 'High' : annualSavings > 150 ? 'Medium' : 'Low'
          });
        }
      }
    });
  } else if (auditData.energy_data?.annual_electricity_kwh) {
    // General lighting recommendation using same logic as comparison
    const lightingEnergyPercent = 0.20;
    const currentLightingKwh = auditData.energy_data.annual_electricity_kwh * lightingEnergyPercent;
    const ledSavingsPercent = 0.50;
    const kwhSaved = currentLightingKwh * ledSavingsPercent;
    const annualSavings = kwhSaved * electricityRate;
    const implementationCost = Math.round(floorArea * 2);
    // Fixed CO2 calculation
    const co2Reduction = kwhSaved * 0.000386;

    if (annualSavings > 100) {
      recommendations.push({
        category: 'Lighting',
        title: 'Building-Wide LED Retrofit',
        description: 'Replace all inefficient lighting with LED fixtures and controls',
        specificModel: 'LED fixtures with occupancy sensors and dimming controls',
        estimated_savings: Math.round(annualSavings),
        co2_reduction_tons: Math.round(co2Reduction * 1000) / 1000, // Round to 3 decimal places
        implementation_cost: implementationCost,
        simple_payback_years: Math.round((implementationCost / annualSavings) * 10) / 10,
        npv: calculateNPV(annualSavings, implementationCost, 15, 0.05),
        irr_percent: calculateIRR(annualSavings, implementationCost, 15),
        lifespan_years: 15,
        priority: 'High'
      });
    }
  }

  // HVAC CALCULATIONS - Exact same logic as HVACComparison component
  if (auditData.energy_data) {
    const elecCost = (auditData.energy_data.annual_electricity_kwh || 0) * electricityRate;
    const gasCost = (auditData.energy_data.annual_gas_therms || 0) * gasRate;
    const totalAnnualEnergyCost = elecCost + gasCost;
    const hvacEnergyCost = totalAnnualEnergyCost * 0.45; // HVAC accounts for 45% of total energy costs
    const recommendedHvacCost = hvacEnergyCost * 0.75; // 25% savings from new high-efficiency system
    const potentialSavings = hvacEnergyCost - recommendedHvacCost;

    // Calculate CO2 reduction using proper metric tons factors
    const electricitySavingsKwh = (potentialSavings * 0.7) / electricityRate;
    const gasSavingsTherm = (potentialSavings * 0.3) / gasRate;
    // Use correct conversion factors: 0.000386 metric tons CO2/kWh for electricity, 0.005306 metric tons CO2/therm for gas
    const electricityCO2 = electricitySavingsKwh * 0.000386;
    const gasCO2 = gasSavingsTherm * 0.005306;
    const co2Reduction = electricityCO2 + gasCO2;

    if (potentialSavings > 0) {
      const implementationCost = Math.round(floorArea * 8); // $8 per sq ft
      
      recommendations.push({
        category: 'HVAC',
        title: 'HVAC System Efficiency Upgrade',
        description: 'Install high-efficiency HVAC equipment and improve system controls',
        specificModel: 'High-efficiency equipment with smart controls',
        estimated_savings: Math.round(potentialSavings),
        co2_reduction_tons: Math.round(co2Reduction * 1000) / 1000, // Round to 3 decimal places
        implementation_cost: implementationCost,
        simple_payback_years: Math.round((implementationCost / potentialSavings) * 10) / 10,
        npv: calculateNPV(potentialSavings, implementationCost, 20, 0.05),
        irr_percent: calculateIRR(potentialSavings, implementationCost, 20),
        lifespan_years: 20,
        priority: potentialSavings > 1000 ? 'High' : 'Medium'
      });
    }
  }

  // APPLIANCE CALCULATIONS - Exact same logic as ApplianceComparison component
  const appliances = auditData.appliances_equipment || [];
  if (appliances.length > 0) {
    appliances.forEach((appliance) => {
      if (!appliance.energy_star_rated) {
        const watts = parseFloat(appliance.power_rating_watts) || 0;
        const quantity = parseInt(appliance.quantity) || 0;
        const hours = parseFloat(appliance.hours_per_day) || 4;
        
        const currentAnnualKwh = (watts * quantity * hours * 365) / 1000;
        const newAnnualKwh = currentAnnualKwh * 0.80; // 20% reduction for ENERGY STAR
        const kwhSaved = currentAnnualKwh - newAnnualKwh;
        const annualSavings = kwhSaved * electricityRate;
        const implementationCost = Math.round(watts * quantity * 2);
        // Fixed CO2 calculation
        const co2Reduction = kwhSaved * 0.000386;

        if (annualSavings > 0) {
          recommendations.push({
            category: 'Appliances',
            title: `Upgrade ${appliance.equipment_name || 'Equipment'} to ENERGY STAR`,
            description: `Replace with ENERGY STAR rated ${appliance.type}`,
            specificModel: `ENERGY STAR ${appliance.type} (${quantity} units)`,
            estimated_savings: Math.round(annualSavings),
            co2_reduction_tons: Math.round(co2Reduction * 1000) / 1000, // Round to 3 decimal places
            implementation_cost: implementationCost,
            simple_payback_years: Math.round((implementationCost / annualSavings) * 10) / 10,
            npv: calculateNPV(annualSavings, implementationCost, 12, 0.05),
            irr_percent: calculateIRR(annualSavings, implementationCost, 12),
            lifespan_years: 12,
            priority: annualSavings > 200 ? 'Medium' : 'Low'
          });
        }
      }
    });
  } else if (auditData.energy_data?.annual_electricity_kwh) {
    // General appliance recommendation using same logic as comparison
    const applianceEnergyPercent = 0.25;
    const currentApplianceKwh = auditData.energy_data.annual_electricity_kwh * applianceEnergyPercent;
    const energyStarSavingsPercent = 0.20; // Match the 20% reduction from comparison
    const kwhSaved = currentApplianceKwh * energyStarSavingsPercent;
    const annualSavings = kwhSaved * electricityRate;
    const implementationCost = Math.round(floorArea * 1.5);
    // Fixed CO2 calculation
    const co2Reduction = kwhSaved * 0.000386;

    if (annualSavings > 100) {
      recommendations.push({
        category: 'Appliances',
        title: 'ENERGY STAR Appliance Upgrade Program',
        description: 'Replace aging appliances and equipment with ENERGY STAR models',
        specificModel: 'ENERGY STAR rated office equipment, appliances, and motors',
        estimated_savings: Math.round(annualSavings),
        co2_reduction_tons: Math.round(co2Reduction * 1000) / 1000, // Round to 3 decimal places
        implementation_cost: implementationCost,
        simple_payback_years: Math.round((implementationCost / annualSavings) * 10) / 10,
        npv: calculateNPV(annualSavings, implementationCost, 12, 0.05),
        irr_percent: calculateIRR(annualSavings, implementationCost, 12),
        lifespan_years: 12,
        priority: 'Medium'
      });
    }
  }

  // Sort recommendations by annual savings (highest first)
  recommendations.sort((a, b) => (b.estimated_savings || 0) - (a.estimated_savings || 0));

  return recommendations;
};

// Helper function to parse efficiency from string
function parseEfficiencyFromString(efficiencyString) {
  if (!efficiencyString) return null;
  
  const seerMatch = efficiencyString.match(/(\d+(?:\.\d+)?)\s*SEER/i);
  if (seerMatch) return parseFloat(seerMatch[1]);
  
  const afueMatch = efficiencyString.match(/(\d+(?:\.\d+)?)\s*%?\s*AFUE/i);
  if (afueMatch) return parseFloat(afueMatch[1]);
  
  const percentMatch = efficiencyString.match(/(\d+(?:\.\d+)?)\s*%/);
  if (percentMatch) return parseFloat(percentMatch[1]);
  
  return null;
}

// Financial calculation helpers
function calculateNPV(annualSavings, initialCost, lifespan, discountRate) {
  let npv = -initialCost;
  for (let year = 1; year <= lifespan; year++) {
    npv += annualSavings / Math.pow(1 + discountRate, year);
  }
  return Math.round(npv);
}

function calculateIRR(annualSavings, initialCost, lifespan) {
  // Simplified IRR calculation - approximate
  if (annualSavings <= 0 || initialCost <= 0) return 0;
  
  const simplePayback = initialCost / annualSavings;
  if (simplePayback >= lifespan) return 0;
  
  // Rough approximation: IRR ≈ 1/payback for simple cases
  const approximateIRR = (1 / simplePayback) * 100;
  return Math.min(approximateIRR, 50); // Cap at 50%
}
