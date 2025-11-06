
import React from 'react';

// Smart validation system for audit data
export const validateAuditStep = (stepKey, data) => {
  const errors = [];
  const warnings = [];
  let completedFields = 0;
  let totalFields = 0;

  switch (stepKey) {
    case 'basic_info':
      // Required fields
      if (!data.project_name?.trim()) errors.push('Project name is required');
      else completedFields++;
      totalFields++;

      if (!data.building_name?.trim()) errors.push('Building name is required');
      else completedFields++;
      totalFields++;

      // Optional but recommended fields
      if (!data.client_name?.trim()) warnings.push('Client name recommended for professional reports');
      else completedFields++;
      totalFields++;

      if (!data.audit_date) warnings.push('Audit date helps with record keeping');
      else completedFields++;
      totalFields++;

      if (!data.building_type) warnings.push('Building type helps generate better recommendations');
      else completedFields++;
      totalFields++;

      break;

    case 'building_details':
      if (!data.floor_area || data.floor_area <= 0) {
        errors.push('Floor area is required and must be greater than 0');
      } else {
        completedFields++;
        if (data.floor_area > 1000000) warnings.push('Very large floor area - please verify');
      }
      totalFields++;

      if (!data.location?.city?.trim()) errors.push('City is required for utility rate lookup');
      else completedFields++;
      totalFields++;

      if (!data.location?.state?.trim()) warnings.push('State helps with climate zone determination');
      else completedFields++;
      totalFields++;

      if (data.year_built && (data.year_built < 1800 || data.year_built > new Date().getFullYear())) {
        errors.push('Please enter a valid construction year');
      } else if (data.year_built) {
        completedFields++;
      }
      totalFields++;

      break;

    case 'energy_data':
      const hasElectricity = data.energy_data?.annual_electricity_kwh > 0;
      const hasGas = data.energy_data?.annual_gas_therms > 0;
      
      if (!hasElectricity && !hasGas) {
        errors.push('At least electricity or gas usage data is required');
      }

      if (hasElectricity) {
        completedFields++;
        if (!data.energy_data?.electricity_cost_per_kwh) {
          warnings.push('Electricity rate needed for cost calculations');
        } else {
          completedFields++;
        }
      }
      totalFields += 2;

      if (hasGas) {
        completedFields++;
        if (!data.energy_data?.gas_cost_per_therm) {
          warnings.push('Gas rate needed for cost calculations');
        } else {
          completedFields++;
        }
      }
      totalFields += 2;

      // Check for monthly data completeness
      const monthlyData = data.energy_data?.monthly_utility_data || [];
      const completeMonths = monthlyData.filter(m => m.electricity_kwh || m.gas_therms).length;
      if (completeMonths < 6) {
        warnings.push('More monthly data will improve analysis accuracy');
      } else {
        completedFields++;
      }
      totalFields++;

      break;

    case 'hvac_systems':
      if (!data.hvac_systems?.length) {
        warnings.push('HVAC system information helps generate targeted recommendations');
      } else {
        completedFields++;
        data.hvac_systems.forEach((system, index) => {
          if (!system.system_type) {
            errors.push(`HVAC system ${index + 1}: System type is required`);
          }
          if (!system.age_years || system.age_years < 0) {
            warnings.push(`HVAC system ${index + 1}: Age helps determine replacement recommendations`);
          }
        });
      }
      totalFields++;
      break;

    case 'lighting_systems':
      if (!data.lighting_systems?.length) {
        warnings.push('Lighting system information helps identify LED upgrade opportunities');
      } else {
        completedFields++;
        data.lighting_systems.forEach((system, index) => {
          if (!system.lamp_type) {
            errors.push(`Lighting system ${index + 1}: Lamp type is required`);
          }
          if (!system.quantity || system.quantity <= 0) {
            warnings.push(`Lighting system ${index + 1}: Quantity needed for savings calculations`);
          }
        });
      }
      totalFields++;
      break;

    case 'building_envelope':
      // Building envelope is mostly optional but improves recommendations
      let envelopeScore = 0;
      if (data.building_envelope?.wall_construction?.insulation_r_value) envelopeScore++;
      if (data.building_envelope?.roof_construction?.insulation_r_value) envelopeScore++;
      if (data.windows_doors?.windows?.length > 0) envelopeScore++;
      
      if (envelopeScore > 0) completedFields++;
      totalFields++;
      
      if (envelopeScore < 2) {
        warnings.push('More envelope details will help identify insulation and window upgrade opportunities');
      }
      break;

    case 'equipment_appliances':
      if (!data.appliances_equipment?.length && !data.industrial_equipment?.length) {
        warnings.push('Equipment information helps identify efficiency upgrade opportunities');
      } else {
        completedFields++;
      }
      totalFields++;
      break;

    case 'code_compliance':
      if (data.code_compliance?.applicable_codes?.length > 0) {
        completedFields++;
      } else {
        warnings.push('Building code compliance selection helps prioritize ECMs');
      }
      totalFields++;
      break;

    case 'solar_potential':
      // Solar is optional but encouraged
      if (data.solar_potential?.system_size_kw > 0) {
        completedFields++;
      } else {
        warnings.push('Solar potential analysis can identify renewable energy opportunities');
      }
      totalFields++;
      break;

    case 'financial_assumptions':
      if (!data.financial_assumptions?.discount_rate_percent) {
        warnings.push('Discount rate needed for NPV calculations');
      } else {
        completedFields++;
      }
      totalFields++;

      if (!data.financial_assumptions?.analysis_period_years) {
        warnings.push('Analysis period helps with lifecycle cost analysis');
      } else {
        completedFields++;
      }
      totalFields++;
      break;
  }

  return {
    errors,
    warnings,
    completedFields,
    totalFields,
    completed: errors.length === 0 && completedFields > totalFields * 0.5,
    details: `${completedFields} of ${totalFields} key items completed`
  };
};

// Get completion status for all steps
export const getAuditCompletionStatus = (auditData) => {
  const steps = [
    'basic_info',
    'building_details', 
    'energy_data',
    'hvac_systems',
    'lighting_systems',
    'building_envelope',
    'equipment_appliances',
    'code_compliance',
    'solar_potential',
    'financial_assumptions'
  ];

  const status = {};
  const allErrors = {};

  steps.forEach(stepKey => {
    const validation = validateAuditStep(stepKey, auditData);
    status[stepKey] = {
      completed: validation.completed,
      completedFields: validation.completedFields,
      totalFields: validation.totalFields,
      details: validation.details
    };
    allErrors[stepKey] = validation.errors;
  });

  return { status, errors: allErrors };
};
