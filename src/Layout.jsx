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
        {/* Glassmorphism Styles */}
        <style>{`
          :root {
            --glass-bg: rgba(255, 255, 255, 0.1);
            --glass-border: rgba(255, 255, 255, 0.18);
            --glass-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.37);
          }
          
          body {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 25%, #f093fb 50%, #4facfe 75%, #00f2fe 100%);
            background-attachment: fixed;
            background-size: 400% 400%;
            animation: gradientShift 15s ease infinite;
          }
          
          @keyframes gradientShift {
            0% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
          }
          
          .glass-card {
            background: rgba(255, 255, 255, 0.15);
            backdrop-filter: blur(20px);
            -webkit-backdrop-filter: blur(20px);
            border: 1px solid rgba(255, 255, 255, 0.18);
            box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.15);
          }
          
          .glass-sidebar {
            background: rgba(255, 255, 255, 0.08);
            backdrop-filter: blur(30px);
            -webkit-backdrop-filter: blur(30px);
            border-right: 1px solid rgba(255, 255, 255, 0.18);
          }
          
          .glass-button {
            background: rgba(255, 255, 255, 0.2);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
            border: 1px solid rgba(255, 255, 255, 0.25);
            transition: all 0.3s ease;
          }
          
          .glass-button:hover {
            background: rgba(255, 255, 255, 0.3);
            transform: translateY(-2px);
            box-shadow: 0 8px 20px rgba(31, 38, 135, 0.25);
          }
          
          .glass-button-active {
            background: linear-gradient(135deg, rgba(102, 126, 234, 0.6), rgba(118, 75, 162, 0.6));
            border: 1px solid rgba(255, 255, 255, 0.4);
          }
          
          .stat-glass {
            background: linear-gradient(135deg, rgba(255, 255, 255, 0.2), rgba(255, 255, 255, 0.05));
            backdrop-filter: blur(15px);
            -webkit-backdrop-filter: blur(15px);
            border: 1px solid rgba(255, 255, 255, 0.25);
          }
          
          .glow-effect {
            box-shadow: 0 0 30px rgba(102, 126, 234, 0.4),
                        0 0 60px rgba(118, 75, 162, 0.2);
          }
        `}</style>
        
        {/* Glassmorphic Sidebar */}
        <Sidebar className="glass-sidebar border-0">
          <SidebarHeader className="border-b border-white/10 p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center glow-effect glass-card">
                <Zap className="w-7 h-7 text-white drop-shadow-lg" />
              </div>
              <div>
                <h2 className="font-bold text-xl text-white drop-shadow-lg">EnergyAudit Pro</h2>
                <p className="text-xs text-white/70 font-medium">Building Analytics</p>
              </div>
            </div>
          </SidebarHeader>
          
          <SidebarContent className="p-4">
            <SidebarGroup>
              <SidebarGroupLabel className="text-xs font-semibold text-white/60 uppercase tracking-wider px-3 py-4 mb-2">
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
                          className={`rounded-xl transition-all duration-300 ${
                            isActive 
                              ? 'glass-button-active text-white shadow-lg' 
                              : 'glass-button text-white/80 hover:text-white'
                          }`}
                        >
                          <Link to={item.url} className="flex items-center gap-4 px-4 py-3.5">
                            <item.icon className="w-5 h-5" />
                            <div className="flex-1">
                              <span className="font-medium text-sm">{item.title}</span>
                              <p className="text-xs opacity-70">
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
              <SidebarGroupLabel className="text-xs font-semibold text-white/60 uppercase tracking-wider px-3 py-4 mb-2">
                Quick Stats
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="px-4 space-y-4">
                  <div className="stat-glass flex items-center gap-3 p-4 rounded-xl">
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{
                      background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.6), rgba(16, 185, 129, 0.6))',
                      backdropFilter: 'blur(10px)'
                    }}>
                      <Leaf className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-white/70 text-xs font-medium">Active Projects</p>
                      <p className="font-bold text-white text-lg">
                        {stats.isLoading ? '...' : stats.activeProjects}
                      </p>
                    </div>
                  </div>
                  
                  <div className="stat-glass flex items-center gap-3 p-4 rounded-xl">
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{
                      background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.6), rgba(37, 99, 235, 0.6))',
                      backdropFilter: 'blur(10px)'
                    }}>
                      <BarChart3 className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-white/70 text-xs font-medium">Total Audits</p>
                      <p className="font-bold text-white text-lg">
                        {stats.isLoading ? '...' : stats.totalAudits}
                      </p>
                    </div>
                  </div>
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="border-t border-white/10 p-4">
            <div className="stat-glass flex items-center gap-3 p-3 rounded-xl">
              <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{
                background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.6), rgba(139, 92, 246, 0.6))',
                backdropFilter: 'blur(10px)'
              }}>
                <User className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-white text-sm truncate">Energy Professional</p>
                <p className="text-xs text-white/60 truncate">Certified Auditor</p>
              </div>
            </div>
          </SidebarFooter>
        </Sidebar>

        {/* Main Content */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Mobile Header */}
          <header className="glass-card border-0 border-b border-white/10 px-4 py-3 md:hidden">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <SidebarTrigger className="glass-button p-2 rounded-lg text-white" />
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 glass-card rounded-lg flex items-center justify-center">
                    <Zap className="w-5 h-5 text-white" />
                  </div>
                  <h1 className="text-lg font-bold text-white">EnergyAudit Pro</h1>
                </div>
              </div>
              <Button variant="ghost" size="icon" className="relative glass-button text-white rounded-lg">
                <Bell className="w-5 h-5" />
                <Badge className="absolute -top-1 -right-1 w-5 h-5 p-0 text-xs" style={{
                  background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.9), rgba(220, 38, 38, 0.9))',
                  border: '1px solid rgba(255, 255, 255, 0.3)'
                }}>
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