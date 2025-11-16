import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, TrendingUp, TrendingDown } from "lucide-react";

export default function MVPlansList({ plans, audits, isLoading, statusConfig }) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3].map(i => (
          <Card key={i} className="bg-white border border-slate-200">
            <CardContent className="p-6">
              <div className="animate-pulse space-y-3">
                <div className="h-4 bg-slate-200 rounded w-3/4"></div>
                <div className="h-3 bg-slate-200 rounded w-1/2"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (plans.length === 0) {
    return (
      <Card className="bg-white border border-slate-200">
        <CardContent className="p-12 text-center">
          <TrendingUp className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-900 mb-2">No M&V Plans Found</h3>
          <p className="text-slate-600 mb-4">Create your first M&V plan to start tracking ECM performance</p>
          <Link to={createPageUrl("NewMVPlan")}>
            <Button className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white">
              Create M&V Plan
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {plans.map(plan => {
        const audit = audits.find(a => a.id === plan.audit_id);
        const StatusIcon = statusConfig[plan.status]?.icon;
        const savingsRate = plan.actual_savings?.savings_realization_rate || 0;
        
        return (
          <Card key={plan.id} className="bg-white border border-slate-200 hover:shadow-xl transition-all duration-300">
            <CardContent className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="font-bold text-slate-900 text-lg mb-2">{plan.ecm_title}</h3>
                  <p className="text-sm text-slate-600 mb-2">
                    {audit?.building_name || 'Loading...'}
                  </p>
                  <Badge className={statusConfig[plan.status]?.color}>
                    {StatusIcon && <StatusIcon className="w-3 h-3 mr-1" />}
                    {statusConfig[plan.status]?.label}
                  </Badge>
                </div>
              </div>

              <div className="space-y-3 mb-4">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Predicted Savings:</span>
                  <span className="font-semibold text-slate-900">
                    ${(plan.predicted_savings?.annual_cost_savings || 0).toLocaleString()}/yr
                  </span>
                </div>
                
                {plan.actual_savings?.total_cost_savings > 0 && (
                  <>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-600">Actual Savings:</span>
                      <span className="font-semibold text-green-600">
                        ${(plan.actual_savings.total_cost_savings || 0).toLocaleString()}/yr
                      </span>
                    </div>
                    
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-600">Realization:</span>
                      <div className="flex items-center gap-1">
                        {savingsRate >= 90 ? (
                          <TrendingUp className="w-4 h-4 text-green-600" />
                        ) : (
                          <TrendingDown className="w-4 h-4 text-orange-600" />
                        )}
                        <span className={`font-semibold ${savingsRate >= 90 ? 'text-green-600' : 'text-orange-600'}`}>
                          {savingsRate.toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  </>
                )}

                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Data Points:</span>
                  <span className="font-semibold text-slate-900">
                    {plan.measurement_data?.length || 0}
                  </span>
                </div>
              </div>

              <Link to={createPageUrl(`MVPlanDetails?id=${plan.id}`)}>
                <Button className="w-full bg-slate-900 hover:bg-slate-800 text-white">
                  <ExternalLink className="w-4 h-4 mr-2" />
                  View Details
                </Button>
              </Link>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}