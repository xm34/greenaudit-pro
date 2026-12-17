import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Save, Trash2 } from "lucide-react";
import { computeActualSavings, baselinePerPeriod } from "@/lib/mv";

const toNumber = (value) => {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : 0;
};

export default function MVDataEntry({ plan, audit, onUpdate }) {
  const [newData, setNewData] = useState({
    measurement_date: new Date().toISOString().split('T')[0],
    kwh_consumption: 0,
    therm_consumption: 0,
    peak_demand_kw: 0,
    cost: 0,
    kpi_values: {},
    notes: ""
  });

  const handleSaveData = () => {
    const updatedMeasurements = [...(plan.measurement_data || []), newData];
    // Savings = audit baseline for the period minus measured use, annualized
    onUpdate({
      measurement_data: updatedMeasurements,
      actual_savings: computeActualSavings(plan, audit, updatedMeasurements)
    });

    // Reset form
    setNewData({
      measurement_date: new Date().toISOString().split('T')[0],
      kwh_consumption: 0,
      therm_consumption: 0,
      peak_demand_kw: 0,
      cost: 0,
      kpi_values: {},
      notes: ""
    });
  };

  const handleDeleteData = (index) => {
    const updatedMeasurements = [...(plan.measurement_data || [])];
    updatedMeasurements.splice(index, 1);
    onUpdate({
      measurement_data: updatedMeasurements,
      actual_savings: computeActualSavings(plan, audit, updatedMeasurements)
    });
  };

  return (
    <div className="space-y-6">
      {/* Add New Data */}
      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-900">Add New Measurement</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          {!baselinePerPeriod(plan, audit) && (
            <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-3">
              The linked audit has no annual electricity or gas data, so savings can't be calculated yet. Add the baseline usage to the audit first.
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Measurement Date</Label>
              <Input 
                type="date"
                value={newData.measurement_date}
                onChange={(e) => setNewData({ ...newData, measurement_date: e.target.value })}
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Electricity (kWh)</Label>
              <Input 
                type="number"
                value={newData.kwh_consumption}
                onChange={(e) => setNewData({ ...newData, kwh_consumption: toNumber(e.target.value) })}
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Gas (Therms)</Label>
              <Input 
                type="number"
                value={newData.therm_consumption}
                onChange={(e) => setNewData({ ...newData, therm_consumption: toNumber(e.target.value) })}
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Peak Demand (kW)</Label>
              <Input 
                type="number"
                value={newData.peak_demand_kw}
                onChange={(e) => setNewData({ ...newData, peak_demand_kw: toNumber(e.target.value) })}
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Cost ($)</Label>
              <Input 
                type="number"
                value={newData.cost}
                onChange={(e) => setNewData({ ...newData, cost: toNumber(e.target.value) })}
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-slate-900 font-semibold">Notes</Label>
            <Textarea 
              value={newData.notes}
              onChange={(e) => setNewData({ ...newData, notes: e.target.value })}
              placeholder="Any observations or notes about this measurement..."
              className="bg-white border-slate-300 text-slate-900"
            />
          </div>
          <Button 
            onClick={handleSaveData}
            className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white w-full"
          >
            <Save className="w-4 h-4 mr-2" />
            Save Measurement
          </Button>
        </CardContent>
      </Card>

      {/* Historical Data */}
      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-900">Historical Measurements</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          {(plan.measurement_data || []).length === 0 ? (
            <p className="text-slate-500 text-center py-8">No measurements recorded yet</p>
          ) : (
            <div className="space-y-4">
              {(plan.measurement_data || []).map((data, index) => (
                <div key={index} className="border border-slate-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold text-slate-900">{data.measurement_date}</h4>
                    <Button 
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteData(index)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    <div>
                      <p className="text-slate-600">Electricity</p>
                      <p className="font-semibold text-slate-900">{data.kwh_consumption?.toLocaleString()} kWh</p>
                    </div>
                    <div>
                      <p className="text-slate-600">Gas</p>
                      <p className="font-semibold text-slate-900">{data.therm_consumption?.toLocaleString()} Therms</p>
                    </div>
                    <div>
                      <p className="text-slate-600">Peak Demand</p>
                      <p className="font-semibold text-slate-900">{data.peak_demand_kw?.toLocaleString()} kW</p>
                    </div>
                    <div>
                      <p className="text-slate-600">Cost</p>
                      <p className="font-semibold text-slate-900">${data.cost?.toLocaleString()}</p>
                    </div>
                  </div>
                  {data.notes && (
                    <p className="text-sm text-slate-600 mt-3 italic">{data.notes}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}