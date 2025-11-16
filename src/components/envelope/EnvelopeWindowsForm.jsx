import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";

export default function EnvelopeWindowsForm({ data, updateData }) {
  const addWindow = () => {
    updateData([...data, {
      location: "",
      glazing_type: "double_pane",
      u_factor: 0,
      shgc: 0,
      frame_material: "vinyl",
      area_sqft: 0,
      quantity: 1,
      orientation: "south",
      shading: "none"
    }]);
  };

  const removeWindow = (index) => {
    const updated = [...data];
    updated.splice(index, 1);
    updateData(updated);
  };

  const updateWindow = (index, field, value) => {
    const updated = [...data];
    updated[index] = { ...updated[index], [field]: value };
    updateData(updated);
  };

  return (
    <div className="space-y-6">
      <Card className="bg-white border border-slate-200">
        <CardHeader className="border-b border-slate-100">
          <div className="flex items-center justify-between">
            <CardTitle className="text-slate-900">Window Assembly Details</CardTitle>
            <Button onClick={addWindow} className="bg-green-600 hover:bg-green-700 text-white">
              <Plus className="w-4 h-4 mr-2" />
              Add Window Group
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {data.length === 0 ? (
            <p className="text-slate-500 text-center py-8">No windows added. Click "Add Window Group" to start.</p>
          ) : (
            <div className="space-y-6">
              {data.map((window, index) => (
                <div key={index} className="border border-slate-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="font-semibold text-slate-900">Window Group {index + 1}</h4>
                    <Button variant="ghost" size="sm" onClick={() => removeWindow(index)} className="text-red-600 hover:text-red-700 hover:bg-red-50">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label className="text-slate-900">Location</Label>
                      <Input
                        value={window.location}
                        onChange={(e) => updateWindow(index, 'location', e.target.value)}
                        placeholder="e.g., Living Room - South"
                        className="bg-white border-slate-300 text-slate-900"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-slate-900">Glazing Type</Label>
                      <Select value={window.glazing_type} onValueChange={(value) => updateWindow(index, 'glazing_type', value)}>
                        <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="single_pane">Single Pane</SelectItem>
                          <SelectItem value="double_pane">Double Pane</SelectItem>
                          <SelectItem value="triple_pane">Triple Pane</SelectItem>
                          <SelectItem value="low_e_double">Low-E Double Pane</SelectItem>
                          <SelectItem value="low_e_triple">Low-E Triple Pane</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-slate-900">U-Factor (BTU/hr·ft²·°F)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={window.u_factor}
                        onChange={(e) => updateWindow(index, 'u_factor', parseFloat(e.target.value) || 0)}
                        placeholder="0.30"
                        className="bg-white border-slate-300 text-slate-900"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-slate-900">SHGC (Solar Heat Gain Coefficient)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={window.shgc}
                        onChange={(e) => updateWindow(index, 'shgc', parseFloat(e.target.value) || 0)}
                        placeholder="0.40"
                        className="bg-white border-slate-300 text-slate-900"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-slate-900">Frame Material</Label>
                      <Select value={window.frame_material} onValueChange={(value) => updateWindow(index, 'frame_material', value)}>
                        <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                          <SelectValue />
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
                      <Label className="text-slate-900">Orientation</Label>
                      <Select value={window.orientation} onValueChange={(value) => updateWindow(index, 'orientation', value)}>
                        <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                          <SelectValue />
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
                      <Label className="text-slate-900">Total Area (sq ft)</Label>
                      <Input
                        type="number"
                        value={window.area_sqft}
                        onChange={(e) => updateWindow(index, 'area_sqft', parseFloat(e.target.value) || 0)}
                        className="bg-white border-slate-300 text-slate-900"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-slate-900">Quantity</Label>
                      <Input
                        type="number"
                        value={window.quantity}
                        onChange={(e) => updateWindow(index, 'quantity', parseInt(e.target.value) || 1)}
                        className="bg-white border-slate-300 text-slate-900"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-slate-900">Shading</Label>
                      <Select value={window.shading} onValueChange={(value) => updateWindow(index, 'shading', value)}>
                        <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          <SelectItem value="partial">Partial (Trees/Buildings)</SelectItem>
                          <SelectItem value="awning">Awning/Overhang</SelectItem>
                          <SelectItem value="full">Full Shade</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}