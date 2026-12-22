import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { QrCode, Plus, Trash2, Tag } from "lucide-react";

const FIELDS = [
  ["equipment_type", "Type"], ["manufacturer", "Manufacturer"], ["model", "Model"], ["serial", "Serial number"],
  ["capacity_btu", "Capacity (BTU/hr)"], ["efficiency_rating", "Efficiency"], ["age_years", "Age (years)"], ["notes", "Notes"],
];

export default function QRScannerTab({ scans, onScansChange }) {
  const [newEquipment, setNewEquipment] = useState({
    equipment_type: "",
    manufacturer: "",
    model: "",
    serial: "",
    notes: ""
  });

  const addEquipment = () => {
    if (!newEquipment.equipment_type) {
      alert("Please enter equipment type");
      return;
    }

    const newScan = {
      qr_code: `EQ-${Date.now()}`,
      equipment_type: newEquipment.equipment_type,
      manufacturer: newEquipment.manufacturer,
      model: newEquipment.model,
      serial: newEquipment.serial,
      notes: newEquipment.notes,
      photo_url: "",
      timestamp: new Date().toISOString()
    };

    onScansChange([...scans, newScan]);
    
    setNewEquipment({
      equipment_type: "",
      manufacturer: "",
      model: "",
      serial: "",
      notes: ""
    });
  };

  const updateScan = (index, field, value) => {
    onScansChange(scans.map((s, i) => (i === index ? { ...s, [field]: value } : s)));
  };

  const deleteScan = (index) => {
    onScansChange(scans.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-6">
      {/* Equipment Entry Form */}
      <Card className="p-6 bg-gradient-to-br from-indigo-50 to-purple-50 border-2 border-indigo-200">
        <h3 className="font-semibold text-slate-900 mb-4">Register Equipment</h3>
        
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="text-slate-900">Equipment Type *</Label>
              <Input
                value={newEquipment.equipment_type}
                onChange={(e) => setNewEquipment({...newEquipment, equipment_type: e.target.value})}
                placeholder="e.g., Rooftop Unit, Chiller"
                className="bg-white"
              />
            </div>

            <div>
              <Label className="text-slate-900">Manufacturer</Label>
              <Input
                value={newEquipment.manufacturer}
                onChange={(e) => setNewEquipment({...newEquipment, manufacturer: e.target.value})}
                placeholder="e.g., Carrier, Trane"
                className="bg-white"
              />
            </div>

            <div>
              <Label className="text-slate-900">Model Number</Label>
              <Input
                value={newEquipment.model}
                onChange={(e) => setNewEquipment({...newEquipment, model: e.target.value})}
                placeholder="Model #"
                className="bg-white"
              />
            </div>

            <div>
              <Label className="text-slate-900">Serial Number</Label>
              <Input
                value={newEquipment.serial}
                onChange={(e) => setNewEquipment({...newEquipment, serial: e.target.value})}
                placeholder="Serial #"
                className="bg-white"
              />
            </div>
          </div>

          <div>
            <Label className="text-slate-900">Notes</Label>
            <Textarea
              value={newEquipment.notes}
              onChange={(e) => setNewEquipment({...newEquipment, notes: e.target.value})}
              placeholder="Location, condition, observations..."
              className="bg-white"
              rows={2}
            />
          </div>

          <Button
            onClick={addEquipment}
            disabled={!newEquipment.equipment_type}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Equipment
          </Button>
        </div>
      </Card>

      {/* Equipment List */}
      <div className="space-y-3">
        <h3 className="font-semibold text-slate-900">Equipment Registry ({scans.length})</h3>

        <div className="grid grid-cols-1 gap-3">
          {scans.map((scan, index) => (
            <Card key={index} className="p-4">
              <div className="flex gap-4">
                {/* Equipment Tag */}
                <div className="flex-shrink-0">
                  {scan.photo_url ? <img src={scan.photo_url} alt="Nameplate" className="w-20 h-20 object-cover rounded-lg border" /> : <div className="w-20 h-20 rounded-lg border-2 border-indigo-200 bg-indigo-50 flex items-center justify-center">
                    <div className="text-center">
                      <Tag className="w-6 h-6 text-indigo-600 mx-auto mb-1" />
                      <p className="text-xs font-mono text-indigo-700">{scan.qr_code}</p>
                    </div>
                  </div>}
                </div>

                {/* Equipment Details */}
                <div className="flex-1 space-y-2">
                  <div className="flex items-start justify-between">
                    <h4 className="font-semibold text-slate-900">{scan.equipment_type || "Equipment"}</h4>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteScan(index)}
                      className="text-red-600 hover:text-red-700 -mt-2 -mr-2"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>

                  {scan.unreadable && (
                    <p className="text-sm text-amber-700">Hard to read in the photo: {scan.unreadable}</p>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {FIELDS.map(([field, label]) => (
                      <div key={field}>
                        <Label className="text-xs text-slate-600" htmlFor={`scan-${index}-${field}`}>{label}</Label>
                        <Input
                          id={`scan-${index}-${field}`}
                          type={["capacity_btu", "age_years"].includes(field) ? "number" : "text"}
                          className="h-8 bg-white"
                          value={scan[field] ?? ""}
                          onChange={(e) => updateScan(index, field, e.target.value)}
                        />
                      </div>
                    ))}
                  </div>

                  {scan.timestamp && (
                    <p className="text-xs text-slate-400">
                      {new Date(scan.timestamp).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {scans.length === 0 && (
        <div className="text-center p-8 bg-slate-50 border-2 border-dashed border-slate-300 rounded-lg">
          <QrCode className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <p className="text-slate-600">No equipment registered yet</p>
          <p className="text-sm text-slate-500">Start tracking equipment in the field</p>
        </div>
      )}
    </div>
  );
}