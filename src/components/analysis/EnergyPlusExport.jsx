
import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Download, FileText, Settings, Zap, AlertCircle } from "lucide-react";

/**
 * Enhanced EnergyPlus export component that generates detailed IDF files
 * for hourly energy simulations
 */
export default function EnergyPlusExport({ auditData }) {
    const [idfContent, setIdfContent] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [exportSettings, setExportSettings] = useState({
        includeDetailedHVAC: true,
        includeLightingSchedules: true,
        includeOccupancyProfiles: true,
        includeWeatherFile: true,
        simulationPeriod: 'annual'
    });

    const generateEnergyPlusIDF = () => {
        setIsGenerating(true);
        
        try {
            let idf = generateIDFHeader(auditData);
            idf += generateBuildingGeometry(auditData);
            idf += generateConstructions(auditData);
            idf += generateZones(auditData);
            idf += generateHVACSystems(auditData);
            idf += generateLightingSystems(auditData);
            idf += generateSchedules(auditData);
            idf += generateSimulationControls();
            idf += generateOutputRequests();
            
            setIdfContent(idf);
        } catch (error) {
            console.error('Error generating IDF:', error);
        }
        
        setIsGenerating(false);
    };

    const generateIDFHeader = (audit) => {
        return `!-Generator IDFEditor 1.50
!-Option SortedOrder

!-NOTE: All comments with '!-' are ignored by the IDFEditor and are generated automatically.
!-      Use '!' comments if they need to be retained when using the IDFEditor.

Version,
    24.1;                    !- Version Identifier

! ===== Energy Audit Building Model =====
! Generated from: ${audit.project_name || 'Energy Audit'}
! Building: ${audit.building_name || 'Unnamed Building'}
! Client: ${audit.client_name || 'Unknown Client'}
! Audit Date: ${audit.audit_date || 'Not specified'}

`;
    };

    const generateBuildingGeometry = (audit) => {
        const floorArea = audit.floor_area || 10000;
        const stories = audit.number_of_stories || 1;
        const floorHeight = 12; // Default 12ft floor height
        
        // Calculate building dimensions (assuming square building for simplicity)
        const buildingWidth = Math.sqrt(floorArea);
        const buildingLength = buildingWidth;
        const buildingHeight = stories * floorHeight;

        return `Building,
    ${audit.building_name || 'AuditBuilding'},           !- Name
    0,                       !- North Axis {deg}
    Suburbs,                 !- Terrain
    0.04,                    !- Loads Convergence Tolerance Value
    0.40,                    !- Temperature Convergence Tolerance Value {deltaC}
    FullInteriorAndExterior, !- Solar Distribution
    25,                      !- Maximum Number of Warmup Days
    6;                       !- Minimum Number of Warmup Days

GlobalGeometryRules,
    UpperLeftCorner,         !- Starting Vertex Position
    CounterClockWise,        !- Vertex Entry Direction
    World;                   !- Coordinate System

Zone,
    MainZone,                !- Name
    0,                       !- Direction of Relative North {deg}
    0,                       !- X Origin {m}
    0,                       !- Y Origin {m}
    0,                       !- Z Origin {m}
    1,                       !- Type
    1,                       !- Multiplier
    autocalculate,           !- Ceiling Height {m}
    autocalculate;           !- Volume {m3}

! Building Surfaces - Simplified Box Model
BuildingSurface:Detailed,
    MainZone_Floor,          !- Name
    Floor,                   !- Surface Type
    ${getFloorConstruction(audit)},  !- Construction Name
    MainZone,                !- Zone Name
    Ground,                  !- Outside Boundary Condition
    ,                        !- Outside Boundary Condition Object
    NoSun,                   !- Sun Exposure
    NoWind,                  !- Wind Exposure
    1.000000,                !- View Factor to Ground
    4,                       !- Number of Vertices
    0,0,0,                   !- X,Y,Z ==> Vertex 1 {m}
    ${buildingLength.toFixed(2)},0,0,              !- X,Y,Z ==> Vertex 2 {m}
    ${buildingLength.toFixed(2)},${buildingWidth.toFixed(2)},0,       !- X,Y,Z ==> Vertex 3 {m}
    0,${buildingWidth.toFixed(2)},0;               !- X,Y,Z ==> Vertex 4 {m}

`;
    };

    const generateConstructions = (audit) => {
        let constructions = `! ===== CONSTRUCTION DEFINITIONS =====

Material,
    Concrete Block,          !- Name
    MediumRough,            !- Roughness
    0.1014984,              !- Thickness {m}
    0.3805070,              !- Conductivity {W/m-K}
    608.7016,               !- Density {kg/m3}
    836.8000;               !- Specific Heat {J/kg-K}

Material,
    Insulation_R13,         !- Name
    MediumRough,            !- Roughness
    0.0889,                 !- Thickness {m}
    0.0432,                 !- Conductivity {W/m-K}
    265.0000,               !- Density {kg/m3}
    836.8000;               !- Specific Heat {J/kg-K}

Construction,
    ExteriorWall,           !- Name
    Concrete Block,         !- Outside Layer
    Insulation_R13;         !- Layer 2

Construction,
    InteriorFloor,          !- Name
    Concrete Block;         !- Outside Layer

WindowMaterial:Glazing,
    Clear3mm,               !- Name
    SpectralAverage,        !- Optical Data Type
    ,                       !- Window Glass Spectral Data Set Name
    0.003,                  !- Thickness {m}
    0.837,                  !- Solar Transmittance at Normal Incidence
    0.075,                  !- Front Side Solar Reflectance at Normal Incidence
    0.075,                  !- Back Side Solar Reflectance at Normal Incidence
    0.898,                  !- Visible Transmittance at Normal Incidence
    0.081,                  !- Front Side Visible Reflectance at Normal Incidence
    0.081,                  !- Back Side Visible Reflectance at Normal Incidence
    0.0,                    !- Infrared Transmittance at Normal Incidence
    0.84,                   !- Front Side Infrared Hemispherical Emissivity
    0.84,                   !- Back Side Infrared Hemispherical Emissivity
    0.9;                    !- Conductivity {W/m-K}

Construction,
    ExteriorWindow,         !- Name
    Clear3mm;               !- Outside Layer

`;
        return constructions;
    };

    const generateZones = (audit) => {
        const floorArea = audit.floor_area || 10000;
        const floorAreaM2 = floorArea * 0.092903; // Convert sq ft to m2
        
        return `! ===== ZONE DEFINITIONS =====

Zone,
    MainZone,                !- Name
    0,                       !- Direction of Relative North {deg}
    0,                       !- X Origin {m}
    0,                       !- Y Origin {m}
    0,                       !- Z Origin {m}
    1,                       !- Type
    1,                       !- Multiplier
    autocalculate,           !- Ceiling Height {m}
    ${floorAreaM2.toFixed(2)}; !- Volume {m3}

People,
    MainZone_People,         !- Name
    MainZone,                !- Zone or ZoneList Name
    Occupancy_Schedule,      !- Number of People Schedule Name
    Area/Person,             !- Number of People Calculation Method
    ,                        !- Number of People
    ${(floorAreaM2 / 9.29).toFixed(2)}, !- People per Zone Floor Area {person/m2}
    ,                        !- People per Person {person/person}
    0.3,                     !- Fraction Radiant
    ,                        !- Sensible Heat Fraction
    Activity_Schedule;       !- Activity Level Schedule Name

`;
    };

    const generateHVACSystems = (audit) => {
        if (!audit.hvac_systems || audit.hvac_systems.length === 0) {
            return `! No HVAC systems defined\n`;
        }

        let hvacIDF = `! ===== HVAC SYSTEMS =====\n`;
        
        audit.hvac_systems.forEach((system, index) => {
            if (system.system_type === 'packaged_unit' || system.system_type === 'split_system') {
                hvacIDF += generatePackagedSystem(system, index);
            } else if (system.system_type === 'heat_pump') {
                hvacIDF += generateHeatPumpSystem(system, index);
            }
        });

        return hvacIDF;
    };

    const generatePackagedSystem = (system, index) => {
        const systemName = `${system.system_name || 'HVAC_System'}_${index + 1}`;
        const capacity = parseFloat(system.capacity_btu) || 60000;
        const capacityW = capacity * 0.293071; // Convert BTU/hr to Watts

        return `
AirLoopHVAC,
    ${systemName},          !- Name
    ${systemName}_SupplyFan_List, !- Controller List Name
    ${systemName}_AvailabilityManagerAssignmentList, !- Availability Manager List Name
    autosize,               !- Design Supply Air Flow Rate {m3/s}
    ${systemName}_Air_Loop_Branches, !- Branch List Name
    ,                       !- Connector List Name
    ${systemName}_Supply_Inlet, !- Supply Side Inlet Node Name
    ${systemName}_Return_Outlet, !- Demand Side Outlet Node Name
    ${systemName}_Supply_Outlet, !- Supply Side Outlet Node Name
    ${systemName}_Demand_Inlet; !- Demand Side Inlet Node Name

AirLoopHVAC:ZoneSplitter,
    ${systemName}_Zone_Splitter, !- Name
    ${systemName}_Supply_Outlet, !- Inlet Node Name
    MainZone_Supply_Inlet;   !- Outlet 1 Node Name

AirLoopHVAC:ZoneMixer,
    ${systemName}_Zone_Mixer, !- Name
    ${systemName}_Demand_Inlet, !- Outlet Node Name
    MainZone_Return_Outlet;  !- Inlet 1 Node Name

`;
    };

    const generateHeatPumpSystem = (system, index) => {
        const systemName = `${system.system_name || 'HeatPump_System'}_${index + 1}`;
        const capacity = parseFloat(system.capacity_btu) || 60000;
        const capacityW = capacity * 0.293071; // Convert BTU/hr to Watts

        return `
AirLoopHVAC:UnitaryHeatPump:AirToAir,
    ${systemName},          !- Name
    HVAC_Schedule,           !- Availability Schedule Name
    MainZone_Supply_Inlet,   !- Air Inlet Node Name
    MainZone_Supply_Outlet,  !- Air Outlet Node Name
    autosize,               !- Supply Air Flow Rate During Cooling Operation {m3/s}
    autosize,               !- Supply Air Flow Rate During Heating Operation {m3/s}
    autosize,               !- Supply Air Flow Rate When No Cooling or Heating is Needed {m3/s}
    MainZone,               !- Controlling Zone or Thermostat Location
    ${systemName}_Fan,      !- Supply Air Fan Name
    ${systemName}_HeatingCoil, !- Heating Coil Name
    ${systemName}_CoolingCoil, !- Cooling Coil Name
    ${systemName}_SuppHeatingCoil; !- Supplemental Heating Coil Name

Fan:OnOff,
    ${systemName}_Fan,      !- Name
    HVAC_Schedule,          !- Availability Schedule Name
    0.7,                    !- Fan Total Efficiency
    600.0,                  !- Pressure Rise {Pa}
    autosize,               !- Maximum Flow Rate {m3/s}
    0.9,                    !- Motor Efficiency
    1.0,                    !- Motor In Airstream Fraction
    MainZone_Supply_Inlet,  !- Air Inlet Node Name
    ${systemName}_Fan_Outlet; !- Air Outlet Node Name

`;
    };

    const generateLightingSystems = (audit) => {
        if (!audit.lighting_systems || audit.lighting_systems.length === 0) {
            return `! No lighting systems defined\n`;
        }

        let lightingIDF = `! ===== LIGHTING SYSTEMS =====\n`;
        
        audit.lighting_systems.forEach((system, index) => {
            const totalWatts = (parseFloat(system.wattage_per_fixture) || 32) * (parseFloat(system.quantity) || 10);
            const wattsPerSqFt = totalWatts / (parseFloat(audit.floor_area) || 1000);

            lightingIDF += `
Lights,
    MainZone_Lights_${index + 1}, !- Name
    MainZone,                !- Zone or ZoneList Name
    Lighting_Schedule,       !- Schedule Name
    Watts/Area,              !- Design Level Calculation Method
    ,                        !- Lighting Level {W}
    ${wattsPerSqFt.toFixed(4)}, !- Watts per Zone Floor Area {W/m2}
    ,                        !- Watts per Person {W/person}
    0.3,                     !- Return Air Fraction
    0.4,                     !- Fraction Radiant
    0.1,                     !- Fraction Visible
    1,                       !- Fraction Replaceable
    General,                 !- End-Use Subcategory
    No;                      !- Return Air Fraction Calculated from Plenum Temperature

`;
        });

        return lightingIDF;
    };

    const generateSchedules = (audit) => {
        const occupancyHours = audit.occupancy_hours;
        const startHour = 8; // Default 8 AM start
        const endHour = occupancyHours?.hours_per_day ? startHour + parseFloat(occupancyHours.hours_per_day) : 18;

        return `! ===== SCHEDULES =====

ScheduleTypeLimits,
    Fraction,               !- Name
    0.0,                    !- Lower Limit Value
    1.0,                    !- Upper Limit Value
    CONTINUOUS;             !- Numeric Type

ScheduleTypeLimits,
    OnOff,                  !- Name
    0,                      !- Lower Limit Value
    1,                      !- Upper Limit Value
    DISCRETE;               !- Numeric Type

Schedule:Compact,
    Occupancy_Schedule,     !- Name
    Fraction,               !- Schedule Type Limits Name
    Through: 12/31,         !- Field 1
    For: Weekdays,          !- Field 2
    Until: ${String(startHour).padStart(2, '0')}:00, 0.0, !- Field 3
    Until: ${String(endHour).padStart(2, '0')}:00, 1.0,   !- Field 5
    Until: 24:00, 0.0,      !- Field 7
    For: SaturdaysSundays Holidays AllOtherDays, !- Field 8
    Until: 24:00, 0.0;      !- Field 9

Schedule:Compact,
    Lighting_Schedule,      !- Name
    Fraction,               !- Schedule Type Limits Name
    Through: 12/31,         !- Field 1
    For: Weekdays,          !- Field 2
    Until: ${String(startHour).padStart(2, '0')}:00, 0.1, !- Field 3
    Until: ${String(endHour).padStart(2, '0')}:00, 0.9,   !- Field 5
    Until: 24:00, 0.1,      !- Field 7
    For: SaturdaysSundays Holidays AllOtherDays, !- Field 8
    Until: 24:00, 0.05;     !- Field 9

Schedule:Compact,
    HVAC_Schedule,          !- Name
    Fraction,               !- Schedule Type Limits Name
    Through: 12/31,         !- Field 1
    For: Weekdays,          !- Field 2
    Until: ${String(Math.max(startHour - 1, 6)).padStart(2, '0')}:00, 0.0, !- Field 3
    Until: ${String(endHour + 2).padStart(2, '0')}:00, 1.0, !- Field 5
    Until: 24:00, 0.0,      !- Field 7
    For: SaturdaysSundays Holidays AllOtherDays, !- Field 8
    Until: 24:00, 0.0;      !- Field 9

`;
    };

    const generateSimulationControls = () => {
        return `! ===== SIMULATION CONTROLS =====

SimulationControl,
    Yes,                     !- Do Zone Sizing Calculation
    Yes,                     !- Do System Sizing Calculation
    Yes,                     !- Do Plant Sizing Calculation
    Yes,                     !- Run Simulation for Sizing Periods
    Yes;                     !- Run Simulation for Weather File Run Periods

RunPeriod,
    Annual,                  !- Name
    1,                       !- Begin Month
    1,                       !- Begin Day of Month
    ,                        !- Begin Year
    12,                      !- End Month
    31,                      !- End Day of Month
    ,                        !- End Year
    Sunday,                  !- Day of Week for Start Day
    Yes,                     !- Use Weather File Holidays and Special Days
    Yes,                     !- Use Weather File Daylight Saving Period
    No,                      !- Apply Weekend Holiday Rule
    Yes,                     !- Use Weather File Rain Indicators
    Yes;                     !- Use Weather File Snow Indicators

Timestep,4;

`;
    };

    const generateOutputRequests = () => {
        return `! ===== OUTPUT REQUESTS =====

Output:VariableDictionary,Regular;

Output:Surfaces:Drawing,DXF;

Output:Constructions,Constructions;

Output:Variable,*,Site Outdoor Air Drybulb Temperature,hourly;
Output:Variable,*,Zone Mean Air Temperature,hourly;
Output:Variable,*,Zone Air Relative Humidity,hourly;
Output:Variable,*,Zone Lights Electric Energy,hourly;
Output:Variable,*,Zone Electric Equipment Electric Energy,hourly;
Output:Variable,*,Facility Total Electric Demand Power,hourly;

Output:Meter,Electricity:Facility,hourly;
Output:Meter,Gas:Facility,hourly;
Output:Meter,InteriorLights:Electricity,hourly;
Output:Meter,InteriorEquipment:Electricity,hourly;
Output:Meter,Heating:Electricity,hourly;
Output:Meter,Cooling:Electricity,hourly;

OutputControl:Table:Style,
    HTML;                    !- Column Separator

Output:Table:SummaryReports,
    AllSummary;              !- Report 1 Name

`;
    };

    const getFloorConstruction = (audit) => {
        // Select construction based on building envelope data
        return 'InteriorFloor';
    };

    const downloadIDF = () => {
        if (!idfContent) {
            generateEnergyPlusIDF();
            return;
        }

        const blob = new Blob([idfContent], { type: 'text/plain' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${auditData.project_name || 'EnergyAudit'}_Model.idf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();
    };

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <FileText className="w-6 h-6 text-green-600" />
                        EnergyPlus Model Export
                    </CardTitle>
                    <p className="text-gray-600">
                        Generate detailed EnergyPlus IDF file for hourly energy simulation and advanced analysis
                    </p>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex gap-4">
                        <Button 
                            onClick={generateEnergyPlusIDF}
                            disabled={isGenerating}
                            className="bg-green-600 hover:bg-green-700"
                        >
                            {isGenerating ? (
                                <>
                                    <Settings className="w-4 h-4 mr-2 animate-spin" />
                                    Generating Model...
                                </>
                            ) : (
                                <>
                                    <Zap className="w-4 h-4 mr-2" />
                                    Generate EnergyPlus Model
                                </>
                            )}
                        </Button>
                        
                        {idfContent && (
                            <Button
                                onClick={downloadIDF}
                                variant="outline"
                            >
                                <Download className="w-4 h-4 mr-2" />
                                Download IDF File
                            </Button>
                        )}
                    </div>

                    {idfContent && (
                        <div className="space-y-4">
                            <Alert>
                                <AlertCircle className="w-4 h-4" />
                                <AlertDescription>
                                    <strong>Model Generated Successfully!</strong> The IDF file includes building geometry, 
                                    HVAC systems, lighting, and schedules based on your audit data. 
                                    Use with EnergyPlus software and appropriate weather files for detailed simulation.
                                </AlertDescription>
                            </Alert>
                            
                            <div>
                                <Label>Generated EnergyPlus IDF Content (Preview)</Label>
                                <Textarea
                                    value={idfContent.substring(0, 2000) + (idfContent.length > 2000 ? '\n\n... (truncated for preview - download full file)' : '')}
                                    readOnly
                                    className="h-64 font-mono text-sm"
                                />
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
