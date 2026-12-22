
import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, Thermometer, Copy } from "lucide-react";

import NameplateReader from "../NameplateReader";
import EquipmentLibraryPicker from "./EquipmentLibraryPicker";

export default function HVACSystemsStep({ data, updateData }) {
  const getInitialNewSystemState = () => ({
    system_name: "",
    system_type: "",
    fuel_type: "",
    capacity_btu: "",
    efficiency_rating: "",
    manufacturer: "",
    model: "",
    serial_number: "",
    age_years: "",
    condition: "",
    zones_served: "",
    maintenance_schedule: "",
    controls_type: "",
    ductwork_condition: "",
    notes: "",
    data_source: "" // To track if the system originated from the database
  });

  const [newSystem, setNewSystem] = useState(getInitialNewSystemState());
  const [editingIndex, setEditingIndex] = useState(null);

  // Helper to update fields in the system being added/edited
  const updateNewSystem = (field, value) => {
    setNewSystem(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Fills the form; details the source doesn't have keep what the user typed
  const fillSystem = (found, source) => {
    const given = Object.fromEntries(Object.entries(found).filter(([, v]) => v !== "" && v !== null && v !== undefined));
    setNewSystem(prev => ({ ...prev, ...given, data_source: source }));
  };

  const fillFromLibrary = (m) => fillSystem({
    system_name: newSystem.system_name || m.name,
    system_type: m.system_type,
    fuel_type: m.fuel_type,
    capacity_btu: m.capacity_btu?.toString(),
    efficiency_rating: m.efficiency_rating,
    // The built-in units are generic, so there is no maker or model to copy
    manufacturer: m.manufacturer === "Generic" ? "" : m.manufacturer,
    model: m.model
  }, "library");

  const fillFromNameplate = (n) => fillSystem({
    system_name: newSystem.system_name || [n.manufacturer, n.equipment_type].filter(Boolean).join(" "),
    system_type: n.system_type,
    fuel_type: n.fuel_type,
    capacity_btu: n.capacity_btu?.toString(),
    efficiency_rating: n.efficiency_rating,
    manufacturer: n.manufacturer,
    model: n.model,
    serial_number: n.serial,
    age_years: n.age_years?.toString()
  }, "nameplate");

  // Loads an existing system into the form for editing
  const startEditing = (index) => {
    setNewSystem({ ...getInitialNewSystemState(), ...data.hvac_systems[index] });
    setEditingIndex(index);
  };

  // Clears the form and exits editing mode
  const cancelEditing = () => {
    setNewSystem(getInitialNewSystemState());
    setEditingIndex(null);
  };

  // Saves the new or edited system to the main data array
  const saveHVACSystem = () => {
    if (editingIndex !== null) {
      const updatedSystems = [...data.hvac_systems];
      updatedSystems[editingIndex] = newSystem;
      updateData({ hvac_systems: updatedSystems });
    } else {
      updateData({
        hvac_systems: [...data.hvac_systems, newSystem]
      });
    }
    cancelEditing(); // Reset form after saving
  };

  // Removes a system
  const removeHVACSystem = (index) => {
    const updatedSystems = data.hvac_systems.filter((_, i) => i !== index);
    updateData({ hvac_systems: updatedSystems });
    if (editingIndex === index) { // If the removed system was being edited
        cancelEditing();
    } else if (editingIndex !== null && editingIndex > index) { // Adjust editing index if an earlier system was removed
        setEditingIndex(prev => prev - 1);
    }
  };

  // Duplicates an existing system
  const duplicateHVACSystem = (index) => {
    const systemToDuplicate = { ...data.hvac_systems[index] };
    systemToDuplicate.system_name = `${systemToDuplicate.system_name || 'Unnamed System'} (Copy)`;
    systemToDuplicate.data_source = ""; // A duplicated system is not from DB anymore
    const updatedSystems = [...data.hvac_systems];
    updatedSystems.splice(index + 1, 0, systemToDuplicate);
    updateData({ hvac_systems: updatedSystems });
  };

  // Determine if the save button should be disabled (basic validation)
  const isSaveDisabled = !newSystem.system_type || !newSystem.fuel_type || !newSystem.capacity_btu;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-xl font-semibold text-gray-900">HVAC Systems Assessment</h3>
          <p className="text-gray-600">Document all heating, cooling, and ventilation equipment</p>
        </div>
        <Button
          onClick={cancelEditing} // Pressing this button will either cancel edit or reset form for new entry
          disabled={editingIndex === null && JSON.stringify(newSystem) === JSON.stringify(getInitialNewSystemState())} // Disable if form is clean and not editing
        >
          {editingIndex === null ? "Add New HVAC System" : "Cancel Edit"}
        </Button>
      </div>

      {/* Add/Edit HVAC System Form */}
      <Card className="bg-blue-50 border-blue-200">
        <CardHeader>
          <CardTitle className="text-blue-800">
            {editingIndex !== null ? 'Edit HVAC System' : 'Add New HVAC System'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <NameplateReader onRead={fillFromNameplate} />
            <EquipmentLibraryPicker systemType={newSystem.system_type} onSelect={fillFromLibrary} />
          </div>

          {/* Manual Entry Fields (for additional details and overrides) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-blue-200">
            <div className="space-y-2">
              <Label>System Name (Optional)</Label>
              <Input
                value={newSystem.system_name}
                onChange={(e) => updateNewSystem('system_name', e.target.value)}
                placeholder="e.g., Main Floor AC Unit"
                className="bg-white"
              />
            </div>

            <div className="space-y-2">
              <Label>System Type</Label>
              {/* Using native select as per outline */}
              <select
                value={newSystem.system_type}
                onChange={(e) => updateNewSystem('system_type', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="">Select system type</option>
                <option value="central_air">Central Air Conditioning</option>
                <option value="split_system">Split System</option>
                <option value="packaged_unit">Packaged Unit</option>
                <option value="heat_pump">Heat Pump</option>
                <option value="boiler">Boiler</option>
                <option value="furnace">Furnace</option>
                <option value="radiant">Radiant Heating</option>
                <option value="vrf">VRF System</option>
                <option value="chiller">Chiller</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label>Fuel Type</Label>
              {/* Using native select as per outline */}
              <select
                value={newSystem.fuel_type}
                onChange={(e) => updateNewSystem('fuel_type', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="">Select fuel type</option>
                <option value="electricity">Electricity</option>
                <option value="natural_gas">Natural Gas</option>
                <option value="oil">Oil</option>
                <option value="propane">Propane</option>
                <option value="steam">Steam</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label>Capacity (BTU/hr)</Label>
              <Input
                type="number"
                value={newSystem.capacity_btu}
                onChange={(e) => updateNewSystem('capacity_btu', e.target.value)}
                placeholder="e.g., 120000"
                className="bg-white"
              />
            </div>

            <div className="space-y-2">
              <Label>Efficiency Rating</Label>
              <Input
                value={newSystem.efficiency_rating}
                onChange={(e) => updateNewSystem('efficiency_rating', e.target.value)}
                placeholder="e.g., 14 SEER, 85% AFUE"
                className="bg-white"
              />
            </div>

            {[["manufacturer", "Manufacturer"], ["model", "Model"], ["serial_number", "Serial Number"]].map(([field, label]) => (
              <div className="space-y-2" key={field}>
                <Label htmlFor={`hvac-${field}`}>{label}</Label>
                <Input
                  id={`hvac-${field}`}
                  value={newSystem[field] || ""}
                  onChange={(e) => updateNewSystem(field, e.target.value)}
                  className="bg-white"
                />
              </div>
            ))}

            <div className="space-y-2">
              <Label>Age (Years)</Label>
              <Input
                type="number"
                value={newSystem.age_years}
                onChange={(e) => updateNewSystem('age_years', e.target.value)}
                placeholder="e.g., 8"
                className="bg-white"
              />
            </div>

            <div className="space-y-2">
              <Label>Condition</Label>
              {/* Using native select as per outline */}
              <select
                value={newSystem.condition}
                onChange={(e) => updateNewSystem('condition', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="">Select condition</option>
                <option value="excellent">Excellent</option>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="poor">Poor</option>
                <option value="needs_replacement">Needs Replacement</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label>Zones Served</Label>
              <Input
                type="number"
                value={newSystem.zones_served}
                onChange={(e) => updateNewSystem('zones_served', e.target.value)}
                placeholder="e.g., 4"
                className="bg-white"
              />
            </div>

            <div className="space-y-2">
              <Label>Controls Type</Label>
              <Input
                value={newSystem.controls_type}
                onChange={(e) => updateNewSystem('controls_type', e.target.value)}
                placeholder="e.g., Programmable thermostat, BMS"
                className="bg-white"
              />
            </div>

            <div className="space-y-2">
              <Label>Ductwork Condition</Label>
              <select
                value={newSystem.ductwork_condition}
                onChange={(e) => updateNewSystem('ductwork_condition', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="">Select ductwork condition</option>
                <option value="excellent">Excellent</option>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="poor">Poor</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Maintenance Schedule</Label>
            <Input
              value={newSystem.maintenance_schedule}
              onChange={(e) => updateNewSystem('maintenance_schedule', e.target.value)}
              placeholder="e.g., Bi-annual filter changes, annual tune-up"
              className="bg-white"
            />
          </div>

          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea
              value={newSystem.notes}
              onChange={(e) => updateNewSystem('notes', e.target.value)}
              placeholder="Additional observations, issues, or recommendations..."
              rows={3}
              className="bg-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={cancelEditing}>Cancel</Button>
            <Button onClick={saveHVACSystem} disabled={isSaveDisabled}>
              {editingIndex !== null ? 'Update System' : 'Add System'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Conditional rendering for "No HVAC Systems Added" */}
      {data.hvac_systems.length === 0 && !editingIndex && (
        <Card className="bg-gray-50 border-dashed border-2">
          <CardContent className="p-8 text-center">
            <Thermometer className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No HVAC Systems Added</h3>
            <p className="text-gray-500 mb-4">Add your first HVAC system using the form above.</p>
          </CardContent>
        </Card>
      )}

      {/* List of existing HVAC Systems */}
      {data.hvac_systems.map((system, index) => (
        <Card key={index} className="bg-white shadow-md">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">
              HVAC System {index + 1}: {system.system_name || "Unnamed System"}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => startEditing(index)}
                className="text-gray-600 hover:text-blue-600"
                disabled={editingIndex !== null} // Disable if another system is being edited or added
              >
                Edit
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => duplicateHVACSystem(index)}
                className="text-blue-500 hover:text-blue-700"
                disabled={editingIndex !== null}
              >
                <Copy className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => removeHVACSystem(index)}
                className="text-red-500 hover:text-red-700"
                disabled={editingIndex !== null}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>System Name</Label>
                <Input value={system.system_name} readOnly className="bg-gray-50" />
              </div>

              <div className="space-y-2">
                <Label>System Type</Label>
                <Input value={system.system_type} readOnly className="bg-gray-50" />
              </div>

              <div className="space-y-2">
                <Label>Fuel Type</Label>
                <Input value={system.fuel_type} readOnly className="bg-gray-50" />
              </div>

              <div className="space-y-2">
                <Label>Capacity (BTU/hr)</Label>
                <Input value={system.capacity_btu} readOnly className="bg-gray-50" />
              </div>

              <div className="space-y-2">
                <Label>Efficiency Rating</Label>
                <Input value={system.efficiency_rating} readOnly className="bg-gray-50" />
              </div>

              <div className="space-y-2">
                <Label>Age (Years)</Label>
                <Input value={system.age_years} readOnly className="bg-gray-50" />
              </div>

              <div className="space-y-2">
                <Label>Condition</Label>
                <Input value={system.condition} readOnly className="bg-gray-50" />
              </div>

              <div className="space-y-2">
                <Label>Zones Served</Label>
                <Input value={system.zones_served} readOnly className="bg-gray-50" />
              </div>

              <div className="space-y-2">
                <Label>Controls Type</Label>
                <Input value={system.controls_type} readOnly className="bg-gray-50" />
              </div>

              <div className="space-y-2">
                <Label>Ductwork Condition</Label>
                <Input value={system.ductwork_condition} readOnly className="bg-gray-50" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Maintenance Schedule</Label>
              <Input value={system.maintenance_schedule} readOnly className="bg-gray-50" />
            </div>

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea value={system.notes} readOnly rows={3} className="bg-gray-50" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
