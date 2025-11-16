import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Wind } from "lucide-react";

export default function EnvelopeAirSealingForm({ data, updateData }) {
  const addLeak = () => {
    updateData({
      ...data,
      major_leaks: [...(data.major_leaks || []), ""]
    });
  };

  const removeLeak = (index) => {
    const updated = [...(data.major_leaks || [])];
    updated.splice(index, 1);
    updateData({ ...data, major_leaks: updated });
  };

  const updateLeak = (index, value) => {
    const updated = [...(data.major_leaks || [])];
    updated[index] = value;
    updateData({ ...data, major_leaks: updated });
  };

  return (
    <div className="space-y-6">
      <Card className="bg-white border border-slate-200">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-slate-900">
            <Wind className="w-5 h-5 text-blue-600" />
            Blower Door Test Results
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">CFM50 (Cubic Feet per Minute at 50 Pascals)</Label>
              <Input
                type="number"
                value={data.blower_door_cfm50}
                onChange={(e) => updateData({ ...data, blower_door_cfm50: parseFloat(e.target.value) || 0 })}
                placeholder="e.g., 2500"
                className="bg-white border-slate-300 text-slate-900"
              />
              <p className="text-xs text-slate-500">Standard metric for air leakage rate</p>
            </div>

            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Air Changes per Hour (ACH50)</Label>
              <Input
                type="number"
                step="0.1"
                value={data.air_changes_per_hour}
                onChange={(e) => updateData({ ...data, air_changes_per_hour: parseFloat(e.target.value) || 0 })}
                placeholder="e.g., 8.5"
                className="bg-white border-slate-300 text-slate-900"
              />
              <p className="text-xs text-slate-500">Target: &lt;3 ACH50 for tight homes</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-slate-900 font-semibold">Infiltration Assessment</Label>
            <Select
              value={data.infiltration_rate}
              onValueChange={(value) => updateData({ ...data, infiltration_rate: value })}
            >
              <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                <SelectValue placeholder="Select assessment..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="very_tight">Very Tight (&lt;3 ACH50)</SelectItem>
                <SelectItem value="tight">Tight (3-5 ACH50)</SelectItem>
                <SelectItem value="average">Average (5-7 ACH50)</SelectItem>
                <SelectItem value="leaky">Leaky (7-10 ACH50)</SelectItem>
                <SelectItem value="very_leaky">Very Leaky (&gt;10 ACH50)</SelectItem>
                <SelectItem value="not_tested">Not Tested</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-white border border-slate-200">
        <CardHeader className="border-b border-slate-100">
          <div className="flex items-center justify-between">
            <CardTitle className="text-slate-900">Major Air Leak Locations</CardTitle>
            <Button onClick={addLeak} size="sm" className="bg-blue-600 hover:bg-blue-700 text-white">
              <Plus className="w-4 h-4 mr-2" />
              Add Leak Location
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {(data.major_leaks || []).length === 0 ? (
            <p className="text-slate-500 text-center py-8">No leak locations documented</p>
          ) : (
            <div className="space-y-3">
              {(data.major_leaks || []).map((leak, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    value={leak}
                    onChange={(e) => updateLeak(index, e.target.value)}
                    placeholder="e.g., Attic hatch, electrical outlets, window frames"
                    className="flex-1 bg-white border-slate-300 text-slate-900"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeLeak(index)}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}