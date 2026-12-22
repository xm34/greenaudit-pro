import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3 } from "lucide-react";
import { measurementCost, targetCost } from "@/lib/mv";
import SavingsMethodNote from "./SavingsMethodNote";

export default function MVPerformanceChart({ plan, audit }) {
  const measurements = plan.measurement_data || [];
  
  if (measurements.length === 0) {
    return (
      <Card className="bg-white border border-slate-200">
        <CardContent className="p-12 text-center">
          <BarChart3 className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-600">No measurement data available yet</p>
        </CardContent>
      </Card>
    );
  }

  // Target = cost expected without the upgrade minus the savings predicted for the same days
  const rows = measurements.map((m) => ({ m, cost: measurementCost(m, audit), target: targetCost(plan, audit, m) }));
  const maxCost = Math.max(...rows.flatMap((r) => [r.cost, r.target || 0]), 1);
  const usd = (v) => `$${Math.round(v).toLocaleString()}`;

  return (
    <div className="space-y-6">
      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-900">Cost Performance Over Time</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="space-y-2">
            <div className="flex items-center gap-4 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-blue-500 rounded"></div>
                <span className="text-sm text-slate-600">Actual Cost</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-500 rounded"></div>
                <span className="text-sm text-slate-600">Target cost{rows[0].target === null ? " (needs audit baseline)" : ""}</span>
              </div>
            </div>
            
            <SavingsMethodNote savings={plan.actual_savings} />
            {rows.map(({ m: measurement, cost, target }, index) => (
              <div key={index} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-700 font-medium">{measurement.measurement_date}</span>
                  <span className="text-slate-900 font-semibold">{usd(cost)}{target !== null && <span className="font-normal text-slate-500"> of {usd(target)} target</span>}</span>
                </div>
                <div className="relative h-8 bg-slate-100 rounded-lg overflow-hidden">
                  <div 
                    className="absolute h-full bg-blue-500 transition-all duration-300"
                    style={{ width: `${Math.min(100, (cost / maxCost) * 100)}%` }}
                  ></div>
                  {target !== null && (
                    <div
                      className="absolute h-full border-l-2 border-green-500"
                      style={{ left: `${Math.min(99.5, (target / maxCost) * 100)}%` }}
                    ></div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-900">Energy Consumption Trends</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold text-slate-900 mb-3">Electricity (kWh)</h4>
              <div className="space-y-2">
                {measurements.map((m, index) => (
                  <div key={index} className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">{m.measurement_date}</span>
                    <span className="font-semibold text-slate-900">{m.kwh_consumption?.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 className="font-semibold text-slate-900 mb-3">Gas (Therms)</h4>
              <div className="space-y-2">
                {measurements.map((m, index) => (
                  <div key={index} className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">{m.measurement_date}</span>
                    <span className="font-semibold text-slate-900">{m.therm_consumption?.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}