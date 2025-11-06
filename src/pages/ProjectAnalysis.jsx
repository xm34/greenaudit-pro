
import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { EnergyAudit } from '@/entities/EnergyAudit';
import { createPageUrl } from '@/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, BrainCircuit, FileCode, FileText, Building2, Calendar, AlertCircle } from 'lucide-react';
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
            const audits = await EnergyAudit.list();
            const foundAudit = audits.find(a => a.id === id);
            if (foundAudit) {
                setAudit(foundAudit);
            } else {
                setError('The specified audit project could not be found.');
            }
        } catch (err) {
            console.error("Error loading audit:", err);
            setError('An error occurred while fetching the audit data.');
        } finally {
            setIsLoading(false);
        }
    };
    
    if (isLoading) {
        return (
          <div className="min-h-screen bg-gradient-to-br from-slate-50 to-green-50 p-6 space-y-8">
            <Skeleton className="h-12 w-1/3" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-[600px] w-full" />
          </div>
        );
    }

    if (error || !audit) {
        return (
          <div className="min-h-screen bg-gradient-to-br from-slate-50 to-green-50 p-6 flex items-center justify-center">
            <Card className="w-full max-w-md">
              <CardContent className="p-8 text-center">
                <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Project</h2>
                <p className="text-gray-600 mb-6">{error}</p>
                <Button onClick={() => navigate(createPageUrl("Projects"))} className="bg-green-600 hover:bg-green-700">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to All Projects
                </Button>
              </CardContent>
            </Card>
          </div>
        );
    }

    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-green-50 p-6">
        <div className="max-w-7xl mx-auto space-y-8">
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Button variant="outline" size="icon" onClick={() => navigate(createPageUrl(`AuditDetails?id=${auditId}`))}>
                        <ArrowLeft className="w-4 h-4" />
                    </Button>
                    <div>
                        <h1 className="text-4xl font-bold text-gray-900 mb-2">Project Analysis Suite</h1>
                        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-gray-600">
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
                <TabsList className="grid w-full grid-cols-3 bg-gray-100 p-1 rounded-xl">
                    <TabsTrigger value="analysis" className="flex items-center gap-2">
                        <BrainCircuit className="w-4 h-4" /> Analysis & Recommendations
                    </TabsTrigger>
                    <TabsTrigger value="export" className="flex items-center gap-2">
                        <FileCode className="w-4 h-4" /> EnergyPlus Export
                    </TabsTrigger>
                    <TabsTrigger value="report" className="flex items-center gap-2">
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
