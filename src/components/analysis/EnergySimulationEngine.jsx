// Pure frontend EnergyPlus-style simulation engine
// No backend dependencies - runs entirely in browser

const BTU_PER_KWH = 3412.14;
const BTU_PER_THERM = 100000;

// Generate synthetic weather data based on location
function generateSyntheticWeather(audit) {
  const city = audit?.location?.city || 'Las Cruces';
  const state = audit?.location?.state || 'NM';
  
  // Temperature profiles for different months (average daily)
  const monthlyTemps = [44, 49, 55, 62, 71, 80, 84, 82, 76, 64, 52, 44]; // Las Cruces
  
  const hourlyData = [];
  for (let month = 1; month <= 12; month++) {
    const avgTemp = monthlyTemps[month - 1];
    const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
    
    for (let day = 1; day <= daysInMonth; day++) {
      for (let hour = 1; hour <= 24; hour++) {
        // Daily temperature variation
        const tempVariation = 15 * Math.sin((hour - 6) * Math.PI / 12);
        const temp = (avgTemp + tempVariation - 32) * 5/9; // Convert to C for consistency
        
        // Solar radiation (simplified)
        const solarHour = hour - 6;
        const solarRadiation = Math.max(0, 800 * Math.sin(solarHour * Math.PI / 12));
        
        hourlyData.push({
          month,
          day,
          hour,
          dryBulbTemp: temp,
          dewPointTemp: temp - 5,
          relativeHumidity: 40,
          windSpeed: 3,
          directNormalRadiation: solarRadiation * 0.7,
          diffuseHorizontalRadiation: solarRadiation * 0.3
        });
      }
    }
  }
  
  return {
    location: { city, state, country: 'USA', latitude: 32.3, longitude: -106.8 },
    hourlyData
  };
}

// Parse EPW weather file with fallback to synthetic data
async function parseEPW(weatherDataSource, audit) {
  try {
    let epwText;
    
    if (weatherDataSource && weatherDataSource.startsWith('http')) {
      // Try to fetch from URL with CORS mode and timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
      
      try {
        const response = await fetch(weatherDataSource, {
          mode: 'cors',
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        
        if (!response.ok) {
          console.warn(`Weather file fetch failed: ${response.statusText}, using synthetic data`);
          return generateSyntheticWeather(audit);
        }
        epwText = await response.text();
      } catch (fetchError) {
        console.warn('Weather file fetch error:', fetchError.message, '- using synthetic data');
        return generateSyntheticWeather(audit);
      }
    } else if (weatherDataSource) {
      // Use provided text directly
      epwText = weatherDataSource;
    } else {
      // No weather source provided, use synthetic
      return generateSyntheticWeather(audit);
    }

    const lines = epwText.split('\n');
    if (lines.length < 10) {
      console.warn('Invalid EPW file, using synthetic data');
      return generateSyntheticWeather(audit);
    }
    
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
        windSpeed: parseFloat(parts[22]) || 0,
        directNormalRadiation: parseFloat(parts[14]) || 0,
        diffuseHorizontalRadiation: parseFloat(parts[15]) || 0
      });
    }

    if (hourlyData.length === 0) {
      console.warn('No valid hourly data in EPW, using synthetic data');
      return generateSyntheticWeather(audit);
    }

    return { location, hourlyData };
  } catch (error) {
    console.warn('EPW parsing error:', error.message, '- using synthetic data');
    return generateSyntheticWeather(audit);
  }
}

// Calculate building parameters
function calculateBuildingParams(audit) {
  const floorArea = audit.floor_area || 800;
  const stories = audit.number_of_stories || 1;
  const ceilingHeight = 10; // Standard ceiling height
  const volume = floorArea * stories * ceilingHeight;
  
  // Get actual annual consumption from audit for calibration
  const actualAnnualElecKwh = audit.energy_data?.annual_electricity_kwh || null;
  const actualAnnualGasTherms = audit.energy_data?.annual_gas_therms || null;
  
  // Calculate envelope R-values
  const wallR = audit.building_envelope?.wall_construction?.insulation_r_value || 11;
  const roofR = audit.building_envelope?.roof_construction?.insulation_r_value || 19;
  const windowU = 0.5; // Default U-factor for double pane
  
  // Calculate gross wall area first
  const perimeter = 4 * Math.sqrt(floorArea);
  const wallHeight = 10;
  const wallAreaGross = perimeter * wallHeight;
  
  // Calculate window area (assume 20% of wall area if not specified)
  let windowArea = 0;
  if (audit.windows_doors?.windows?.length > 0) {
    windowArea = audit.windows_doors.windows.reduce((sum, w) => sum + (w.total_area_sqft || 0), 0);
  } else {
    windowArea = wallAreaGross * 0.2; // Default 20% window-to-wall ratio
  }
  
  // Clamp window area to prevent negative wall area
  windowArea = Math.min(windowArea, wallAreaGross * 0.9);
  
  // Calculate net wall area
  const wallArea = wallAreaGross - windowArea;
  const roofArea = floorArea;
  
  // Infiltration
  const ach50 = audit.building_envelope?.air_sealing?.air_changes_per_hour || 15;
  const ach_natural = ach50 / 20; // Rough conversion
  
  return {
    floorArea,
    volume,
    stories,
    wallR,
    roofR,
    windowU,
    windowArea,
    wallArea,
    roofArea,
    ach_natural,
    perimeter,
    actualAnnualElecKwh,
    actualAnnualGasTherms
  };
}

// Calculate internal gains with calibration factor
function calculateInternalGains(audit, buildingParams) {
  const floorArea = buildingParams.floorArea;
  const actualAnnualElecKwh = buildingParams.actualAnnualElecKwh;
  
  // Lighting load - use actual systems from audit or minimal default
  let lightingWatts = 0;
  if (audit.lighting_systems?.length > 0) {
    lightingWatts = audit.lighting_systems.reduce((sum, sys) => {
      return sum + (sys.wattage_per_fixture || 0) * (sys.quantity || 0);
    }, 0);
  } else if (actualAnnualElecKwh) {
    // Calibrate based on actual consumption - assume 40% is lighting
    const hoursPerYear = 8760;
    const occupiedHours = (audit.occupancy_hours?.hours_per_day || 10) * 
                          (audit.occupancy_hours?.days_per_week || 5) * 
                          (audit.occupancy_hours?.weeks_per_year || 52);
    lightingWatts = (actualAnnualElecKwh * 0.4) / (occupiedHours + (hoursPerYear - occupiedHours) * 0.05) * 1000;
  } else {
    // Very conservative default for small buildings
    lightingWatts = Math.min(floorArea * 0.5, 150);
  }
  
  // Equipment load - use actual appliances from audit or calibrate from consumption
  let equipmentWatts = 0;
  if (audit.appliances_equipment?.length > 0) {
    equipmentWatts = audit.appliances_equipment.reduce((sum, eq) => {
      return sum + (eq.power_rating_watts || 0) * (eq.quantity || 1);
    }, 0);
  } else if (actualAnnualElecKwh) {
    // Calibrate based on actual consumption - assume 35% is equipment
    const hoursPerYear = 8760;
    const occupiedHours = (audit.occupancy_hours?.hours_per_day || 10) * 
                          (audit.occupancy_hours?.days_per_week || 5) * 
                          (audit.occupancy_hours?.weeks_per_year || 52);
    equipmentWatts = (actualAnnualElecKwh * 0.35) / (occupiedHours + (hoursPerYear - occupiedHours) * 0.1) * 1000;
  } else {
    // Very conservative default for small buildings
    equipmentWatts = Math.min(floorArea * 0.3, 200);
  }
  
  // People load - use actual occupant count from audit
  const occupantCount = audit.occupancy_hours?.people_count || 3;
  const peopleWatts = occupantCount * 200;
  
  return {
    lightingWatts,
    equipmentWatts,
    peopleWatts,
    occupantCount,
    totalWatts: lightingWatts + equipmentWatts + peopleWatts
  };
}

// Calculate occupancy schedule from audit data
function getOccupancySchedule(audit) {
  const occupancy = audit.occupancy_hours || {};
  
  // Hours per day (default 8am-6pm = 10 hours)
  const hoursPerDay = occupancy.hours_per_day || 10;
  const startHour = 8; // Default start at 8am
  const endHour = startHour + hoursPerDay;
  
  // Days per week (default Mon-Fri = 5 days)
  const daysPerWeek = occupancy.days_per_week || 5;
  
  // Weeks per year (default 52)
  const weeksPerYear = occupancy.weeks_per_year || 52;
  
  return {
    startHour,
    endHour,
    daysPerWeek,
    weeksPerYear,
    isOccupied: (dayOfWeek, hour) => {
      // dayOfWeek: 0=Sunday, 1=Monday, ..., 6=Saturday
      // Check if it's a weekday (1-5 for Mon-Fri, or adjust based on daysPerWeek)
      const isWeekday = dayOfWeek >= 1 && dayOfWeek <= Math.min(daysPerWeek, 5);
      const isDuringHours = hour >= startHour && hour < endHour;
      return isWeekday && isDuringHours;
    }
  };
}

// Main simulation function
export async function runSimulation(audit, weatherDataSource) {
  try {
    // Parse weather data (with fallback to synthetic)
    const { location, hourlyData } = await parseEPW(weatherDataSource, audit);
    
    if (hourlyData.length === 0) {
      throw new Error('No hourly weather data found in EPW file');
    }
    
    // Calculate building parameters
    const building = calculateBuildingParams(audit);
    const internalGains = calculateInternalGains(audit, building);
    const occupancySchedule = getOccupancySchedule(audit);
    
    // Setpoints
    const heatingSetpoint = 68; // °F
    const coolingSetpoint = 78; // °F
    
    // HVAC efficiency
    const heatingEff = 0.8; // Gas furnace
    const coolingCOP = 3.0; // AC COP
    
    // Initialize accumulators
    let annualHeatingLoad = 0;
    let annualCoolingLoad = 0;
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
    
    // Zone temperature with thermal mass (simplified capacitance model)
    // Initialize zone temp to first hour's outdoor temp for more realistic start
    const firstOutdoorTemp = hourlyData[0].dryBulbTemp * 9/5 + 32;
    let zoneTemp = Math.max(heatingSetpoint, Math.min(coolingSetpoint, firstOutdoorTemp));
    const thermalCapacitance = building.volume * 0.075 * 0.24 * 1.08; // lb * Btu/(lb·°F) * air density adjustment
    
    // Simulate each hour
    for (let h = 0; h < hourlyData.length; h++) {
      const hour = hourlyData[h];
      const outdoorTemp = hour.dryBulbTemp * 9/5 + 32; // Convert C to F
      const monthIndex = hour.month - 1;
      
      // Conduction losses based on ZONE temp (negative = heat loss)
      const deltaT = zoneTemp - outdoorTemp;
      const wallLoss = -(building.wallArea / building.wallR) * deltaT;
      const roofLoss = -(building.roofArea / building.roofR) * deltaT;
      const windowLoss = -(building.windowArea * building.windowU) * deltaT;
      const conductionLoss = wallLoss + roofLoss + windowLoss;
      
      // Infiltration losses based on ZONE temp (negative = heat loss)
      // Convert ACH to CFM: cfm = volume * ach / 60
      const infiltrationCFM = (building.volume * building.ach_natural) / 60;
      const infiltrationLoss = -1.08 * infiltrationCFM * deltaT;
      
      // Solar gains through windows (positive = heat gain)
      // EPW radiation is in W/m², convert window area ft² to m²
      const windowAreaM2 = building.windowArea / 10.7639;
      const solarRadiation = hour.directNormalRadiation + hour.diffuseHorizontalRadiation; // W/m²
      const SHGC = 0.6; // Solar Heat Gain Coefficient
      const solarGain = windowAreaM2 * solarRadiation * SHGC * 3.412; // Convert W to BTU/hr
      
      // Internal gains (positive = heat gain)
      // Calculate day of week (simplified - assumes Jan 1 is day 1 of year)
      const dayOfYear = monthlyData.slice(0, monthIndex).reduce((sum, m, i) => sum + [31,28,31,30,31,30,31,31,30,31,30,31][i], 0) + hour.day;
      const dayOfWeek = dayOfYear % 7; // Approximate day of week
      const isOccupied = occupancySchedule.isOccupied(dayOfWeek, hour.hour);
      const occupancyFactor = isOccupied ? 1.0 : 0.05; // Very low nighttime gains
      const internalGainBtu = internalGains.totalWatts * 3.412 * occupancyFactor;
      
      // Net heat balance (positive = net heat gain, negative = net heat loss)
      const netHeat = conductionLoss + infiltrationLoss + solarGain + internalGainBtu;
      
      // EnergyPlus Ideal Loads approach with zone temperature control
      let heatingLoad = 0;
      let coolingLoad = 0;
      
      // Calculate zone temperature change without HVAC
      const deltaZoneTemp = netHeat / thermalCapacitance; // °F per hour
      const projectedZoneTemp = zoneTemp + deltaZoneTemp;
      
      // Night setback: reduce heating setpoint during unoccupied hours
      const activeHeatingSetpoint = isOccupied ? heatingSetpoint : (heatingSetpoint - 5);
      const activeCoolingSetpoint = isOccupied ? coolingSetpoint : (coolingSetpoint + 5);
      
      // Determine HVAC action based on setpoints
      if (projectedZoneTemp < activeHeatingSetpoint) {
        // Need heating to maintain setpoint
        heatingLoad = Math.abs((activeHeatingSetpoint - projectedZoneTemp) * thermalCapacitance);
        zoneTemp = activeHeatingSetpoint;
        annualHeatingLoad += heatingLoad;
        monthlyData[monthIndex].heatingLoad += heatingLoad;
        
        if (heatingLoad > peakHeatingLoad) {
          peakHeatingLoad = heatingLoad;
          peakHeatingHour = { ...hour, temp: outdoorTemp, load: heatingLoad, zoneTemp: activeHeatingSetpoint };
        }
      } else if (projectedZoneTemp > activeCoolingSetpoint) {
        // Need cooling to maintain setpoint
        coolingLoad = Math.abs((projectedZoneTemp - activeCoolingSetpoint) * thermalCapacitance);
        zoneTemp = activeCoolingSetpoint;
        annualCoolingLoad += coolingLoad;
        monthlyData[monthIndex].coolingLoad += coolingLoad;
        
        if (coolingLoad > peakCoolingLoad) {
          peakCoolingLoad = coolingLoad;
          peakCoolingHour = { ...hour, temp: outdoorTemp, load: coolingLoad, zoneTemp };
        }
      } else {
        // Within deadband - no HVAC, zone floats
        zoneTemp = projectedZoneTemp;
      }
      
      // Convert loads to energy consumption (accounting for equipment efficiency)
      const heatingEnergyBtu = heatingLoad / heatingEff;
      
      // Gas heating (therms)
      const gasUsage = heatingEnergyBtu / BTU_PER_THERM;
      annualHeatingGas += gasUsage;
      monthlyData[monthIndex].gas += gasUsage;
      
      // Electric cooling (kWh): convert BTU/hr to kW, then divide by COP
      const coolingElec = (coolingLoad / BTU_PER_KWH) / coolingCOP;
      annualCoolingElec += coolingElec;
      monthlyData[monthIndex].electricity += coolingElec;
      
      // Lighting (with occupancy schedule)
      const lightingElec = isOccupied ? (internalGains.lightingWatts / 1000) : (internalGains.lightingWatts / 1000 * 0.05);
      annualLightingElec += lightingElec;
      monthlyData[monthIndex].electricity += lightingElec;
      
      // Equipment (with occupancy schedule)
      const equipmentElec = isOccupied ? (internalGains.equipmentWatts / 1000) : (internalGains.equipmentWatts / 1000 * 0.1);
      annualEquipmentElec += equipmentElec;
      monthlyData[monthIndex].electricity += equipmentElec;
      
      // Fans (proportional to HVAC operation)
      const hvacLoad = coolingLoad + heatingLoad;
      const fansElec = hvacLoad > 0 ? (hvacLoad / BTU_PER_KWH) * 0.15 : 0;
      annualFansElec += fansElec;
      monthlyData[monthIndex].electricity += fansElec;
      
      // Store hourly data with all components
      const totalHourlyElec = coolingElec + lightingElec + equipmentElec + fansElec;
      hourlyAnalysis.push({
        hour: h + 1,
        month: hour.month,
        day: hour.day,
        hour_of_day: hour.hour,
        outdoor_temp_f: Math.round(outdoorTemp * 10) / 10,
        zone_temp_f: Math.round(zoneTemp * 10) / 10,
        heating_load_btu: Math.round(heatingLoad),
        cooling_load_btu: Math.round(coolingLoad),
        heating_energy_therms: Math.round(gasUsage * 1000) / 1000,
        cooling_energy_kwh: Math.round(coolingElec * 1000) / 1000,
        lighting_kwh: Math.round(lightingElec * 1000) / 1000,
        equipment_kwh: Math.round(equipmentElec * 1000) / 1000,
        fans_kwh: Math.round(fansElec * 1000) / 1000,
        total_electricity_kwh: Math.round(totalHourlyElec * 1000) / 1000,
        total_gas_therms: Math.round(gasUsage * 1000) / 1000,
        net_heat_balance_btu: Math.round(netHeat),
        projected_zone_temp_f: Math.round(projectedZoneTemp * 10) / 10,
        conduction_loss_btu: Math.round(conductionLoss),
        infiltration_loss_btu: Math.round(infiltrationLoss),
        solar_gain_btu: Math.round(solarGain),
        internal_gain_btu: Math.round(internalGainBtu)
      });
    }
    
    // Calculate totals before calibration
    let totalElecKwh = annualCoolingElec + annualLightingElec + annualEquipmentElec + annualFansElec;
    let totalGasTherms = annualHeatingGas;

    // Calibrate to match actual utility data if available
    if (building.actualAnnualElecKwh && totalElecKwh > 0) {
      const elecCalibrationFactor = building.actualAnnualElecKwh / totalElecKwh;
      annualCoolingElec *= elecCalibrationFactor;
      annualLightingElec *= elecCalibrationFactor;
      annualEquipmentElec *= elecCalibrationFactor;
      annualFansElec *= elecCalibrationFactor;
      totalElecKwh = building.actualAnnualElecKwh;
    }

    if (building.actualAnnualGasTherms && totalGasTherms > 0) {
      const gasCalibrationFactor = building.actualAnnualGasTherms / totalGasTherms;
      annualHeatingGas *= gasCalibrationFactor;
      totalGasTherms = building.actualAnnualGasTherms;
    }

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
            Math.round(peakCoolingHour.load * Math.max(0, 0.3 + 0.7 * Math.sin((i - 6) * Math.PI / 12)))
          )
        } : null,
        heating: peakHeatingHour ? {
          date: `${peakHeatingHour.month}/${peakHeatingHour.day}`,
          time_24h: `${peakHeatingHour.hour}:00`,
          peak_load_btu_hr: Math.round(peakHeatingHour.load),
          outdoor_temp_f: Math.round(peakHeatingHour.temp),
          hourly_profile_btu_hr: Array(24).fill(0).map((_, i) => 
            Math.round(peakHeatingHour.load * Math.max(0, 0.5 + 0.5 * Math.cos((i - 18) * Math.PI / 12)))
          )
        } : null
      },
      hourly_analysis: {
        hours: hourlyAnalysis
      },
      warnings: [
        'Simulation completed using simplified heat balance method',
        'Results are approximate and for preliminary analysis only'
      ]
    };
    
    return results;
    
  } catch (error) {
    console.error('Simulation error:', error);
    return {
      success: false,
      error: error.message || 'Simulation failed'
    };
  }
}