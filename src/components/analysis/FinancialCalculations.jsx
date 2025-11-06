import React from 'react';

// Financial calculation utilities for energy audit recommendations

/**
 * Calculate Net Present Value (NPV)
 * @param {number} initialCost - Upfront implementation cost
 * @param {number} annualSavings - Annual energy savings
 * @param {number} discountRate - Discount rate (as decimal, e.g., 0.05 for 5%)
 * @param {number} analysisYears - Number of years to analyze
 * @param {number} escalationRate - Energy price escalation rate (as decimal)
 * @returns {number} Net Present Value
 */
export const calculateNPV = (initialCost, annualSavings, discountRate, analysisYears, escalationRate = 0) => {
  if (!initialCost || !annualSavings || !discountRate || !analysisYears) return 0;
  
  let npv = -initialCost; // Start with negative initial investment
  
  for (let year = 1; year <= analysisYears; year++) {
    // Calculate savings for this year with escalation
    const yearSavings = annualSavings * Math.pow(1 + escalationRate, year - 1);
    // Discount to present value
    const presentValue = yearSavings / Math.pow(1 + discountRate, year);
    npv += presentValue;
  }
  
  return npv;
};

/**
 * Calculate Internal Rate of Return (IRR) using Newton-Raphson method
 * @param {number} initialCost - Upfront implementation cost
 * @param {number} annualSavings - Annual energy savings
 * @param {number} analysisYears - Number of years to analyze
 * @param {number} escalationRate - Energy price escalation rate (as decimal)
 * @returns {number} IRR as percentage (e.g., 15.5 for 15.5%)
 */
export const calculateIRR = (initialCost, annualSavings, analysisYears, escalationRate = 0) => {
  if (!initialCost || !annualSavings || !analysisYears) return 0;
  
  // Quick check: if payback is over analysis period, IRR is very low
  const simplePayback = initialCost / annualSavings;
  if (simplePayback > analysisYears) return 0;
  
  // Generate cash flows array
  const cashFlows = [-initialCost];
  for (let year = 1; year <= analysisYears; year++) {
    const yearSavings = annualSavings * Math.pow(1 + escalationRate, year - 1);
    cashFlows.push(yearSavings);
  }
  
  // Newton-Raphson method to find IRR
  let rate = 0.1; // Initial guess: 10%
  const maxIterations = 100;
  const tolerance = 0.0001;
  
  for (let i = 0; i < maxIterations; i++) {
    let npv = 0;
    let dnpv = 0; // Derivative of NPV
    
    for (let j = 0; j < cashFlows.length; j++) {
      const discountedCashFlow = cashFlows[j] / Math.pow(1 + rate, j);
      npv += discountedCashFlow;
      
      if (j > 0) {
        dnpv -= (j * cashFlows[j]) / Math.pow(1 + rate, j + 1);
      }
    }
    
    if (Math.abs(npv) < tolerance) {
      return rate * 100; // Convert to percentage
    }
    
    if (Math.abs(dnpv) < tolerance) {
      break; // Avoid division by zero
    }
    
    rate = rate - npv / dnpv;
    
    // Keep rate positive and reasonable
    if (rate < 0) rate = 0.01;
    if (rate > 10) rate = 1.0; // Cap at 100%
  }
  
  return rate * 100; // Convert to percentage
};

/**
 * Calculate Lifecycle Cost (LCC) - total cost of ownership
 * @param {number} initialCost - Upfront cost
 * @param {number} annualOperatingCost - Annual O&M costs
 * @param {number} discountRate - Discount rate (as decimal)
 * @param {number} analysisYears - Analysis period
 * @param {number} salvageValue - End-of-life salvage value
 * @returns {number} Present value of lifecycle costs
 */
export const calculateLifecycleCost = (initialCost, annualOperatingCost, discountRate, analysisYears, salvageValue = 0) => {
  let lcc = initialCost;
  
  // Add present value of annual operating costs
  for (let year = 1; year <= analysisYears; year++) {
    const presentValue = annualOperatingCost / Math.pow(1 + discountRate, year);
    lcc += presentValue;
  }
  
  // Subtract present value of salvage value
  if (salvageValue > 0) {
    const presentSalvage = salvageValue / Math.pow(1 + discountRate, analysisYears);
    lcc -= presentSalvage;
  }
  
  return lcc;
};

/**
 * Get financial analysis summary
 * @param {object} params - Financial parameters
 * @returns {object} Financial metrics
 */
export const getFinancialAnalysis = ({
  implementationCost,
  annualSavings,
  discountRate,
  escalationRate,
  analysisYears,
  lifespan = null
}) => {
  const discountRateDecimal = discountRate / 100;
  const escalationRateDecimal = escalationRate / 100;
  const effectiveYears = lifespan ? Math.min(lifespan, analysisYears) : analysisYears;
  
  const npv = calculateNPV(
    implementationCost,
    annualSavings,
    discountRateDecimal,
    effectiveYears,
    escalationRateDecimal
  );
  
  const irr = calculateIRR(
    implementationCost,
    annualSavings,
    effectiveYears,
    escalationRateDecimal
  );
  
  const simplePayback = implementationCost / annualSavings;
  
  // Calculate total undiscounted savings over analysis period
  let totalSavings = 0;
  for (let year = 1; year <= effectiveYears; year++) {
    totalSavings += annualSavings * Math.pow(1 + escalationRateDecimal, year - 1);
  }
  
  // Financial attractiveness assessment
  let attractiveness = 'Poor';
  if (irr > discountRate + 5 && npv > 0) {
    attractiveness = 'Excellent';
  } else if (irr > discountRate && npv > 0) {
    attractiveness = 'Good';
  } else if (npv > 0) {
    attractiveness = 'Fair';
  }
  
  return {
    npv: Math.round(npv),
    irr: Math.round(irr * 10) / 10, // Round to 1 decimal
    simplePayback: Math.round(simplePayback * 10) / 10,
    totalLifetimeSavings: Math.round(totalSavings),
    attractiveness,
    roiMultiple: Math.round((totalSavings / implementationCost) * 10) / 10
  };
};

// Equipment lifespan database for more accurate financial modeling
export const EQUIPMENT_LIFESPANS = {
  // HVAC Equipment (years)
  'central_air': 15,
  'split_system': 12,
  'packaged_unit': 15,
  'heat_pump': 16,
  'boiler': 20,
  'furnace': 18,
  'radiant': 25,
  'vrf': 15,
  'chiller': 20,
  
  // Lighting (years)
  'led': 15,
  'fluorescent_t8': 8,
  'fluorescent_t12': 6,
  'incandescent': 1,
  'cfl': 5,
  
  // Building Envelope (years)
  'insulation': 30,
  'windows': 25,
  'doors': 20,
  'weatherstripping': 5,
  
  // Controls (years)
  'occupancy_sensor': 10,
  'smart_thermostat': 8,
  'lighting_controls': 10,
  
  // Default
  'default': 15
};

/**
 * Get expected lifespan for equipment type
 * @param {string} category - Equipment category
 * @param {string} type - Specific equipment type
 * @returns {number} Expected lifespan in years
 */
export const getEquipmentLifespan = (category, type = '') => {
  const key = type.toLowerCase().replace(/\s+/g, '_');
  return EQUIPMENT_LIFESPANS[key] || EQUIPMENT_LIFESPANS['default'];
};