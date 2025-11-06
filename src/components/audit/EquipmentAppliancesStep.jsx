
import React from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, Settings, Copy } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

import EquipmentSelector from "./equipment-selection/EquipmentSelector";
import { ApplianceModel } from "@/entities/ApplianceModel";

export default function EquipmentAppliancesStep({ data, updateData }) {
  const addAppliance = () => {
    const newAppliance = {
      equipment_name: "",
      category: "",
      type: "",
      quantity: "",
      power_rating_watts: "",
      hours_per_day: "",
      energy_star_rated: false,
      age_years: "",
      condition: "",
      phantom_load: false,
      notes: ""
    };
    
    updateData({
      appliances_equipment: [...(data.appliances_equipment || []), newAppliance]
    });
  };

  const addPresetAppliance = (preset) => {
    const newAppliance = {
      equipment_name: preset.name,
      category: preset.category,
      type: preset.type,
      quantity: "",
      power_rating_watts: preset.power_rating_watts?.toString() || "",
      hours_per_day: preset.typical_hours?.toString() || "",
      energy_star_rated: preset.energy_star_rated || false,
      age_years: preset.typical_age?.toString() || "",
      condition: "good",
      phantom_load: preset.phantom_load_watts > 0,
      notes: `${preset.manufacturer || ""} - Phantom Load: ${preset.phantom_load_watts || 0}W`.trim()
    };
    
    updateData({
      appliances_equipment: [...(data.appliances_equipment || []), newAppliance]
    });
  };

  const updateAppliance = (index, field, value) => {
    const updatedAppliances = [...(data.appliances_equipment || [])];
    updatedAppliances[index] = {
      ...updatedAppliances[index],
      [field]: value
    };
    updateData({ appliances_equipment: updatedAppliances });
  };

  const duplicateAppliance = (index) => {
    const applianceToDuplicate = { ...(data.appliances_equipment[index] || {}) };
    applianceToDuplicate.equipment_name = `${applianceToDuplicate.equipment_name || 'Unnamed Equipment'} (Copy)`;
    const updatedAppliances = [...(data.appliances_equipment || [])];
    updatedAppliances.splice(index + 1, 0, applianceToDuplicate);
    updateData({ appliances_equipment: updatedAppliances });
  };

  const removeAppliance = (index) => {
    const updatedAppliances = (data.appliances_equipment || []).filter((_, i) => i !== index);
    updateData({ appliances_equipment: updatedAppliances });
  };

  const addPhantomLoad = () => {
    const newPhantomLoad = {
      device_category: "",
      estimated_watts: "",
      quantity: "",
      hours_standby: "",
      notes: ""
    };
    
    updateData({
      phantom_loads: [...(data.phantom_loads || []), newPhantomLoad]
    });
  };

  const updatePhantomLoad = (index, field, value) => {
    const updatedLoads = [...(data.phantom_loads || [])];
    updatedLoads[index] = {
      ...updatedLoads[index],
      [field]: value
    };
    updateData({ phantom_loads: updatedLoads });
  };

  const removePhantomLoad = (index) => {
    const updatedLoads = (data.phantom_loads || []).filter((_, i) => i !== index);
    updateData({ phantom_loads: updatedLoads });
  };

  const duplicatePhantomLoad = (index) => {
    const loadToDuplicate = { ...(data.phantom_loads[index] || {}) };
    loadToDuplicate.device_category = `${loadToDuplicate.device_category || 'Unnamed Category'} (Copy)`;
    const updatedLoads = [...(data.phantom_loads || [])];
    updatedLoads.splice(index + 1, 0, loadToDuplicate);
    updateData({ phantom_loads: updatedLoads });
  };

  const calculateAnnualUsage = (appliance) => {
    const watts = parseFloat(appliance.power_rating_watts) || 0;
    const quantity = parseFloat(appliance.quantity) || 0;
    const hoursPerDay = parseFloat(appliance.hours_per_day) || 0;
    return ((watts * quantity * hoursPerDay * 365) / 1000).toFixed(0); // kWh per year
  };

  return (
    <div className="space-y-8">
      {/* Appliances and Equipment Section */}
      <div className="space-y-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-xl font-semibold text-gray-900">Equipment & Appliances</h3>
            <p className="text-gray-600">Document all electrical equipment, appliances, and their usage patterns</p>
          </div>
        </div>

        {/* Equipment Selector */}
        <EquipmentSelector
          title="Equipment & Appliances"
          entity={ApplianceModel}
          onSelect={addPresetAppliance}
          onManualAdd={addAppliance}
        />

        {(data.appliances_equipment || []).length === 0 && (
          <Card className="bg-gray-50 border-dashed border-2">
            <CardContent className="p-8 text-center">
              <Settings className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Equipment Added</h3>
              <p className="text-gray-500 mb-4">Select equipment from our database or add custom items</p>
            </CardContent>
          </Card>
        )}

        {(data.appliances_equipment || []).map((appliance, index) => (
          <Card key={index} className="bg-white shadow-md">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">
                Equipment {index + 1}: {appliance.equipment_name || "Unnamed Equipment"}
              </CardTitle>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => duplicateAppliance(index)}
                  className="text-blue-500 hover:text-blue-700"
                >
                  <Copy className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => removeAppliance(index)}
                  className="text-red-500 hover:text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Equipment Name</Label>
                <Input
                  value={appliance.equipment_name}
                  onChange={(e) => updateAppliance(index, 'equipment_name', e.target.value)}
                  placeholder="e.g., Main Server Rack, Copier Machine"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Category</Label>
                <Select
                  value={appliance.category}
                  onValueChange={(value) => updateAppliance(index, 'category', value)}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="office_equipment">Office Equipment</SelectItem>
                    <SelectItem value="kitchen">Kitchen Appliances</SelectItem>
                    <SelectItem value="laundry">Laundry Equipment</SelectItem>
                    <SelectItem value="manufacturing">Manufacturing</SelectItem>
                    <SelectItem value="motors">Motors</SelectItem>
                    <SelectItem value="pumps">Pumps</SelectItem>
                    <SelectItem value="compressors">Compressors</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Equipment Type</Label>
                <Input
                  value={appliance.type}
                  onChange={(e) => updateAppliance(index, 'type', e.target.value)}
                  placeholder="e.g., Desktop Computer, Printer"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Quantity</Label>
                <Input
                  type="number"
                  value={appliance.quantity}
                  onChange={(e) => updateAppliance(index, 'quantity', parseInt(e.target.value))}
                  placeholder="e.g., 25"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Power Rating (Watts)</Label>
                <Input
                  type="number"
                  value={appliance.power_rating_watts}
                  onChange={(e) => updateAppliance(index, 'power_rating_watts', parseFloat(e.target.value))}
                  placeholder="e.g., 150"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Hours per Day</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={appliance.hours_per_day}
                  onChange={(e) => updateAppliance(index, 'hours_per_day', parseFloat(e.target.value))}
                  placeholder="e.g., 8"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Age (Years)</Label>
                <Input
                  type="number"
                  value={appliance.age_years}
                  onChange={(e) => updateAppliance(index, 'age_years', parseInt(e.target.value))}
                  placeholder="e.g., 3"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Condition</Label>
                <Select
                  value={appliance.condition}
                  onValueChange={(value) => updateAppliance(index, 'condition', value)}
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
                <Label>Estimated Annual Usage</Label>
                <Input
                  value={appliance.power_rating_watts && appliance.quantity && appliance.hours_per_day ? `${calculateAnnualUsage(appliance)} kWh` : "N/A"}
                  readOnly
                  className="bg-gray-50 text-green-700 font-medium"
                />
              </div>
            
              <div className="flex gap-6 col-span-full">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    checked={appliance.energy_star_rated}
                    onCheckedChange={(checked) => updateAppliance(index, 'energy_star_rated', checked)}
                  />
                  <Label>ENERGY STAR Rated</Label>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    checked={appliance.phantom_load}
                    onCheckedChange={(checked) => updateAppliance(index, 'phantom_load', checked)}
                  />
                  <Label>Has Phantom Load</Label>
                </div>
              </div>

              <div className="space-y-2 col-span-full">
                <Label>Notes</Label>
                <Textarea
                  value={appliance.notes}
                  onChange={(e) => updateAppliance(index, 'notes', e.target.value)}
                  placeholder="Usage patterns, efficiency notes, replacement needs..."
                  rows={2}
                  className="bg-white"
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Phantom Loads Section */}
      <div className="space-y-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-xl font-semibold text-gray-900">Phantom Loads</h3>
            <p className="text-gray-600">Equipment that draws power even when not in active use</p>
          </div>
          <Button onClick={addPhantomLoad} variant="outline">
            <Plus className="w-4 h-4 mr-2" />
            Add Phantom Load
          </Button>
        </div>

        {(data.phantom_loads || []).map((load, index) => (
          <Card key={index} className="bg-white shadow-md">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">
                Phantom Load {index + 1}: {load.device_category || "Unnamed Category"}
              </CardTitle>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => duplicatePhantomLoad(index)}
                  className="text-blue-500 hover:text-blue-700"
                >
                  <Copy className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => removePhantomLoad(index)}
                  className="text-red-500 hover:text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Device Category</Label>
                <Input
                  value={load.device_category}
                  onChange={(e) => updatePhantomLoad(index, 'device_category', e.target.value)}
                  placeholder="e.g., TVs, Computers, Chargers"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Standby Power (Watts)</Label>
                <Input
                  type="number"
                  value={load.estimated_watts}
                  onChange={(e) => updatePhantomLoad(index, 'estimated_watts', parseFloat(e.target.value))}
                  placeholder="e.g., 5"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Quantity</Label>
                <Input
                  type="number"
                  value={load.quantity}
                  onChange={(e) => updatePhantomLoad(index, 'quantity', parseInt(e.target.value))}
                  placeholder="e.g., 15"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Standby Hours per Day</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={load.hours_standby}
                  onChange={(e) => updatePhantomLoad(index, 'hours_standby', parseFloat(e.target.value))}
                  placeholder="e.g., 16"
                  className="bg-white"
                />
              </div>

              <div className="space-y-2 col-span-full">
                <Label>Notes</Label>
                <Textarea
                  value={load.notes}
                  onChange={(e) => updatePhantomLoad(index, 'notes', e.target.value)}
                  placeholder="Details about standby usage patterns..."
                  rows={2}
                  className="bg-white"
                />
              </div>
            </CardContent>
          </Card>
        ))}

        {(data.phantom_loads || []).length > 0 && (
          <Card className="bg-yellow-50 border-yellow-200">
            <CardHeader>
              <CardTitle className="text-yellow-800">Phantom Load Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Total Phantom Load</p>
                  <p className="text-2xl font-bold text-yellow-600">
                    {(data.phantom_loads || []).reduce((sum, load) => 
                      sum + ((parseFloat(load.estimated_watts) || 0) * (parseInt(load.quantity) || 0)), 0
                    )} W
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Estimated Annual Cost</p>
                  <p className="text-2xl font-bold text-yellow-600">
                    ${(data.phantom_loads || []).reduce((sum, load) => {
                      const watts = parseFloat(load.estimated_watts) || 0;
                      const quantity = parseInt(load.quantity) || 0;
                      const hours = parseFloat(load.hours_standby) || 0;
                      const kWhPerYear = (watts * quantity * hours * 365) / 1000;
                      return sum + (kWhPerYear * 0.12); // Assuming $0.12/kWh
                    }, 0).toFixed(0)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
