import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { EnergyAudit } from '@/entities/EnergyAudit';
import { createPageUrl } from '@/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, BrainCircuit, FileCode, FileText, Building2, Calendar, AlertCircle, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';

import AnalysisDashboard from '../components/analysis/AnalysisDashboard';
import EnergyPlusExportTab from '../components/analysis/EnergyPlusExportTab';
import PdfReportGeneratorTab from '../components/analysis/PdfReportGeneratorTab';
import MethodologyModal from "../components/analysis/MethodologyModal";

export default function ProjectAnalysis() {
    const [audit, setAudit] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const location = useLocation();
    const navigate = useNavigate();

    const urlParams = new URLSearchParams(location.search);
    const auditId = urlParams.get('id');
    const defaultTab = urlParams.get('tab') || 'analysis';

    useEffect(() => {
        if (!auditId) {
            setError('No audit project was specified.');
            setIsLoading(false);
            return;
        }
        loadAudit(auditId);
    }, [auditId]);

    const loadAudit = async (id) => {
        setIsLoading(true);
        setError(null);
        try {
            const foundAudit = await EnergyAudit.get(id).catch((err) => {
                if (err?.status === 404) return null;
                throw err;
            });
            if (foundAudit) {
                setAudit(foundAudit);
            } else {
                setError('The specified audit project could not be found.');
            }
        } catch (err) {
            setError(err?.message || 'Could not load this project. Check your connection and try again.');
        } finally {
            setIsLoading(false);
        }
    };
    
    if (isLoading) {
        return (
          <div className="min-h-screen bg-slate-50 p-6 space-y-8">
            <Skeleton className="h-12 w-1/3 bg-slate-200" />
            <Skeleton className="h-10 w-full bg-slate-200" />
            <Skeleton className="h-[600px] w-full bg-slate-200" />
          </div>
        );
    }

    if (error || !audit) {
        return (
          <div className="min-h-screen bg-slate-50 p-6 flex items-center justify-center">
            <Card className="w-full max-w-md bg-white border border-slate-200">
              <CardContent className="p-8 text-center">
                <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-slate-900 mb-2">Error Loading Project</h2>
                <p className="text-slate-600 mb-6">{error}</p>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  {auditId && (
                    <Button onClick={() => loadAudit(auditId)} className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white">
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Try Again
                    </Button>
                  )}
                  <Button onClick={() => navigate(createPageUrl("Projects"))} variant="outline" className="border-2 border-slate-200 text-slate-900 hover:bg-slate-50">
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to All Projects
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        );
    }

    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-7xl mx-auto space-y-8">
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Button 
                      variant="outline" 
                      size="icon" 
                      onClick={() => navigate(createPageUrl(`AuditDetails?id=${auditId}`))} 
                      className="border-2 border-slate-200 text-slate-900 hover:bg-slate-50"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </Button>
                    <div>
                        <h1 className="text-4xl font-bold text-slate-900 mb-2">Project Analysis Suite</h1>
                        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-slate-600">
                            <div className="flex items-center gap-2">
                                <Building2 className="w-5 h-5" />
                                <span>{audit.project_name} - {audit.building_name}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Calendar className="w-5 h-5" />
                                <span>Audited: {audit.audit_date ? format(new Date(audit.audit_date), "MMM d, yyyy") : 'N/A'}</span>
                            </div>
                        </div>
                    </div>
                </div>
                <MethodologyModal />
            </div>

            <Tabs defaultValue={defaultTab} className="w-full">
                <TabsList className="grid w-full grid-cols-3 p-1 bg-white border border-slate-200 rounded-xl">
                    <TabsTrigger 
                      value="analysis" 
                      className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-green-500 data-[state=active]:to-emerald-600 data-[state=active]:text-white text-slate-700 rounded-lg"
                    >
                        <BrainCircuit className="w-4 h-4" /> Analysis & Recommendations
                    </TabsTrigger>
                    <TabsTrigger 
                      value="export" 
                      className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-green-500 data-[state=active]:to-emerald-600 data-[state=active]:text-white text-slate-700 rounded-lg"
                    >
                        <FileCode className="w-4 h-4" /> EnergyPlus Export
                    </TabsTrigger>
                    <TabsTrigger 
                      value="report" 
                      className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-green-500 data-[state=active]:to-emerald-600 data-[state=active]:text-white text-slate-700 rounded-lg"
                    >
                        <FileText className="w-4 h-4" /> PDF Report Generator
                    </TabsTrigger>
                </TabsList>
                
                <TabsContent value="analysis" className="mt-6">
                    <AnalysisDashboard audit={audit} onAuditUpdate={() => loadAudit(auditId)} />
                </TabsContent>
                <TabsContent value="export" className="mt-6">
                    <EnergyPlusExportTab audit={audit} />
                </TabsContent>
                <TabsContent value="report" className="mt-6">
                    <PdfReportGeneratorTab audit={audit} />
                </TabsContent>
            </Tabs>
        </div>
      </div>
    );
}