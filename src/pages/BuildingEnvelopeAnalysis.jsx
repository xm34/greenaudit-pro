import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Sparkles, Save } from "lucide-react";

import EnvelopeInsulationForm from "../components/envelope/EnvelopeInsulationForm";
import EnvelopeWindowsForm from "../components/envelope/EnvelopeWindowsForm";
import EnvelopeAirSealingForm from "../components/envelope/EnvelopeAirSealingForm";
import EnvelopeRoofForm from "../components/envelope/EnvelopeRoofForm";
import EnvelopeAIAnalysis from "../components/envelope/EnvelopeAIAnalysis";

export default function BuildingEnvelopeAnalysis() {
  const navigate = useNavigate();
  const [audits, setAudits] = useState([]);
  const [selectedAuditId, setSelectedAuditId] = useState("");
  const [envelopeData, setEnvelopeData] = useState({
    insulation: {
      walls: { type: "", r_value: 0, thickness_inches: 0, condition: "good" },
      attic: { type: "", r_value: 0, thickness_inches: 0, condition: "good" },
      basement: { type: "", r_value: 0, thickness_inches: 0, condition: "good" },
      floor: { type: "", r_value: 0, thickness_inches: 0, condition: "good" }
    },
    windows: [],
    air_sealing: {
      blower_door_cfm50: 0,
      air_changes_per_hour: 0,
      major_leaks: [],
      infiltration_rate: ""
    },
    roof: {
      type: "", material: "", color: "", r_value: 0, age_years: 0,
      condition: "good", cool_roof: false, ventilation: ""
    }
  });

  useEffect(() => {
    loadAudits();
    const urlParams = new URLSearchParams(window.location.search);
    const auditId = urlParams.get('audit_id');
    if (auditId) {
      setSelectedAuditId(auditId);
      loadAuditData(auditId);
    }
  }, []);

  const loadAudits = async () => {
    try {
      const auditsData = await base44.entities.EnergyAudit.list("-created_date");
      setAudits(auditsData);
    } catch (error) {
      console.error("Error loading audits:", error);
    }
  };

  const loadAuditData = async (auditId) => {
    try {
      const auditsData = await base44.entities.EnergyAudit.list();
      const audit = auditsData.find(a => a.id === auditId);
      if (audit?.building_envelope) {
        setEnvelopeData(prev => ({
          ...prev,
          ...audit.building_envelope
        }));
      }
    } catch (error) {
      console.error("Error loading audit data:", error);
    }
  };

  const handleSaveToAudit = async () => {
    if (!selectedAuditId) return;
    try {
      await base44.entities.EnergyAudit.update(selectedAuditId, {
        building_envelope: envelopeData
      });
      alert("Building envelope data saved successfully!");
    } catch (error) {
      console.error("Error saving data:", error);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Button
              variant="outline"
              onClick={() => navigate(createPageUrl("Dashboard"))}
              className="mb-4 border-2 border-slate-200 text-slate-900 hover:bg-slate-50"
            >
              <ArrowLeft className="w-4 h-4 mr-2" /> Back
            </Button>
            <h1 className="text-4xl font-bold text-slate-900">Building Envelope Analysis</h1>
            <p className="text-slate-600 mt-2">Comprehensive thermal boundary assessment and optimization</p>
          </div>
          {selectedAuditId && (
            <Button
              onClick={handleSaveToAudit}
              className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white"
            >
              <Save className="w-4 h-4 mr-2" />
              Save to Audit
            </Button>
          )}
        </div>

        {!selectedAuditId && (
          <Card className="bg-white border border-slate-200">
            <CardHeader>
              <CardTitle className="text-slate-900">Select Audit Project</CardTitle>
            </CardHeader>
            <CardContent>
              <select
                value={selectedAuditId}
                onChange={(e) => {
                  setSelectedAuditId(e.target.value);
                  loadAuditData(e.target.value);
                }}
                className="w-full p-2 border border-slate-300 rounded-lg bg-white text-slate-900"
              >
                <option value="">Select an audit...</option>
                {audits.map(audit => (
                  <option key={audit.id} value={audit.id}>
                    {audit.project_name} - {audit.building_name}
                  </option>
                ))}
              </select>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="insulation" className="w-full">
          <TabsList className="grid w-full grid-cols-5 bg-slate-100">
            <TabsTrigger value="insulation">Insulation</TabsTrigger>
            <TabsTrigger value="windows">Windows</TabsTrigger>
            <TabsTrigger value="air-sealing">Air Sealing</TabsTrigger>
            <TabsTrigger value="roof">Roof</TabsTrigger>
            <TabsTrigger value="analysis">
              <Sparkles className="w-4 h-4 mr-2" />
              AI Analysis
            </TabsTrigger>
          </TabsList>

          <TabsContent value="insulation">
            <EnvelopeInsulationForm data={envelopeData.insulation} updateData={(updates) => setEnvelopeData({ ...envelopeData, insulation: updates })} />
          </TabsContent>

          <TabsContent value="windows">
            <EnvelopeWindowsForm data={envelopeData.windows} updateData={(updates) => setEnvelopeData({ ...envelopeData, windows: updates })} />
          </TabsContent>

          <TabsContent value="air-sealing">
            <EnvelopeAirSealingForm data={envelopeData.air_sealing} updateData={(updates) => setEnvelopeData({ ...envelopeData, air_sealing: updates })} />
          </TabsContent>

          <TabsContent value="roof">
            <EnvelopeRoofForm data={envelopeData.roof} updateData={(updates) => setEnvelopeData({ ...envelopeData, roof: updates })} />
          </TabsContent>

          <TabsContent value="analysis">
            <EnvelopeAIAnalysis envelopeData={envelopeData} auditId={selectedAuditId} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}