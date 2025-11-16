import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Save } from "lucide-react";

import MVPlanForm from "../components/mv/MVPlanForm";

export default function NewMVPlan() {
  const navigate = useNavigate();
  const [audits, setAudits] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [planData, setPlanData] = useState({
    audit_id: "",
    ecm_id: "",
    ecm_title: "",
    implementation_date: "",
    mv_plan_details: {
      plan_type: "IPMVP_Option_B",
      measurement_interval: "monthly",
      baseline_period_start: "",
      baseline_period_end: "",
      reporting_period_months: 12
    },
    kpis: [],
    predicted_savings: {
      annual_kwh_savings: 0,
      annual_therm_savings: 0,
      annual_cost_savings: 0,
      demand_reduction_kw: 0
    },
    measurement_data: [],
    status: "planning"
  });

  useEffect(() => {
    loadAudits();
    
    const urlParams = new URLSearchParams(window.location.search);
    const auditId = urlParams.get('audit_id');
    const ecmIndex = urlParams.get('ecm_index');
    
    if (auditId) {
      setPlanData(prev => ({ ...prev, audit_id: auditId }));
      if (ecmIndex !== null) {
        loadECMData(auditId, parseInt(ecmIndex));
      }
    }
  }, []);

  const loadAudits = async () => {
    try {
      const auditsData = await base44.entities.EnergyAudit.list("-created_date");
      setAudits(auditsData.filter(a => a.recommendations && a.recommendations.length > 0));
    } catch (error) {
      console.error("Error loading audits:", error);
    }
    setIsLoading(false);
  };

  const loadECMData = async (auditId, ecmIndex) => {
    try {
      const auditsData = await base44.entities.EnergyAudit.list();
      const audit = auditsData.find(a => a.id === auditId);
      if (audit && audit.recommendations && audit.recommendations[ecmIndex]) {
        const ecm = audit.recommendations[ecmIndex];
        setPlanData(prev => ({
          ...prev,
          ecm_id: `ecm-${ecmIndex}`,
          ecm_title: ecm.title || ecm.category,
          predicted_savings: {
            annual_kwh_savings: ecm.estimated_savings || 0,
            annual_therm_savings: 0,
            annual_cost_savings: ecm.estimated_savings || 0,
            demand_reduction_kw: 0
          }
        }));
      }
    } catch (error) {
      console.error("Error loading ECM data:", error);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const newPlan = await base44.entities.MVPlan.create(planData);
      navigate(createPageUrl(`MVPlanDetails?id=${newPlan.id}`));
    } catch (error) {
      console.error("Error saving M&V plan:", error);
    }
    setIsSaving(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Button
              variant="outline"
              onClick={() => navigate(createPageUrl("MeasurementVerification"))}
              className="mb-4 border-2 border-slate-200 text-slate-900 hover:bg-slate-50"
            >
              <ArrowLeft className="w-4 h-4 mr-2" /> Back to M&V
            </Button>
            <h1 className="text-4xl font-bold text-slate-900">Create M&V Plan</h1>
            <p className="text-slate-600 mt-2">Define measurement & verification plan for an implemented ECM</p>
          </div>
          <Button
            onClick={handleSave}
            disabled={isSaving || !planData.audit_id || !planData.ecm_title}
            className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-lg"
          >
            <Save className="w-4 h-4 mr-2" />
            {isSaving ? "Saving..." : "Save M&V Plan"}
          </Button>
        </div>

        <MVPlanForm
          data={planData}
          updateData={setPlanData}
          audits={audits}
          isLoading={isLoading}
        />
      </div>
    </div>
  );
}