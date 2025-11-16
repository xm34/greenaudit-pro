import React, { useState, useEffect } from "react";
import { generateEnergyAuditReport } from "@/functions/generateEnergyAuditReport";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, FileText, AlertCircle, CheckCircle, Printer, Settings2, Sparkles } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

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
      analysis_period_years: audit.financial_assumptions?.analysis_period_years || "20",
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

  // Template customization options
  const [templateOptions, setTemplateOptions] = useState({
    includeExecutiveSummary: true,
    includeTechnicalDetails: true,
    includeFinancialAnalysis: true,
    includeImplementationPlan: true,
    includeCharts: true,
    reportStyle: 'professional',
    colorScheme: 'green-blue'
  });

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
      const response = await generateEnergyAuditReport({ 
        audit_payload: payloadToSend,
        template_options: templateOptions 
      });
      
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
      <Card className="bg-white border border-slate-200">
        <CardContent className="p-6 text-center">
          <AlertCircle className="w-12 h-12 text-slate-400 mx-auto mb-4" />
          <p className="text-slate-900">Please select a valid audit to generate a report.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid lg:grid-cols-2 gap-8">
      {/* Input Panel */}
      <div className="space-y-6">
        <Card className="bg-white border border-slate-200 shadow-lg">
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2 text-slate-900">
              <Sparkles className="w-6 h-6 text-blue-600" />
              AI Report Generator
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2 bg-slate-100">
                <TabsTrigger value="form" className="text-slate-700 data-[state=active]:bg-white data-[state=active]:text-slate-900">Form Input</TabsTrigger>
                <TabsTrigger value="json" className="text-slate-700 data-[state=active]:bg-white data-[state=active]:text-slate-900">JSON Editor</TabsTrigger>
              </TabsList>
              
              <TabsContent value="form" className="space-y-6 max-h-[400px] overflow-y-auto p-2">
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-slate-900">Project Information</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-slate-900 font-semibold">Project Name</Label>
                      <Input value={auditPayload.project_info.project_name} onChange={(e) => updatePayload('project_info', 'project_name', e.target.value)} className="bg-white border-slate-300 text-slate-900" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-slate-900 font-semibold">Client Name</Label>
                      <Input value={auditPayload.project_info.client_name} onChange={(e) => updatePayload('project_info', 'client_name', e.target.value)} className="bg-white border-slate-300 text-slate-900" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-slate-900 font-semibold">Auditor Name</Label>
                      <Input value={auditPayload.project_info.auditor_name} onChange={(e) => updatePayload('project_info', 'auditor_name', e.target.value)} placeholder="Your name" className="bg-white border-slate-300 text-slate-900" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-slate-900 font-semibold">Report Date</Label>
                      <Input type="date" value={auditPayload.project_info.report_date} onChange={(e) => updatePayload('project_info', 'report_date', e.target.value)} className="bg-white border-slate-300 text-slate-900" />
                    </div>
                  </div>
                </div>
              </TabsContent>
              
              <TabsContent value="json">
                <Textarea value={jsonInput} onChange={(e) => handleJsonInputChange(e.target.value)} rows={15} className="font-mono text-sm bg-white border-slate-300 text-slate-900" />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Template Customization */}
        <Card className="bg-white border border-slate-200 shadow-lg">
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2 text-slate-900">
              <Settings2 className="w-5 h-5 text-slate-600" />
              Report Template Options
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="exec-summary"
                  checked={templateOptions.includeExecutiveSummary}
                  onCheckedChange={(checked) => setTemplateOptions({...templateOptions, includeExecutiveSummary: checked})}
                />
                <Label htmlFor="exec-summary" className="text-slate-900 cursor-pointer">Executive Summary</Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="tech-details"
                  checked={templateOptions.includeTechnicalDetails}
                  onCheckedChange={(checked) => setTemplateOptions({...templateOptions, includeTechnicalDetails: checked})}
                />
                <Label htmlFor="tech-details" className="text-slate-900 cursor-pointer">Technical Details & Calculations</Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="financial"
                  checked={templateOptions.includeFinancialAnalysis}
                  onCheckedChange={(checked) => setTemplateOptions({...templateOptions, includeFinancialAnalysis: checked})}
                />
                <Label htmlFor="financial" className="text-slate-900 cursor-pointer">Financial Analysis (NPV, IRR)</Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="impl-plan"
                  checked={templateOptions.includeImplementationPlan}
                  onCheckedChange={(checked) => setTemplateOptions({...templateOptions, includeImplementationPlan: checked})}
                />
                <Label htmlFor="impl-plan" className="text-slate-900 cursor-pointer">Implementation Roadmap</Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="charts"
                  checked={templateOptions.includeCharts}
                  onCheckedChange={(checked) => setTemplateOptions({...templateOptions, includeCharts: checked})}
                />
                <Label htmlFor="charts" className="text-slate-900 cursor-pointer">Visual Charts & Graphs</Label>
              </div>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-200">
              <Label className="text-slate-900 font-semibold">Report Style</Label>
              <Select value={templateOptions.reportStyle} onValueChange={(value) => setTemplateOptions({...templateOptions, reportStyle: value})}>
                <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="professional">Professional (Balanced)</SelectItem>
                  <SelectItem value="executive">Executive (High-Level)</SelectItem>
                  <SelectItem value="technical">Technical (Detailed)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Color Scheme</Label>
              <Select value={templateOptions.colorScheme} onValueChange={(value) => setTemplateOptions({...templateOptions, colorScheme: value})}>
                <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="green-blue">Green & Blue (Energy)</SelectItem>
                  <SelectItem value="corporate-blue">Corporate Blue</SelectItem>
                  <SelectItem value="earth-tones">Earth Tones</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="pt-4">
              <Button 
                onClick={generateReport} 
                disabled={isGenerating} 
                className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-lg" 
                size="lg"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" /> 
                    Generating AI Report...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 mr-2" /> 
                    Generate Report with AI
                  </>
                )}
              </Button>
              
              {reportReady && (
                <Button 
                  onClick={handlePrint} 
                  className="w-full mt-3 bg-blue-600 hover:bg-blue-700 text-white" 
                  size="lg"
                >
                  <Printer className="w-5 h-5 mr-2" /> 
                  Print / Save as PDF
                </Button>
              )}
              
              {error && (
                <Alert variant="destructive" className="mt-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              
              {success && (
                <Alert className="mt-4 bg-green-50 border-green-200">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-800">
                    Report generated successfully! Use the print button to save as PDF.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Preview Panel */}
      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-slate-900">
            <FileText className="w-6 h-6 text-green-600" />
            Report Preview
          </CardTitle>
        </CardHeader>
        <CardContent className="p-1">
          {reportHtml ? (
            <div className="w-full h-[800px] border border-slate-200 rounded-lg">
              <iframe srcDoc={reportHtml} className="w-full h-full" title="Report Preview" />
            </div>
          ) : (
            <div className="text-center py-12 h-[800px] flex flex-col justify-center items-center bg-slate-50 rounded-lg">
              <FileText className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 mb-2">AI-Generated Report Preview</h3>
              <p className="text-slate-600 mb-4">Customize your template options and click "Generate Report with AI"</p>
              <div className="text-sm text-slate-500 max-w-md">
                <p className="mb-2">The AI will automatically:</p>
                <ul className="text-left list-disc list-inside space-y-1">
                  <li>Analyze all audit data comprehensively</li>
                  <li>Calculate energy savings and financial metrics</li>
                  <li>Generate prioritized recommendations</li>
                  <li>Create a professional, publication-ready report</li>
                </ul>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}