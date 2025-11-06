
import React from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, Lightbulb, Copy } from "lucide-react";

import EquipmentSelector from "./equipment-selection/EquipmentSelector";
import { LightingModel } from "@/entities/LightingModel";
import BulkImportModal from './BulkImportModal'; // NEW: BulkImportModal import
import { conversions } from './UnitConversionHelper'; // NEW: conversions import

export default function LightingSystemsStep({ data, updateData }) {
  const addLightingSystem = () => {
    const newSystem = {
      location: "",
      fixture_type: "",
      lamp_type: "",
      wattage_per_fixture: "",
      quantity: "",
      hours_per_day: "",
      control_type: "",
      condition: "",
      age_years: "",
      notes: ""
    };
    
    updateData({
      lighting_systems: [...data.lighting_systems, newSystem]
    });
  };

  const addPresetLighting = (preset) => {
    const newSystem = {
      location: "",
      fixture_type: preset.fixture_type,
      lamp_type: preset.lamp_type,
      wattage_per_fixture: preset.wattage_per_fixture?.toString() || "",
      quantity: "",
      hours_per_day: preset.typical_hours?.toString() || "",
      control_type: "",
      condition: "good",
      age_years: "",
      notes: `${preset.manufacturer || ""} ${preset.model || ""} - ${preset.name}`.trim()
    };
    
    updateData({
      lighting_systems: [...data.lighting_systems, newSystem]
    });
  };

  const updateLightingSystem = (index, field, value) => {
    const updatedSystems = [...data.lighting_systems];
    updatedSystems[index] = {
      ...updatedSystems[index],
      [field]: value
    };
    updateData({ lighting_systems: updatedSystems });
  };

  const removeLightingSystem = (index) => {
    const updatedSystems = data.lighting_systems.filter((_, i) => i !== index);
    updateData({ lighting_systems: updatedSystems });
  };

  const duplicateLightingSystem = (index) => {
    const systemToDuplicate = { ...data.lighting_systems[index] };
    systemToDuplicate.location = systemToDuplicate.location ? `${systemToDuplicate.location} (Copy)` : "Unnamed Zone (Copy)";
    const updatedSystems = [...data.lighting_systems];
    updatedSystems.splice(index + 1, 0, systemToDuplicate);
    updateData({ lighting_systems: updatedSystems });
  };

  const calculateAnnualUsage = (system) => {
    const watts = parseFloat(system.wattage_per_fixture) || 0;
    const quantity = parseFloat(system.quantity) || 0;
    const hoursPerDay = parseFloat(system.hours_per_day) || 0;
    return ((watts * quantity * hoursPerDay * 365) / 1000).toFixed(0); // kWh per year
  };

  // NEW: Sample data for CSV template
  const sampleLightingData = [
    { location: 'Office Area', fixture_type: 'fluorescent_troffer', lamp_type: 'fluorescent_t8', wattage_per_fixture: 32, quantity: 50, hours_per_day: 10, control_type: 'manual_switch', condition: 'good', age_years: 8, notes: 'Main office lighting' },
    { location: 'Warehouse', fixture_type: 'high_bay', lamp_type: 'hid_metal_halide', wattage_per_fixture: 400, quantity: 20, hours_per_day: 12, control_type: 'none', condition: 'fair', age_years: 12, notes: '' }
  ];

  // NEW: Handle bulk import
  const handleBulkImport = (importedItems) => {
    const validItems = importedItems.filter(item => 
      item.lamp_type && item.wattage_per_fixture && item.quantity
    );
    
    updateData({
      lighting_systems: [...data.lighting_systems, ...validItems]
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-xl font-semibold text-gray-900">Lighting Systems Assessment</h3>
          <p className="text-gray-600">Document all lighting fixtures throughout the building</p>
        </div>
        <div className="flex gap-2"> {/* Modified this div */}
          <BulkImportModal 
            itemType="Lighting Systems"
            onImport={handleBulkImport}
            sampleData={sampleLightingData}
          />
          {/* The original outline included a button with editingIndex and cancelEditing, which are not defined.
              The EquipmentSelector below already provides an "Add Manually" option.
              Removing the undefined button as per the original code's context. */}
        </div>
      </div>

      {/* NEW: Add conversion helper in the form */}
      {data.lighting_systems.length === 0 && ( /* Condition simplified as editingIndex is not defined */
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-blue-900">Quick Conversions</p>
                <p className="text-xs text-blue-700">Common lighting power conversions</p>
              </div>
              <div className="flex gap-4 text-sm">
                <div className="text-center">
                  <p className="text-xs text-blue-700">32W T8</p>
                  <p className="font-medium text-blue-900">→ 18W LED</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-blue-700">400W MH</p>
                  <p className="font-medium text-blue-900">→ 150W LED</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-blue-700">60W Incand.</p>
                  <p className="font-medium text-blue-900">→ 9W LED</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Equipment Selector */}
      <EquipmentSelector
        title="Lighting Systems"
        entity={LightingModel}
        onSelect={addPresetLighting}
        onManualAdd={addLightingSystem}
      />

      {data.lighting_systems.length === 0 && (
        <Card className="bg-gray-50 border-dashed border-2">
          <CardContent className="p-8 text-center">
            <Lightbulb className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Lighting Systems Added</h3>
            <p className="text-gray-500 mb-4">Select lighting fixtures from our database or add custom zones</p>
          </CardContent>
        </Card>
      )}

      {data.lighting_systems.map((system, index) => (
        <Card key={index} className="bg-white shadow-md">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg">
                Lighting Zone {index + 1}: {system.location || "Unnamed Zone"}
              </CardTitle>
              {system.wattage_per_fixture && system.quantity && system.hours_per_day && (
                <p className="text-sm text-green-600 font-medium mt-1">
                  Estimated Annual Usage: {calculateAnnualUsage(system)} kWh
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => duplicateLightingSystem(index)}
                className="text-blue-500 hover:text-blue-700"
              >
                <Copy className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => removeLightingSystem(index)}
                className="text-red-500 hover:text-red-700"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Location/Zone</Label>
                <Input
                  value={system.location}
                  onChange={(e) => updateLightingSystem(index, 'location', e.target.value)}
                  placeholder="e.g., Main Office, Conference Room A"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Fixture Type</Label>
                <Select
                  value={system.fixture_type}
                  onValueChange={(value) => updateLightingSystem(index, 'fixture_type', value)}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select fixture type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="recessed">Recessed Can Lights</SelectItem>
                    <SelectItem value="pendant">Pendant Lights</SelectItem>
                    <SelectItem value="track">Track Lighting</SelectItem>
                    <SelectItem value="fluorescent_troffer">Fluorescent Troffer</SelectItem>
                    <SelectItem value="high_bay">High Bay</SelectItem>
                    <SelectItem value="wall_sconce">Wall Sconce</SelectItem>
                    <SelectItem value="exterior">Exterior Lighting</SelectItem>
                    <SelectItem value="emergency">Emergency Lighting</SelectItem>
                    <SelectItem value="exit_sign">Exit Sign</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Lamp/Bulb Type</Label>
                <Select
                  value={system.lamp_type}
                  onValueChange={(value) => updateLightingSystem(index, 'lamp_type', value)}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select lamp type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="led">LED</SelectItem>
                    <SelectItem value="cfl">CFL (Compact Fluorescent)</SelectItem>
                    <SelectItem value="fluorescent_t8">Fluorescent T8</SelectItem>
                    <SelectItem value="fluorescent_t12">Fluorescent T12</SelectItem>
                    <SelectItem value="incandescent">Incandescent</SelectItem>
                    <SelectItem value="halogen">Halogen</SelectItem>
                    <SelectItem value="hid_metal_halide">HID Metal Halide</SelectItem>
                    <SelectItem value="hid_sodium">HID High Pressure Sodium</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Wattage per Fixture</Label>
                <Input
                  type="number"
                  value={system.wattage_per_fixture}
                  onChange={(e) => updateLightingSystem(index, 'wattage_per_fixture', e.target.value)}
                  placeholder="e.g., 32"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Quantity of Fixtures</Label>
                <Input
                  type="number"
                  value={system.quantity}
                  onChange={(e) => updateLightingSystem(index, 'quantity', e.target.value)}
                  placeholder="e.g., 24"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Hours per Day</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={system.hours_per_day}
                  onChange={(e) => updateLightingSystem(index, 'hours_per_day', e.target.value)}
                  placeholder="e.g., 10"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Control Type</Label>
                <Select
                  value={system.control_type}
                  onValueChange={(value) => updateLightingSystem(index, 'control_type', value)}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select control type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual_switch">Manual Switch</SelectItem>
                    <SelectItem value="occupancy_sensor">Occupancy Sensor</SelectItem>
                    <SelectItem value="daylight_sensor">Daylight Sensor</SelectItem>
                    <SelectItem value="timer">Timer Control</SelectItem>
                    <SelectItem value="dimmer">Dimmer Control</SelectItem>
                    <SelectItem value="none">No Controls</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Condition</Label>
                <Select
                  value={system.condition}
                  onValueChange={(value) => updateLightingSystem(index, 'condition', value)}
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

              <div className="space-y-2">
                <Label>Age (Years)</Label>
                <Input
                  type="number"
                  value={system.age_years}
                  onChange={(e) => updateLightingSystem(index, 'age_years', e.target.value)}
                  placeholder="e.g., 5"
                  className="bg-white"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={system.notes}
                onChange={(e) => updateLightingSystem(index, 'notes', e.target.value)}
                placeholder="Additional observations, upgrade opportunities, or issues..."
                rows={3}
                className="bg-white"
              />
            </div>
          </CardContent>
        </Card>
      ))}

      {data.lighting_systems.length > 0 && (
        <Card className="bg-green-50 border-green-200">
          <CardHeader>
            <CardTitle className="text-green-800">Lighting Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-gray-600">Total Fixtures</p>
                <p className="text-2xl font-bold text-green-600">
                  {data.lighting_systems.reduce((sum, system) => sum + (parseInt(system.quantity) || 0), 0)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Total Connected Load</p>
                <p className="text-2xl font-bold text-green-600">
                  {data.lighting_systems.reduce((sum, system) => 
                    sum + ((parseInt(system.wattage_per_fixture) || 0) * (parseInt(system.quantity) || 0)), 0
                  )} W
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Estimated Annual Usage</p>
                <p className="text-2xl font-bold text-green-600">
                  {data.lighting_systems.reduce((sum, system) => 
                    sum + parseInt(calculateAnnualUsage(system) || 0), 0
                  ).toLocaleString()} kWh
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
