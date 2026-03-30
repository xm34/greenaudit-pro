import { createClientFromRequest } from 'npm:@base44/sdk@0.7.1';

/*
Building Code Compliance Analysis
References:
- IECC 2021: International Energy Conservation Code 2021
- ASHRAE 90.1-2019: Energy Standard for Buildings Except Low-Rise Residential Buildings
- EPA ENERGY STAR requirements
- DOE Building Energy Codes Program

This function analyzes audit data against specified building codes and identifies compliance gaps.
*/

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { audit_id } = body || {};

    if (!audit_id) {
      return Response.json({ error: 'audit_id is required' }, { status: 400 });
    }

    // Load audit
    const audits = await base44.entities.EnergyAudit.list();
    const audit = audits.find((a) => a.id === audit_id);
    if (!audit) {
      return Response.json({ error: 'Audit not found' }, { status: 404 });
    }

    const codes = audit.code_compliance?.applicable_codes || [];
    if (codes.length === 0) {
      return Response.json({
        error: 'No building codes specified for this audit'
      }, { status: 400 });
    }

    // Analyze compliance for each code
    const complianceItems = [];
    
    for (const code of codes) {
      const codeResults = analyzeAgainstCode(code, audit);
      complianceItems.push(...codeResults);
    }

    // Calculate summary
    const summary = {
      total_items: complianceItems.length,
      compliant_items: complianceItems.filter(item => item.status === 'compliant').length,
      non_compliant_items: complianceItems.filter(item => item.status === 'non_compliant').length,
      marginal_items: complianceItems.filter(item => item.status === 'marginal').length,
      critical_issues: complianceItems.filter(item => item.priority === 'critical').length
    };

    const overallCompliance = summary.non_compliant_items === 0 ? 'compliant' : 'non_compliant';

    const results = {
      overall_compliance: overallCompliance,
      last_analysis_date: new Date().toISOString(),
      compliance_items: complianceItems,
      summary
    };

    // Update audit with compliance results
    await base44.entities.EnergyAudit.update(audit_id, {
      code_compliance: {
        ...audit.code_compliance,
        analysis_results: results
      }
    });

    return Response.json({
      success: true,
      results
    });
  } catch (error) {
    console.error('Error in analyzeCodeCompliance:', error);
    return Response.json(
      { error: 'Failed to analyze code compliance', details: error.message },
      { status: 500 }
    );
  }
});

function analyzeAgainstCode(code, audit) {
  const items = [];
  const codeName = code.code_name;

  // Get climate zone for proper requirements
  const climateZone = audit.location?.climate_zone || '4A';
  
  // Analyze Envelope Requirements
  items.push(...analyzeEnvelopeCompliance(codeName, climateZone, audit));
  
  // Analyze HVAC Requirements
  items.push(...analyzeHVACCompliance(codeName, audit));
  
  // Analyze Lighting Requirements
  items.push(...analyzeLightingCompliance(codeName, audit));
  
  // Analyze Window Requirements
  items.push(...analyzeWindowCompliance(codeName, climateZone, audit));
  
  return items;
}

function analyzeEnvelopeCompliance(codeName, climateZone, audit) {
  const items = [];
  const envelope = audit.building_envelope || {};
  
  // Wall Insulation Requirements
  const wallRequirements = getWallRValueRequirement(codeName, climateZone, audit.building_type);
  const actualWallR = parseFloat(envelope.wall_construction?.insulation_r_value) || 0;
  
  items.push({
    category: 'Building Envelope',
    requirement: 'Wall Insulation R-Value',
    code_value: `R-${wallRequirements.min} minimum`,
    actual_value: actualWallR > 0 ? `R-${actualWallR}` : 'Not specified',
    status: actualWallR >= wallRequirements.min ? 'compliant' : 
            actualWallR >= wallRequirements.min * 0.9 ? 'marginal' : 'non_compliant',
    gap_percentage: actualWallR > 0 ? Math.round(((wallRequirements.min - actualWallR) / wallRequirements.min) * 100) : 100,
    suggested_ecms: actualWallR < wallRequirements.min ? [
      `Add wall insulation to meet R-${wallRequirements.min} requirement`,
      'Consider spray foam or rigid board insulation upgrade'
    ] : [],
    priority: actualWallR < wallRequirements.min * 0.75 ? 'critical' : 
              actualWallR < wallRequirements.min ? 'high' : 'low'
  });

  // Roof Insulation Requirements
  const roofRequirements = getRoofRValueRequirement(codeName, climateZone, audit.building_type);
  const actualRoofR = parseFloat(envelope.roof_construction?.insulation_r_value) || 0;
  
  items.push({
    category: 'Building Envelope',
    requirement: 'Roof/Ceiling Insulation R-Value',
    code_value: `R-${roofRequirements.min} minimum`,
    actual_value: actualRoofR > 0 ? `R-${actualRoofR}` : 'Not specified',
    status: actualRoofR >= roofRequirements.min ? 'compliant' : 
            actualRoofR >= roofRequirements.min * 0.9 ? 'marginal' : 'non_compliant',
    gap_percentage: actualRoofR > 0 ? Math.round(((roofRequirements.min - actualRoofR) / roofRequirements.min) * 100) : 100,
    suggested_ecms: actualRoofR < roofRequirements.min ? [
      `Add roof insulation to meet R-${roofRequirements.min} requirement`,
      'Consider blown-in cellulose or spray foam for attic/roof deck'
    ] : [],
    priority: actualRoofR < roofRequirements.min * 0.75 ? 'critical' : 
              actualRoofR < roofRequirements.min ? 'high' : 'low'
  });

  // Air Sealing Requirements
  const achRequirement = getAirSealingRequirement(codeName, audit.building_type);
  const actualACH = parseFloat(envelope.air_sealing?.air_changes_per_hour) || 999;
  
  if (actualACH < 999) {
    items.push({
      category: 'Building Envelope',
      requirement: 'Air Leakage Rate',
      code_value: `${achRequirement.max} ACH50 maximum`,
      actual_value: `${actualACH} ACH50`,
      status: actualACH <= achRequirement.max ? 'compliant' : 
              actualACH <= achRequirement.max * 1.1 ? 'marginal' : 'non_compliant',
      gap_percentage: actualACH > achRequirement.max ? Math.round(((actualACH - achRequirement.max) / achRequirement.max) * 100) : 0,
      suggested_ecms: actualACH > achRequirement.max ? [
        'Comprehensive air sealing: caulk and weatherstrip all penetrations',
        'Seal ductwork with mastic or approved tape',
        'Install door sweeps and weatherstripping on all exterior doors'
      ] : [],
      priority: actualACH > achRequirement.max * 1.5 ? 'critical' : 
                actualACH > achRequirement.max ? 'high' : 'low'
    });
  }

  return items;
}

function analyzeHVACCompliance(codeName, audit) {
  const items = [];
  const hvacSystems = audit.hvac_systems || [];
  
  if (hvacSystems.length === 0) {
    items.push({
      category: 'HVAC Systems',
      requirement: 'HVAC Equipment Efficiency',
      code_value: 'Code-compliant equipment required',
      actual_value: 'No HVAC systems documented',
      status: 'not_applicable',
      gap_percentage: 0,
      suggested_ecms: [],
      priority: 'medium'
    });
    return items;
  }

  for (const system of hvacSystems) {
    const efficiencyReq = getHVACEfficiencyRequirement(codeName, system.system_type, system.capacity_btu);
    
    items.push({
      category: 'HVAC Systems',
      requirement: `${system.system_name || system.system_type} - Minimum Efficiency`,
      code_value: efficiencyReq.description,
      actual_value: system.efficiency_rating || 'Not specified',
      status: evaluateHVACEfficiency(system, efficiencyReq),
      gap_percentage: 0,
      suggested_ecms: evaluateHVACEfficiency(system, efficiencyReq) === 'non_compliant' ? [
        `Replace with high-efficiency ${system.system_type} meeting ${efficiencyReq.description}`,
        'Consider ENERGY STAR certified equipment for better-than-code performance',
        system.system_type === 'packaged_unit' || system.system_type === 'split_system' ? 
          'Install programmable thermostat or building automation system' : ''
      ].filter(Boolean) : [],
      priority: evaluateHVACEfficiency(system, efficiencyReq) === 'non_compliant' && 
                (system.age_years || 0) > 15 ? 'critical' : 'high'
    });
  }

  // HVAC Controls requirement
  const controlReq = getHVACControlRequirement(codeName, audit.building_type);
  items.push({
    category: 'HVAC Controls',
    requirement: 'HVAC Control Systems',
    code_value: controlReq.description,
    actual_value: hvacSystems[0]?.controls_type || 'Not specified',
    status: evaluateHVACControls(hvacSystems[0]?.controls_type, controlReq) ? 'compliant' : 'non_compliant',
    gap_percentage: 0,
    suggested_ecms: !evaluateHVACControls(hvacSystems[0]?.controls_type, controlReq) ? [
      'Install programmable thermostats in all zones',
      'Consider building automation system (BAS) for commercial buildings',
      'Add economizer controls for mechanical cooling systems'
    ] : [],
    priority: 'medium'
  });

  return items;
}

function analyzeLightingCompliance(codeName, audit) {
  const items = [];
  const lightingSystems = audit.lighting_systems || [];
  
  // Calculate Lighting Power Density (LPD)
  const floorArea = parseFloat(audit.floor_area) || 1;
  const totalWatts = lightingSystems.reduce((sum, sys) => {
    return sum + ((parseFloat(sys.wattage_per_fixture) || 0) * (parseInt(sys.quantity) || 0));
  }, 0);
  
  const actualLPD = totalWatts / floorArea;
  const allowedLPD = getAllowedLPD(codeName, audit.building_type);
  
  items.push({
    category: 'Lighting',
    requirement: 'Lighting Power Density (LPD)',
    code_value: `${allowedLPD} W/ft² maximum`,
    actual_value: actualLPD > 0 ? `${actualLPD.toFixed(2)} W/ft²` : 'Not specified',
    status: actualLPD <= allowedLPD ? 'compliant' : 
            actualLPD <= allowedLPD * 1.1 ? 'marginal' : 'non_compliant',
    gap_percentage: actualLPD > allowedLPD ? Math.round(((actualLPD - allowedLPD) / allowedLPD) * 100) : 0,
    suggested_ecms: actualLPD > allowedLPD ? [
      'LED retrofit: Replace all non-LED fixtures with high-efficacy LED',
      'Reduce fixture count or wattage to meet LPD requirements',
      `Target total building wattage: ${Math.round(allowedLPD * floorArea)} W or less`
    ] : [],
    priority: actualLPD > allowedLPD * 1.25 ? 'critical' : 
              actualLPD > allowedLPD ? 'high' : 'low'
  });

  // Lighting Controls requirement
  const controlReq = getLightingControlRequirement(codeName, audit.building_type);
  const hasControls = lightingSystems.some(sys => 
    sys.control_type && sys.control_type !== 'none' && sys.control_type !== 'manual_switch'
  );
  
  items.push({
    category: 'Lighting Controls',
    requirement: 'Automatic Lighting Controls',
    code_value: controlReq.description,
    actual_value: hasControls ? 'Some controls present' : 'Manual switching only',
    status: hasControls ? 'marginal' : 'non_compliant',
    gap_percentage: hasControls ? 0 : 100,
    suggested_ecms: !hasControls ? [
      'Install occupancy sensors in private offices, restrooms, storage areas',
      'Install daylight sensors in perimeter zones with windows',
      'Add time-based scheduling for common areas',
      'Consider centralized lighting control system'
    ] : [
      'Verify all required zones have automatic shutoff controls',
      'Ensure daylight harvesting in applicable areas'
    ],
    priority: 'high'
  });

  return items;
}

function analyzeWindowCompliance(codeName, climateZone, audit) {
  const items = [];
  const windows = audit.windows_doors?.windows || [];
  
  if (windows.length === 0) {
    return items;
  }

  const uFactorReq = getWindowUFactorRequirement(codeName, climateZone);
  const shgcReq = getWindowSHGCRequirement(codeName, climateZone);
  
  // Estimate U-factor based on window type
  for (const window of windows) {
    const estimatedUFactor = estimateWindowUFactor(window.window_type);
    const estimatedSHGC = estimateWindowSHGC(window.window_type);
    
    items.push({
      category: 'Windows',
      requirement: `${window.location || 'Window'} - U-Factor`,
      code_value: `U-${uFactorReq} maximum`,
      actual_value: `${window.window_type} (estimated U-${estimatedUFactor})`,
      status: estimatedUFactor <= uFactorReq ? 'compliant' : 
              estimatedUFactor <= uFactorReq * 1.1 ? 'marginal' : 'non_compliant',
      gap_percentage: estimatedUFactor > uFactorReq ? Math.round(((estimatedUFactor - uFactorReq) / uFactorReq) * 100) : 0,
      suggested_ecms: estimatedUFactor > uFactorReq ? [
        `Replace with high-performance windows: U-${uFactorReq} or better`,
        'Consider double-pane low-e windows with argon fill',
        'Add storm windows as interim measure'
      ] : [],
      priority: estimatedUFactor > uFactorReq * 1.5 ? 'high' : 'medium'
    });
  }

  return items;
}

// Code requirement lookup functions
function getWallRValueRequirement(codeName, climateZone, buildingType) {
  const requirements = {
    'IECC_2021': { '3': 13, '4': 13, '5': 20, '6': 20, '7': 21 },
    'IECC_2018': { '3': 13, '4': 13, '5': 20, '6': 20, '7': 21 },
    'ASHRAE_90.1_2019': { '3': 13, '4': 13, '5': 13, '6': 19, '7': 19 }
  };
  
  const baseCode = codeName.split('_')[0] + '_' + codeName.split('_')[1];
  const zoneNum = climateZone.charAt(0);
  const minR = requirements[baseCode]?.[zoneNum] || 13;
  
  return { min: minR, description: `R-${minR} minimum` };
}

function getRoofRValueRequirement(codeName, climateZone, buildingType) {
  const requirements = {
    'IECC_2021': { '3': 30, '4': 38, '5': 38, '6': 49, '7': 49 },
    'IECC_2018': { '3': 30, '4': 38, '5': 38, '6': 49, '7': 49 },
    'ASHRAE_90.1_2019': { '3': 25, '4': 30, '5': 30, '6': 35, '7': 35 }
  };
  
  const baseCode = codeName.split('_')[0] + '_' + codeName.split('_')[1];
  const zoneNum = climateZone.charAt(0);
  const minR = requirements[baseCode]?.[zoneNum] || 30;
  
  return { min: minR, description: `R-${minR} minimum` };
}

function getAirSealingRequirement(codeName, buildingType) {
  const isResidential = buildingType === 'residential';
  return {
    max: isResidential ? 3.0 : 5.0,
    description: `${isResidential ? 3.0 : 5.0} ACH50 maximum`
  };
}

function getHVACEfficiencyRequirement(codeName, systemType, capacityBtu) {
  const requirements = {
    'heat_pump': 'HSPF 8.8, SEER 15 minimum',
    'central_air': 'SEER 14 minimum',
    'split_system': 'SEER 14 minimum',
    'packaged_unit': 'SEER 14, EER 11 minimum',
    'furnace': 'AFUE 80% minimum (90% for northern climates)',
    'boiler': 'AFUE 82% minimum'
  };
  
  return {
    description: requirements[systemType] || 'Code-compliant efficiency required',
    values: requirements[systemType] || null
  };
}

function getHVACControlRequirement(codeName, buildingType) {
  return {
    description: 'Programmable thermostats or automatic controls required',
    required: true
  };
}

function getAllowedLPD(codeName, buildingType) {
  const lpds = {
    'commercial': 0.90,
    'office': 0.90,
    'retail': 1.40,
    'warehouse': 0.60,
    'industrial': 1.20,
    'institutional': 0.97,
    'school': 0.97,
    'residential': 0.70
  };
  
  return lpds[buildingType] || 1.0;
}

function getLightingControlRequirement(codeName, buildingType) {
  return {
    description: 'Occupancy sensors, daylight sensors, and automatic shutoff required',
    required: true
  };
}

function getWindowUFactorRequirement(codeName, climateZone) {
  const zoneNum = parseInt(climateZone.charAt(0));
  if (zoneNum <= 3) return 0.50;
  if (zoneNum <= 5) return 0.40;
  return 0.32;
}

function getWindowSHGCRequirement(codeName, climateZone) {
  const zoneNum = parseInt(climateZone.charAt(0));
  if (zoneNum <= 3) return 0.25;
  return 0.40;
}

// Helper functions
function evaluateHVACEfficiency(system, requirement) {
  const age = system.age_years || 0;
  const efficiency = system.efficiency_rating?.toLowerCase() || '';
  
  if (age > 15) return 'non_compliant';
  if (age > 10) return 'marginal';
  
  if (efficiency.includes('seer') || efficiency.includes('afue') || 
      efficiency.includes('hspf') || efficiency.includes('eer')) {
    const match = efficiency.match(/(\d+\.?\d*)/);
    if (match) {
      const value = parseFloat(match[1]);
      if (value >= 14 || value >= 80) return 'compliant';
      if (value >= 13 || value >= 75) return 'marginal';
    }
  }
  
  return age <= 5 ? 'marginal' : 'non_compliant';
}

function evaluateHVACControls(controlType, requirement) {
  if (!controlType) return false;
  const automated = ['programmable', 'automatic', 'bas', 'ddc', 'smart'].some(
    term => controlType.toLowerCase().includes(term)
  );
  return automated;
}

function estimateWindowUFactor(windowType) {
  const uFactors = {
    'single_pane': 0.90,
    'double_pane': 0.50,
    'triple_pane': 0.30,
    'low_e': 0.35,
    'argon_filled': 0.30
  };
  return uFactors[windowType] || 0.60;
}

function estimateWindowSHGC(windowType) {
  const shgcs = {
    'single_pane': 0.75,
    'double_pane': 0.60,
    'triple_pane': 0.50,
    'low_e': 0.40,
    'argon_filled': 0.45
  };
  return shgcs[windowType] || 0.65;
}