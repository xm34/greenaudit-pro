import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { EnergyAudit } from '@/entities/EnergyAudit';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Building2, BarChart3, TrendingUp, DollarSign } from 'lucide-react';
import { format } from 'date-fns';

export default function Reports() {
  const [completedAudits, setCompletedAudits] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadCompletedAudits();
  }, []);

  const loadCompletedAudits = async () => {
    setIsLoading(true);
    try {
      const allAudits = await EnergyAudit.list();
      const completed = allAudits.filter(audit => audit.status === 'completed' || audit.status === 'analysis');
      setCompletedAudits(completed);
    } catch (error) {
      console.error("Failed to load completed audits:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const calculateTotalSavings = (recommendations) => {
    if (!recommendations) return 0;
    return recommendations.reduce((sum, rec) => sum + (rec.estimated_savings || 0), 0);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-green-50 p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        <div>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Project Reports</h1>
          <p className="text-lg text-gray-600">Review analysis and insights from completed audits</p>
        </div>

        {isLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(3)].map((_, i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-6 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </CardHeader>
                <CardContent className="space-y-4">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : completedAudits.length === 0 ? (
          <div className="text-center py-20 bg-white/80 rounded-xl shadow-sm">
            <BarChart3 className="w-16 h-16 mx-auto text-gray-300" />
            <h3 className="mt-4 text-lg font-medium text-gray-900">No Completed Audits Found</h3>
            <p className="mt-1 text-gray-500">
              Complete an audit to see its analysis report here.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {completedAudits.map((audit) => (
              <Link key={audit.id} to={createPageUrl(`ProjectAnalysis?id=${audit.id}`)}>
                <Card className="hover:shadow-lg hover:-translate-y-1 transition-all duration-300 bg-white/80 backdrop-blur-sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                        <Building2 className="w-6 h-6 text-green-600" />
                        <span className="truncate">{audit.project_name}</span>
                    </CardTitle>
                    <CardDescription>{audit.building_name}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between text-sm text-gray-600">
                      <span>Audit Date:</span>
                      <span className="font-medium text-gray-800">
                        {audit.audit_date ? format(new Date(audit.audit_date), "MMM d, yyyy") : 'N/A'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm text-gray-600">
                      <span>Building Type:</span>
                      <span className="font-medium text-gray-800 capitalize">{audit.building_type || 'N/A'}</span>
                    </div>
                    <div className="flex items-center justify-between pt-4 border-t">
                      <div className="flex items-center gap-2 text-green-700">
                        <DollarSign className="w-4 h-4" />
                        <span className="font-semibold">Potential Savings</span>
                      </div>
                      <span className="text-lg font-bold text-green-600">
                        ${calculateTotalSavings(audit.recommendations).toLocaleString()}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}