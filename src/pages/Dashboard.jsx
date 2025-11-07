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
  Calendar,
  Sparkles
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
    <div className="min-h-screen p-6">
      {/* Hero Section with Glassmorphism */}
      <div className="mb-8 relative overflow-hidden rounded-3xl" style={{
        background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.05))',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(255, 255, 255, 0.18)'
      }}>
        {/* Animated Background Elements */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute w-96 h-96 -top-48 -right-48 rounded-full" style={{
            background: 'radial-gradient(circle, rgba(102, 126, 234, 0.15) 0%, transparent 70%)',
            animation: 'float 6s ease-in-out infinite'
          }}></div>
          <div className="absolute w-96 h-96 -bottom-48 -left-48 rounded-full" style={{
            background: 'radial-gradient(circle, rgba(118, 75, 162, 0.15) 0%, transparent 70%)',
            animation: 'float 8s ease-in-out infinite reverse'
          }}></div>
        </div>

        <style>{`
          @keyframes float {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-20px); }
          }
        `}</style>

        <div className="relative z-10 p-8 lg:p-12">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="flex-1 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-4" style={{
                background: 'rgba(255, 255, 255, 0.15)',
                border: '1px solid rgba(255, 255, 255, 0.2)'
              }}>
                <Sparkles className="w-4 h-4 text-white" />
                <span className="text-sm font-medium text-white">Professional Energy Management</span>
              </div>
              <h1 className="text-5xl lg:text-6xl font-bold mb-4 leading-tight text-white drop-shadow-lg">
                Energy Audit
                <span className="block bg-gradient-to-r from-blue-200 to-purple-200 bg-clip-text text-transparent">
                  Dashboard
                </span>
              </h1>
              <p className="text-xl text-white/80 mb-8 max-w-2xl drop-shadow">
                Professional building performance analysis and energy optimization solutions
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
                <Link to={createPageUrl("NewAudit")}>
                  <Button size="lg" className="font-semibold px-8 py-4 text-lg rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105" style={{
                    background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0.7))',
                    color: '#667eea',
                    border: '1px solid rgba(255, 255, 255, 0.3)',
                    backdropFilter: 'blur(10px)'
                  }}>
                    <Plus className="w-6 h-6 mr-3" />
                    Start New Audit
                  </Button>
                </Link>
                <Link to={createPageUrl("Projects")}>
                  <Button size="lg" variant="outline" className="font-semibold px-8 py-4 text-lg rounded-2xl text-white hover:bg-white/10 transition-all duration-300 hover:scale-105" style={{
                    background: 'rgba(255, 255, 255, 0.1)',
                    border: '1px solid rgba(255, 255, 255, 0.3)',
                    backdropFilter: 'blur(10px)'
                  }}>
                    <Building2 className="w-6 h-6 mr-3" />
                    View All Projects
                  </Button>
                </Link>
              </div>
            </div>
            
            {/* Quick Stats Preview */}
            <div className="flex-shrink-0">
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-2xl p-6 text-center backdrop-blur-xl" style={{
                  background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.25), rgba(255, 255, 255, 0.1))',
                  border: '1px solid rgba(255, 255, 255, 0.3)'
                }}>
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3" style={{
                    background: 'rgba(255, 255, 255, 0.3)',
                    backdropFilter: 'blur(10px)'
                  }}>
                    <Building2 className="w-6 h-6 text-white" />
                  </div>
                  <p className="text-3xl font-bold text-white drop-shadow">{stats.totalProjects}</p>
                  <p className="text-white/80 text-sm font-medium">Total Projects</p>
                </div>
                <div className="rounded-2xl p-6 text-center backdrop-blur-xl" style={{
                  background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.25), rgba(255, 255, 255, 0.1))',
                  border: '1px solid rgba(255, 255, 255, 0.3)'
                }}>
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3" style={{
                    background: 'rgba(255, 255, 255, 0.3)',
                    backdropFilter: 'blur(10px)'
                  }}>
                    <DollarSign className="w-6 h-6 text-white" />
                  </div>
                  <p className="text-3xl font-bold text-white drop-shadow">${(stats.totalSavings/1000).toFixed(0)}K</p>
                  <p className="text-white/80 text-sm font-medium">Annual Savings</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto space-y-8">
        {/* Main Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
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
            <Card className="border-0 rounded-2xl shadow-xl backdrop-blur-xl" style={{
              background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.15), rgba(37, 99, 235, 0.1))',
              border: '1px solid rgba(255, 255, 255, 0.18)'
            }}>
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-3 text-white">
                  <Zap className="w-6 h-6" />
                  Quick Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link to={createPageUrl("NewAudit")} className="block">
                  <Button className="w-full justify-between rounded-xl py-6 text-white font-medium shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105" size="lg" style={{
                    background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.25), rgba(255, 255, 255, 0.15))',
                    border: '1px solid rgba(255, 255, 255, 0.3)',
                    backdropFilter: 'blur(10px)'
                  }}>
                    <span className="flex items-center gap-2">
                      <FileText className="w-5 h-5" />
                      New Energy Audit
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                
                <Link to={createPageUrl("Projects")} className="block">
                  <Button variant="outline" className="w-full justify-between rounded-xl py-6 text-white font-medium hover:bg-white/10 transition-all duration-300" size="lg" style={{
                    background: 'rgba(255, 255, 255, 0.1)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    backdropFilter: 'blur(10px)'
                  }}>
                    <span className="flex items-center gap-2">
                      <Building2 className="w-5 h-5" />
                      Manage Projects
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                
                <Link to={createPageUrl("Reports")} className="block">
                  <Button variant="outline" className="w-full justify-between rounded-xl py-6 text-white font-medium hover:bg-white/10 transition-all duration-300" size="lg" style={{
                    background: 'rgba(255, 255, 255, 0.1)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    backdropFilter: 'blur(10px)'
                  }}>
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
            <Card className="border-0 rounded-2xl shadow-xl backdrop-blur-xl" style={{
              background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.15), rgba(16, 185, 129, 0.1))',
              border: '1px solid rgba(255, 255, 255, 0.18)'
            }}>
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-3 text-white">
                  <CheckCircle className="w-6 h-6" />
                  Pro Tips
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-start gap-3 p-4 rounded-xl backdrop-blur-sm" style={{
                    background: 'rgba(255, 255, 255, 0.15)',
                    border: '1px solid rgba(255, 255, 255, 0.2)'
                  }}>
                    <div className="w-2 h-2 bg-green-400 rounded-full mt-2 flex-shrink-0 shadow-lg" style={{
                      boxShadow: '0 0 10px rgba(34, 197, 94, 0.8)'
                    }} />
                    <div>
                      <p className="font-medium text-white text-sm">Upload utility bills</p>
                      <p className="text-white/70 text-xs">For automatic data extraction</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-3 p-4 rounded-xl backdrop-blur-sm" style={{
                    background: 'rgba(255, 255, 255, 0.15)',
                    border: '1px solid rgba(255, 255, 255, 0.2)'
                  }}>
                    <div className="w-2 h-2 bg-blue-400 rounded-full mt-2 flex-shrink-0 shadow-lg" style={{
                      boxShadow: '0 0 10px rgba(59, 130, 246, 0.8)'
                    }} />
                    <div>
                      <p className="font-medium text-white text-sm">Take system photos</p>
                      <p className="text-white/70 text-xs">Document equipment nameplates</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-3 p-4 rounded-xl backdrop-blur-sm" style={{
                    background: 'rgba(255, 255, 255, 0.15)',
                    border: '1px solid rgba(255, 255, 255, 0.2)'
                  }}>
                    <div className="w-2 h-2 bg-purple-400 rounded-full mt-2 flex-shrink-0 shadow-lg" style={{
                      boxShadow: '0 0 10px rgba(168, 85, 247, 0.8)'
                    }} />
                    <div>
                      <p className="font-medium text-white text-sm">Use interval data</p>
                      <p className="text-white/70 text-xs">For detailed load analysis</p>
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