
import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { EnergyAudit } from "@/entities/EnergyAudit";
import { 
  BarChart3, 
  Building2, 
  FileText, 
  Home, 
  Settings,
  Zap,
  Leaf,
  Plus,
  Bell,
  User,
  Menu,
  X
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const navigationItems = [
  {
    title: "Dashboard",
    url: createPageUrl("Dashboard"),
    icon: Home,
    description: "Overview & metrics"
  },
  {
    title: "Projects",
    url: createPageUrl("Projects"),
    icon: Building2,
    description: "Manage audits"
  },
  {
    title: "New Audit",
    url: createPageUrl("NewAudit"),
    icon: Plus,
    description: "Create project"
  },
  {
    title: "M&V Tracking",
    url: createPageUrl("MeasurementVerification"),
    icon: BarChart3,
    description: "Measure performance"
  },
  {
    title: "Reports",
    url: createPageUrl("Reports"),
    icon: FileText,
    description: "Analysis & insights"
  },
];

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const [stats, setStats] = useState({
    activeProjects: 0,
    totalAudits: 0,
    isLoading: true
  });

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const audits = await EnergyAudit.list();
      const activeProjects = audits.filter(audit => 
        audit.status === 'completed' || audit.status === 'analysis'
      ).length;
      
      setStats({
        activeProjects,
        totalAudits: audits.length,
        isLoading: false
      });
    } catch (error) {
      console.error('Error loading stats:', error);
      setStats(prev => ({ ...prev, isLoading: false }));
    }
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-slate-50">
        <style>{`
          body {
            background: #f8fafc;
          }
        `}</style>
        
        {/* Energy-Themed Sidebar */}
        <Sidebar className="border-r border-slate-200" style={{ background: '#0f172a' }}>
          <SidebarHeader className="border-b border-slate-700 p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-gradient-to-br from-green-500 to-emerald-600 shadow-lg">
                <Zap className="w-7 h-7 text-white" />
              </div>
              <div>
                <h2 className="font-bold text-xl text-white">EnergyAudit Pro</h2>
                <p className="text-xs text-emerald-400 font-semibold">Building Analytics</p>
              </div>
            </div>
          </SidebarHeader>
          
          <SidebarContent className="p-4">
            <SidebarGroup>
              <SidebarGroupLabel className="text-xs font-bold text-slate-400 uppercase tracking-wider px-3 py-4 mb-2">
                Navigation
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="space-y-2">
                  {navigationItems.map((item) => {
                    const isActive = location.pathname === item.url;
                    return (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton 
                          asChild 
                          className={`rounded-lg transition-all duration-200 ${
                            isActive 
                              ? 'bg-gradient-to-r from-green-500 to-emerald-600 text-white shadow-lg' 
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <Link to={item.url} className="flex items-center gap-4 px-4 py-3.5">
                            <item.icon className="w-5 h-5" />
                            <div className="flex-1">
                              <span className="font-semibold text-sm">{item.title}</span>
                              <p className={`text-xs ${isActive ? 'text-white/90' : 'text-slate-400'}`}>
                                {item.description}
                              </p>
                            </div>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            {/* Stats */}
            <SidebarGroup className="mt-8">
              <SidebarGroupLabel className="text-xs font-bold text-slate-400 uppercase tracking-wider px-3 py-4 mb-2">
                Quick Stats
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="px-4 space-y-4">
                  <div className="bg-slate-800 border border-slate-700 flex items-center gap-3 p-4 rounded-lg">
                    <div className="w-11 h-11 rounded-lg flex items-center justify-center bg-gradient-to-br from-green-500 to-emerald-600 shadow-lg">
                      <Leaf className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-emerald-400 text-xs font-bold">Active Projects</p>
                      <p className="font-black text-white text-xl">
                        {stats.isLoading ? '...' : stats.activeProjects}
                      </p>
                    </div>
                  </div>
                  
                  <div className="bg-slate-800 border border-slate-700 flex items-center gap-3 p-4 rounded-lg">
                    <div className="w-11 h-11 rounded-lg flex items-center justify-center bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg">
                      <BarChart3 className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-blue-400 text-xs font-bold">Total Audits</p>
                      <p className="font-black text-white text-xl">
                        {stats.isLoading ? '...' : stats.totalAudits}
                      </p>
                    </div>
                  </div>
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="border-t border-slate-700 p-4">
            <div className="bg-slate-800 border border-slate-700 flex items-center gap-3 p-3 rounded-lg">
              <div className="w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br from-orange-500 to-orange-600 shadow-lg">
                <User className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-white text-sm truncate">Energy Professional</p>
                <p className="text-xs text-orange-400 truncate font-semibold">Certified Auditor</p>
              </div>
            </div>
          </SidebarFooter>
        </Sidebar>

        {/* Main Content */}
        <main className="flex-1 flex flex-col overflow-hidden bg-slate-50">
          {/* Mobile Header */}
          <header className="bg-white border-b border-slate-200 px-4 py-3 md:hidden shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <SidebarTrigger className="p-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200" />
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-gradient-to-br from-green-500 to-emerald-600">
                    <Zap className="w-5 h-5 text-white" />
                  </div>
                  <h1 className="text-lg font-bold text-slate-900">EnergyAudit Pro</h1>
                </div>
              </div>
              <Button variant="ghost" size="icon" className="relative bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200">
                <Bell className="w-5 h-5" />
                <Badge className="absolute -top-1 -right-1 w-5 h-5 p-0 text-xs font-bold bg-gradient-to-br from-red-500 to-red-600 border-2 border-white">
                  {stats.activeProjects}
                </Badge>
              </Button>
            </div>
          </header>

          {/* Page Content */}
          <div className="flex-1 overflow-auto">
            {children}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
