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
        {/* Enhanced Glassmorphism Styles */}
        <style>{`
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
          
          .glass-sidebar {
            background: linear-gradient(135deg, rgba(255, 255, 255, 0.35), rgba(255, 255, 255, 0.25));
            backdrop-filter: blur(30px);
            -webkit-backdrop-filter: blur(30px);
            border-right: 2px solid rgba(255, 255, 255, 0.4);
            box-shadow: 4px 0 32px rgba(102, 126, 234, 0.3);
          }
          
          .glass-button {
            background: rgba(255, 255, 255, 0.4);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
            border: 2px solid rgba(255, 255, 255, 0.5);
            transition: all 0.3s ease;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
          }
          
          .glass-button:hover {
            background: rgba(255, 255, 255, 0.55);
            transform: translateY(-2px);
            box-shadow: 0 8px 24px rgba(102, 126, 234, 0.4);
            border-color: rgba(255, 255, 255, 0.7);
          }
          
          .glass-button-active {
            background: linear-gradient(135deg, rgba(102, 126, 234, 0.95), rgba(118, 75, 162, 0.95));
            border: 2px solid rgba(255, 255, 255, 0.6);
            box-shadow: 0 8px 24px rgba(102, 126, 234, 0.6), inset 0 0 20px rgba(255, 255, 255, 0.2);
          }
          
          .stat-glass {
            background: linear-gradient(135deg, rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0.35));
            backdrop-filter: blur(15px);
            -webkit-backdrop-filter: blur(15px);
            border: 2px solid rgba(255, 255, 255, 0.5);
            box-shadow: 0 8px 16px rgba(0, 0, 0, 0.15);
          }
          
          .glow-effect {
            box-shadow: 0 0 30px rgba(102, 126, 234, 0.7),
                        0 0 60px rgba(118, 75, 162, 0.5),
                        inset 0 0 20px rgba(255, 255, 255, 0.2);
          }
          
          .text-shadow-strong {
            text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5),
                        0 0 4px rgba(0, 0, 0, 0.3);
          }
        `}</style>
        
        {/* Bright Glassmorphic Sidebar */}
        <Sidebar className="glass-sidebar border-0">
          <SidebarHeader className="border-b border-white/40 p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center glow-effect" style={{
                background: 'linear-gradient(135deg, rgba(102, 126, 234, 1), rgba(118, 75, 162, 1))',
                border: '3px solid rgba(255, 255, 255, 0.6)'
              }}>
                <Zap className="w-7 h-7 text-white drop-shadow-lg" />
              </div>
              <div>
                <h2 className="font-bold text-xl text-gray-900 text-shadow-strong" style={{textShadow: '0 2px 4px rgba(255,255,255,0.5)'}}>EnergyAudit Pro</h2>
                <p className="text-xs text-indigo-700 font-bold">Building Analytics</p>
              </div>
            </div>
          </SidebarHeader>
          
          <SidebarContent className="p-4">
            <SidebarGroup>
              <SidebarGroupLabel className="text-xs font-bold text-indigo-800 uppercase tracking-wider px-3 py-4 mb-2" style={{textShadow: '0 1px 2px rgba(255,255,255,0.5)'}}>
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
                              : 'glass-button text-gray-900 hover:text-gray-900'
                          }`}
                        >
                          <Link to={item.url} className="flex items-center gap-4 px-4 py-3.5">
                            <item.icon className="w-5 h-5 drop-shadow" />
                            <div className="flex-1">
                              <span className="font-bold text-sm" style={{textShadow: isActive ? '0 2px 4px rgba(0,0,0,0.3)' : '0 1px 2px rgba(255,255,255,0.5)'}}>{item.title}</span>
                              <p className={`text-xs font-semibold ${isActive ? 'text-white/90' : 'text-gray-700'}`}>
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

            {/* Enhanced Stats with Better Contrast */}
            <SidebarGroup className="mt-8">
              <SidebarGroupLabel className="text-xs font-bold text-indigo-800 uppercase tracking-wider px-3 py-4 mb-2" style={{textShadow: '0 1px 2px rgba(255,255,255,0.5)'}}>
                Quick Stats
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="px-4 space-y-4">
                  <div className="stat-glass flex items-center gap-3 p-4 rounded-xl">
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center border-2 border-white/50" style={{
                      background: 'linear-gradient(135deg, rgba(34, 197, 94, 1), rgba(16, 185, 129, 1))',
                      backdropFilter: 'blur(10px)',
                      boxShadow: '0 4px 16px rgba(34, 197, 94, 0.5)'
                    }}>
                      <Leaf className="w-5 h-5 text-white drop-shadow" />
                    </div>
                    <div>
                      <p className="text-green-800 text-xs font-bold" style={{textShadow: '0 1px 2px rgba(255,255,255,0.5)'}}>Active Projects</p>
                      <p className="font-black text-gray-900 text-xl" style={{textShadow: '0 2px 4px rgba(255,255,255,0.5)'}}>
                        {stats.isLoading ? '...' : stats.activeProjects}
                      </p>
                    </div>
                  </div>
                  
                  <div className="stat-glass flex items-center gap-3 p-4 rounded-xl">
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center border-2 border-white/50" style={{
                      background: 'linear-gradient(135deg, rgba(59, 130, 246, 1), rgba(37, 99, 235, 1))',
                      backdropFilter: 'blur(10px)',
                      boxShadow: '0 4px 16px rgba(59, 130, 246, 0.5)'
                    }}>
                      <BarChart3 className="w-5 h-5 text-white drop-shadow" />
                    </div>
                    <div>
                      <p className="text-blue-800 text-xs font-bold" style={{textShadow: '0 1px 2px rgba(255,255,255,0.5)'}}>Total Audits</p>
                      <p className="font-black text-gray-900 text-xl" style={{textShadow: '0 2px 4px rgba(255,255,255,0.5)'}}>
                        {stats.isLoading ? '...' : stats.totalAudits}
                      </p>
                    </div>
                  </div>
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="border-t border-white/40 p-4">
            <div className="stat-glass flex items-center gap-3 p-3 rounded-xl">
              <div className="w-10 h-10 rounded-full flex items-center justify-center border-2 border-white/50" style={{
                background: 'linear-gradient(135deg, rgba(168, 85, 247, 1), rgba(139, 92, 246, 1))',
                backdropFilter: 'blur(10px)',
                boxShadow: '0 4px 16px rgba(168, 85, 247, 0.5)'
              }}>
                <User className="w-5 h-5 text-white drop-shadow" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-gray-900 text-sm truncate" style={{textShadow: '0 1px 2px rgba(255,255,255,0.5)'}}>Energy Professional</p>
                <p className="text-xs text-purple-800 truncate font-semibold">Certified Auditor</p>
              </div>
            </div>
          </SidebarFooter>
        </Sidebar>

        {/* Main Content */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Enhanced Mobile Header */}
          <header className="border-0 border-b border-white/20 px-4 py-3 md:hidden" style={{
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.35), rgba(255, 255, 255, 0.25))',
            backdropFilter: 'blur(20px)',
            borderBottom: '2px solid rgba(255, 255, 255, 0.4)'
          }}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <SidebarTrigger className="glass-button p-2 rounded-lg text-gray-900" />
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center border-2 border-white/50" style={{
                    background: 'linear-gradient(135deg, rgba(102, 126, 234, 1), rgba(118, 75, 162, 1))'
                  }}>
                    <Zap className="w-5 h-5 text-white" />
                  </div>
                  <h1 className="text-lg font-bold text-gray-900" style={{textShadow: '0 1px 2px rgba(255,255,255,0.5)'}}>EnergyAudit Pro</h1>
                </div>
              </div>
              <Button variant="ghost" size="icon" className="relative glass-button text-gray-900 rounded-lg">
                <Bell className="w-5 h-5" />
                <Badge className="absolute -top-1 -right-1 w-5 h-5 p-0 text-xs font-bold" style={{
                  background: 'linear-gradient(135deg, rgba(239, 68, 68, 1), rgba(220, 38, 38, 1))',
                  border: '2px solid rgba(255, 255, 255, 0.6)',
                  boxShadow: '0 2px 8px rgba(239, 68, 68, 0.6)'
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