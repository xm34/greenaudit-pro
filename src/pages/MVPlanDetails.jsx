import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowLeft,
  Edit,
  TrendingUp,
  Activity,
  FileText,
  Plus,
  BarChart3
} from "lucide-react";

import MVDataEntry from "../components/mv/MVDataEntry";
import MVPerformanceChart from "../components/mv/MVPerformanceChart";
import MVVarianceAnalysis from "../components/mv/MVVarianceAnalysis";
import MVReportGenerator from "../components/mv/MVReportGenerator";

export default function MVPlanDetails() {
  const navigate = useNavigate();
  const [plan, setPlan] = useState(null);
  const [audit, setAudit] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadPlan();
  }, []);

  const loadPlan = async () => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const planId = urlParams.get('id');

      if (!planId) {
        setIsLoading(false);
        return;
      }

      const plansData = await base44.entities.MVPlan.list();
      const foundPlan = plansData.find(p => p.id === planId);

      if (foundPlan) {
        setPlan(foundPlan);
        
        const auditsData = await base44.entities.EnergyAudit.list();
        const foundAudit = auditsData.find(a => a.id === foundPlan.audit_id);
        setAudit(foundAudit);
      }
    } catch (error) {
      console.error("Error loading M&V plan:", error);
    }
    setIsLoading(false);
  };

  const handleUpdate = async (updates) => {
    try {
      await base44.entities.MVPlan.update(plan.id, updates);
      loadPlan();
    } catch (error) {
      console.error("Error updating M&V plan:", error);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-6xl mx-auto">
          <div className="animate-pulse space-y-6">
            <div className="h-8 bg-slate-200 rounded w-1/3"></div>
            <div className="h-64 bg-slate-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-6xl mx-auto">
          <Card className="bg-white border border-slate-200">
            <CardContent className="p-8 text-center">
              <h2 className="text-xl font-semibold text-slate-900 mb-2">M&V Plan Not Found</h2>
              <Button onClick={() => navigate(createPageUrl("MeasurementVerification"))} variant="outline">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to M&V
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const statusColors = {
    planning: "bg-slate-100 text-slate-800",
    baseline_collection: "bg-blue-100 text-blue-800",
    active_monitoring: "bg-green-100 text-green-800",
    completed: "bg-purple-100 text-purple-800",
    on_hold: "bg-orange-100 text-orange-800"
  };

  const savingsRate = plan.actual_savings?.savings_realization_rate || 0;

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <Button
              variant="outline"
              onClick={() => navigate(createPageUrl("MeasurementVerification"))}
              className="mb-4 border-2 border-slate-200 text-slate-900 hover:bg-slate-50"
            >
              <ArrowLeft className="w-4 h-4 mr-2" /> Back to M&V
            </Button>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-3xl font-bold text-slate-900">{plan.ecm_title}</h1>
              <Badge className={statusColors[plan.status]}>
                {plan.status.replace('_', ' ').toUpperCase()}
              </Badge>
            </div>
            <p className="text-slate-600">
              {audit ? `${audit.project_name} - ${audit.building_name}` : 'Loading audit info...'}
            </p>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="bg-white border border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-blue-100">
                  <TrendingUp className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Predicted Savings</p>
                  <p className="font-bold text-slate-900">
                    ${(plan.predicted_savings?.annual_cost_savings || 0).toLocaleString()}/yr
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-green-100">
                  <Activity className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Actual Savings</p>
                  <p className="font-bold text-slate-900">
                    ${(plan.actual_savings?.total_cost_savings || 0).toLocaleString()}/yr
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-purple-100">
                  <BarChart3 className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Realization Rate</p>
                  <p className={`font-bold ${savingsRate >= 90 ? 'text-green-600' : savingsRate >= 70 ? 'text-orange-600' : 'text-red-600'}`}>
                    {savingsRate.toFixed(1)}%
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white border border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-orange-100">
                  <FileText className="w-5 h-5 text-orange-600" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Data Points</p>
                  <p className="font-bold text-slate-900">
                    {plan.measurement_data?.length || 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabbed Content */}
        <Tabs defaultValue="data" className="w-full">
          <TabsList className="grid w-full grid-cols-4 bg-slate-100">
            <TabsTrigger value="data" className="text-slate-700 data-[state=active]:bg-white data-[state=active]:text-slate-900">
              Data Entry
            </TabsTrigger>
            <TabsTrigger value="performance" className="text-slate-700 data-[state=active]:bg-white data-[state=active]:text-slate-900">
              Performance
            </TabsTrigger>
            <TabsTrigger value="variance" className="text-slate-700 data-[state=active]:bg-white data-[state=active]:text-slate-900">
              Variance Analysis
            </TabsTrigger>
            <TabsTrigger value="reports" className="text-slate-700 data-[state=active]:bg-white data-[state=active]:text-slate-900">
              Reports
            </TabsTrigger>
          </TabsList>

          <TabsContent value="data" className="space-y-6">
            <MVDataEntry plan={plan} onUpdate={handleUpdate} />
          </TabsContent>

          <TabsContent value="performance" className="space-y-6">
            <MVPerformanceChart plan={plan} />
          </TabsContent>

          <TabsContent value="variance" className="space-y-6">
            <MVVarianceAnalysis plan={plan} onUpdate={handleUpdate} />
          </TabsContent>

          <TabsContent value="reports" className="space-y-6">
            <MVReportGenerator plan={plan} audit={audit} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}