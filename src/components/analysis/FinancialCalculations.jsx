import { npv as financeNpv, irr as financeIrr } from '@/lib/finance';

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
  if (!annualSavings || !analysisYears) return initialCost ? -initialCost : 0;
  // A 0% discount rate is valid: NPV is then just undiscounted savings minus cost
  return financeNpv(annualSavings, initialCost || 0, analysisYears, discountRate || 0, escalationRate || 0);
};

/**
 * Calculate Internal Rate of Return (IRR) by bisection
 * @returns {number|null} IRR as percentage (e.g., 15.5 for 15.5%), or null when the measure never pays back
 */
export const calculateIRR = (initialCost, annualSavings, analysisYears, escalationRate = 0) => {
  return financeIrr(annualSavings, initialCost, analysisYears, escalationRate || 0);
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
  
  const simplePayback = annualSavings > 0 ? implementationCost / annualSavings : null;
  
  // Calculate total undiscounted savings over analysis period
  let totalSavings = 0;
  for (let year = 1; year <= effectiveYears; year++) {
    totalSavings += annualSavings * Math.pow(1 + escalationRateDecimal, year - 1);
  }
  
  // Financial attractiveness assessment
  let attractiveness = 'Poor';
  if (irr !== null && irr > discountRate + 5 && npv > 0) {
    attractiveness = 'Excellent';
  } else if (irr !== null && irr > discountRate && npv > 0) {
    attractiveness = 'Good';
  } else if (npv > 0) {
    attractiveness = 'Fair';
  }
  
  return {
    npv: Math.round(npv),
    irr: irr === null ? null : Math.round(irr * 10) / 10,
    simplePayback: simplePayback === null ? null : Math.round(simplePayback * 10) / 10,
    totalLifetimeSavings: Math.round(totalSavings),
    attractiveness,
    roiMultiple: implementationCost > 0 ? Math.round((totalSavings / implementationCost) * 10) / 10 : null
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