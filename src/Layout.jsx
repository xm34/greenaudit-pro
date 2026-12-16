import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { 
  BarChart3, 
  Building2, 
  FileText, 
  Home, 
  Zap,
  Leaf,
  Plus,
  Bell,
  User,
  Layers,
  Bot,
  Settings as SettingsIcon
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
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
  { title: "Dashboard", url: createPageUrl("Dashboard"), icon: Home, description: "Overview & metrics" },
  { title: "Projects", url: createPageUrl("Projects"), icon: Building2, description: "Manage audits" },
  { title: "New Audit", url: createPageUrl("NewAudit"), icon: Plus, description: "Create project" },
  { title: "Envelope Analysis", url: createPageUrl("BuildingEnvelopeAnalysis"), icon: Layers, description: "Thermal boundary" },
  { title: "M&V Tracking", url: createPageUrl("MeasurementVerification"), icon: BarChart3, description: "Measure performance" },
  { title: "Reports", url: createPageUrl("Reports"), icon: FileText, description: "Analysis & insights" },
  { title: "Energy Assistant", url: createPageUrl("EnergyAssistant"), icon: Bot, description: "Ask and navigate" },
  { title: "Settings", url: createPageUrl("Settings"), icon: SettingsIcon, description: "API keys & backups" },
];

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const { user } = useAuth();
  const [stats, setStats] = useState({ activeProjects: 0, totalAudits: 0, isLoading: true });

  useEffect(() => {
    loadStats();
    // Keep the sidebar counts current when audits are added, changed or removed.
    const unsubscribe = base44.entities.EnergyAudit.subscribe(() => loadStats());
    return unsubscribe;
  }, []);

  const loadStats = async () => {
    try {
      const [totalAudits, activeProjects] = await Promise.all([
        base44.entities.EnergyAudit.count({}),
        base44.entities.EnergyAudit.count({ status: { $ne: 'completed' } }),
      ]);
      setStats({ activeProjects, totalAudits, isLoading: false });
    } catch (error) {
      console.error('Error loading stats:', error);
      setStats(prev => ({ ...prev, isLoading: false }));
    }
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-white">
          <style>{`body { background: #ffffff; }`}</style>
        
        <Sidebar className="border-r border-slate-300 bg-white">
          <SidebarHeader className="border-b border-slate-300 p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded flex items-center justify-center bg-slate-700 border border-slate-400">
                <Zap className="w-7 h-7 text-white" />
              </div>
              <div>
                <h2 className="font-bold text-xl text-slate-900">Green Audit Pro</h2>
                <p className="text-xs text-slate-600">Building Analytics</p>
              </div>
            </div>
          </SidebarHeader>
          
          <SidebarContent className="p-4">
            <SidebarGroup>
              <SidebarGroupLabel className="text-xs font-bold text-slate-700 uppercase tracking-wider px-3 py-4 mb-2">Navigation</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="space-y-1">
                  {navigationItems.map((item) => {
                    const isActive = location.pathname === item.url;
                    return (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton asChild className={`rounded transition-all ${isActive ? 'bg-slate-200 text-slate-900 border border-slate-300' : 'text-slate-700 hover:bg-slate-100'}`}>
                          <Link to={item.url} className="flex items-center gap-3 px-4 py-2.5">
                            <item.icon className="w-5 h-5" />
                            <div className="flex-1">
                              <span className="font-medium text-sm">{item.title}</span>
                              <p className="text-xs text-slate-500">{item.description}</p>
                            </div>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup className="mt-8">
              <SidebarGroupLabel className="text-xs font-bold text-slate-700 uppercase tracking-wider px-3 py-4 mb-2">Quick Stats</SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="px-4 space-y-3">
                  <div className="bg-slate-50 border border-slate-300 flex items-center gap-3 p-3 rounded">
                    <div className="w-10 h-10 rounded flex items-center justify-center bg-slate-700 border border-slate-400">
                      <Leaf className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-slate-600 text-xs font-medium">Active Projects</p>
                      <p className="font-bold text-slate-900 text-lg">{stats.isLoading ? '...' : stats.activeProjects}</p>
                    </div>
                  </div>
                  <div className="bg-slate-50 border border-slate-300 flex items-center gap-3 p-3 rounded">
                    <div className="w-10 h-10 rounded flex items-center justify-center bg-slate-700 border border-slate-400">
                      <BarChart3 className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-slate-600 text-xs font-medium">Total Audits</p>
                      <p className="font-bold text-slate-900 text-lg">{stats.isLoading ? '...' : stats.totalAudits}</p>
                    </div>
                  </div>
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="border-t border-slate-300 p-4">
            <div className="bg-slate-50 border border-slate-300 flex items-center gap-3 p-3 rounded">
              <div className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-700 border border-slate-400">
                <User className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-900 text-sm truncate">{user?.full_name || 'Energy Auditor'}</p>
                <p className="text-xs text-slate-600 truncate">{user?.company_name || user?.email || 'Local workspace'}</p>
              </div>
            </div>
          </SidebarFooter>
        </Sidebar>

        <main className="flex-1 flex flex-col overflow-hidden bg-white">
          <header className="bg-white border-b border-slate-300 px-4 py-3 md:hidden">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <SidebarTrigger className="p-2 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300" />
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded flex items-center justify-center bg-slate-700 border border-slate-400">
                    <Zap className="w-5 h-5 text-white" />
                  </div>
                  <h1 className="text-lg font-bold text-slate-900">Green Audit Pro</h1>
                </div>
              </div>
              <Button variant="ghost" size="icon" className="relative bg-slate-100 text-slate-700 rounded hover:bg-slate-200 border border-slate-300">
                <Bell className="w-5 h-5" />
                <Badge className="absolute -top-1 -right-1 w-5 h-5 p-0 text-xs font-bold bg-slate-700 text-white border-2 border-white">{stats.activeProjects}</Badge>
              </Button>
            </div>
          </header>
          <div className="flex-1 overflow-auto bg-slate-50">{children}</div>
        </main>
      </div>
    </SidebarProvider>
  );
}