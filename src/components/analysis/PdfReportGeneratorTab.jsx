import React, { useState, useEffect } from "react";
import { generateEnergyAuditReport } from "@/functions/generateEnergyAuditReport";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, FileText, AlertCircle, CheckCircle, Printer } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const emptyPayload = {
  project_info: { project_name: "", client_name: "", facility_name: "", address: "", auditor_name: "", audit_date: "", report_date: "" },
  facility: { building_type: "", floor_area_sqft: "", year_built: "", operating_hours: "", occupancy: "", climate_zone: "" },
  utility_billing_history: {
    electricity: { annual_kwh: "", annual_cost: "", rate_per_kwh: "", demand_charges: "", monthly_data: [] },
    gas: { annual_therms: "", annual_cost: "", rate_per_therm: "", monthly_data: [] },
    water: { annual_gallons: "", annual_cost: "", rate_per_gallon: "" }
  },
  end_use_estimates: { hvac_percent: "", lighting_percent: "", equipment_percent: "", water_heating_percent: "", other_percent: "" },
  equipment_inventory: { hvac_systems: [], lighting_systems: [], appliances: [], building_envelope: {} },
  ecms: [],
  financial_settings: { discount_rate: "", analysis_period_years: "", electricity_escalation: "", gas_escalation: "" },
  references: [],
  notes: ""
};

const mapAuditToPayload = (audit) => {
  if (!audit) return emptyPayload;
  return {
    project_info: {
      project_name: audit.project_name || "",
      client_name: audit.client_name || "",
      facility_name: audit.building_name || "",
      address: `${audit.location?.address || ''}${audit.location?.address && (audit.location?.city || audit.location?.state || audit.location?.zip_code) ? ', ' : ''}${audit.location?.city || ''}${audit.location?.city && (audit.location?.state || audit.location?.zip_code) ? ', ' : ''}${audit.location?.state || ''}${audit.location?.state && audit.location?.zip_code ? ' ' : ''}${audit.location?.zip_code || ''}`.trim(),
      auditor_name: "",
      audit_date: audit.audit_date || "",
      report_date: new Date().toISOString().split('T')[0]
    },
    facility: {
      building_type: audit.building_type || "",
      floor_area_sqft: audit.floor_area || "",
      year_built: audit.year_built || "",
      operating_hours: audit.occupancy_hours ? `${audit.occupancy_hours.days_per_week || ''} days/week, ${audit.occupancy_hours.hours_per_day || ''} hours/day` : '',
      occupancy: "",
      climate_zone: audit.location?.climate_zone || ""
    },
    utility_billing_history: {
      electricity: {
        annual_kwh: audit.energy_data?.annual_electricity_kwh || "",
        annual_cost: audit.energy_data?.electricity_cost_per_kwh && audit.energy_data?.annual_electricity_kwh ? (parseFloat(audit.energy_data.electricity_cost_per_kwh) * parseFloat(audit.energy_data.annual_electricity_kwh)).toFixed(2) : "",
        rate_per_kwh: audit.energy_data?.electricity_cost_per_kwh || "",
        demand_charges: audit.energy_data?.peak_demand_kw || "",
        monthly_data: audit.energy_data?.monthly_utility_data?.map(m => ({ month: m.month, usage: m.electricity_kwh })) || []
      },
      gas: {
        annual_therms: audit.energy_data?.annual_gas_therms || "",
        annual_cost: audit.energy_data?.gas_cost_per_therm && audit.energy_data?.annual_gas_therms ? (parseFloat(audit.energy_data.gas_cost_per_therm) * parseFloat(audit.energy_data.annual_gas_therms)).toFixed(2) : "",
        rate_per_therm: audit.energy_data?.gas_cost_per_therm || "",
        monthly_data: audit.energy_data?.monthly_utility_data?.map(m => ({ month: m.month, usage: m.gas_therms })) || []
      },
      water: {
        annual_gallons: audit.energy_data?.annual_water_gallons || "",
        annual_cost: audit.energy_data?.water_cost_per_gallon && audit.energy_data?.annual_water_gallons ? (parseFloat(audit.energy_data.water_cost_per_gallon) * parseFloat(audit.energy_data.annual_water_gallons)).toFixed(2) : "",
        rate_per_gallon: audit.energy_data?.water_cost_per_gallon || ""
      }
    },
    end_use_estimates: { hvac_percent: "45", lighting_percent: "20", equipment_percent: "25", water_heating_percent: "5", other_percent: "5" },
    equipment_inventory: {
      hvac_systems: audit.hvac_systems || [],
      lighting_systems: audit.lighting_systems || [],
      appliances: audit.appliances_equipment || [],
      building_envelope: audit.building_envelope || {}
    },
    ecms: audit.recommendations || [],
    financial_settings: {
      discount_rate: audit.financial_assumptions?.discount_rate_percent || "5",
      analysis_period_years: audit.financial_assumptions?.analysis_period_years || "10",
      electricity_escalation: audit.financial_assumptions?.energy_escalation_rate_percent || "2",
      gas_escalation: audit.financial_assumptions?.energy_escalation_rate_percent || "2"
    },
    references: [],
    notes: audit.notes || ""
  };
};

export default function PdfReportGeneratorTab({ audit }) {
  const [auditPayload, setAuditPayload] = useState(emptyPayload);
  const [jsonInput, setJsonInput] = useState('');
  const [reportHtml, setReportHtml] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('form');
  const [success, setSuccess] = useState(false);
  const [reportReady, setReportReady] = useState(false);

  useEffect(() => {
    if (audit) {
      setAuditPayload(mapAuditToPayload(audit));
    }
  }, [audit]);

  useEffect(() => {
    setJsonInput(JSON.stringify(auditPayload, null, 2));
  }, [auditPayload]);

  const updatePayload = (section, field, value) => {
    setAuditPayload(prev => ({
      ...prev,
      [section]: { ...prev[section], [field]: value }
    }));
  };

  const updateNestedPayload = (section, subsection, field, value) => {
    setAuditPayload(prev => ({
      ...prev,
      [section]: { ...prev[section], [subsection]: { ...prev[section][subsection], [field]: value } }
    }));
  };

  const handleJsonInputChange = (value) => {
    setJsonInput(value);
    try {
      const parsed = JSON.parse(value);
      setAuditPayload(parsed);
      setError('');
    } catch (e) {
      setError('Invalid JSON format');
    }
  };

  const generateReport = async () => {
    setIsGenerating(true);
    setError('');
    setSuccess(false);
    setReportReady(false);
    setReportHtml('');

    try {
      let payloadToSend = activeTab === 'json' ? JSON.parse(jsonInput) : auditPayload;
      const response = await generateEnergyAuditReport({ audit_payload: payloadToSend });
      if (response.data.reportHtml) {
        setReportHtml(response.data.reportHtml);
        setSuccess(true);
        setReportReady(true);
      } else {
        throw new Error("Received invalid data from the server.");
      }
    } catch (err) {
      console.error('Error generating report:', err);
      setError(err.message || 'Failed to generate report.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    printWindow.document.write(reportHtml);
    printWindow.document.close();
    printWindow.print();
  };

  if (!audit) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <p>Please select a valid audit to generate a report.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="grid lg:grid-cols-2 gap-8">
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-6 h-6 text-blue-600" />
              Audit Data Input
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="form">Form Input</TabsTrigger>
                <TabsTrigger value="json">JSON Editor</TabsTrigger>
              </TabsList>
              <TabsContent value="form" className="space-y-6 max-h-[600px] overflow-y-auto p-2">
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900">Project Information</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2"><Label>Project Name</Label><Input value={auditPayload.project_info.project_name} onChange={(e) => updatePayload('project_info', 'project_name', e.target.value)} /></div>
                    <div className="space-y-2"><Label>Client Name</Label><Input value={auditPayload.project_info.client_name} onChange={(e) => updatePayload('project_info', 'client_name', e.target.value)} /></div>
                    <div className="space-y-2"><Label>Facility Name</Label><Input value={auditPayload.project_info.facility_name} onChange={(e) => updatePayload('project_info', 'facility_name', e.target.value)} /></div>
                    <div className="space-y-2"><Label>Auditor Name</Label><Input value={auditPayload.project_info.auditor_name} onChange={(e) => updatePayload('project_info', 'auditor_name', e.target.value)} /></div>
                    <div className="space-y-2"><Label>Audit Date</Label><Input type="date" value={auditPayload.project_info.audit_date} onChange={(e) => updatePayload('project_info', 'audit_date', e.target.value)} /></div>
                    <div className="space-y-2"><Label>Report Date</Label><Input type="date" value={auditPayload.project_info.report_date} onChange={(e) => updatePayload('project_info', 'report_date', e.target.value)} /></div>
                  </div>
                </div>
                {/* Other form sections can be added here similarly */}
              </TabsContent>
              <TabsContent value="json">
                <Textarea value={jsonInput} onChange={(e) => handleJsonInputChange(e.target.value)} rows={20} className="font-mono text-sm" />
              </TabsContent>
            </Tabs>
            <div className="pt-6 border-t border-gray-200 mt-6">
              <Button onClick={generateReport} disabled={isGenerating} className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700" size="lg">
                {isGenerating ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Generating...</> : <><FileText className="w-5 h-5 mr-2" /> Generate Report</>}
              </Button>
              {reportReady && <Button onClick={handlePrint} className="w-full mt-4 bg-blue-600 hover:bg-blue-700" size="lg"><Printer className="w-5 h-5 mr-2" /> Print / Save as PDF</Button>}
              {error && <Alert variant="destructive" className="mt-4"><AlertCircle className="h-4 w-4" /><AlertDescription>{error}</AlertDescription></Alert>}
              {success && <Alert variant="success" className="mt-4"><CheckCircle className="h-4 w-4" /><AlertDescription>Report generated! Use the print button to save.</AlertDescription></Alert>}
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-6 h-6 text-green-600" />
              Report Preview
            </CardTitle>
          </CardHeader>
          <CardContent className="p-1">
            {reportHtml ? (
              <div className="w-full h-[700px] border rounded-lg">
                <iframe srcDoc={reportHtml} className="w-full h-full" title="Report Preview" />
              </div>
            ) : (
              <div className="text-center py-12 h-[700px] flex flex-col justify-center items-center bg-gray-50 rounded-lg">
                <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Report will be displayed here</h3>
                <p className="text-gray-500">Fill in the audit data and click "Generate Report".</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}