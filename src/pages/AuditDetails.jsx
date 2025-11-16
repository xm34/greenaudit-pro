
import React, { useState, useEffect } from "react";
import { EnergyAudit } from "@/entities/EnergyAudit";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  ArrowLeft,
  Edit,
  FileText,
  Building2,
  MapPin,
  Calendar,
  Zap,
  Thermometer,
  Lightbulb,
  Settings,
  Users,
  DollarSign,
  FileCode,
  Trash2,
  BrainCircuit
} from "lucide-react";
import BenchmarkingCard from "../components/benchmarking/BenchmarkingCard";

const statusConfig = {
  draft: { label: "Draft", color: "bg-gray-100 text-gray-800", icon: FileText },
  data_collection: { label: "Data Collection", color: "bg-blue-100 text-blue-800", icon: Building2 },
  analysis: { label: "Analysis", color: "bg-orange-100 text-orange-800", icon: Zap },
  completed: { label: "Completed", color: "bg-green-100 text-green-800", icon: FileText }
};

export default function AuditDetails() {
  const navigate = useNavigate();
  const [audit, setAudit] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadAudit();
  }, []);

  const loadAudit = async () => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const auditId = urlParams.get('id');

      if (!auditId) {
        setError('No audit ID provided');
        setIsLoading(false);
        return;
      }

      const auditData = await EnergyAudit.list();
      const foundAudit = auditData.find(a => a.id === auditId);

      if (!foundAudit) {
        setError('Audit not found');
        setIsLoading(false);
        return;
      }

      setAudit(foundAudit);
    } catch (error) {
      console.error("Error loading audit:", error);
      setError('Failed to load audit details');
    }
    setIsLoading(false);
  };

  const handleNavigateToAnalysis = (tab) => {
    navigate(createPageUrl(`ProjectAnalysis?id=${audit.id}&tab=${tab}`));
  };

  const handleDeleteAudit = async () => {
    try {
      if (audit?.id) {
        await EnergyAudit.delete(audit.id);
        navigate(createPageUrl("Projects"));
      }
    } catch (error) {
      console.error("Error deleting audit:", error);
      setError("Failed to delete audit.");
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-green-50 p-6">
        <div className="max-w-6xl mx-auto">
          <div className="animate-pulse space-y-6">
            <div className="h-8 bg-gray-200 rounded w-1/3"></div>
            <div className="h-64 bg-gray-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !audit) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-green-50 p-6">
        <div className="max-w-6xl mx-auto">
          <Card>
            <CardContent className="p-8 text-center">
              <h2 className="text-xl font-semibold text-gray-900 mb-2">Error</h2>
              <p className="text-gray-600 mb-4">{error}</p>
              <Button onClick={() => navigate(createPageUrl("Projects"))} variant="outline">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Projects
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const status = statusConfig[audit.status] || statusConfig.draft;
  const StatusIcon = status.icon;

  return (
    <div className="min-h-screen p-6 relative overflow-hidden">
      {/* Background Gradient Layer */}
      <div
        className="fixed inset-0 z-0"
        style={{
          background: 'linear-gradient(135deg, #1e3a8a, #16a34a, #0d9488)', // Deep blue, green, teal
          backgroundSize: '400% 400%',
          animation: 'gradientShift 15s ease infinite',
        }}
      ></div>
      {/* Keyframe animation for background gradient (add this to your global CSS or within a style tag if needed)
      @keyframes gradientShift {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }
      */}

      <div className="max-w-6xl mx-auto space-y-8 relative z-10">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="icon"
              onClick={() => navigate(createPageUrl("Projects"))}
              className="hover:bg-white/10 text-white rounded-xl" style={{
                background: 'rgba(255, 255, 255, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                backdropFilter: 'blur(10px)'
              }}
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-white drop-shadow-lg">{audit.project_name}</h1>
                <Badge className="flex items-center gap-1 backdrop-blur-sm" style={{
                  background: 'rgba(255, 255, 255, 0.2)',
                  border: '1px solid rgba(255, 255, 255, 0.25)',
                  color: 'white'
                }}>
                  <StatusIcon className="w-3 h-3" />
                  {status.label}
                </Badge>
              </div>
              <p className="text-white/80 text-lg drop-shadow">{audit.building_name}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="text-red-200 hover:text-red-100 hover:bg-red-500/20 rounded-xl" style={{
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  backdropFilter: 'blur(10px)'
                }}>
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Project
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Project</AlertDialogTitle>
                  <AlertDialogDescription>
                    Are you sure you want to delete "{audit.project_name}"? This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDeleteAudit}
                    className="bg-red-600 hover:bg-red-700"
                  >
                    Delete Project
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            <Button
              onClick={() => navigate(createPageUrl(`NewAudit?edit=${audit.id}`))}
              className="rounded-xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105" style={{
                background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.9), rgba(16, 185, 129, 0.9))',
                border: '1px solid rgba(255, 255, 255, 0.3)',
                color: 'white'
              }}
            >
              <Edit className="w-4 h-4 mr-2" />
              Edit Audit Data
            </Button>
          </div>
        </div>

        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="border-0 rounded-2xl backdrop-blur-xl transition-all duration-300 hover:scale-105" style={{
            background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.15), rgba(37, 99, 235, 0.1))',
            border: '1px solid rgba(255, 255, 255, 0.18)'
          }}>
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{
                  background: 'rgba(59, 130, 246, 0.3)',
                  backdropFilter: 'blur(5px)'
                }}>
                  <Building2 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-sm text-white/70">Building Type</p>
                  <p className="font-semibold text-white capitalize">{audit.building_type || 'Not specified'}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 rounded-2xl backdrop-blur-xl transition-all duration-300 hover:scale-105" style={{
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15), rgba(5, 150, 105, 0.1))',
            border: '1px solid rgba(255, 255, 255, 0.18)'
          }}>
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{
                  background: 'rgba(16, 185, 129, 0.3)',
                  backdropFilter: 'blur(5px)'
                }}>
                  <MapPin className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-sm text-white/70">Floor Area</p>
                  <p className="font-semibold text-white">
                    {audit.floor_area ? `${audit.floor_area.toLocaleString()} sq ft` : 'Not specified'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 rounded-2xl backdrop-blur-xl transition-all duration-300 hover:scale-105" style={{
            background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.15), rgba(217, 119, 6, 0.1))',
            border: '1px solid rgba(255, 255, 255, 0.18)'
          }}>
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{
                  background: 'rgba(245, 158, 11, 0.3)',
                  backdropFilter: 'blur(5px)'
                }}>
                  <Calendar className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-sm text-white/70">Year Built</p>
                  <p className="font-semibold text-white">{audit.year_built || 'Not specified'}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 rounded-2xl backdrop-blur-xl transition-all duration-300 hover:scale-105" style={{
            background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.15), rgba(139, 92, 246, 0.1))',
            border: '1px solid rgba(255, 255, 255, 0.18)'
          }}>
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{
                  background: 'rgba(168, 85, 247, 0.3)',
                  backdropFilter: 'blur(5px)'
                }}>
                  <Users className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-sm text-white/70">Client</p>
                  <p className="font-semibold text-white">{audit.client_name || 'Not specified'}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>


        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Building Details */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="border-0 rounded-2xl backdrop-blur-xl" style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.18)'
            }}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-white">
                  <Building2 className="w-5 h-5 text-white" />
                  Building Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-white/70">Location</p>
                    <p className="font-medium text-white">
                      {audit.location?.city && audit.location?.state
                        ? `${audit.location.city}, ${audit.location.state}`
                        : 'Not specified'
                      }
                    </p>
                    {audit.location?.address && (
                      <p className="text-sm text-white/50">{audit.location.address}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-sm text-white/70">Stories</p>
                    <p className="font-medium text-white">{audit.number_of_stories || 'Not specified'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-white/70">Climate Zone</p>
                    <p className="font-medium text-white">{audit.location?.climate_zone || 'Not specified'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-white/70">Audit Date</p>
                    <p className="font-medium text-white">
                      {audit.audit_date ? new Date(audit.audit_date).toLocaleDateString() : 'Not scheduled'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {(audit.energy_data?.annual_electricity_kwh || audit.energy_data?.annual_gas_therms) && (
              <Card className="border-0 rounded-2xl backdrop-blur-xl" style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.18)'
              }}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-white">
                    <Zap className="w-5 h-5 text-white" />
                    Energy Usage Data
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {audit.energy_data.annual_electricity_kwh && (
                      <div className="text-center p-4 rounded-lg" style={{ background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
                        <p className="text-sm text-white/70 mb-1">Annual Electricity</p>
                        <p className="text-2xl font-bold text-blue-200">
                          {parseInt(audit.energy_data.annual_electricity_kwh).toLocaleString()} kWh
                        </p>
                        {audit.energy_data.electricity_cost_per_kwh && (
                          <p className="text-sm text-white/50">
                            ~${(audit.energy_data.annual_electricity_kwh * audit.energy_data.electricity_cost_per_kwh).toLocaleString()} annually
                          </p>
                        )}
                      </div>
                    )}
                    {audit.energy_data.annual_gas_therms && (
                      <div className="text-center p-4 rounded-lg" style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                        <p className="text-sm text-white/70 mb-1">Annual Gas</p>
                        <p className="text-2xl font-bold text-green-200">
                          {parseInt(audit.energy_data.annual_gas_therms).toLocaleString()} Therms
                        </p>
                        {audit.energy_data.gas_cost_per_therm && (
                          <p className="text-sm text-white/50">
                            ~${(audit.energy_data.annual_gas_therms * audit.energy_data.gas_cost_per_therm).toLocaleString()} annually
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            <BenchmarkingCard audit={audit} />

            <Card className="border-0 rounded-2xl backdrop-blur-xl" style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.18)'
            }}>
              <CardHeader>
                <CardTitle className="text-white">Systems Assessment Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center p-3 rounded-lg" style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                    <Thermometer className="w-6 h-6 text-red-200 mx-auto mb-2" />
                    <p className="text-sm text-white/70">HVAC Systems</p>
                    <p className="font-bold text-red-200">{audit.hvac_systems?.length || 0}</p>
                  </div>
                  <div className="text-center p-3 rounded-lg" style={{ background: 'rgba(250, 204, 21, 0.1)', border: '1px solid rgba(250, 204, 21, 0.2)' }}>
                    <Lightbulb className="w-6 h-6 text-yellow-200 mx-auto mb-2" />
                    <p className="text-sm text-white/70">Lighting Zones</p>
                    <p className="font-bold text-yellow-200">{audit.lighting_systems?.length || 0}</p>
                  </div>
                  <div className="text-center p-3 rounded-lg" style={{ background: 'rgba(168, 85, 247, 0.1)', border: '1px solid rgba(168, 85, 247, 0.2)' }}>
                    <Settings className="w-6 h-6 text-purple-200 mx-auto mb-2" />
                    <p className="text-sm text-white/70">Equipment</p>
                    <p className="font-bold text-purple-200">{audit.appliances_equipment?.length || 0}</p>
                  </div>
                  <div className="text-center p-3 rounded-lg" style={{ background: 'rgba(99, 102, 241, 0.1)', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
                    <Zap className="w-6 h-6 text-indigo-200 mx-auto mb-2" />
                    <p className="text-sm text-white/70">Phantom Loads</p>
                    <p className="font-bold text-indigo-200">{audit.phantom_loads?.length || 0}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <Card className="border-0 rounded-2xl backdrop-blur-xl" style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.18)'
            }}>
              <CardHeader>
                <CardTitle className="text-white">Analysis & Reporting</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button
                  className="w-full justify-start rounded-xl text-white hover:bg-blue-600/70"
                  onClick={() => handleNavigateToAnalysis('analysis')}
                  style={{ background: 'rgba(59, 130, 246, 0.2)', border: '1px solid rgba(59, 130, 246, 0.3)', backdropFilter: 'blur(5px)' }}
                >
                  <BrainCircuit className="w-4 h-4 mr-2" />
                  Full Analysis & Recommendations
                </Button>
                <Button
                  className="w-full justify-start rounded-xl text-white/80 hover:bg-white/10"
                  style={{ background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)' }}
                  onClick={() => handleNavigateToAnalysis('export')}
                >
                  <FileCode className="w-4 h-4 mr-2 text-white/70" />
                  Export for EnergyPlus
                </Button>
                <Button
                  className="w-full justify-start rounded-xl text-white/80 hover:bg-white/10"
                  style={{ background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)' }}
                  onClick={() => handleNavigateToAnalysis('report')}
                >
                  <FileText className="w-4 h-4 mr-2 text-white/70" />
                  Generate PDF Report
                </Button>
              </CardContent>
            </Card>

            {audit.notes && (
              <Card className="border-0 rounded-2xl backdrop-blur-xl" style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.18)'
              }}>
                <CardHeader>
                  <CardTitle className="text-white">Project Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-white/70 text-sm leading-relaxed">{audit.notes}</p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
