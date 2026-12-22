import { coordinates } from '../../../src/lib/weather.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.7.1';

function ft2ToM2(ft2) {
  return (parseFloat(ft2) || 0) * 0.092903;
}
function rIPToRSI(r_ip) {
  return (parseFloat(r_ip) || 0) * 0.1761101838;
}
async function fetchEpwHeader(epwUrl) {
  const res = await fetch(epwUrl);
  if (!res.ok) throw new Error(`Failed to fetch EPW: ${res.status}`);
  const text = await res.text();
  const firstLine = text.split(/\r?\n/)[0] || '';
  const parts = firstLine.split(',').map(s => s.trim());
  let loc = { name: 'UNKNOWN', latitude: 0, longitude: 0, time_zone: 0, elevation: 0 };
  if (parts[0]?.toUpperCase().startsWith('LOCATION')) {
    loc.name = parts[1] || 'UNKNOWN';
    loc.latitude = parseFloat(parts[6]) || 0;
    loc.longitude = parseFloat(parts[7]) || 0;
    loc.time_zone = parseFloat(parts[8]) || 0;
    loc.elevation = parseFloat(parts[9]) || 0;
  }
  return loc;
}
function pickDefaults(buildingType) {
  const map = {
    commercial: { lpd: 10.8, epd: 8, ppl_per_m2: 0.05 },
    industrial: { lpd: 8, epd: 15, ppl_per_m2: 0.02 },
    institutional: { lpd: 10, epd: 7, ppl_per_m2: 0.03 },
    residential: { lpd: 8, epd: 6, ppl_per_m2: 0.03 }
  };
  return map[buildingType] || map.commercial;
}
function buildSchedules(occHours) {
  const hours = Math.max(0, Math.min(24, parseFloat(occHours?.hours_per_day) || 8));
  const days = Math.max(0, Math.min(7, parseFloat(occHours?.days_per_week) || 5));
  const startHour = 8;
  const endHour = (startHour + hours) % 24;

  const weekdayBlock =
    endHour >= startHour
      ? `For: Weekdays, Until: ${String(startHour).padStart(2,'0')}:00, 0, Until: ${String(endHour).padStart(2,'0')}:00, 1, Until: 24:00, 0,`
      : `For: Weekdays, Until: ${String(endHour).padStart(2,'0')}:00, 1, Until: ${String(startHour).padStart(2,'0')}:00, 0, Until: 24:00, 1,`;

  const allOtherDays =
    days >= 7
      ? (endHour >= startHour
          ? `For: AllOtherDays, Until: ${String(startHour).padStart(2,'0')}:00, 0, Until: ${String(endHour).padStart(2,'0')}:00, 1, Until: 24:00, 0;`
          : `For: AllOtherDays, Until: ${String(endHour).padStart(2,'0')}:00, 1, Until: ${String(startHour).padStart(2,'0')}:00, 0, Until: 24:00, 1;`)
      : `For: AllOtherDays, Until: 24:00, 0;`;

  return { weekdayBlock, allOtherDays };
}
function rectangleFromArea(area_m2, aspect = 1.5) {
  const width = Math.sqrt(area_m2 / aspect);
  const length = width * aspect;
  return { width, length };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const { audit_id, weather_file_url, weather_file_uri } = await req.json();

    if (!audit_id) {
      return Response.json({ success: false, error: 'audit_id is required' }, { status: 400 });
    }

    // Load audit
    const audits = await base44.entities.EnergyAudit.list();
    const audit = audits.find(a => a.id === audit_id);
    if (!audit) {
      return Response.json({ success: false, error: `Audit ${audit_id} not found` }, { status: 404 });
    }

    // Site comes from the weather file when one is given, otherwise from the audit's own location
    let epwUrl = weather_file_url || null;
    if (!epwUrl && weather_file_uri) {
      const { signed_url } = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
        file_uri: weather_file_uri,
        expires_in: 7200
      });
      epwUrl = signed_url;
    }
    let site = null;
    let warning = null;
    if (epwUrl) {
      site = await fetchEpwHeader(epwUrl);
      if (site.latitude === 0 && site.longitude === 0) {
        return Response.json({ success: false, error: 'That weather file has no location in its first line. Choose an .epw file.' }, { status: 400 });
      }
    } else {
      const at = await coordinates(audit.location).catch(() => null);
      if (at) {
        site = {
          name: [audit.location?.city, audit.location?.state].filter(Boolean).join(' ') || 'Site',
          latitude: at.lat,
          longitude: at.lon,
          time_zone: Math.round(at.lon / 15),
          elevation: 0
        };
      } else {
        // EnergyPlus takes the site from the weather file at run time, so a placeholder still works
        site = { name: 'Placeholder site (centre of the US)', latitude: 39.8, longitude: -98.6, time_zone: -6, elevation: 0 };
        warning = "The building's location could not be looked up, so this file has a placeholder site. EnergyPlus uses the site of the weather file you run it with.";
      }
    }

    // Geometry from audit
    const stories = parseInt(audit.number_of_stories) || 1;
    const floorAreaFt2 = parseFloat(audit.floor_area) || 1000;
    const totalAreaM2 = ft2ToM2(floorAreaFt2);
    const footprintM2 = totalAreaM2 / Math.max(1, stories);
    const { width, length } = rectangleFromArea(footprintM2, 1.5);
    const height = 3.05; // m single zone height

    // Envelope from audit (R in IP to RSI)
    const env = audit.building_envelope || {};
    const wallRSI = env.wall_construction?.insulation_r_value ? rIPToRSI(env.wall_construction.insulation_r_value) : 2.0;
    const roofRSI = env.roof_construction?.insulation_r_value ? rIPToRSI(env.roof_construction.insulation_r_value) : 3.5;
    const floorRSI = 1.0;

    const occ = audit.occupancy_hours || {};
    const { weekdayBlock, allOtherDays } = buildSchedules(occ);
    const defaults = pickDefaults(audit.building_type);

    // Vertices (origin at 0,0,0). Floor at z=0, Roof at z=height
    const v1 = { x: 0.0, y: 0.0 };
    const v2 = { x: length, y: 0.0 };
    const v3 = { x: length, y: width };
    const v4 = { x: 0.0, y: width };

    const idf = `
Version, 24.1;

Timestep, 6;

SimulationControl,
  Yes,  !- Do Zone Sizing Calculation
  Yes,  !- Do System Sizing Calculation
  Yes,  !- Do Plant Sizing Calculation
  Yes,  !- Run Simulation for Sizing Periods
  Yes;  !- Run Simulation for Weather File Run Periods


! ========= RUN PERIOD =========
RunPeriod,
  Annual,           !- Name
  1,                !- Begin Month
  1,                !- Begin Day of Month
  12,               !- End Month
  31,               !- End Day of Month
  UseWeatherFile,   !- Day of Week for Start Day
  Yes,              !- Use Weather File Holidays and Special Days
  Yes,              !- Use Weather File Daylight Saving Period
  Yes,              !- Apply Weekend Holiday Rule
  Yes,              !- Use Weather File Rain Indicators
  Yes;              !- Use Weather File Snow Indicators


! ========= DESIGN DAYS (REQUIRED FOR SIZING) =========
SizingPeriod:DesignDay,
  Winter Design Day,  !- Name
  1,                  !- Month
  21,                 !- Day of Month
  WinterDesignDay,    !- Day Type
  -10.0,              !- Maximum Dry-Bulb Temperature {C}
  0.0,                !- Daily Dry-Bulb Temperature Range {deltaC}
  DefaultMultipliers, !- Dry-Bulb Temperature Range Modifier Type
  ,                   !- Dry-Bulb Temperature Range Modifier Day Schedule Name
  Wetbulb,            !- Humidity Condition Type
  -10.0,              !- Wetbulb or DewPoint at Maximum Dry-Bulb {C}
  ,                   !- Humidity Condition Day Schedule Name
  ,                   !- Humidity Ratio at Maximum Dry-Bulb {kgWater/kgDryAir}
  ,                   !- Enthalpy at Maximum Dry-Bulb {J/kg}
  ,                   !- Daily Wet-Bulb Temperature Range {deltaC}
  101325,             !- Barometric Pressure {Pa}
  3.0,                !- Wind Speed {m/s}
  300,                !- Wind Direction {deg}
  No,                 !- Rain Indicator
  No,                 !- Snow Indicator
  No,                 !- Daylight Saving Time Indicator
  ASHRAEClearSky,     !- Solar Model Indicator
  ,                   !- Beam Solar Day Schedule Name
  ,                   !- Diffuse Solar Day Schedule Name
  ,                   !- ASHRAE Clear Sky Optical Depth for Beam Irradiance (taub)
  ,                   !- ASHRAE Clear Sky Optical Depth for Diffuse Irradiance (taud)
  0.0;                !- Sky Clearness

SizingPeriod:DesignDay,
  Summer Design Day,  !- Name
  7,                  !- Month
  21,                 !- Day of Month
  SummerDesignDay,    !- Day Type
  35.0,               !- Maximum Dry-Bulb Temperature {C}
  12.0,               !- Daily Dry-Bulb Temperature Range {deltaC}
  DefaultMultipliers, !- Dry-Bulb Temperature Range Modifier Type
  ,                   !- Dry-Bulb Temperature Range Modifier Day Schedule Name
  Wetbulb,            !- Humidity Condition Type
  17.0,               !- Wetbulb or DewPoint at Maximum Dry-Bulb {C}
  ,                   !- Humidity Condition Day Schedule Name
  ,                   !- Humidity Ratio at Maximum Dry-Bulb {kgWater/kgDryAir}
  ,                   !- Enthalpy at Maximum Dry-Bulb {J/kg}
  ,                   !- Daily Wet-Bulb Temperature Range {deltaC}
  101325,             !- Barometric Pressure {Pa}
  3.0,                !- Wind Speed {m/s}
  240,                !- Wind Direction {deg}
  No,                 !- Rain Indicator
  No,                 !- Snow Indicator
  No,                 !- Daylight Saving Time Indicator
  ASHRAEClearSky,     !- Solar Model Indicator
  ,                   !- Beam Solar Day Schedule Name
  ,                   !- Diffuse Solar Day Schedule Name
  ,                   !- ASHRAE Clear Sky Optical Depth for Beam Irradiance (taub)
  ,                   !- ASHRAE Clear Sky Optical Depth for Diffuse Irradiance (taud)
  0.0;                !- Sky Clearness


! ========= SITE / BUILDING / GEOMETRY =========
Site:Location,
  ${site.name},
  ${site.latitude},
  ${site.longitude},
  ${site.time_zone},
  ${site.elevation};

Building,
  AuditBuilding,               !- Name
  0.0,                         !- North Axis {deg}
  City,                        !- Terrain
  0.04,                        !- Loads Convergence Tolerance Value
  0.4,                         !- Temperature Convergence Tolerance Value {deltaC}
  FullInteriorAndExterior,     !- Solar Distribution
  25;                          !- Maximum Number of Warmup Days

GlobalGeometryRules,
  UpperLeftCorner,     !- Starting Vertex Position
  Counterclockwise,    !- Vertex Entry Direction
  World;               !- Coordinate System

Zone,
  MainZone,            !- Name
  0,                   !- Direction of Relative North {deg}
  0, 0, 0,             !- X,Y,Z {m}
  1,                   !- Type
  1,                   !- Multiplier
  autocalculate,       !- Ceiling Height {m}
  autocalculate;       !- Volume {m3}


! ========= MATERIALS / CONSTRUCTIONS =========
Material:NoMass,
  Wall_R,              !- Name
  Rough,               !- Roughness
  ${wallRSI.toFixed(3)};               !- Thermal Resistance {m2-K/W}

Material:NoMass,
  Roof_R,              !- Name
  Rough,               !- Roughness
  ${roofRSI.toFixed(3)};               !- Thermal Resistance {m2-K/W}

Material:NoMass,
  Floor_R,             !- Name
  Rough,               !- Roughness
  ${floorRSI.toFixed(3)};               !- Thermal Resistance {m2-K/W}

Construction,
  Ext_Wall,            !- Name
  Wall_R;              !- Outside Layer

Construction,
  Roof_Const,          !- Name
  Roof_R;              !- Outside Layer

Construction,
  Slab_Const,          !- Name
  Floor_R;             !- Outside Layer


! ========= SURFACES (CLEAN, VALID FIELD ALIGNMENT) =========
BuildingSurface:Detailed,
  MainZone_Floor,      !- Name
  Floor,               !- Surface Type
  Slab_Const,          !- Construction Name
  MainZone,            !- Zone Name
  Ground,              !- Outside Boundary Condition
  ,                    !- Outside Boundary Condition Object
  NoSun,               !- Sun Exposure
  NoWind,              !- Wind Exposure
  1.0,                 !- View Factor to Ground
  4,                   !- Number of Vertices
  ${v1.x.toFixed(2)},  ${v1.y.toFixed(2)},  0.00,  !- Vertex 1 (X,Y,Z)
  ${v2.x.toFixed(2)}, ${v2.y.toFixed(2)},  0.00,  !- Vertex 2
  ${v3.x.toFixed(2)}, ${v3.y.toFixed(2)}, 0.00,  !- Vertex 3
  ${v4.x.toFixed(2)},  ${v4.y.toFixed(2)},  0.00;  !- Vertex 4

BuildingSurface:Detailed,
  MainZone_Roof,       !- Name
  Roof,                !- Surface Type
  Roof_Const,          !- Construction Name
  MainZone,            !- Zone Name
  Outdoors,            !- Outside Boundary Condition
  ,                    !- Outside Boundary Condition Object
  SunExposed,          !- Sun Exposure
  WindExposed,         !- Wind Exposure
  0.0,                 !- View Factor to Ground
  4,                   !- Number of Vertices
  ${v4.x.toFixed(2)},  ${v4.y.toFixed(2)}, ${height.toFixed(2)},  !- Vertex 1
  ${v3.x.toFixed(2)}, ${v3.y.toFixed(2)}, ${height.toFixed(2)},  !- Vertex 2
  ${v2.x.toFixed(2)}, ${v2.y.toFixed(2)},  ${height.toFixed(2)},  !- Vertex 3
  ${v1.x.toFixed(2)},  ${v1.y.toFixed(2)},  ${height.toFixed(2)};  !- Vertex 4

BuildingSurface:Detailed,
  MainZone_Wall_South, !- Name
  Wall,                !- Surface Type
  Ext_Wall,            !- Construction Name
  MainZone,            !- Zone Name
  Outdoors,            !- Outside Boundary Condition
  ,                    !- Outside Boundary Condition Object
  SunExposed,          !- Sun Exposure
  WindExposed,         !- Wind Exposure
  0.5,                 !- View Factor to Ground
  4,                   !- Number of Vertices
  ${v1.x.toFixed(2)},  ${v1.y.toFixed(2)},  0.00,  !- Vertex 1
  ${v2.x.toFixed(2)}, ${v2.y.toFixed(2)},  0.00,  !- Vertex 2
  ${v2.x.toFixed(2)}, ${v2.y.toFixed(2)},  ${height.toFixed(2)},  !- Vertex 3
  ${v1.x.toFixed(2)},  ${v1.y.toFixed(2)},  ${height.toFixed(2)};  !- Vertex 4

BuildingSurface:Detailed,
  MainZone_Wall_East,  !- Name
  Wall,                !- Surface Type
  Ext_Wall,            !- Construction Name
  MainZone,            !- Zone Name
  Outdoors,            !- Outside Boundary Condition
  ,                    !- Outside Boundary Condition Object
  SunExposed,          !- Sun Exposure
  WindExposed,         !- Wind Exposure
  0.5,                 !- View Factor to Ground
  4,                   !- Number of Vertices
  ${v2.x.toFixed(2)}, ${v2.y.toFixed(2)},  0.00,  !- Vertex 1
  ${v3.x.toFixed(2)}, ${v3.y.toFixed(2)}, 0.00,  !- Vertex 2
  ${v3.x.toFixed(2)}, ${v3.y.toFixed(2)}, ${height.toFixed(2)},  !- Vertex 3
  ${v2.x.toFixed(2)}, ${v2.y.toFixed(2)},  ${height.toFixed(2)};  !- Vertex 4

BuildingSurface:Detailed,
  MainZone_Wall_North, !- Name
  Wall,                !- Surface Type
  Ext_Wall,            !- Construction Name
  MainZone,            !- Zone Name
  Outdoors,            !- Outside Boundary Condition
  ,                    !- Outside Boundary Condition Object
  SunExposed,          !- Sun Exposure
  WindExposed,         !- Wind Exposure
  0.5,                 !- View Factor to Ground
  4,                   !- Number of Vertices
  ${v3.x.toFixed(2)}, ${v3.y.toFixed(2)}, 0.00,  !- Vertex 1
  ${v4.x.toFixed(2)},  ${v4.y.toFixed(2)},  0.00,  !- Vertex 2
  ${v4.x.toFixed(2)},  ${v4.y.toFixed(2)},  ${height.toFixed(2)},  !- Vertex 3
  ${v3.x.toFixed(2)}, ${v3.y.toFixed(2)}, ${height.toFixed(2)};  !- Vertex 4

BuildingSurface:Detailed,
  MainZone_Wall_West,  !- Name
  Wall,                !- Surface Type
  Ext_Wall,            !- Construction Name
  MainZone,            !- Zone Name
  Outdoors,            !- Outside Boundary Condition
  ,                    !- Outside Boundary Condition Object
  SunExposed,          !- Sun Exposure
  WindExposed,         !- Wind Exposure
  0.5,                 !- View Factor to Ground
  4,                   !- Number of Vertices
  ${v4.x.toFixed(2)},  ${v4.y.toFixed(2)},  0.00,  !- Vertex 1
  ${v1.x.toFixed(2)},  ${v1.y.toFixed(2)},  0.00,  !- Vertex 2
  ${v1.x.toFixed(2)},  ${v1.y.toFixed(2)},  ${height.toFixed(2)},  !- Vertex 3
  ${v4.x.toFixed(2)},  ${v4.y.toFixed(2)},  ${height.toFixed(2)};  !- Vertex 4


! ========= SCHEDULE TYPES =========

ScheduleTypeLimits,
  Fraction, 0, 1, CONTINUOUS;

ScheduleTypeLimits,
  AnyNumber;

ScheduleTypeLimits,
  ControlType, , , DISCRETE;


! ========= SCHEDULES =========
Schedule:Compact,
  Occ_Schedule, Fraction,
  Through: 12/31,
  ${weekdayBlock}
  ${allOtherDays}

Schedule:Compact,
  Equip_Schedule, Fraction,
  Through: 12/31,
  ${weekdayBlock}
  ${allOtherDays}

Schedule:Compact,
  Lights_Schedule, Fraction,
  Through: 12/31,
  ${weekdayBlock}
  ${allOtherDays}

Schedule:Compact,
  MainZone_ControlType_SCH, ControlType,
  Through: 12/31,
  For: AllDays, Until: 24:00, DualSetpoint;

Schedule:Compact,
  Heat_Setpoint_SCH, AnyNumber,
  Through: 12/31,
  For: AllDays, Until: 24:00, 20.0;

Schedule:Compact,
  Cool_Setpoint_SCH, AnyNumber,
  Through: 12/31,
  For: AllDays, Until: 24:00, 24.0;

Schedule:Compact,
  People_Activity_SCH, AnyNumber,
  Through: 12/31,
  For: AllDays, Until: 24:00, 120;


! ========= INTERNAL GAINS =========
People,
  MainZone_People,      !- Name
  MainZone,             !- Zone or ZoneList Name
  Occ_Schedule,         !- Number of People Schedule Name
  People/Area,          !- Number of People Calculation Method
  ,                     !- Number of People
  ${defaults.ppl_per_m2.toFixed(3)},                !- People per Floor Area {person/m2}
  ,                     !- Floor Area per Person {m2/person}
  0.3,                  !- Fraction Radiant
  ,                     !- Sensible Heat Fraction
  People_Activity_SCH;  !- Activity Level Schedule Name

Lights,
  MainZone_Lights,      !- Name
  MainZone,             !- Zone or ZoneList Name
  Lights_Schedule,      !- Schedule Name
  Watts/Area,           !- Design Level Calculation Method
  ,                     !- Lighting Level {W}
  ${defaults.lpd.toFixed(2)};                !- Watts per Zone Floor Area {W/m2}

ElectricEquipment,
  MainZone_Plugs,       !- Name
  MainZone,             !- Zone or ZoneList Name
  Equip_Schedule,       !- Schedule Name
  Watts/Area,           !- Design Level Calculation Method
  ,                     !- Design Level {W}
  ${defaults.epd.toFixed(2)};                 !- Watts per Zone Floor Area {W/m2}


! ========= THERMOSTAT =========
ThermostatSetpoint:DualSetpoint,
  Thermostat_Dual,      !- Name
  Heat_Setpoint_SCH,    !- Heating Setpoint Temperature Schedule Name
  Cool_Setpoint_SCH;    !- Cooling Setpoint Temperature Schedule Name

ZoneControl:Thermostat,
  MainZone_Tstat,              !- Name
  MainZone,                    !- Zone or ZoneList Name
  MainZone_ControlType_SCH,    !- Control Type Schedule Name
  ThermostatSetpoint:DualSetpoint, !- Control 1 Object Type
  Thermostat_Dual;             !- Control 1 Name


! ========= ZONE HVAC CONNECTIONS (VALID NODELIST SETUP) =========
ZoneHVAC:EquipmentList,
  MainZone_EquipList,              !- Name
  SequentialLoad,                  !- Load Distribution Scheme
  ZoneHVAC:IdealLoadsAirSystem,    !- Zone Equipment 1 Object Type
  MainZone_IdealLoads,             !- Zone Equipment 1 Name
  1,                               !- Zone Equipment 1 Cooling Sequence
  1;                               !- Zone Equipment 1 Heating or No-Load Sequence

ZoneHVAC:EquipmentConnections,
  MainZone,              !- Zone Name
  MainZone_EquipList,    !- Zone Conditioning Equipment List Name
  MainZone_InletNodes,   !- Zone Air Inlet Node or NodeList Name
  MainZone_ExhaustNodes, !- Zone Air Exhaust Node or NodeList Name
  MainZone_AirNode,      !- Zone Air Node Name
  MainZone_ReturnNodes;  !- Zone Return Air Node or NodeList Name

NodeList,
  MainZone_InletNodes,
  MainZone_SupplyInlet;

NodeList,
  MainZone_ExhaustNodes,
  MainZone_Exhaust;

NodeList,
  MainZone_ReturnNodes,
  MainZone_Return;

ZoneHVAC:IdealLoadsAirSystem,
  MainZone_IdealLoads,   !- Name
  ,                      !- Availability Schedule Name
  MainZone_SupplyInlet,  !- Zone Supply Air Node Name
  MainZone_Exhaust;      !- Zone Exhaust Air Node Name


! ========= OUTPUT =========
Output:Table:SummaryReports,
  AllSummary;

Output:Variable,
  MainZone, Zone Mean Air Temperature, Hourly;

Output:Variable,
  MainZone, Zone Ideal Loads Supply Air Total Heating Rate, Hourly;

Output:Variable,
  MainZone, Zone Ideal Loads Supply Air Total Cooling Rate, Hourly;`;

    return Response.json({
      success: true,
      idf_content: warning ? `! ${warning}\n${idf}` : idf,
      warning,
      meta: {
        site,
        total_area_m2: totalAreaM2,
        footprint_m2: footprintM2,
        width_m: width,
        length_m: length,
        height_m: height
      }
    });
  } catch (error) {
    return Response.json({ success: false, error: error.message, stack: error.stack }, { status: 500 });
  }
});