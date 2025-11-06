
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
    title: "Reports",
    url: createPageUrl("Reports"),
    icon: BarChart3,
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
  const [sidebarOpen, setSidebarOpen] = useState(false);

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
      <div className="min-h-screen flex w-full">
        {/* Global Styles - Enhanced contrast */}
        <style>{`
          :root {
            --primary: 16 185 129;
            --primary-foreground: 255 255 255;
            --secondary: 241 245 249;
            --secondary-foreground: 15 23 42;
            --accent: 34 197 94;
            --muted: 248 250 252;
            --border: 226 232 240;
            --radius: 0.75rem;
          }
          
          .sidebar-gradient {
            background: linear-gradient(180deg, rgb(15 23 42) 0%, rgb(30 41 59) 100%);
          }
          
          .card-shadow {
            box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1);
          }
          
          .card-shadow-lg {
            box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1);
          }
        `}</style>
        
        {/* Sidebar - Now with dark theme for better contrast */}
        <Sidebar className="border-r-0 sidebar-gradient">
          <SidebarHeader className="border-b border-slate-600 p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-green-500 rounded-2xl flex items-center justify-center shadow-lg">
                <Zap className="w-7 h-7 text-white" />
              </div>
              <div>
                <h2 className="font-bold text-xl text-white">EnergyAudit Pro</h2>
                <p className="text-xs text-slate-300 font-medium">Building Analytics Platform</p>
              </div>
            </div>
          </SidebarHeader>
          
          <SidebarContent className="p-4">
            <SidebarGroup>
              <SidebarGroupLabel className="text-xs font-semibold text-slate-400 uppercase tracking-wider px-3 py-4 mb-2">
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
                          className={`group relative overflow-hidden rounded-xl transition-all duration-200 border ${
                            isActive 
                              ? 'bg-green-500 text-white shadow-lg border-green-400' 
                              : 'text-slate-300 hover:bg-slate-700 hover:text-white border-transparent hover:border-slate-600'
                          }`}
                        >
                          <Link to={item.url} className="flex items-center gap-4 px-4 py-3.5">
                            <item.icon className="w-5 h-5" />
                            <div className="flex-1">
                              <span className="font-medium text-sm">{item.title}</span>
                              <p className={`text-xs transition-opacity ${
                                isActive ? 'text-green-100' : 'text-slate-400 group-hover:text-slate-300'
                              }`}>
                                {item.description}
                              </p>
                            </div>
                            {isActive && (
                              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-white rounded-l-full" />
                            )}
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            {/* Quick Stats - Enhanced contrast */}
            <SidebarGroup className="mt-8">
              <SidebarGroupLabel className="text-xs font-semibold text-slate-400 uppercase tracking-wider px-3 py-4 mb-2">
                Quick Stats
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="px-4 space-y-4">
                  <div className="flex items-center gap-3 p-3 bg-slate-700/50 rounded-xl backdrop-blur-sm border border-slate-600">
                    <div className="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center">
                      <Leaf className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-slate-300 text-xs font-medium">Active Projects</p>
                      <p className="font-bold text-white text-lg">
                        {stats.isLoading ? '...' : stats.activeProjects}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3 p-3 bg-slate-700/50 rounded-xl backdrop-blur-sm border border-slate-600">
                    <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                      <BarChart3 className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-slate-300 text-xs font-medium">Total Audits</p>
                      <p className="font-bold text-white text-lg">
                        {stats.isLoading ? '...' : stats.totalAudits}
                      </p>
                    </div>
                  </div>
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="border-t border-slate-600 p-4">
            <div className="flex items-center gap-3 p-3 bg-slate-700/50 rounded-xl backdrop-blur-sm border border-slate-600">
              <div className="w-10 h-10 bg-slate-500 rounded-full flex items-center justify-center">
                <User className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-white text-sm truncate">Energy Professional</p>
                <p className="text-xs text-slate-300 truncate">Certified Energy Auditor</p>
              </div>
            </div>
          </SidebarFooter>
        </Sidebar>

        {/* Main Content */}
        <main className="flex-1 flex flex-col bg-slate-50">
          {/* Mobile Header */}
          <header className="bg-white border-b border-gray-200 px-4 py-3 md:hidden">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <SidebarTrigger className="hover:bg-gray-100 p-2 rounded-lg transition-colors duration-200" />
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
                    <Zap className="w-5 h-5 text-white" />
                  </div>
                  <h1 className="text-lg font-bold text-gray-900">EnergyAudit Pro</h1>
                </div>
              </div>
              <Button variant="ghost" size="icon" className="relative">
                <Bell className="w-5 h-5" />
                <Badge className="absolute -top-1 -right-1 w-5 h-5 p-0 text-xs bg-red-500">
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
