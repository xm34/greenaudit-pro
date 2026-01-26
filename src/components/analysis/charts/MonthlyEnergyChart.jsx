import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";

export default function MonthlyEnergyChart({ monthlyData = [] }) {
  const data = React.useMemo(() => monthlyData.map((m) => ({
    name: new Date(2026, (m.month || 1) - 1).toLocaleString('default', { month: 'short' }),
    Electricity: m.electricity_kwh || 0,
    Gas: m.natural_gas_therms || 0
  })), [monthlyData]);

  return (
    <Card className="bg-white/90">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Monthly Energy Consumption</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="w-full h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis yAxisId="left" orientation="left" tickFormatter={(v) => v.toLocaleString()} />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip />
              <Legend />
              <Bar yAxisId="left" dataKey="Electricity" fill="#0ea5e9" name="Electricity (kWh)" />
              <Line yAxisId="right" type="monotone" dataKey="Gas" stroke="#f97316" name="Gas (therms)" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}