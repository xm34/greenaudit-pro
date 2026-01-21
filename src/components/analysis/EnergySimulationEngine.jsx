// Pure frontend EnergyPlus-style simulation engine
// No backend dependencies - runs entirely in browser

const BTU_PER_KWH = 3412.14;
const BTU_PER_THERM = 100000;

// Parse EPW weather file
async function parseEPW(weatherDataSource) {
  let epwText;
  
  if (weatherDataSource.startsWith('http')) {
    // Fetch from URL
    const response = await fetch(weatherDataSource);
    if (!response.ok) throw new Error(`Failed to fetch weather file: ${response.statusText}`);
    epwText = await response.text();
  } else {
    // Use provided text directly
    epwText = weatherDataSource;
  }

  const lines = epwText.split('\n');
  const locationLine = lines[0];
  const locationParts = locationLine.split(',');
  const location = {
    city: locationParts[1]?.trim() || 'Unknown',
    state: locationParts[2]?.trim() || '',
    country: locationParts[3]?.trim() || '',
    latitude: parseFloat(locationParts[6]) || 0,
    longitude: parseFloat(locationParts[7]) || 0
  };

  const hourlyData = [];
  for (let i = 8; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const parts = line.split(',');
    if (parts.length < 30) continue;

    hourlyData.push({
      month: parseInt(parts[1]) || 1,
      day: parseInt(parts[2]) || 1,
      hour: parseInt(parts[3]) || 1,
      dryBulbTemp: parseFloat(parts[6]) || 0,
      dewPointTemp: parseFloat(parts[7]) || 0,
      relativeHumidity: parseFloat(parts[8]) || 50,
      windSpeed: parseFloat(parts[21]) || 0,
      directNormalRadiation: parseFloat(parts[14]) || 0,
      diffuseHorizontalRadiation: parseFloat(parts[15]) || 0
    });
  }

  return { location, hourlyData };
}

// Calculate building parameters
function calculateBuildingParams(audit) {
  const floorArea = audit.floor_area || 5000;
  const volume = floorArea * 10; // Assume 10ft ceiling
  
  // Calculate envelope R-values
  const wallR = audit.building_envelope?.wall_construction?.insulation_r_value || 11;
  const roofR = audit.building_envelope?.roof_construction?.insulation_r_value || 19;
  const windowU = 0.5; // Default U-factor for double pane
  
  // Calculate window area (assume 20% of wall area if not specified)
  let windowArea = 0;
  if (audit.windows_doors?.windows?.length > 0) {
    windowArea = audit.windows_doors.windows.reduce((sum, w) => sum + (w.total_area_sqft || 0), 0);
  } else {
    windowArea = floorArea * 0.2; // Default 20% window-to-wall ratio
  }
  
  // Calculate wall area (perimeter * height - windows)
  const perimeter = 4 * Math.sqrt(floorArea);
  const wallHeight = 10;
  const wallArea = perimeter * wallHeight - windowArea;
  const roofArea = floorArea;
  
  // Infiltration
  const ach50 = audit.building_envelope?.air_sealing?.air_changes_per_hour || 15;
  const ach_natural = ach50 / 20; // Rough conversion
  
  return {
    floorArea,
    volume,
    wallR,
    roofR,
    windowU,
    windowArea,
    wallArea,
    roofArea,
    ach_natural,
    perimeter
  };
}

// Calculate internal gains
function calculateInternalGains(audit, buildingParams) {
  const floorArea = buildingParams.floorArea;
  
  // Lighting load
  let lightingWatts = 0;
  if (audit.lighting_systems?.length > 0) {
    lightingWatts = audit.lighting_systems.reduce((sum, sys) => {
      return sum + (sys.wattage_per_fixture || 0) * (sys.quantity || 0);
    }, 0);
  } else {
    lightingWatts = floorArea * 1.5; // Default 1.5 W/sqft
  }
  
  // Equipment load
  let equipmentWatts = 0;
  if (audit.appliances_equipment?.length > 0) {
    equipmentWatts = audit.appliances_equipment.reduce((sum, eq) => {
      return sum + (eq.power_rating_watts || 0) * (eq.quantity || 1);
    }, 0);
  } else {
    equipmentWatts = floorArea * 1.0; // Default 1.0 W/sqft
  }
  
  // People load
  const occupantCount = audit.occupancy_hours?.people_count || Math.floor(floorArea / 200);
  const peopleWatts = occupantCount * 250; // 250W per person (sensible + latent)
  
  return {
    lightingWatts,
    equipmentWatts,
    peopleWatts,
    totalWatts: lightingWatts + equipmentWatts + peopleWatts
  };
}

// Main simulation function
export async function runSimulation(audit, weatherDataSource) {
  const errors = [];
  const warnings = [];
  
  try {
    // Validate audit data
    if (!audit) {
      throw new Error('No audit data provided. Please select a valid energy audit project.');
    }
    
    if (!audit.floor_area || audit.floor_area <= 0) {
      errors.push('Building floor area is required. Please add floor area in the audit details.');
    }
    
    // Parse weather data
    if (!weatherDataSource) {
      throw new Error('No weather data source provided. Please enter an EPW file URL or upload a weather file.');
    }
    
    const { location, hourlyData } = await parseEPW(weatherDataSource);
    
    if (hourlyData.length === 0) {
      throw new Error('No hourly weather data found in EPW file. The weather file may be corrupted or in an invalid format.');
    }
    
    if (hourlyData.length < 8760) {
      warnings.push(`Weather file contains only ${hourlyData.length} hours of data (expected 8760 for full year analysis)`);
    }
    
    // Return early if critical errors found
    if (errors.length > 0) {
      return {
        success: false,
        error: 'Audit data validation failed',
        details: errors,
        suggestions: [
          'Review the audit data in the "Edit Audit" section',
          'Ensure building floor area is specified',
          'Verify all required building information is complete'
        ]
      };
    }
    
    // Calculate building parameters
    const building = calculateBuildingParams(audit);
    const internalGains = calculateInternalGains(audit, building);
    
    // Add warnings for missing data
    if (!audit.building_envelope?.wall_construction?.insulation_r_value) {
      warnings.push('Wall insulation R-value not specified - using default value of R-11');
    }
    if (!audit.building_envelope?.roof_construction?.insulation_r_value) {
      warnings.push('Roof insulation R-value not specified - using default value of R-19');
    }
    if (!audit.lighting_systems || audit.lighting_systems.length === 0) {
      warnings.push('No lighting systems specified - using default 1.5 W/sqft');
    }
    
    // Setpoints
    const heatingSetpoint = 70; // °F
    const coolingSetpoint = 75; // °F
    
    // HVAC efficiency
    const heatingEff = 0.8; // Gas furnace
    const coolingCOP = 3.0; // AC COP
    
    // Initialize accumulators
    let annualHeatingLoad = 0;
    let annualCoolingLoad = 0;
    let annualHeatingElec = 0;
    let annualHeatingGas = 0;
    let annualCoolingElec = 0;
    let annualLightingElec = 0;
    let annualEquipmentElec = 0;
    let annualFansElec = 0;
    
    const monthlyData = Array(12).fill(0).map(() => ({
      heatingLoad: 0,
      coolingLoad: 0,
      electricity: 0,
      gas: 0
    }));
    
    let peakCoolingLoad = 0;
    let peakHeatingLoad = 0;
    let peakCoolingHour = null;
    let peakHeatingHour = null;
    
    const hourlyAnalysis = [];
    
    // Simulate each hour
    for (let h = 0; h < hourlyData.length; h++) {
      const hour = hourlyData[h];
      const outdoorTemp = hour.dryBulbTemp * 9/5 + 32; // Convert C to F
      const monthIndex = hour.month - 1;
      
      // Conduction losses
      const wallLoss = (building.wallArea / building.wallR) * (outdoorTemp - 70);
      const roofLoss = (building.roofArea / building.roofR) * (outdoorTemp - 70);
      const windowLoss = (building.windowArea * building.windowU) * (outdoorTemp - 70);
      const conductionLoss = wallLoss + roofLoss + windowLoss;
      
      // Infiltration losses
      const infiltrationLoss = 1.08 * (building.volume * building.ach_natural) * (outdoorTemp - 70);
      
      // Solar gains through windows (simplified)
      const solarGain = building.windowArea * (hour.directNormalRadiation + hour.diffuseHorizontalRadiation) * 0.6 * 3.412; // Convert W to BTU/hr
      
      // Internal gains
      const internalGainBtu = internalGains.totalWatts * 3.412;
      
      // Net heat balance
      const netHeat = conductionLoss + infiltrationLoss + internalGainBtu + solarGain;
      
      let heatingLoad = 0;
      let coolingLoad = 0;
      
      if (netHeat < 0) {
        // Need heating
        heatingLoad = Math.abs(netHeat);
        annualHeatingLoad += heatingLoad;
        monthlyData[monthIndex].heatingLoad += heatingLoad;
        
        if (heatingLoad > peakHeatingLoad) {
          peakHeatingLoad = heatingLoad;
          peakHeatingHour = { ...hour, temp: outdoorTemp, load: heatingLoad };
        }
      } else if (outdoorTemp > coolingSetpoint) {
        // Need cooling
        coolingLoad = netHeat;
        annualCoolingLoad += coolingLoad;
        monthlyData[monthIndex].coolingLoad += coolingLoad;
        
        if (coolingLoad > peakCoolingLoad) {
          peakCoolingLoad = coolingLoad;
          peakCoolingHour = { ...hour, temp: outdoorTemp, load: coolingLoad };
        }
      }
      
      // Convert loads to energy
      const heatingEnergyBtu = heatingLoad / heatingEff;
      const coolingEnergyBtu = coolingLoad / coolingCOP;
      
      // Gas heating (therms)
      const gasUsage = heatingEnergyBtu / BTU_PER_THERM;
      annualHeatingGas += gasUsage;
      monthlyData[monthIndex].gas += gasUsage;
      
      // Electric cooling (kWh)
      const coolingElec = coolingEnergyBtu / BTU_PER_KWH;
      annualCoolingElec += coolingElec;
      monthlyData[monthIndex].electricity += coolingElec;
      
      // Lighting (assume on for typical hours)
      const isOccupied = hour.hour >= 8 && hour.hour <= 18;
      const lightingElec = isOccupied ? internalGains.lightingWatts / 1000 : 0;
      annualLightingElec += lightingElec;
      monthlyData[monthIndex].electricity += lightingElec;
      
      // Equipment (assume on for typical hours)
      const equipmentElec = isOccupied ? internalGains.equipmentWatts / 1000 : 0;
      annualEquipmentElec += equipmentElec;
      monthlyData[monthIndex].electricity += equipmentElec;
      
      // Fans (10% of HVAC load)
      const fansElec = (coolingElec + heatingLoad / BTU_PER_KWH) * 0.1;
      annualFansElec += fansElec;
      monthlyData[monthIndex].electricity += fansElec;
      
      // Store hourly data
      hourlyAnalysis.push({
        hour: h + 1,
        outdoorTemp,
        heatingLoad,
        coolingLoad,
        electricity: coolingElec + lightingElec + equipmentElec + fansElec,
        gas: gasUsage
      });
    }
    
    // Calculate EUI
    const totalElecKwh = annualCoolingElec + annualLightingElec + annualEquipmentElec + annualFansElec + annualHeatingElec;
    const totalGasTherms = annualHeatingGas;
    const totalBtu = (totalElecKwh * BTU_PER_KWH) + (totalGasTherms * BTU_PER_THERM);
    const eui = totalBtu / building.floorArea / 1000; // kBtu/sqft
    
    // Format results
    const results = {
      success: true,
      location: `${location.city}, ${location.state}`,
      energy_consumption: {
        electricity_kwh: Math.round(totalElecKwh),
        natural_gas_therms: Math.round(totalGasTherms),
        eui_kbtu_per_sf: Math.round(eui * 10) / 10
      },
      end_use_breakdown: {
        hvac_cooling_kwh: Math.round(annualCoolingElec),
        hvac_heating_kwh: Math.round(annualHeatingElec),
        heating_gas_therms: Math.round(annualHeatingGas),
        lighting_kwh: Math.round(annualLightingElec),
        equipment_kwh: Math.round(annualEquipmentElec),
        fans_kwh: Math.round(annualFansElec),
        cooling_load_btu_hr: Math.round(peakCoolingLoad),
        heating_load_btu_hr: Math.round(peakHeatingLoad)
      },
      monthly_data: monthlyData.map((m, i) => ({
        month: i + 1,
        electricity_kwh: Math.round(m.electricity),
        natural_gas_therms: Math.round(m.gas)
      })),
      peak_day_reports: {
        cooling: peakCoolingHour ? {
          date: `${peakCoolingHour.month}/${peakCoolingHour.day}`,
          time_24h: `${peakCoolingHour.hour}:00`,
          peak_load_btu_hr: Math.round(peakCoolingHour.load),
          outdoor_temp_f: Math.round(peakCoolingHour.temp),
          hourly_profile_btu_hr: Array(24).fill(0).map((_, i) => 
            Math.round(peakCoolingHour.load * (0.3 + 0.7 * Math.sin((i - 6) * Math.PI / 12)))
          )
        } : null,
        heating: peakHeatingHour ? {
          date: `${peakHeatingHour.month}/${peakHeatingHour.day}`,
          time_24h: `${peakHeatingHour.hour}:00`,
          peak_load_btu_hr: Math.round(peakHeatingHour.load),
          outdoor_temp_f: Math.round(peakHeatingHour.temp),
          hourly_profile_btu_hr: Array(24).fill(0).map((_, i) => 
            Math.round(peakHeatingHour.load * (0.5 + 0.5 * Math.cos((i - 18) * Math.PI / 12)))
          )
        } : null
      },
      hourly_analysis: {
        hours: hourlyAnalysis
      },
      warnings: [
        'Simulation completed using simplified heat balance method',
        'Results are approximate and for preliminary analysis only',
        ...warnings
      ]
    };
    
    return results;
    
  } catch (error) {
    console.error('Simulation error:', error);
    
    let errorMessage = error.message || 'Simulation failed';
    let suggestions = [];
    
    if (error.message?.includes('weather')) {
      suggestions = [
        'Verify the EPW file URL is correct and accessible',
        'Try downloading a weather file from https://energyplus.net/weather',
        'Use the default weather URL provided or upload a valid .epw file'
      ];
    } else if (error.message?.includes('audit') || error.message?.includes('floor area')) {
      suggestions = [
        'Go back to the audit details and ensure all required fields are filled',
        'Building floor area is mandatory for energy calculations',
        'Review building envelope, HVAC, and lighting system inputs'
      ];
    } else {
      suggestions = [
        'Check that all audit data is complete and valid',
        'Verify the weather file is a valid EnergyPlus EPW format',
        'Try a different weather file or contact support if the issue persists'
      ];
    }
    
    return {
      success: false,
      error: errorMessage,
      details: [errorMessage],
      suggestions
    };
  }
}