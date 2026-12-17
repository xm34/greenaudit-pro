import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { EnergyAudit } from '@/api/entities';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Building2, Calendar, TrendingUp, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';

import LightingComparison from '../components/report/LightingComparison';
import HVACComparison from '../components/report/HVACComparison';
import ApplianceComparison from '../components/report/ApplianceComparison';

export default function AuditReport() {
  const [audit, setAudit] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const auditId = params.get('id');
    if (auditId) {
      loadAudit(auditId);
    } else {
      setIsLoading(false);
    }
  }, [location.search]);

  const loadAudit = async (id) => {
    setIsLoading(true);
    try {
      const audits = await EnergyAudit.list();
      const foundAudit = audits.find(a => a.id === id);
      setAudit(foundAudit);
    } catch (error) {
      console.error("Error loading audit:", error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-24 w-full" />
        <div className="grid md:grid-cols-2 gap-6">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (!audit) {
    return (
      <div className="p-6 text-center">
        <h2 className="text-2xl font-bold">Audit Not Found</h2>
        <p className="text-gray-600">Could not find the specified audit report.</p>
      </div>
    );
  }

  const totalSavings =
    (audit.recommendations || []).reduce((sum, rec) => sum + (rec.estimated_savings || 0), 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-green-50 p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex justify-between items-start flex-wrap gap-4">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">{audit.project_name}</h1>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-gray-600">
                <div className="flex items-center gap-2">
                  <Building2 className="w-5 h-5" />
                  <span>{audit.building_name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  <span>Audited on: {audit.audit_date ? format(new Date(audit.audit_date), "MMM d, yyyy") : 'N/A'}</span>
                </div>
              </div>
            </div>
            <Link to={createPageUrl(`ProjectAnalysis?id=${audit.id}&tab=report`)}>
              <Button>
                Generate Full Report
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
        </div>
        
        <Card className="bg-white/90 backdrop-blur-sm">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-green-600" />
                    Overall Savings Potential
                </CardTitle>
            </CardHeader>
            <CardContent>
                <p className="text-4xl font-bold text-green-700">${totalSavings.toLocaleString()}</p>
                <p className="text-gray-600">estimated annual savings from all existing recommendations.</p>
            </CardContent>
        </Card>

        {/* Comparison Grids */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <LightingComparison audit={audit} />
          <HVACComparison audit={audit} />
          <ApplianceComparison audit={audit} />
        </div>
      </div>
    </div>
  );
}