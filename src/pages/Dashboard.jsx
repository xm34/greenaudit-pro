import React, { useState, useEffect } from "react";
import { EnergyAudit } from "@/entities/EnergyAudit";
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
  Calendar
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

import DashboardStats from "../components/dashboard/DashboardStats";
import RecentProjects from "../components/dashboard/RecentProjects";

export default function Dashboard() {
  const [audits, setAudits] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadAudits();
  }, []);

  const loadAudits = async () => {
    try {
      const data = await EnergyAudit.list("-created_date", 10);
      setAudits(data);
    } catch (error) {
      console.error("Error loading audits:", error);
    }
    setIsLoading(false);
  };

  const getStats = () => {
    const totalProjects = audits.length;
    const activeProjects = audits.filter(a => a.status !== 'completed').length;
    const completedProjects = audits.filter(a => a.status === 'completed').length;
    const totalSavings = audits.reduce((sum, audit) => {
      return sum + (audit.recommendations?.reduce((recSum, rec) => recSum + (rec.estimated_savings || 0), 0) || 0);
    }, 0);

    return {
      totalProjects,
      activeProjects,
      completedProjects,
      totalSavings
    };
  };

  const stats = getStats();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-green-50">
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-green-600 via-green-500 to-emerald-500 text-white">
        <div className="max-w-7xl mx-auto px-6 py-12">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="flex-1 text-center lg:text-left">
              <h1 className="text-5xl lg:text-6xl font-bold mb-4 leading-tight">
                Energy Audit
                <span className="block text-green-100">Dashboard</span>
              </h1>
              <p className="text-xl text-green-100 mb-8 max-w-2xl">
                Professional building performance analysis and energy optimization solutions
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
                <Link to={createPageUrl("NewAudit")}>
                  <Button size="lg" className="bg-white text-green-600 hover:bg-green-50 font-semibold px-8 py-4 text-lg rounded-xl shadow-lg">
                    <Plus className="w-6 h-6 mr-3" />
                    Start New Audit
                  </Button>
                </Link>
                <Link to={createPageUrl("Projects")}>
                  <Button size="lg" variant="outline" className="border-white/30 text-white hover:bg-white/10 font-semibold px-8 py-4 text-lg rounded-xl backdrop-blur-sm">
                    <Building2 className="w-6 h-6 mr-3" />
                    View All Projects
                  </Button>
                </Link>
              </div>
            </div>
            
            {/* Quick Stats Preview */}
            <div className="flex-shrink-0">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white/20 backdrop-blur-sm rounded-2xl p-6 text-center">
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mx-auto mb-3">
                    <Building2 className="w-6 h-6 text-white" />
                  </div>
                  <p className="text-3xl font-bold text-white">{stats.totalProjects}</p>
                  <p className="text-green-100 text-sm font-medium">Total Projects</p>
                </div>
                <div className="bg-white/20 backdrop-blur-sm rounded-2xl p-6 text-center">
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mx-auto mb-3">
                    <DollarSign className="w-6 h-6 text-white" />
                  </div>
                  <p className="text-3xl font-bold text-white">${(stats.totalSavings/1000).toFixed(0)}K</p>
                  <p className="text-green-100 text-sm font-medium">Annual Savings</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 -mt-8 relative z-10">
        {/* Main Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          <DashboardStats 
            title="Total Projects" 
            value={stats.totalProjects}
            icon={Building2}
            color="blue"
            trend="+12% from last month"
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
            trend="Potential estimate"
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid lg:grid-cols-3 gap-8 mb-12">
          {/* Recent Projects - Takes 2 columns */}
          <div className="lg:col-span-2">
            <RecentProjects 
              audits={audits} 
              isLoading={isLoading}
              onRefresh={loadAudits}
            />
          </div>

          {/* Quick Actions Sidebar */}
          <div className="space-y-6">
            {/* Quick Actions Card */}
            <Card className="card-shadow-lg bg-gradient-to-br from-blue-50 to-indigo-50 border-0">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-3 text-blue-900">
                  <Zap className="w-6 h-6" />
                  Quick Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link to={createPageUrl("NewAudit")} className="block">
                  <Button className="w-full justify-between bg-blue-600 hover:bg-blue-700 rounded-xl py-3" size="lg">
                    <span className="flex items-center gap-2">
                      <FileText className="w-5 h-5" />
                      New Energy Audit
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                
                <Link to={createPageUrl("Projects")} className="block">
                  <Button variant="outline" className="w-full justify-between border-blue-200 text-blue-700 hover:bg-blue-50 rounded-xl py-3" size="lg">
                    <span className="flex items-center gap-2">
                      <Building2 className="w-5 h-5" />
                      Manage Projects
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                
                <Link to={createPageUrl("Reports")} className="block">
                  <Button variant="outline" className="w-full justify-between border-blue-200 text-blue-700 hover:bg-blue-50 rounded-xl py-3" size="lg">
                    <span className="flex items-center gap-2">
                      <BarChart3 className="w-5 h-5" />
                      View Reports
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {/* Tips Card */}
            <Card className="card-shadow-lg bg-gradient-to-br from-green-50 to-emerald-50 border-0">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-3 text-green-900">
                  <CheckCircle className="w-6 h-6" />
                  Pro Tips
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-start gap-3 p-3 bg-white/60 rounded-lg">
                    <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-green-900 text-sm">Upload utility bills</p>
                      <p className="text-green-700 text-xs">For automatic data extraction</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-3 p-3 bg-white/60 rounded-lg">
                    <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-blue-900 text-sm">Take system photos</p>
                      <p className="text-blue-700 text-xs">Document equipment nameplates</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-3 p-3 bg-white/60 rounded-lg">
                    <div className="w-2 h-2 bg-purple-500 rounded-full mt-2 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-purple-900 text-sm">Use interval data</p>
                      <p className="text-purple-700 text-xs">For detailed load analysis</p>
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