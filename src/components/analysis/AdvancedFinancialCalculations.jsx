/**
 * Advanced Financial Modeling for Energy Conservation Measures
 * Includes financing options, incentives, O&M costs, and tax impacts
 */

/**
 * Calculate detailed cash flows with financing, incentives, and O&M
 */
export function calculateDetailedCashFlows(ecm, auditData) {
  const financial = auditData.financial_assumptions || {};
  const analysisYears = financial.analysis_period_years || 20;
  const discountRate = (financial.discount_rate_percent || 5) / 100;
  const energyEscalation = (financial.energy_escalation_rate_percent || 2) / 100;
  const omCostPercent = (financial.om_cost_percent || 1) / 100;
  const omEscalation = (financial.om_escalation_percent || 2.5) / 100;
  
  const initialCost = ecm.implementation_cost || 0;
  const annualEnergySavings = ecm.estimated_savings || 0;
  
  // Calculate incentives
  const incentives = calculateIncentives(initialCost, ecm, financial);
  const netInitialCost = initialCost - incentives.totalIncentives;
  
  // Calculate financing costs
  const financing = calculateFinancingCosts(netInitialCost, financial);
  
  const cashFlows = [];
  let cumulativeCashFlow = -financing.downPayment;
  
  for (let year = 1; year <= analysisYears; year++) {
    // Energy savings with escalation
    const energySavings = annualEnergySavings * Math.pow(1 + energyEscalation, year - 1);
    
    // O&M costs with escalation
    const omCost = initialCost * omCostPercent * Math.pow(1 + omEscalation, year - 1);
    const replacementReserve = financial.replacement_reserve_annual || 0;
    
    // Financing payment (if applicable)
    const financingPayment = financing.annualPayment;
    
    // SREC revenue
    const srecRevenue = calculateSRECRevenue(ecm, year, financial);
    
    // Net annual cash flow
    const netCashFlow = energySavings + srecRevenue - omCost - replacementReserve - financingPayment;
    
    // Discounted cash flow
    const discountFactor = Math.pow(1 + discountRate, year);
    const discountedCashFlow = netCashFlow / discountFactor;
    
    cumulativeCashFlow += netCashFlow;
    
    cashFlows.push({
      year,
      energySavings,
      omCost,
      replacementReserve,
      financingPayment,
      srecRevenue,
      netCashFlow,
      discountedCashFlow,
      cumulativeCashFlow
    });
  }
  
  return {
    cashFlows,
    initialCost,
    netInitialCost,
    incentives,
    financing
  };
}

/**
 * Calculate all applicable incentives
 */
export function calculateIncentives(initialCost, ecm, financial) {
  const incentives = financial.incentives || {};
  let totalIncentives = 0;
  const breakdown = {};
  
  // Utility rebates
  if (incentives.utility_rebate?.enabled) {
    const rebate = incentives.utility_rebate.amount || 0;
    breakdown.utilityRebate = rebate;
    totalIncentives += rebate;
  }
  
  // Federal ITC (Investment Tax Credit)
  if (incentives.federal_itc?.enabled) {
    const itcPercent = (incentives.federal_itc.percentage || 30) / 100;
    const itc = initialCost * itcPercent;
    breakdown.federalITC = itc;
    totalIncentives += itc;
  }
  
  // State tax credits
  if (incentives.state_tax_credit?.enabled) {
    const stateCredit = incentives.state_tax_credit.amount || 0;
    breakdown.stateTaxCredit = stateCredit;
    totalIncentives += stateCredit;
  }
  
  return {
    totalIncentives,
    breakdown
  };
}

/**
 * Calculate financing costs based on financing type
 */
export function calculateFinancingCosts(netCost, financial) {
  const financingType = financial.financing_type || 'cash';
  
  if (financingType === 'cash') {
    return {
      type: 'cash',
      downPayment: netCost,
      annualPayment: 0,
      totalInterest: 0
    };
  }
  
  if (financingType === 'loan') {
    const interestRate = (financial.financing_details?.loan_interest_rate || 5) / 100;
    const loanTermYears = financial.financing_details?.loan_term_years || 10;
    const downPaymentPercent = (financial.financing_details?.down_payment_percent || 0) / 100;
    
    const downPayment = netCost * downPaymentPercent;
    const loanAmount = netCost - downPayment;
    
    // Calculate monthly payment using loan formula
    const monthlyRate = interestRate / 12;
    const numPayments = loanTermYears * 12;
    const monthlyPayment = loanAmount * (monthlyRate * Math.pow(1 + monthlyRate, numPayments)) / 
                          (Math.pow(1 + monthlyRate, numPayments) - 1);
    
    const annualPayment = monthlyPayment * 12;
    const totalPaid = annualPayment * loanTermYears;
    const totalInterest = totalPaid - loanAmount;
    
    return {
      type: 'loan',
      downPayment,
      loanAmount,
      annualPayment,
      totalInterest,
      loanTermYears
    };
  }
  
  if (financingType === 'lease') {
    const monthlyPayment = financial.financing_details?.lease_monthly_payment || 0;
    const leaseTermYears = financial.financing_details?.lease_term_years || 7;
    
    return {
      type: 'lease',
      downPayment: 0,
      annualPayment: monthlyPayment * 12,
      leaseTermYears
    };
  }
  
  if (financingType === 'ppa') {
    return {
      type: 'ppa',
      downPayment: 0,
      annualPayment: 0, // PPA has no upfront cost
      note: 'PPA costs are included in the PPA rate calculation'
    };
  }
  
  return {
    type: financingType,
    downPayment: 0,
    annualPayment: 0
  };
}

/**
 * Calculate SREC revenue for solar projects
 */
export function calculateSRECRevenue(ecm, year, financial) {
  if (ecm.category !== 'Solar' && ecm.category !== 'Renewable') return 0;
  
  const incentives = financial.incentives || {};
  if (!incentives.srec?.enabled) return 0;
  
  const srecTermYears = incentives.srec.term_years || 15;
  if (year > srecTermYears) return 0;
  
  const pricePerMWh = incentives.srec.price_per_mwh || 0;
  const annualProductionKWh = ecm.annual_production_kwh || 0;
  const annualProductionMWh = annualProductionKWh / 1000;
  
  return annualProductionMWh * pricePerMWh;
}

/**
 * Calculate Net Present Value with all financial considerations
 */
export function calculateAdvancedNPV(ecm, auditData) {
  const cashFlowData = calculateDetailedCashFlows(ecm, auditData);
  
  const npv = cashFlowData.cashFlows.reduce((sum, cf) => sum + cf.discountedCashFlow, 0) 
              - cashFlowData.financing.downPayment;
  
  return {
    npv: Math.round(npv),
    totalEnergySavings: Math.round(cashFlowData.cashFlows.reduce((sum, cf) => sum + cf.energySavings, 0)),
    totalOMCosts: Math.round(cashFlowData.cashFlows.reduce((sum, cf) => sum + cf.omCost + cf.replacementReserve, 0)),
    totalFinancingCosts: Math.round(cashFlowData.financing.totalInterest || 0),
    totalSRECRevenue: Math.round(cashFlowData.cashFlows.reduce((sum, cf) => sum + cf.srecRevenue, 0)),
    paybackPeriod: calculatePaybackPeriod(cashFlowData.cashFlows, cashFlowData.financing.downPayment)
  };
}

/**
 * Calculate Internal Rate of Return with advanced cash flows
 */
export function calculateAdvancedIRR(ecm, auditData) {
  const cashFlowData = calculateDetailedCashFlows(ecm, auditData);
  
  // Extract net cash flows
  const cashFlows = [-cashFlowData.financing.downPayment];
  cashFlowData.cashFlows.forEach(cf => {
    cashFlows.push(cf.netCashFlow);
  });
  
  // Newton-Raphson method to find IRR
  let irr = 0.1; // Initial guess
  const maxIterations = 100;
  const tolerance = 0.0001;
  
  for (let i = 0; i < maxIterations; i++) {
    let npv = 0;
    let dnpv = 0;
    
    cashFlows.forEach((cf, t) => {
      npv += cf / Math.pow(1 + irr, t);
      dnpv -= t * cf / Math.pow(1 + irr, t + 1);
    });
    
    const newIRR = irr - npv / dnpv;
    
    if (Math.abs(newIRR - irr) < tolerance) {
      return Math.round(newIRR * 1000) / 10; // Return as percentage
    }
    
    irr = newIRR;
  }
  
  return 0; // Failed to converge
}

/**
 * Calculate simple and discounted payback periods
 */
export function calculatePaybackPeriod(cashFlows, initialInvestment) {
  let cumulativeUndiscounted = -initialInvestment;
  let cumulativeDiscounted = -initialInvestment;
  let simplePayback = null;
  let discountedPayback = null;
  
  for (const cf of cashFlows) {
    cumulativeUndiscounted += cf.netCashFlow;
    cumulativeDiscounted += cf.discountedCashFlow;
    
    if (simplePayback === null && cumulativeUndiscounted >= 0) {
      simplePayback = cf.year;
    }
    
    if (discountedPayback === null && cumulativeDiscounted >= 0) {
      discountedPayback = cf.year;
    }
    
    if (simplePayback !== null && discountedPayback !== null) {
      break;
    }
  }
  
  return {
    simple: simplePayback || cashFlows.length,
    discounted: discountedPayback || cashFlows.length
  };
}

/**
 * Calculate Savings-to-Investment Ratio (SIR)
 */
export function calculateSIR(ecm, auditData) {
  const cashFlowData = calculateDetailedCashFlows(ecm, auditData);
  
  const totalSavings = cashFlowData.cashFlows.reduce((sum, cf) => sum + cf.discountedCashFlow, 0);
  const totalInvestment = cashFlowData.financing.downPayment;
  
  return totalInvestment > 0 ? Math.round((totalSavings / totalInvestment) * 100) / 100 : 0;
}

/**
 * Generate comprehensive financial summary
 */
export function generateFinancialSummary(ecm, auditData) {
  const cashFlowData = calculateDetailedCashFlows(ecm, auditData);
  const advancedMetrics = calculateAdvancedNPV(ecm, auditData);
  const irr = calculateAdvancedIRR(ecm, auditData);
  const sir = calculateSIR(ecm, auditData);
  
  return {
    initialCost: cashFlowData.initialCost,
    netInitialCost: cashFlowData.netInitialCost,
    incentives: cashFlowData.incentives,
    financing: cashFlowData.financing,
    npv: advancedMetrics.npv,
    irr: irr,
    sir: sir,
    paybackPeriod: advancedMetrics.paybackPeriod,
    totalEnergySavings: advancedMetrics.totalEnergySavings,
    totalOMCosts: advancedMetrics.totalOMCosts,
    totalFinancingCosts: advancedMetrics.totalFinancingCosts,
    totalSRECRevenue: advancedMetrics.totalSRECRevenue,
    cashFlows: cashFlowData.cashFlows,
    lifetimeSavings: advancedMetrics.totalEnergySavings - advancedMetrics.totalOMCosts - 
                     advancedMetrics.totalFinancingCosts - cashFlowData.financing.downPayment
  };
}