import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";

export default function MVPlanForm({ data, updateData, audits, isLoading }) {
  const selectedAudit = audits.find(a => a.id === data.audit_id);

  const addKPI = () => {
    updateData({
      ...data,
      kpis: [...(data.kpis || []), { kpi_name: "", unit: "", baseline_value: 0, target_value: 0, measurement_method: "" }]
    });
  };

  const removeKPI = (index) => {
    const newKPIs = [...(data.kpis || [])];
    newKPIs.splice(index, 1);
    updateData({ ...data, kpis: newKPIs });
  };

  const updateKPI = (index, field, value) => {
    const newKPIs = [...(data.kpis || [])];
    newKPIs[index] = { ...newKPIs[index], [field]: value };
    updateData({ ...data, kpis: newKPIs });
  };

  return (
    <div className="space-y-6">
      {/* Basic Information */}
      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-900">Basic Information</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Select Audit Project</Label>
              <Select value={data.audit_id} onValueChange={(value) => updateData({ ...data, audit_id: value })}>
                <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                  <SelectValue placeholder="Choose an audit..." />
                </SelectTrigger>
                <SelectContent>
                  {audits.map(audit => (
                    <SelectItem key={audit.id} value={audit.id}>
                      {audit.project_name} - {audit.building_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Select ECM</Label>
              <Select 
                value={data.ecm_id} 
                onValueChange={(value) => {
                  const ecmIndex = parseInt(value.split('-')[1]);
                  const ecm = selectedAudit?.recommendations?.[ecmIndex];
                  updateData({ 
                    ...data, 
                    ecm_id: value,
                    ecm_title: ecm?.title || ecm?.category || '',
                    predicted_savings: {
                      annual_kwh_savings: ecm?.annual_kwh_savings || 0,
                      annual_therm_savings: ecm?.annual_therms_savings || 0,
                      annual_cost_savings: ecm?.estimated_savings || 0,
                      demand_reduction_kw: 0
                    }
                  });
                }}
                disabled={!data.audit_id}
              >
                <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                  <SelectValue placeholder="Choose an ECM..." />
                </SelectTrigger>
                <SelectContent>
                  {selectedAudit?.recommendations?.map((ecm, index) => (
                    <SelectItem key={index} value={`ecm-${index}`}>
                      {ecm.title || ecm.category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Implementation Date</Label>
              <Input 
                type="date" 
                value={data.implementation_date}
                onChange={(e) => updateData({ ...data, implementation_date: e.target.value })}
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* M&V Plan Details */}
      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-900">M&V Plan Details</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">M&V Protocol</Label>
              <Select 
                value={data.mv_plan_details.plan_type}
                onValueChange={(value) => updateData({ 
                  ...data, 
                  mv_plan_details: { ...data.mv_plan_details, plan_type: value }
                })}
              >
                <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="IPMVP_Option_A">IPMVP Option A (Retrofit Isolation)</SelectItem>
                  <SelectItem value="IPMVP_Option_B">IPMVP Option B (Retrofit Isolation)</SelectItem>
                  <SelectItem value="IPMVP_Option_C">IPMVP Option C (Whole Facility)</SelectItem>
                  <SelectItem value="IPMVP_Option_D">IPMVP Option D (Calibrated Simulation)</SelectItem>
                  <SelectItem value="Custom">Custom</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Measurement Interval</Label>
              <Select 
                value={data.mv_plan_details.measurement_interval}
                onValueChange={(value) => updateData({ 
                  ...data, 
                  mv_plan_details: { ...data.mv_plan_details, measurement_interval: value }
                })}
              >
                <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                  <SelectItem value="annually">Annually</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Baseline Period Start</Label>
              <Input 
                type="date" 
                value={data.mv_plan_details.baseline_period_start}
                onChange={(e) => updateData({ 
                  ...data, 
                  mv_plan_details: { ...data.mv_plan_details, baseline_period_start: e.target.value }
                })}
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Baseline Period End</Label>
              <Input 
                type="date" 
                value={data.mv_plan_details.baseline_period_end}
                onChange={(e) => updateData({ 
                  ...data, 
                  mv_plan_details: { ...data.mv_plan_details, baseline_period_end: e.target.value }
                })}
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Reporting Period (months)</Label>
              <Input 
                type="number" 
                value={data.mv_plan_details.reporting_period_months}
                onChange={(e) => updateData({ 
                  ...data, 
                  mv_plan_details: { ...data.mv_plan_details, reporting_period_months: parseInt(e.target.value) }
                })}
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPIs */}
      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <div className="flex items-center justify-between">
            <CardTitle className="text-slate-900">Key Performance Indicators</CardTitle>
            <Button onClick={addKPI} size="sm" className="bg-green-600 hover:bg-green-700 text-white">
              <Plus className="w-4 h-4 mr-2" />
              Add KPI
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          {(data.kpis || []).map((kpi, index) => (
            <div key={index} className="border border-slate-200 rounded-lg p-4">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-semibold text-slate-900">KPI {index + 1}</h4>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => removeKPI(index)}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-slate-900">KPI Name</Label>
                  <Input 
                    value={kpi.kpi_name}
                    onChange={(e) => updateKPI(index, 'kpi_name', e.target.value)}
                    placeholder="e.g., Energy Use Intensity"
                    className="bg-white border-slate-300 text-slate-900"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-900">Unit</Label>
                  <Input 
                    value={kpi.unit}
                    onChange={(e) => updateKPI(index, 'unit', e.target.value)}
                    placeholder="e.g., kWh/sqft"
                    className="bg-white border-slate-300 text-slate-900"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-900">Baseline Value</Label>
                  <Input 
                    type="number"
                    value={kpi.baseline_value}
                    onChange={(e) => updateKPI(index, 'baseline_value', parseFloat(e.target.value))}
                    className="bg-white border-slate-300 text-slate-900"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-900">Target Value</Label>
                  <Input 
                    type="number"
                    value={kpi.target_value}
                    onChange={(e) => updateKPI(index, 'target_value', parseFloat(e.target.value))}
                    className="bg-white border-slate-300 text-slate-900"
                  />
                </div>
              </div>
            </div>
          ))}
          {(data.kpis || []).length === 0 && (
            <p className="text-slate-500 text-center py-4">No KPIs defined. Click "Add KPI" to get started.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}