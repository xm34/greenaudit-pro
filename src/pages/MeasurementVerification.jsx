import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  TrendingUp,
  Activity,
  CheckCircle2,
  Clock,
  AlertTriangle,
  BarChart3,
  FileText
} from "lucide-react";

import MVPlansList from "../components/mv/MVPlansList";
import MVSummaryStats from "../components/mv/MVSummaryStats";

const statusConfig = {
  planning: { label: "Planning", color: "bg-slate-100 text-slate-800", icon: Clock },
  baseline_collection: { label: "Baseline", color: "bg-blue-100 text-blue-800", icon: Activity },
  active_monitoring: { label: "Active", color: "bg-green-100 text-green-800", icon: TrendingUp },
  completed: { label: "Completed", color: "bg-purple-100 text-purple-800", icon: CheckCircle2 },
  on_hold: { label: "On Hold", color: "bg-orange-100 text-orange-800", icon: AlertTriangle }
};

export default function MeasurementVerification() {
  const navigate = useNavigate();
  const [mvPlans, setMvPlans] = useState([]);
  const [audits, setAudits] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [plansData, auditsData] = await Promise.all([
        base44.entities.MVPlan.list("-created_date"),
        base44.entities.EnergyAudit.list()
      ]);
      setMvPlans(plansData);
      setAudits(auditsData);
    } catch (error) {
      console.error("Error loading M&V data:", error);
    }
    setIsLoading(false);
  };

  const filteredPlans = filter === "all" 
    ? mvPlans 
    : mvPlans.filter(plan => plan.status === filter);

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div>
            <h1 className="text-4xl font-bold text-slate-900 mb-2">Measurement & Verification</h1>
            <p className="text-lg text-slate-600">Track actual performance of implemented energy conservation measures</p>
          </div>
          <Button 
            onClick={() => navigate(createPageUrl("NewMVPlan"))}
            className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-lg px-6 py-3"
          >
            <Plus className="w-5 h-5 mr-2" />
            New M&V Plan
          </Button>
        </div>

        {/* Summary Stats */}
        <MVSummaryStats plans={mvPlans} />

        {/* Filter Tabs */}
        <Card className="bg-white border border-slate-200 shadow-lg">
          <CardContent className="p-6">
            <div className="flex flex-wrap gap-2">
              <Button
                variant={filter === "all" ? "default" : "outline"}
                onClick={() => setFilter("all")}
                className={filter === "all" ? "bg-slate-900 text-white" : "border-2 border-slate-200 text-slate-900"}
              >
                All Plans ({mvPlans.length})
              </Button>
              {Object.entries(statusConfig).map(([status, config]) => {
                const count = mvPlans.filter(p => p.status === status).length;
                return (
                  <Button
                    key={status}
                    variant={filter === status ? "default" : "outline"}
                    onClick={() => setFilter(status)}
                    className={filter === status ? config.color : "border-2 border-slate-200 text-slate-900"}
                  >
                    {config.label} ({count})
                  </Button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* M&V Plans List */}
        <MVPlansList 
          plans={filteredPlans}
          audits={audits}
          isLoading={isLoading}
          onRefresh={loadData}
          statusConfig={statusConfig}
        />
      </div>
    </div>
  );
}