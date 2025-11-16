import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, DollarSign, Activity, Target } from "lucide-react";

export default function MVSummaryStats({ plans }) {
  const totalPredicted = plans.reduce((sum, p) => sum + (p.predicted_savings?.annual_cost_savings || 0), 0);
  const totalActual = plans.reduce((sum, p) => sum + (p.actual_savings?.total_cost_savings || 0), 0);
  const activePlans = plans.filter(p => p.status === 'active_monitoring').length;
  const avgRealization = plans.filter(p => p.actual_savings?.savings_realization_rate > 0)
    .reduce((sum, p, _, arr) => sum + (p.actual_savings.savings_realization_rate / arr.length), 0);

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
      <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
        <CardContent className="p-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-blue-500">
              <Activity className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-blue-700 font-medium">Active Plans</p>
              <p className="text-3xl font-bold text-blue-900">{activePlans}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
        <CardContent className="p-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-green-500">
              <DollarSign className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-green-700 font-medium">Predicted Savings</p>
              <p className="text-2xl font-bold text-green-900">${totalPredicted.toLocaleString()}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100 border-emerald-200">
        <CardContent className="p-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-emerald-500">
              <TrendingUp className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-emerald-700 font-medium">Actual Savings</p>
              <p className="text-2xl font-bold text-emerald-900">${totalActual.toLocaleString()}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
        <CardContent className="p-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-purple-500">
              <Target className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-purple-700 font-medium">Avg Realization</p>
              <p className="text-3xl font-bold text-purple-900">{avgRealization.toFixed(0)}%</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}