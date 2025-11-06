
import React from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, Home, Square, Wind, Copy } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import BulkImportModal from './BulkImportModal';
import { conversions, formatNumber } from './UnitConversionHelper';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Calculator, Layers } from 'lucide-react'; // Added Calculator and Layers icons

export default function BuildingEnvelopeStep({ data, updateData }) {
  const updateBuildingEnvelope = (section, field, value) => {
    updateData({
      building_envelope: {
        ...data.building_envelope,
        [section]: {
          ...data.building_envelope?.[section],
          [field]: value
        }
      }
    });
  };

  // Helper function to update the entire windows array
  const updateWindows = (newWindows) => {
    updateData({
      windows_doors: {
        ...data.windows_doors,
        windows: newWindows
      }
    });
  };

  const addWindow = () => {
    const newWindow = {
      location: "",
      window_type: "",
      frame_material: "",
      quantity: "",
      total_area_sqft: "",
      condition: "",
      age_years: "",
      orientation: "",
      shading_devices: ""
    };
    updateWindows([...(data.windows_doors?.windows || []), newWindow]);
  };

  const updateWindow = (index, field, value) => {
    const updatedWindows = [...(data.windows_doors?.windows || [])];
    updatedWindows[index] = {
      ...updatedWindows[index],
      [field]: value
    };
    updateWindows(updatedWindows);
  };

  const removeWindow = (index) => {
    const updatedWindows = (data.windows_doors?.windows || []).filter((_, i) => i !== index);
    updateWindows(updatedWindows);
  };

  const duplicateWindow = (index) => {
    const windowToDuplicate = { ...data.windows_doors.windows[index] };
    // Append "(Copy)" to the location for the duplicated item
    windowToDuplicate.location = `${windowToDuplicate.location || 'Unnamed'} (Copy)`;
    const updatedWindows = [...(data.windows_doors?.windows || [])];
    updatedWindows.splice(index + 1, 0, windowToDuplicate); // Insert duplicated item right after the original
    updateWindows(updatedWindows);
  };

  // Helper function to update the entire doors array
  const updateDoors = (newDoors) => {
    updateData({
      windows_doors: {
        ...data.windows_doors,
        doors: newDoors
      }
    });
  };

  const addDoor = () => {
    const newDoor = {
      location: "",
      door_type: "",
      quantity: "",
      condition: "",
      weatherstripping: false,
      storm_door: false
    };
    updateDoors([...(data.windows_doors?.doors || []), newDoor]);
  };

  const updateDoor = (index, field, value) => {
    const updatedDoors = [...(data.windows_doors?.doors || [])];
    updatedDoors[index] = {
      ...updatedDoors[index],
      [field]: value
    };
    updateDoors(updatedDoors);
  };

  const removeDoor = (index) => {
    const updatedDoors = (data.windows_doors?.doors || []).filter((_, i) => i !== index);
    updateDoors(updatedDoors);
  };

  const duplicateDoor = (index) => {
    const doorToDuplicate = { ...data.windows_doors.doors[index] };
    // Append "(Copy)" to the location for the duplicated item
    doorToDuplicate.location = `${doorToDuplicate.location || 'Unnamed'} (Copy)`;
    const updatedDoors = [...(data.windows_doors?.doors || [])];
    updatedDoors.splice(index + 1, 0, doorToDuplicate); // Insert duplicated item right after the original
    updateDoors(updatedDoors);
  };

  // NEW: Sample data for windows bulk import
  const sampleWindowData = [
    { location: 'Front Facade', window_type: 'double_pane', frame_material: 'vinyl', quantity: 20, total_area_sqft: 400, condition: 'good', age_years: 10, orientation: 'south', shading_devices: 'None' },
    { location: 'East Wall', window_type: 'single_pane', frame_material: 'aluminum', quantity: 10, total_area_sqft: 150, condition: 'poor', age_years: 25, orientation: 'east', shading_devices: 'None' }
  ];

  // NEW: Handle bulk import for windows
  const handleWindowsBulkImport = (importedItems) => {
    const validItems = importedItems.filter(item => 
      item.window_type && item.quantity // Basic validation
    );
    
    updateData({
      windows_doors: {
        ...data.windows_doors,
        windows: [...(data.windows_doors?.windows || []), ...validItems]
      }
    });
  };

  // NEW: R-value to U-value quick calculator display (state defined but not directly used in provided JSX)
  const [showRCalculator, setShowRCalculator] = React.useState(false);

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-xl font-semibold text-gray-900">Building Envelope Assessment</h3>
        <p className="text-gray-600">Document the thermal boundary components - walls, roof, foundation, windows, and doors</p>
      </div>

      {/* NEW: R-value / U-value quick reference */}
      <Alert className="border-blue-200 bg-blue-50">
        <Calculator className="h-4 w-4 text-blue-600" />
        <AlertDescription>
          <strong>R-value Reference:</strong> Wall R-13 to R-21, Roof R-30 to R-49 (varies by climate zone).
          <span className="ml-2 text-xs">U-value = 1/R-value</span>
        </AlertDescription>
      </Alert>

      {/* Wall Construction */}
      <Card> {/* Removed bg-gray-50 as per implied change in outline */}
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-gray-600" /> {/* Changed Home to Layers icon */}
            Wall Construction
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Wall Type</Label>
              <Select
                value={data.building_envelope?.wall_construction?.type}
                onValueChange={(value) => updateBuildingEnvelope('wall_construction', 'type', value)}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder="Select wall type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="wood_frame">Wood Frame</SelectItem>
                  <SelectItem value="masonry">Masonry</SelectItem>
                  <SelectItem value="steel_frame">Steel Frame</SelectItem>
                  <SelectItem value="concrete">Concrete</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Insulation Type</Label>
              <Select
                value={data.building_envelope?.wall_construction?.insulation_type}
                onValueChange={(value) => updateBuildingEnvelope('wall_construction', 'insulation_type', value)}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder="Select insulation" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fiberglass">Fiberglass Batts</SelectItem>
                  <SelectItem value="cellulose">Cellulose</SelectItem>
                  <SelectItem value="foam">Spray Foam</SelectItem>
                  <SelectItem value="rigid_foam">Rigid Foam</SelectItem>
                  <SelectItem value="none">No Insulation</SelectItem>
                  <SelectItem value="unknown">Unknown</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="wall_r_value">Insulation R-Value (h·ft²·°F/BTU)</Label> {/* Added htmlFor and unit */}
              <Input
                id="wall_r_value" {/* Added id */}
                type="number"
                value={data.building_envelope?.wall_construction?.insulation_r_value || ''} {/* Handles undefined for controlled input */}
                onChange={(e) => updateBuildingEnvelope('wall_construction', 'insulation_r_value', parseFloat(e.target.value))}
                placeholder="e.g., 13"
                className="bg-white"
              />
              {data.building_envelope?.wall_construction?.insulation_r_value && (
                <p className="text-xs text-gray-500">
                  U-value: {formatNumber(conversions.r_to_u(parseFloat(data.building_envelope.wall_construction.insulation_r_value)), 3)} BTU/(h·ft²·°F)
                  {' | '}
                  RSI: {formatNumber(conversions.r_ip_to_rsi(parseFloat(data.building_envelope.wall_construction.insulation_r_value)), 2)} m²·K/W
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Condition</Label>
              <Select
                value={data.building_envelope?.wall_construction?.condition}
                onValueChange={(value) => updateBuildingEnvelope('wall_construction', 'condition', value)}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder="Select condition" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="excellent">Excellent</SelectItem>
                  <SelectItem value="good">Good</SelectItem>
                  <SelectItem value="fair">Fair</SelectItem>
                  <SelectItem value="poor">Poor</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Roof Construction */}
      <Card> {/* Removed bg-blue-50 as per implied change in outline */}
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Square className="w-5 h-5 text-blue-600" />
            Roof Construction
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Roof Type</Label>
              <Select
                value={data.building_envelope?.roof_construction?.type}
                onValueChange={(value) => updateBuildingEnvelope('roof_construction', 'type', value)}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder="Select roof type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pitched">Pitched</SelectItem>
                  <SelectItem value="flat">Flat</SelectItem>
                  <SelectItem value="hip">Hip</SelectItem>
                  <SelectItem value="gable">Gable</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Roof Material</Label>
              <Select
                value={data.building_envelope?.roof_construction?.material}
                onValueChange={(value) => updateBuildingEnvelope('roof_construction', 'material', value)}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder="Select material" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asphalt_shingle">Asphalt Shingle</SelectItem>
                  <SelectItem value="metal">Metal</SelectItem>
                  <SelectItem value="tile">Tile</SelectItem>
                  <SelectItem value="membrane">Membrane</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="roof_r_value">Insulation R-Value (h·ft²·°F/BTU)</Label> {/* Added htmlFor and unit */}
              <Input
                id="roof_r_value" {/* Added id */}
                type="number"
                value={data.building_envelope?.roof_construction?.insulation_r_value || ''} {/* Handles undefined for controlled input */}
                onChange={(e) => updateBuildingEnvelope('roof_construction', 'insulation_r_value', parseFloat(e.target.value))}
                placeholder="e.g., 30"
                className="bg-white"
              />
              {data.building_envelope?.roof_construction?.insulation_r_value && (
                <p className="text-xs text-gray-500">
                  U-value: {formatNumber(conversions.r_to_u(parseFloat(data.building_envelope.roof_construction.insulation_r_value)), 3)} BTU/(h·ft²·°F)
                  {' | '}
                  RSI: {formatNumber(conversions.r_ip_to_rsi(parseFloat(data.building_envelope.roof_construction.insulation_r_value)), 2)} m²·K/W
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Age (Years)</Label>
              <Input
                type="number"
                value={data.building_envelope?.roof_construction?.age_years}
                onChange={(e) => updateBuildingEnvelope('roof_construction', 'age_years', parseInt(e.target.value))}
                placeholder="e.g., 15"
                className="bg-white"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Windows */}
      <div className="space-y-6">
        <Card> {/* Removed bg-green-50 as per implied change in outline */}
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Square className="w-5 h-5 text-green-600" />
              Windows ({data.windows_doors?.windows?.length || 0})
            </CardTitle>
            <div className="flex items-center gap-2"> {/* Grouped buttons */}
              <BulkImportModal 
                itemType="Windows"
                onImport={handleWindowsBulkImport}
                sampleData={sampleWindowData}
              />
              <Button onClick={addWindow} variant="outline" size="sm">
                <Plus className="w-4 h-4 mr-2" />
                Add Window
              </Button>
            </div>
          </CardHeader>
          {/* No CardContent here for the main header card - individual window cards follow directly */}
        </Card>
        {(data.windows_doors?.windows || []).map((window, index) => (
          <Card key={index} className="bg-white shadow-md"> {/* Individual window card with shadow */}
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg"> {/* Dynamic title */}
                Window Entry {index + 1}: {window.location || "Unnamed"}
              </CardTitle>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => duplicateWindow(index)}
                  className="text-blue-500 hover:text-blue-700"
                >
                  <Copy className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => removeWindow(index)}
                  className="text-red-500 hover:text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Location</Label>
                <Input
                  value={window.location}
                  onChange={(e) => updateWindow(index, 'location', e.target.value)}
                  placeholder="e.g., South facade, Conference room"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Window Type</Label>
                <Select
                  value={window.window_type}
                  onValueChange={(value) => updateWindow(index, 'window_type', value)}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select window type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="single_pane">Single Pane</SelectItem>
                    <SelectItem value="double_pane">Double Pane</SelectItem>
                    <SelectItem value="triple_pane">Triple Pane</SelectItem>
                    <SelectItem value="low_e">Low-E Coating</SelectItem>
                    <SelectItem value="argon_filled">Argon Filled</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Frame Material</Label>
                <Select
                  value={window.frame_material}
                  onValueChange={(value) => updateWindow(index, 'frame_material', value)}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select frame material" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="wood">Wood</SelectItem>
                    <SelectItem value="vinyl">Vinyl</SelectItem>
                    <SelectItem value="aluminum">Aluminum</SelectItem>
                    <SelectItem value="fiberglass">Fiberglass</SelectItem>
                    <SelectItem value="composite">Composite</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Quantity</Label>
                <Input
                  type="number"
                  value={window.quantity}
                  onChange={(e) => updateWindow(index, 'quantity', parseInt(e.target.value))}
                  placeholder="e.g., 12"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Total Area (sq ft)</Label>
                <Input
                  type="number"
                  value={window.total_area_sqft}
                  onChange={(e) => updateWindow(index, 'total_area_sqft', parseFloat(e.target.value))}
                  placeholder="e.g., 240"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Orientation</Label>
                <Select
                  value={window.orientation}
                  onValueChange={(value) => updateWindow(index, 'orientation', value)}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select orientation" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="north">North</SelectItem>
                    <SelectItem value="south">South</SelectItem>
                    <SelectItem value="east">East</SelectItem>
                    <SelectItem value="west">West</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Age (Years)</Label>
                <Input
                  type="number"
                  value={window.age_years}
                  onChange={(e) => updateWindow(index, 'age_years', parseInt(e.target.value))}
                  placeholder="e.g., 15"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Condition</Label>
                <Select
                  value={window.condition}
                  onValueChange={(value) => updateWindow(index, 'condition', value)}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select condition" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="excellent">Excellent</SelectItem>
                    <SelectItem value="good">Good</SelectItem>
                    <SelectItem value="fair">Fair</SelectItem>
                    <SelectItem value="poor">Poor</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Doors */}
      <div className="space-y-6"> {/* New wrapper div for the section header and individual items */}
        <Card className="bg-purple-50"> {/* Section header card */}
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Square className="w-5 h-5 text-purple-600" />
              Doors ({data.windows_doors?.doors?.length || 0})
            </CardTitle>
            <Button onClick={addDoor} variant="outline" size="sm">
              <Plus className="w-4 h-4 mr-2" />
              Add Door
            </Button>
          </CardHeader>
          {/* No CardContent here - individual door cards follow directly */}
        </Card>
        {(data.windows_doors?.doors || []).map((door, index) => (
          <Card key={index} className="bg-white shadow-md"> {/* Individual door card with shadow */}
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg"> {/* Dynamic title */}
                Door Entry {index + 1}: {door.location || "Unnamed"}
              </CardTitle>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => duplicateDoor(index)}
                  className="text-blue-500 hover:text-blue-700"
                >
                  <Copy className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => removeDoor(index)}
                  className="text-red-500 hover:text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Location</Label>
                <Input
                  value={door.location}
                  onChange={(e) => updateDoor(index, 'location', e.target.value)}
                  placeholder="e.g., Main entrance, Emergency exit"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Door Type</Label>
                <Select
                  value={door.door_type}
                  onValueChange={(value) => updateDoor(index, 'door_type', value)}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select door type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="solid_wood">Solid Wood</SelectItem>
                    <SelectItem value="hollow_core">Hollow Core</SelectItem>
                    <SelectItem value="insulated_steel">Insulated Steel</SelectItem>
                    <SelectItem value="glass">Glass Door</SelectItem>
                    <SelectItem value="sliding_glass">Sliding Glass</SelectItem>
                    <SelectItem value="revolving">Revolving Door</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Quantity</Label>
                <Input
                  type="number"
                  value={door.quantity}
                  onChange={(e) => updateDoor(index, 'quantity', parseInt(e.target.value))}
                  placeholder="e.g., 2"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Condition</Label>
                <Select
                  value={door.condition}
                  onValueChange={(value) => updateDoor(index, 'condition', value)}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select condition" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="excellent">Excellent</SelectItem>
                    <SelectItem value="good">Good</SelectItem>
                    <SelectItem value="fair">Fair</SelectItem>
                    <SelectItem value="poor">Poor</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2 flex items-center">
                <Checkbox
                  checked={door.weatherstripping}
                  onCheckedChange={(checked) => updateDoor(index, 'weatherstripping', checked)}
                />
                <Label className="ml-2">Has Weatherstripping</Label>
              </div>

              <div className="space-y-2 flex items-center">
                <Checkbox
                  checked={door.storm_door}
                  onCheckedChange={(checked) => updateDoor(index, 'storm_door', checked)}
                />
                <Label className="ml-2">Has Storm Door</Label>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Air Sealing */}
      <Card className="bg-orange-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wind className="w-5 h-5 text-orange-600" />
            Air Sealing Assessment
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Blower Door Test (CFM50)</Label>
              <Input
                type="number"
                value={data.building_envelope?.air_sealing?.blower_door_cfm50}
                onChange={(e) => updateBuildingEnvelope('air_sealing', 'blower_door_cfm50', parseFloat(e.target.value))}
                placeholder="e.g., 2500"
                className="bg-white"
              />
            </div>

            <div className="space-y-2">
              <Label>Air Changes per Hour (ACH50)</Label>
              <Input
                type="number"
                step="0.1"
                value={data.building_envelope?.air_sealing?.air_changes_per_hour}
                onChange={(e) => updateBuildingEnvelope('air_sealing', 'air_changes_per_hour', parseFloat(e.target.value))}
                placeholder="e.g., 4.2"
                className="bg-white"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Major Air Leaks Identified</Label>
            <Textarea
              value={data.building_envelope?.air_sealing?.major_air_leaks}
              onChange={(e) => updateBuildingEnvelope('air_sealing', 'major_air_leaks', e.target.value)}
              placeholder="Describe locations of significant air leakage..."
              rows={3}
              className="bg-white"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
