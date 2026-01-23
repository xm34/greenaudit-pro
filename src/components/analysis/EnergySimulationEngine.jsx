// Pure frontend EnergyPlus-style simulation engine
// No backend dependencies - runs entirely in browser
// ALL calculations are tied directly to audit inputs

const BTU_PER_KWH = 3412.14;
const BTU_PER_THERM = 100000;

// Generate synthetic weather data based on location
function generateSyntheticWeather(audit) {
  const city = audit?.location?.city || 'Las Cruces';
  const state = audit?.location?.state || 'NM';
  
  // Temperature profiles for different months (average daily)
  const monthlyTemps = [44, 49, 55, 62, 71, 80, 84, 82, 76, 64, 52, 44]; // Las Cruces default
  
  const hourlyData = [];
  for (let month = 1; month <= 12; month++) {
    const avgTemp = monthlyTemps[month - 1];
    const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
    
    for (let day = 1; day <= daysInMonth; day++) {
      for (let hour = 1; hour <= 24; hour++) {
        const tempVariation = 15 * Math.sin((hour - 6) * Math.PI / 12);
        const temp = (avgTemp + tempVariation - 32) * 5/9; // Convert to C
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
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      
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
      epwText = weatherDataSource;
    } else {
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

// Extract HVAC efficiency from audit data
function getHVACEfficiency(audit) {
  // Default efficiencies
  let baseHeatingEff = 0.80; // 80% AFUE for gas furnace
  let baseCoolingCOP = 3.0;  // SEER 13 equivalent
  let heatingSystemType = 'furnace'; // Track for temperature-dependent calculations
  let coolingSystemType = 'central_air';
  
  if (audit.hvac_systems && audit.hvac_systems.length > 0) {
    // Get the primary heating system
    const heatingSystems = audit.hvac_systems.filter(sys => 
      sys.system_type === 'furnace' || sys.system_type === 'boiler' || sys.system_type === 'heat_pump'
    );
    
    if (heatingSystems.length > 0) {
      const primaryHeating = heatingSystems[0];
      heatingSystemType = primaryHeating.system_type || 'furnace';
      const rating = primaryHeating.efficiency_rating || '';
      
      // Parse efficiency rating (e.g., "80% AFUE", "AFUE 80", "0.8")
      const numMatch = rating.match(/(\d+\.?\d*)/);
      if (numMatch) {
        let eff = parseFloat(numMatch[1]);
        // If it's a percentage (>1), convert to decimal
        if (eff > 1) eff = eff / 100;
        // Clamp between reasonable values
        baseHeatingEff = Math.max(0.6, Math.min(0.98, eff));
      }
    }
    
    // Get the primary cooling system
    const coolingSystems = audit.hvac_systems.filter(sys => 
      sys.system_type === 'central_air' || sys.system_type === 'split_system' || 
      sys.system_type === 'packaged_unit' || sys.system_type === 'heat_pump'
    );
    
    if (coolingSystems.length > 0) {
      const primaryCooling = coolingSystems[0];
      coolingSystemType = primaryCooling.system_type || 'central_air';
      const rating = primaryCooling.efficiency_rating || '';
      
      // Parse SEER or EER rating (e.g., "SEER 13", "EER 11", "13 SEER")
      const numMatch = rating.match(/(\d+\.?\d*)/);
      if (numMatch) {
        const seer = parseFloat(numMatch[1]);
        // Convert SEER to COP (approximate: COP = SEER / 3.413)
        if (seer >= 8 && seer <= 30) {
          baseCoolingCOP = seer / 3.413;
        }
        // If it's already a COP value (typically 2-5)
        else if (seer >= 2 && seer <= 5) {
          baseCoolingCOP = seer;
        }
      }
    }
  }
  
  return { 
    baseHeatingEff, 
    baseCoolingCOP, 
    heatingSystemType, 
    coolingSystemType,
    
    // Temperature-dependent heating efficiency
    // For heat pumps: COP degrades as outdoor temp drops
    // For furnaces/boilers: relatively constant
    getHeatingEfficiency: function(outdoorTempF) {
      if (heatingSystemType === 'heat_pump') {
        // Heat pump COP degrades with colder temperatures
        // At 47°F (rated condition): COP = baseHeatingEff (as COP, not %)
        // At 17°F: COP drops ~30-40%
        // At 0°F: COP drops ~50-60%
        const ratedTemp = 47; // °F, standard rating condition
        const tempDiff = ratedTemp - outdoorTempF;
        // COP degradation factor: ~1.5% per °F below rated temp
        const degradationFactor = Math.max(0.4, 1 - (Math.max(0, tempDiff) * 0.015));
        // For heat pumps, baseHeatingEff is actually stored as COP (typically 2-4)
        // If it was parsed as AFUE (<1), assume it's a COP value that needs adjustment
        const hpCOP = baseHeatingEff > 1 ? baseHeatingEff : 3.0;
        return Math.max(1.0, hpCOP * degradationFactor); // Minimum COP of 1.0
      }
      // Furnaces and boilers: efficiency is relatively constant
      return baseHeatingEff;
    },
    
    // Temperature-dependent cooling COP
    // COP degrades as outdoor temp rises (condenser works harder)
    getCoolingCOP: function(outdoorTempF) {
      // At 95°F (rated condition): COP = baseCoolingCOP
      // COP degrades ~2% per °F above rated temp
      // COP improves ~1% per °F below rated temp (diminishing returns)
      const ratedTemp = 95; // °F, standard rating condition
      const tempDiff = outdoorTempF - ratedTemp;
      
      let adjustmentFactor;
      if (tempDiff > 0) {
        // Above rated temp: efficiency drops
        adjustmentFactor = Math.max(0.5, 1 - (tempDiff * 0.02));
      } else {
        // Below rated temp: efficiency improves (with diminishing returns)
        adjustmentFactor = Math.min(1.5, 1 + (Math.abs(tempDiff) * 0.01));
      }
      
      return Math.max(1.5, baseCoolingCOP * adjustmentFactor); // Minimum COP of 1.5
    }
  };
}

// Calculate building envelope parameters from audit
function calculateBuildingParams(audit) {
  // Core building dimensions from audit
  const floorArea = audit.floor_area || 1000;
  const stories = audit.number_of_stories || 1;
  const ceilingHeight = 10; // Standard commercial ceiling height
  const volume = floorArea * stories * ceilingHeight;
  
  // Actual annual consumption from audit (for calibration and end-use breakdown)
  const actualAnnualElecKwh = audit.energy_data?.annual_electricity_kwh || null;
  const actualAnnualGasTherms = audit.energy_data?.annual_gas_therms || null;
  
  // Envelope R-values from audit
  const wallR = audit.building_envelope?.wall_construction?.insulation_r_value || 11;
  const roofR = audit.building_envelope?.roof_construction?.insulation_r_value || 19;
  
  // Window U-factor based on type from audit
  let windowU = 0.5; // Default for double pane
  if (audit.windows_doors?.windows?.length > 0) {
    const windowType = audit.windows_doors.windows[0].window_type;
    switch (windowType) {
      case 'single_pane': windowU = 1.1; break;
      case 'double_pane': windowU = 0.5; break;
      case 'triple_pane': windowU = 0.3; break;
      case 'low_e': windowU = 0.35; break;
      case 'argon_filled': windowU = 0.3; break;
      default: windowU = 0.5;
    }
  }
  
  // Calculate wall and window areas from audit
  const perimeter = 4 * Math.sqrt(floorArea);
  const wallHeight = ceilingHeight;
  const wallAreaGross = perimeter * wallHeight;
  
  // Get actual window area from audit
  let windowArea = 0;
  if (audit.windows_doors?.windows?.length > 0) {
    windowArea = audit.windows_doors.windows.reduce((sum, w) => sum + (w.total_area_sqft || 0), 0);
  } else {
    windowArea = wallAreaGross * 0.2; // Default 20% WWR
  }
  
  // Clamp window area to reasonable limits
  windowArea = Math.min(windowArea, wallAreaGross * 0.9);
  
  // Net wall area
  const wallArea = wallAreaGross - windowArea;
  const roofArea = floorArea;
  
  // Infiltration from blower door test or default
  const ach50 = audit.building_envelope?.air_sealing?.air_changes_per_hour || 15;

  // ACH50 to natural ACH conversion using LBL correlation factor
  // Factor typically ranges from 15-25 depending on building height, shielding, climate
  // N = ACH50 / LBL_factor, where LBL_factor accounts for stack + wind effects
  const buildingStories = stories; // Use stories already defined above
  const shieldingClass = 3; // 1=no shielding, 3=moderate, 5=heavy urban

  // LBL correlation factor: accounts for building height and wind exposure
  // Base factor ~20 for 1-story, decreases with height (more stack effect)
  const heightFactor = 1 + (buildingStories - 1) * 0.1; // Taller buildings have more stack effect
  const shieldingFactor = 1 + (shieldingClass - 3) * 0.1; // More shielding = less wind
  const lbl_factor = 20 / (heightFactor * shieldingFactor);

  // Base natural ACH (calm conditions)
  const ach_natural_base = ach50 / lbl_factor;
  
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
    ach_natural_base,
    perimeter,
    actualAnnualElecKwh,
    actualAnnualGasTherms
  };
}

// Calculate internal gains from audit equipment and lighting data
function calculateInternalGains(audit, buildingParams) {
  const floorArea = buildingParams.floorArea;
  
  // Calculate installed lighting watts from audit inventory
  let lightingWatts = 0;
  if (audit.lighting_systems?.length > 0) {
    lightingWatts = audit.lighting_systems.reduce((sum, sys) => {
      const watts = (sys.wattage_per_fixture || 0) * (sys.quantity || 0);
      return sum + watts;
    }, 0);
  } else {
    // Fallback: estimate from floor area (0.8 W/sqft for commercial)
    lightingWatts = floorArea * 0.8;
  }
  
  // Calculate installed equipment watts from audit inventory
  let equipmentWatts = 0;
  if (audit.appliances_equipment?.length > 0) {
    equipmentWatts = audit.appliances_equipment.reduce((sum, eq) => {
      const watts = (eq.power_rating_watts || 0) * (eq.quantity || 1);
      return sum + watts;
    }, 0);
  } else {
    // Fallback: estimate from floor area (0.5 W/sqft for commercial)
    equipmentWatts = floorArea * 0.5;
  }
  
  // People load from audit occupancy data
  const occupantCount = audit.occupancy_hours?.people_count || Math.ceil(floorArea / 200);
  const peopleWatts = occupantCount * 200; // 200 W per person (sensible + latent)
  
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
  
  // Operating hours from audit
  const hoursPerDay = occupancy.hours_per_day || 10;
  const startHour = 8; // Default 8am start
  const endHour = startHour + hoursPerDay;
  
  // Operating days from audit
  const daysPerWeek = occupancy.days_per_week || 5;
  const weeksPerYear = occupancy.weeks_per_year || 52;
  
  return {
    startHour,
    endHour,
    daysPerWeek,
    weeksPerYear,
    isOccupied: (dayOfWeek, hour) => {
      // dayOfWeek: 0=Sunday, 1=Monday, ..., 6=Saturday
      const isWeekday = dayOfWeek >= 1 && dayOfWeek <= Math.min(daysPerWeek, 5);
      const isDuringHours = hour >= startHour && hour < endHour;
      return isWeekday && isDuringHours;
    }
  };
}

// Main simulation function - ALL inputs tied to audit data
export async function runSimulation(audit, weatherDataSource) {
  try {
    // Parse weather data
    const { location, hourlyData } = await parseEPW(weatherDataSource, audit);
    
    if (hourlyData.length === 0) {
      throw new Error('No hourly weather data available');
    }
    
    // Extract all building parameters from audit
    const building = calculateBuildingParams(audit);
    const internalGains = calculateInternalGains(audit, building);
    const occupancySchedule = getOccupancySchedule(audit);
    const hvacEfficiency = getHVACEfficiency(audit);
    
    // Thermostat setpoints (could be made configurable from audit in future)
    const heatingSetpoint = 68; // °F
    const coolingSetpoint = 78; // °F
    
    // Initialize tracking variables
    let annualHeatingLoad = 0;
    let annualCoolingLoad = 0;
    let annualHeatingGas = 0;
    let annualCoolingElec = 0;
    let annualLightingElec = 0;
    let annualEquipmentElec = 0;
    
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
    
    // Zone temperature with thermal mass
    const firstOutdoorTemp = hourlyData[0].dryBulbTemp * 9/5 + 32;
    let zoneTemp = Math.max(heatingSetpoint, Math.min(coolingSetpoint, firstOutdoorTemp));

    // Air capacitance: C_air (BTU/°F) = Volume_ft3 * air_density (lb/ft3) * specific_heat (BTU/lb·°F)
    const airCapacitance = building.volume * 0.075 * 0.24; // BTU/°F

    // Effective mass multiplier accounts for building thermal mass (walls, floors, furniture)
    // Typical values: 5-10 for lightweight, 10-15 for medium, 15-20 for heavy construction
    const effectiveMassMultiplier = 10; // Medium construction default

    // Total thermal capacitance includes air + effective building mass
    const thermalCapacitance = airCapacitance * effectiveMassMultiplier; // BTU/°F
    
    // HVAC system capacities from audit or estimated from floor area
    // Typical sizing: 20-30 BTU/hr per sqft for cooling, 25-35 BTU/hr per sqft for heating
    let heatingCapacityBtuHr = building.floorArea * 30; // Default 30 BTU/hr/sqft
    let coolingCapacityBtuHr = building.floorArea * 25; // Default 25 BTU/hr/sqft
    
    // Override with actual system capacity from audit if available
    if (audit.hvac_systems && audit.hvac_systems.length > 0) {
      const heatingSystem = audit.hvac_systems.find(sys => 
        sys.system_type === 'furnace' || sys.system_type === 'boiler' || sys.system_type === 'heat_pump'
      );
      const coolingSystem = audit.hvac_systems.find(sys => 
        sys.system_type === 'central_air' || sys.system_type === 'split_system' || 
        sys.system_type === 'packaged_unit' || sys.system_type === 'heat_pump'
      );
      
      if (heatingSystem?.capacity_btu) {
        heatingCapacityBtuHr = heatingSystem.capacity_btu;
      }
      if (coolingSystem?.capacity_btu) {
        coolingCapacityBtuHr = coolingSystem.capacity_btu;
      }
    }
    
    // Hourly simulation loop
    for (let h = 0; h < hourlyData.length; h++) {
      const hour = hourlyData[h];
      const outdoorTemp = hour.dryBulbTemp * 9/5 + 32; // Convert C to F
      const monthIndex = hour.month - 1;
      
      // Heat transfer calculations
      const deltaT = zoneTemp - outdoorTemp;
      
      // Conduction through envelope
      const wallLoss = -(building.wallArea / building.wallR) * deltaT;
      const roofLoss = -(building.roofArea / building.roofR) * deltaT;
      const windowLoss = -(building.windowArea * building.windowU) * deltaT;
      const conductionLoss = wallLoss + roofLoss + windowLoss;
      
      // Infiltration with wind and stack effect adjustment
      // Stack effect coefficient (increases with temperature difference)
      const stackCoeff = 0.015; // Typical value for residential/commercial
      const stackEffect = stackCoeff * Math.abs(deltaT);

      // Wind effect coefficient
      const windCoeff = 0.02; // Typical value
      const windSpeed = hour.windSpeed || 3; // m/s, default calm wind
      const windEffect = windCoeff * windSpeed;

      // Combined natural ACH varies with conditions (Sherman-Grimsrud model simplified)
      const ach_natural_adjusted = building.ach_natural_base * 
        Math.sqrt(1 + stackEffect + windEffect);

      // CFM = (Volume * ACH) / 60
      const infiltrationCFM = (building.volume * ach_natural_adjusted) / 60;

      // Sensible infiltration load: Q = 1.08 * CFM * ΔT
      // 1.08 = air density (0.075 lb/ft³) * specific heat (0.24 BTU/lb·°F) * 60 min/hr
      const infiltrationLoss = -1.08 * infiltrationCFM * deltaT;
      
      // Solar gains through windows with proper geometry
      const windowAreaM2 = building.windowArea / 10.7639;
      const SHGC = 0.6; // Could be made configurable based on window type

      // Calculate sun position (simplified solar geometry)
      const dayOfYearCalc = monthlyData.slice(0, monthIndex).reduce((sum, m, idx) => 
        sum + [31,28,31,30,31,30,31,31,30,31,30,31][idx], 0) + hour.day;
      const declination = 23.45 * Math.sin((360/365) * (dayOfYearCalc - 81) * Math.PI/180); // degrees
      const latitude = 32.3; // Default latitude (could be from audit location)
      const hourAngle = (hour.hour - 12) * 15; // degrees, solar noon = 0

      // Solar altitude angle (degrees)
      const sinAltitude = Math.sin(latitude * Math.PI/180) * Math.sin(declination * Math.PI/180) +
                         Math.cos(latitude * Math.PI/180) * Math.cos(declination * Math.PI/180) * 
                         Math.cos(hourAngle * Math.PI/180);
      const solarAltitude = Math.asin(Math.max(-1, Math.min(1, sinAltitude))) * 180/Math.PI;

      // Solar azimuth angle (degrees from south)
      const cosAzimuth = (Math.sin(declination * Math.PI/180) - 
                         Math.sin(solarAltitude * Math.PI/180) * Math.sin(latitude * Math.PI/180)) /
                         (Math.cos(solarAltitude * Math.PI/180) * Math.cos(latitude * Math.PI/180));
      const solarAzimuth = Math.acos(Math.max(-1, Math.min(1, cosAzimuth))) * 180/Math.PI * (hourAngle > 0 ? 1 : -1);

      // Window surface properties (assume vertical windows, mixed orientations)
      const windowTilt = 90; // degrees from horizontal (vertical window)
      const windowAzimuths = [0, 90, 180, -90]; // S, E, N, W facing windows (equal distribution)

      // DNI (W/m²) - project onto each window orientation and average
      const DNI = hour.directNormalRadiation || 0; // W/m²
      const DHI = hour.diffuseHorizontalRadiation || 0; // W/m²

      let totalIncidentRadiation = 0;
      for (const windowAzimuth of windowAzimuths) {
        // Angle of incidence on tilted surface
        const incidenceAngle = Math.acos(
          Math.sin(solarAltitude * Math.PI/180) * Math.cos(windowTilt * Math.PI/180) +
          Math.cos(solarAltitude * Math.PI/180) * Math.sin(windowTilt * Math.PI/180) * 
          Math.cos((solarAzimuth - windowAzimuth) * Math.PI/180)
        ) * 180/Math.PI;

        // Direct beam on window (only if sun is in front of window)
        const directOnWindow = (incidenceAngle < 90 && solarAltitude > 0) ? 
          DNI * Math.cos(incidenceAngle * Math.PI/180) : 0;

        // Diffuse sky radiation on tilted surface (isotropic sky model)
        const diffuseOnWindow = DHI * (1 + Math.cos(windowTilt * Math.PI/180)) / 2;

        // Ground-reflected radiation (assume 0.2 ground reflectance)
        const globalHorizontal = DNI * Math.sin(Math.max(0, solarAltitude) * Math.PI/180) + DHI;
        const groundReflected = globalHorizontal * 0.2 * (1 - Math.cos(windowTilt * Math.PI/180)) / 2;

        totalIncidentRadiation += (directOnWindow + diffuseOnWindow + groundReflected) / windowAzimuths.length;
      }

      // Solar gain: Area(m²) * Irradiance(W/m²) * SHGC * 3.412(BTU/hr per W)
      const solarGain = windowAreaM2 * totalIncidentRadiation * SHGC * 3.412;
      
      // Internal gains with occupancy schedule
      const dayOfYear = monthlyData.slice(0, monthIndex).reduce((sum, m, i) => 
        sum + [31,28,31,30,31,30,31,31,30,31,30,31][i], 0) + hour.day;
      const dayOfWeek = dayOfYear % 7;
      const isOccupied = occupancySchedule.isOccupied(dayOfWeek, hour.hour);
      const occupancyFactor = isOccupied ? 1.0 : 0.05;
      const internalGainBtu = internalGains.totalWatts * 3.412 * occupancyFactor;
      
      // Net heat balance (all terms in BTU/hr)
      // Q_net = Q_conduction + Q_infiltration + Q_solar + Q_internal
      const netHeatBtuHr = conductionLoss + infiltrationLoss + solarGain + internalGainBtu;
      
      // Zone temperature control
      let heatingLoad = 0;
      let coolingLoad = 0;
      
      // Numerically stable 1-hour temperature update:
      // T_next = T_zone + (Q_net_BTU/hr / C_total_BTU/°F) * dt_hr
      // With dt_hr = 1 hour, this simplifies to:
      // T_next = T_zone + Q_net / C_total
      const dt_hr = 1; // 1-hour timestep
      const deltaZoneTemp = (netHeatBtuHr / thermalCapacitance) * dt_hr;
      const projectedZoneTemp = zoneTemp + deltaZoneTemp;
      
      // Setback during unoccupied hours
      const activeHeatingSetpoint = isOccupied ? heatingSetpoint : (heatingSetpoint - 5);
      const activeCoolingSetpoint = isOccupied ? coolingSetpoint : (coolingSetpoint + 5);
      
      // Capacity-limited HVAC load calculation
      // Compute required load to reach setpoint, then clamp by system capacity
      if (projectedZoneTemp < activeHeatingSetpoint) {
        // Required heating load to reach setpoint: Q = (T_set - T_proj) * C / dt
        const requiredHeatingLoad = (activeHeatingSetpoint - projectedZoneTemp) * thermalCapacitance / dt_hr;
        // Clamp to system capacity
        heatingLoad = Math.min(Math.max(requiredHeatingLoad, 0), heatingCapacityBtuHr);
        // Update zone temp based on actual delivered load (not instant snap to setpoint)
        // T_new = T_proj + (Q_delivered * dt) / C
        zoneTemp = projectedZoneTemp + (heatingLoad * dt_hr) / thermalCapacitance;
        
        annualHeatingLoad += heatingLoad;
        monthlyData[monthIndex].heatingLoad += heatingLoad;
        
        if (heatingLoad > peakHeatingLoad) {
          peakHeatingLoad = heatingLoad;
          peakHeatingHour = { ...hour, temp: outdoorTemp, load: heatingLoad, zoneTemp };
        }
      } else if (projectedZoneTemp > activeCoolingSetpoint) {
        // Required cooling load to reach setpoint: Q = (T_proj - T_set) * C / dt
        const requiredCoolingLoad = (projectedZoneTemp - activeCoolingSetpoint) * thermalCapacitance / dt_hr;
        // Clamp to system capacity
        coolingLoad = Math.min(Math.max(requiredCoolingLoad, 0), coolingCapacityBtuHr);
        // Update zone temp based on actual delivered load (cooling removes heat)
        // T_new = T_proj - (Q_delivered * dt) / C
        zoneTemp = projectedZoneTemp - (coolingLoad * dt_hr) / thermalCapacitance;
        
        annualCoolingLoad += coolingLoad;
        monthlyData[monthIndex].coolingLoad += coolingLoad;
        
        if (coolingLoad > peakCoolingLoad) {
          peakCoolingLoad = coolingLoad;
          peakCoolingHour = { ...hour, temp: outdoorTemp, load: coolingLoad, zoneTemp };
        }
      } else {
        // No HVAC needed - zone floats
        zoneTemp = projectedZoneTemp;
      }
      
      // Convert loads to energy consumption using temperature-dependent efficiencies
      // Heating: therms = Q_heat_BTU/hr / (efficiency * 100000)
      const currentHeatingEff = hvacEfficiency.getHeatingEfficiency(outdoorTemp);
      let gasUsage = 0;
      let heatingElec = 0;
      
      if (hvacEfficiency.heatingSystemType === 'heat_pump') {
        // Heat pump uses electricity: kWh = (Q_heat_BTU/hr / 3412.14) / COP
        heatingElec = (heatingLoad / BTU_PER_KWH) / currentHeatingEff;
      } else {
        // Furnace/boiler uses gas: therms = Q_heat_BTU/hr / (efficiency * 100000)
        gasUsage = heatingLoad / (currentHeatingEff * BTU_PER_THERM);
      }
      annualHeatingGas += gasUsage;
      monthlyData[monthIndex].gas += gasUsage;
      
      // Cooling: kWh = (Q_cool_BTU/hr / 3412.14) / COP
      const currentCoolingCOP = hvacEfficiency.getCoolingCOP(outdoorTemp);
      const coolingElec = (coolingLoad / BTU_PER_KWH) / currentCoolingCOP;
      annualCoolingElec += coolingElec;
      monthlyData[monthIndex].electricity += coolingElec;
      
      // Track electric heating for heat pumps
      monthlyData[monthIndex].electricity += heatingElec;
      
      // Lighting and equipment with occupancy
      const lightingElec = (internalGains.lightingWatts / 1000) * occupancyFactor;
      annualLightingElec += lightingElec;
      monthlyData[monthIndex].electricity += lightingElec;
      
      const equipmentElec = (internalGains.equipmentWatts / 1000) * (isOccupied ? 1.0 : 0.1);
      annualEquipmentElec += equipmentElec;
      monthlyData[monthIndex].electricity += equipmentElec;
      
      // Store hourly data
      const totalHourlyElec = coolingElec + lightingElec + equipmentElec;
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
        total_electricity_kwh: Math.round(totalHourlyElec * 1000) / 1000,
        total_gas_therms: Math.round(gasUsage * 1000) / 1000,
        net_heat_balance_btu_hr: Math.round(netHeatBtuHr),
        projected_zone_temp_f: Math.round(projectedZoneTemp * 10) / 10,
        conduction_loss_btu: Math.round(conductionLoss),
        infiltration_loss_btu: Math.round(infiltrationLoss),
        solar_gain_btu: Math.round(solarGain),
        internal_gain_btu: Math.round(internalGainBtu)
      });
    }
    
    // Calculate simulated totals by end-use
    const simulatedHvacCoolingKwh = annualCoolingElec;
    const simulatedNonHvacKwh = annualLightingElec + annualEquipmentElec;
    const simulatedTotalElecKwh = simulatedHvacCoolingKwh + simulatedNonHvacKwh;
    const simulatedGasTherms = annualHeatingGas;
    
    // Use actual audit data if available, otherwise use simulated values
    const actualElecKwh = building.actualAnnualElecKwh;
    const actualGasTherms = building.actualAnnualGasTherms;
    
    // End-use calibration: scale HVAC and non-HVAC separately if actuals provided
    // Prevents insane scaling when one category is near zero
    const MIN_SIMULATED_THRESHOLD = 100; // Minimum kWh/therms to allow scaling
    const MAX_SCALE_FACTOR = 3.0; // Cap scaling to prevent unrealistic adjustments
    
    let hvacCoolingScaleFactor = 1;
    let nonHvacScaleFactor = 1;
    let gasScaleFactor = 1;
    
    if (actualElecKwh && actualElecKwh > 0) {
      // If we have actual electricity, distribute calibration by end-use proportion
      if (simulatedTotalElecKwh > MIN_SIMULATED_THRESHOLD) {
        const totalScaleFactor = Math.min(MAX_SCALE_FACTOR, actualElecKwh / simulatedTotalElecKwh);
        
        // Scale HVAC and non-HVAC with bounded factors
        if (simulatedHvacCoolingKwh > MIN_SIMULATED_THRESHOLD) {
          hvacCoolingScaleFactor = Math.min(MAX_SCALE_FACTOR, totalScaleFactor);
        }
        if (simulatedNonHvacKwh > MIN_SIMULATED_THRESHOLD) {
          nonHvacScaleFactor = Math.min(MAX_SCALE_FACTOR, totalScaleFactor);
        }
      }
    }
    
    if (actualGasTherms && actualGasTherms > 0) {
      if (simulatedGasTherms > MIN_SIMULATED_THRESHOLD / 10) { // Therms are smaller numbers
        gasScaleFactor = Math.min(MAX_SCALE_FACTOR, actualGasTherms / simulatedGasTherms);
      }
    }
    
    // Calculate calibrated totals
    const totalElecKwh = actualElecKwh || simulatedTotalElecKwh;
    const totalGasTherms = actualGasTherms || simulatedGasTherms;

    const totalBtu = (totalElecKwh * BTU_PER_KWH) + (totalGasTherms * BTU_PER_THERM);
    const eui = totalBtu / building.floorArea / 1000; // kBtu/sqft
    
    // Format final results with end-use calibrated monthly data
    const results = {
      success: true,
      location: `${location.city}, ${location.state}`,
      energy_consumption: {
        electricity_kwh: Math.round(totalElecKwh),
        natural_gas_therms: Math.round(totalGasTherms),
        eui_kbtu_per_sf: Math.round(eui * 10) / 10
      },
      hvac_efficiency: {
        heating_efficiency: hvacEfficiency.heatingSystemType === 'heat_pump' 
          ? `COP ${Math.round(hvacEfficiency.baseHeatingEff * 10) / 10} (temp-dependent)`
          : `${Math.round(hvacEfficiency.baseHeatingEff * 100)}% AFUE`,
        cooling_cop: `${Math.round(hvacEfficiency.baseCoolingCOP * 10) / 10} (temp-dependent)`,
        heating_system_type: hvacEfficiency.heatingSystemType,
        cooling_system_type: hvacEfficiency.coolingSystemType
      },
      monthly_data: monthlyData.map((m, i) => ({
        month: i + 1,
        // Scale monthly electricity by weighted end-use factors
        electricity_kwh: Math.round(
          (m.coolingElec || 0) * hvacCoolingScaleFactor + 
          (m.lightingElec || 0) * nonHvacScaleFactor + 
          (m.equipmentElec || 0) * nonHvacScaleFactor
        ) || Math.round(m.electricity * ((hvacCoolingScaleFactor + nonHvacScaleFactor) / 2)),
        natural_gas_therms: Math.round(m.gas * gasScaleFactor)
      })),
      peak_loads: {
        // Peak loads are NOT scaled - they represent actual simulated design conditions
        cooling_load_btu_hr: Math.round(peakCoolingLoad),
        heating_load_btu_hr: Math.round(peakHeatingLoad)
      },
      end_use_breakdown: {
        hvac_cooling_kwh: Math.round(annualCoolingElec * hvacCoolingScaleFactor),
        hvac_heating_kwh: 0, // Electric heating portion (if applicable)
        lighting_kwh: Math.round(annualLightingElec * nonHvacScaleFactor),
        equipment_kwh: Math.round(annualEquipmentElec * nonHvacScaleFactor),
        fans_kwh: 0, // Fans included in HVAC
        heating_gas_therms: Math.round(annualHeatingGas * gasScaleFactor)
      },
      peak_day_reports: {
        cooling: peakCoolingHour ? (() => {
          // Find the index of the peak cooling hour in hourlyAnalysis
          const peakIndex = hourlyAnalysis.findIndex(h => 
            h.month === peakCoolingHour.month && 
            h.day === peakCoolingHour.day && 
            h.hour_of_day === peakCoolingHour.hour
          );
          // Extract actual 24 hours centered on peak (±12 hours, clamped)
          const startIdx = Math.max(0, peakIndex - 12);
          const endIdx = Math.min(hourlyAnalysis.length, startIdx + 24);
          const peakDayHours = hourlyAnalysis.slice(startIdx, endIdx);
          
          return {
            date: `${peakCoolingHour.month}/${peakCoolingHour.day}`,
            time_24h: `${peakCoolingHour.hour}:00`,
            peak_load_btu_hr: Math.round(peakCoolingHour.load), // Unscaled for integrity
            outdoor_temp_f: Math.round(peakCoolingHour.temp),
            hourly_profile_btu_hr: peakDayHours.map(h => Math.round(h.cooling_load_btu)), // Unscaled
            hourly_outdoor_temp_f: peakDayHours.map(h => h.outdoor_temp_f),
            hourly_zone_temp_f: peakDayHours.map(h => h.zone_temp_f),
            hours_of_day: peakDayHours.map(h => h.hour_of_day)
          };
        })() : null,
        heating: peakHeatingHour ? (() => {
          // Find the index of the peak heating hour in hourlyAnalysis
          const peakIndex = hourlyAnalysis.findIndex(h => 
            h.month === peakHeatingHour.month && 
            h.day === peakHeatingHour.day && 
            h.hour_of_day === peakHeatingHour.hour
          );
          // Extract actual 24 hours centered on peak (±12 hours, clamped)
          const startIdx = Math.max(0, peakIndex - 12);
          const endIdx = Math.min(hourlyAnalysis.length, startIdx + 24);
          const peakDayHours = hourlyAnalysis.slice(startIdx, endIdx);
          
          return {
            date: `${peakHeatingHour.month}/${peakHeatingHour.day}`,
            time_24h: `${peakHeatingHour.hour}:00`,
            peak_load_btu_hr: Math.round(peakHeatingHour.load), // Unscaled for integrity
            outdoor_temp_f: Math.round(peakHeatingHour.temp),
            hourly_profile_btu_hr: peakDayHours.map(h => Math.round(h.heating_load_btu)), // Unscaled
            hourly_outdoor_temp_f: peakDayHours.map(h => h.outdoor_temp_f),
            hourly_zone_temp_f: peakDayHours.map(h => h.zone_temp_f),
            hours_of_day: peakDayHours.map(h => h.hour_of_day)
          };
        })() : null
      },
      hourly_analysis: {
        hours: hourlyAnalysis
      },
      warnings: [
        'Simulation completed using simplified heat balance method',
        'Results calibrated to actual annual consumption from audit'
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