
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
    <div className="min-h-screen p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        <div>
          <h1 className="text-4xl font-bold text-white mb-2 drop-shadow-lg">Project Reports</h1>
          <p className="text-lg text-white/80 drop-shadow">Review analysis and insights from completed audits</p>
        </div>

        {isLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(3)].map((_, i) => (
              <Card key={i} className="border-0 rounded-2xl backdrop-blur-xl" style={{
                background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.15), rgba(255, 255, 255, 0.05))',
                border: '1px solid rgba(255, 255, 255, 0.18)'
              }}>
                <CardHeader>
                  <Skeleton className="h-6 w-3/4 bg-white/20" />
                  <Skeleton className="h-4 w-1/2 bg-white/20" />
                </CardHeader>
                <CardContent className="space-y-4">
                  <Skeleton className="h-4 w-full bg-white/20" />
                  <Skeleton className="h-4 w-5/6 bg-white/20" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : completedAudits.length === 0 ? (
          <div className="text-center py-20 rounded-2xl backdrop-blur-xl" style={{
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.05))',
            border: '1px solid rgba(255, 255, 255, 0.18)'
          }}>
            <BarChart3 className="w-16 h-16 mx-auto text-white/50 mb-4" />
            <h3 className="mt-4 text-lg font-medium text-white drop-shadow">No Completed Audits Found</h3>
            <p className="mt-1 text-white/70 drop-shadow">
              Complete an audit to see its analysis report here.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {completedAudits.map((audit) => (
              <Link key={audit.id} to={createPageUrl(`ProjectAnalysis?id=${audit.id}`)}>
                <Card className="hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 border-0 rounded-2xl backdrop-blur-xl" style={{
                  background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.15), rgba(255, 255, 255, 0.05))',
                  border: '1px solid rgba(255, 255, 255, 0.18)'
                }}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                        <Building2 className="w-6 h-6 text-green-300" />
                        <span className="truncate text-white drop-shadow">{audit.project_name}</span>
                    </CardTitle>
                    <CardDescription className="text-white/70">{audit.building_name}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between text-sm text-white/70">
                      <span>Audit Date:</span>
                      <span className="font-medium text-white">
                        {audit.audit_date ? format(new Date(audit.audit_date), "MMM d, yyyy") : 'N/A'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm text-white/70">
                      <span>Building Type:</span>
                      <span className="font-medium text-white capitalize">{audit.building_type || 'N/A'}</span>
                    </div>
                    <div className="flex items-center justify-between pt-4 border-t border-white/10">
                      <div className="flex items-center gap-2 text-green-300">
                        <DollarSign className="w-4 h-4" />
                        <span className="font-semibold">Potential Savings</span>
                      </div>
                      <span className="text-lg font-bold text-green-200 drop-shadow">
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
