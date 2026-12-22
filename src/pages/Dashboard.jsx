import React, { useState, useEffect } from "react";
import UnfinishedAudits from "../components/audit/UnfinishedAudits";
import { auditSavings } from "@/lib/savings";
import { EnergyAudit } from "@/api/entities";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Plus, 
  Building2, 
  Zap, 
  TrendingDown, 
  DollarSign,
  FileText,
  Clock,
  CheckCircle,
  ArrowRight,
  BarChart3,
  Users,
  Calendar,
  Sparkles,
  Leaf,
  AlertCircle,
  RefreshCw
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

import DashboardStats from "../components/dashboard/DashboardStats";
import RecentProjects from "../components/dashboard/RecentProjects";

export default function Dashboard() {
  const [audits, setAudits] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [stats, setStats] = useState({
    totalProjects: 0,
    activeProjects: 0,
    completedProjects: 0,
    totalSavings: 0
  });

  useEffect(() => {
    loadAudits();
  }, []);

  const loadAudits = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);
      const [recent, totalProjects, activeProjects, completedProjects, addedThisMonth] = await Promise.all([
        EnergyAudit.list("-created_date", 10),
        EnergyAudit.count({}),
        EnergyAudit.count({ status: { $ne: 'completed' } }),
        EnergyAudit.count({ status: 'completed' }),
        EnergyAudit.count({ created_date: { $gte: monthStart.toISOString() } })
      ]);
      setAudits(recent);
      const totalSavings = recent.reduce((sum, audit) => sum + auditSavings(audit).totalSavings, 0);
      setStats({ totalProjects, activeProjects, completedProjects, totalSavings, addedThisMonth });
    } catch (error) {
      setLoadError(error?.message || "Could not load your projects. Check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <UnfinishedAudits />
      {/* Hero Section */}
      <div className="mb-8 bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl shadow-2xl overflow-hidden">
        <div className="p-8 lg:p-12">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="flex-1 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-4 bg-green-500/20 border border-green-500/30">
                <Leaf className="w-4 h-4 text-green-400" />
                <span className="text-sm font-bold text-green-400">Professional Energy Management</span>
              </div>
              <h1 className="text-5xl lg:text-6xl font-bold mb-4 leading-tight text-white">
                Energy Audit
                <span className="block text-green-400">
                  Dashboard
                </span>
              </h1>
              <p className="text-xl text-slate-300 font-medium mb-8 max-w-2xl">
                Professional building performance analysis and energy optimization solutions
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
                <Link to={createPageUrl("NewAudit")}>
                  <Button size="lg" className="font-bold px-8 py-4 text-lg rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-lg">
                    <Plus className="w-6 h-6 mr-3" />
                    Start New Audit
                  </Button>
                </Link>
                <Link to={createPageUrl("Projects")}>
                  <Button size="lg" variant="outline" className="font-bold px-8 py-4 text-lg rounded-xl bg-white text-slate-900 border-2 border-slate-200 hover:bg-slate-50">
                    <Building2 className="w-6 h-6 mr-3" />
                    View All Projects
                  </Button>
                </Link>
              </div>
            </div>
            
            {/* Quick Stats Preview */}
            <div className="flex-shrink-0">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl p-6 text-center">
                  <div className="w-12 h-12 rounded-lg flex items-center justify-center mx-auto mb-3 bg-gradient-to-br from-green-500 to-emerald-600 shadow-lg">
                    <Building2 className="w-6 h-6 text-white" />
                  </div>
                  <p className="text-3xl font-bold text-white mb-1">{stats.totalProjects}</p>
                  <p className="text-slate-300 font-semibold text-sm">Total Projects</p>
                </div>
                <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl p-6 text-center">
                  <div className="w-12 h-12 rounded-lg flex items-center justify-center mx-auto mb-3 bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg">
                    <DollarSign className="w-6 h-6 text-white" />
                  </div>
                  <p className="text-3xl font-bold text-white mb-1">${(stats.totalSavings/1000).toFixed(0)}K</p>
                  <p className="text-slate-300 font-semibold text-sm">Annual Savings</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto space-y-8">
        {loadError && (
          <Card className="border border-red-200 bg-red-50 shadow-sm">
            <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-red-800">{loadError}</p>
              </div>
              <Button onClick={loadAudits} variant="outline" className="border-red-300 text-red-700 hover:bg-red-100">
                <RefreshCw className="w-4 h-4 mr-2" />
                Retry
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Main Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <DashboardStats 
            title="Total Projects" 
            value={stats.totalProjects}
            icon={Building2}
            color="blue"
            trend={`${stats.addedThisMonth || 0} added this month`}
          />
          <DashboardStats 
            title="Active Audits" 
            value={stats.activeProjects}
            icon={Clock}
            color="orange"
            trend="In progress"
          />
          <DashboardStats 
            title="Completed" 
            value={stats.completedProjects}
            icon={CheckCircle}
            color="green"
            trend="Ready for implementation"
          />
          <DashboardStats 
            title="Annual Savings" 
            value={`$${stats.totalSavings.toLocaleString()}`}
            icon={TrendingDown}
            color="emerald"
            trend="From 10 most recent projects"
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Recent Projects */}
          <div className="lg:col-span-2">
            <RecentProjects 
              audits={audits} 
              isLoading={isLoading}
              onRefresh={loadAudits}
            />
          </div>

          {/* Quick Actions Sidebar */}
          <div className="space-y-6">
            {/* Quick Actions */}
            <Card className="border border-slate-200 shadow-lg bg-white">
              <CardHeader className="pb-4 border-b border-slate-100">
                <CardTitle className="flex items-center gap-3 text-slate-900">
                  <Zap className="w-6 h-6 text-green-600" />
                  Quick Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-6">
                <Link to={createPageUrl("NewAudit")} className="block">
                  <Button className="w-full justify-between rounded-lg py-6 font-bold bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow" size="lg">
                    <span className="flex items-center gap-2">
                      <FileText className="w-5 h-5" />
                      New Energy Audit
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                
                <Link to={createPageUrl("Projects")} className="block">
                  <Button variant="outline" className="w-full justify-between rounded-lg py-6 font-bold border-2 border-slate-200 text-slate-900 hover:bg-slate-50" size="lg">
                    <span className="flex items-center gap-2">
                      <Building2 className="w-5 h-5" />
                      Manage Projects
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                
                <Link to={createPageUrl("Reports")} className="block">
                  <Button variant="outline" className="w-full justify-between rounded-lg py-6 font-bold border-2 border-slate-200 text-slate-900 hover:bg-slate-50" size="lg">
                    <span className="flex items-center gap-2">
                      <BarChart3 className="w-5 h-5" />
                      View Reports
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {/* Pro Tips */}
            <Card className="border border-slate-200 shadow-lg bg-white">
              <CardHeader className="pb-4 border-b border-slate-100">
                <CardTitle className="flex items-center gap-3 text-slate-900">
                  <CheckCircle className="w-6 h-6 text-blue-600" />
                  Pro Tips
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-6">
                <div className="space-y-3">
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-green-50 border border-green-200">
                    <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-slate-900 text-sm">Upload utility bills</p>
                      <p className="text-slate-600 text-xs">For automatic data extraction</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-blue-50 border border-blue-200">
                    <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-slate-900 text-sm">Take system photos</p>
                      <p className="text-slate-600 text-xs">Document equipment nameplates</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-orange-50 border border-orange-200">
                    <div className="w-2 h-2 bg-orange-500 rounded-full mt-2 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-slate-900 text-sm">Use interval data</p>
                      <p className="text-slate-600 text-xs">For detailed load analysis</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}