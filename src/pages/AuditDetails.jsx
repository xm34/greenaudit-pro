import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { EnergyAudit } from "@/api/entities";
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
import FieldVisitsCard from "../components/field/FieldVisitsCard";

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
        await base44.entities.AuditDraft.deleteMany({ audit_id: audit.id }); // unsaved edits to it
        navigate(createPageUrl("Projects"));
      }
    } catch (error) {
      console.error("Error deleting audit:", error);
      setError("Failed to delete audit.");
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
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
      <div className="min-h-screen bg-slate-50 p-6">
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
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="icon"
              onClick={() => navigate(createPageUrl("Projects"))}
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-slate-900">{audit.project_name}</h1>
                <Badge className={`flex items-center gap-1 ${status.color}`}>
                  <StatusIcon className="w-3 h-3" />
                  {status.label}
                </Badge>
              </div>
              <p className="text-slate-600 text-lg">{audit.building_name}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="text-red-600 hover:bg-red-50">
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
              className="bg-slate-700 hover:bg-slate-800 text-white"
            >
              <Edit className="w-4 h-4 mr-2" />
              Edit Audit Data
            </Button>
          </div>
        </div>

        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border border-slate-300">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded flex items-center justify-center bg-slate-200">
                  <Building2 className="w-5 h-5 text-slate-700" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Building Type</p>
                  <p className="font-semibold text-slate-900 capitalize">{audit.building_type || 'Not specified'}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-slate-300">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded flex items-center justify-center bg-slate-200">
                  <MapPin className="w-5 h-5 text-slate-700" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Floor Area</p>
                  <p className="font-semibold text-slate-900">
                    {audit.floor_area ? `${audit.floor_area.toLocaleString()} sq ft` : 'Not specified'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-slate-300">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded flex items-center justify-center bg-slate-200">
                  <Calendar className="w-5 h-5 text-slate-700" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Year Built</p>
                  <p className="font-semibold text-slate-900">{audit.year_built || 'Not specified'}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-slate-300">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded flex items-center justify-center bg-slate-200">
                  <Users className="w-5 h-5 text-slate-700" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Client</p>
                  <p className="font-semibold text-slate-900">{audit.client_name || 'Not specified'}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>


        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Building Details */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="border border-slate-300">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-slate-900">
                  <Building2 className="w-5 h-5 text-slate-700" />
                  Building Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-slate-600">Location</p>
                    <p className="font-medium text-slate-900">
                      {audit.location?.city && audit.location?.state
                        ? `${audit.location.city}, ${audit.location.state}`
                        : 'Not specified'
                      }
                    </p>
                    {audit.location?.address && (
                      <p className="text-sm text-slate-500">{audit.location.address}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Stories</p>
                    <p className="font-medium text-slate-900">{audit.number_of_stories || 'Not specified'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Climate Zone</p>
                    <p className="font-medium text-slate-900">{audit.location?.climate_zone || 'Not specified'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Audit Date</p>
                    <p className="font-medium text-slate-900">
                      {audit.audit_date ? new Date(audit.audit_date).toLocaleDateString() : 'Not scheduled'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {(audit.energy_data?.annual_electricity_kwh || audit.energy_data?.annual_gas_therms) && (
              <Card className="border border-slate-300">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-slate-900">
                    <Zap className="w-5 h-5 text-slate-700" />
                    Energy Usage Data
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {audit.energy_data.annual_electricity_kwh && (
                      <div className="text-center p-4 rounded bg-blue-50 border border-blue-200">
                        <p className="text-sm text-slate-600 mb-1">Annual Electricity</p>
                        <p className="text-2xl font-bold text-blue-700">
                          {parseInt(audit.energy_data.annual_electricity_kwh).toLocaleString()} kWh
                        </p>
                        {audit.energy_data.electricity_cost_per_kwh && (
                          <p className="text-sm text-slate-600">
                            ~${(audit.energy_data.annual_electricity_kwh * audit.energy_data.electricity_cost_per_kwh).toLocaleString()} annually
                          </p>
                        )}
                      </div>
                    )}
                    {audit.energy_data.annual_gas_therms && (
                      <div className="text-center p-4 rounded bg-green-50 border border-green-200">
                        <p className="text-sm text-slate-600 mb-1">Annual Gas</p>
                        <p className="text-2xl font-bold text-green-700">
                          {parseInt(audit.energy_data.annual_gas_therms).toLocaleString()} Therms
                        </p>
                        {audit.energy_data.gas_cost_per_therm && (
                          <p className="text-sm text-slate-600">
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

            <FieldVisitsCard audit={audit} onAuditChange={setAudit} />

            <Card className="border border-slate-300">
              <CardHeader>
                <CardTitle className="text-slate-900">Systems Assessment Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center p-3 rounded bg-red-50 border border-red-200">
                    <Thermometer className="w-6 h-6 text-red-700 mx-auto mb-2" />
                    <p className="text-sm text-slate-600">HVAC Systems</p>
                    <p className="font-bold text-slate-900">{audit.hvac_systems?.length || 0}</p>
                  </div>
                  <div className="text-center p-3 rounded bg-yellow-50 border border-yellow-200">
                    <Lightbulb className="w-6 h-6 text-yellow-700 mx-auto mb-2" />
                    <p className="text-sm text-slate-600">Lighting Zones</p>
                    <p className="font-bold text-slate-900">{audit.lighting_systems?.length || 0}</p>
                  </div>
                  <div className="text-center p-3 rounded bg-purple-50 border border-purple-200">
                    <Settings className="w-6 h-6 text-purple-700 mx-auto mb-2" />
                    <p className="text-sm text-slate-600">Equipment</p>
                    <p className="font-bold text-slate-900">{audit.appliances_equipment?.length || 0}</p>
                  </div>
                  <div className="text-center p-3 rounded bg-indigo-50 border border-indigo-200">
                    <Zap className="w-6 h-6 text-indigo-700 mx-auto mb-2" />
                    <p className="text-sm text-slate-600">Phantom Loads</p>
                    <p className="font-bold text-slate-900">{audit.phantom_loads?.length || 0}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <Card className="border border-slate-300">
              <CardHeader>
                <CardTitle className="text-slate-900">Analysis & Reporting</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button
                  className="w-full justify-start bg-slate-700 hover:bg-slate-800 text-white"
                  onClick={() => handleNavigateToAnalysis('analysis')}
                >
                  <BrainCircuit className="w-4 h-4 mr-2" />
                  Full Analysis & Recommendations
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => handleNavigateToAnalysis('export')}
                >
                  <FileCode className="w-4 h-4 mr-2" />
                  Export for EnergyPlus
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => handleNavigateToAnalysis('report')}
                >
                  <FileText className="w-4 h-4 mr-2" />
                  Generate PDF Report
                </Button>
              </CardContent>
            </Card>

            {audit.notes && (
              <Card className="border border-slate-300">
                <CardHeader>
                  <CardTitle className="text-slate-900">Project Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-slate-600 text-sm leading-relaxed">{audit.notes}</p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}