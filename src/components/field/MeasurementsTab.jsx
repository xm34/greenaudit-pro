import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { MapPin, Plus, Trash2, Ruler } from "lucide-react";

export default function MeasurementsTab({ measurements, onMeasurementsChange, currentLocation }) {
  const [newMeasurement, setNewMeasurement] = useState({
    type: "temperature",
    value: "",
    unit: "°F",
    location: "",
    gps_tagged: false
  });

  const measurementTypes = {
    temperature: { units: ["°F", "°C"], icon: "🌡️" },
    humidity: { units: ["%"], icon: "💧" },
    air_flow: { units: ["CFM", "L/s"], icon: "🌬️" },
    illuminance: { units: ["lux", "fc"], icon: "💡" },
    pressure: { units: ["psi", "Pa"], icon: "⚡" },
    voltage: { units: ["V"], icon: "🔌" },
    current: { units: ["A"], icon: "⚡" },
    power: { units: ["W", "kW"], icon: "⚡" },
    distance: { units: ["ft", "m", "in"], icon: "📏" }
  };

  const addMeasurement = () => {
    if (!newMeasurement.value || !newMeasurement.location) {
      alert("Please enter value and location");
      return;
    }

    const measurement = {
      ...newMeasurement,
      value: parseFloat(newMeasurement.value),
      timestamp: new Date().toISOString(),
      gps_location: newMeasurement.gps_tagged && currentLocation ? {
        lat: currentLocation.latitude,
        lon: currentLocation.longitude
      } : null
    };

    onMeasurementsChange([...measurements, measurement]);
    
    setNewMeasurement({
      type: newMeasurement.type,
      value: "",
      unit: measurementTypes[newMeasurement.type].units[0],
      location: "",
      gps_tagged: false
    });
  };

  const deleteMeasurement = (index) => {
    onMeasurementsChange(measurements.filter((_, i) => i !== index));
  };

  const handleTypeChange = (type) => {
    setNewMeasurement({
      ...newMeasurement,
      type,
      unit: measurementTypes[type].units[0]
    });
  };

  return (
    <div className="space-y-6">
      {/* Add Measurement Form */}
      <Card className="p-6 bg-gradient-to-br from-green-50 to-teal-50 border-2 border-green-200">
        <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <Ruler className="w-5 h-5" />
          Record Measurement
        </h3>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="text-slate-900">Measurement Type</Label>
              <Select
                value={newMeasurement.type}
                onValueChange={handleTypeChange}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(measurementTypes).map(([key, val]) => (
                    <SelectItem key={key} value={key}>
                      {val.icon} {key.charAt(0).toUpperCase() + key.slice(1).replace('_', ' ')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-slate-900">Location</Label>
              <Input
                value={newMeasurement.location}
                onChange={(e) => setNewMeasurement({...newMeasurement, location: e.target.value})}
                placeholder="e.g., Room 101, Main Floor"
                className="bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-slate-900">Value</Label>
              <Input
                type="number"
                step="0.01"
                value={newMeasurement.value}
                onChange={(e) => setNewMeasurement({...newMeasurement, value: e.target.value})}
                placeholder="Enter measurement"
                className="bg-white"
              />
            </div>

            <div>
              <Label className="text-slate-900">Unit</Label>
              <Select
                value={newMeasurement.unit}
                onValueChange={(unit) => setNewMeasurement({...newMeasurement, unit})}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {measurementTypes[newMeasurement.type].units.map(unit => (
                    <SelectItem key={unit} value={unit}>{unit}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {currentLocation && (
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="gps-tag"
                checked={newMeasurement.gps_tagged}
                onChange={(e) => setNewMeasurement({...newMeasurement, gps_tagged: e.target.checked})}
                className="w-4 h-4"
              />
              <label htmlFor="gps-tag" className="text-sm text-slate-700 flex items-center gap-1">
                <MapPin className="w-4 h-4 text-green-600" />
                Tag with GPS location
              </label>
            </div>
          )}

          <Button
            onClick={addMeasurement}
            className="w-full bg-green-600 hover:bg-green-700 text-white"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Measurement
          </Button>
        </div>
      </Card>

      {/* Measurements List */}
      <div className="space-y-3">
        <h3 className="font-semibold text-slate-900">Recorded Measurements ({measurements.length})</h3>

        <div className="space-y-2">
          {measurements.map((measurement, index) => (
            <Card key={index} className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-2xl">{measurementTypes[measurement.type]?.icon}</span>
                    <div>
                      <p className="font-semibold text-slate-900">
                        {measurement.value} {measurement.unit}
                      </p>
                      <p className="text-sm text-slate-600">
                        {measurement.type.charAt(0).toUpperCase() + measurement.type.slice(1).replace('_', ' ')}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-slate-700">
                    <span className="font-medium">Location:</span> {measurement.location}
                  </p>

                  <p className="text-xs text-slate-500 mt-1">
                    {new Date(measurement.timestamp).toLocaleString()}
                  </p>

                  {measurement.gps_location && (
                    <div className="flex items-center gap-1 text-xs text-green-600 mt-1">
                      <MapPin className="w-3 h-3" />
                      GPS: {measurement.gps_location.lat.toFixed(5)}, {measurement.gps_location.lon.toFixed(5)}
                    </div>
                  )}
                </div>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => deleteMeasurement(index)}
                  className="text-red-600 hover:text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {measurements.length === 0 && (
        <div className="text-center p-8 bg-slate-50 border-2 border-dashed border-slate-300 rounded-lg">
          <Ruler className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <p className="text-slate-600">No measurements recorded yet</p>
          <p className="text-sm text-slate-500">Start adding field measurements</p>
        </div>
      )}
    </div>
  );
}