import React from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts";

const monthLabels = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]; 

export default function MonthlyLoadsTempChart({ data }) {
  // Expect data: [{ month: 1-12, heating_load_mmbtu, cooling_load_mmbtu, avg_outdoor_temp_f }]
  const chartData = (data || []).map((d) => ({
    name: monthLabels[(d.month || 1) - 1],
    Heating_MMBtu: d.heating_load_mmbtu ?? 0,
    Cooling_MMBtu: d.cooling_load_mmbtu ?? 0,
    Outdoor_F: d.avg_outdoor_temp_f ?? null,
  }));

  return (
    <div className="w-full h-80">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={chartData} margin={{ top: 8, right: 24, left: 8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="name" tick={{ fontSize: 12 }} />
          <YAxis yAxisId="left" tick={{ fontSize: 12 }} label={{ value: "Load (MMBtu)", angle: -90, position: "insideLeft", offset: 10 }} />
          <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} label={{ value: "Outdoor Temp (°F)", angle: -90, position: "insideRight", offset: 10 }} />
          <Tooltip formatter={(val, name) => [val, name.replace(/_/g, ' ')]} />
          <Legend />
          <Bar yAxisId="left" dataKey="Heating_MMBtu" name="Heating (MMBtu)" fill="#ef4444" stackId="a" />
          <Bar yAxisId="left" dataKey="Cooling_MMBtu" name="Cooling (MMBtu)" fill="#3b82f6" stackId="a" />
          <Line yAxisId="right" type="monotone" dataKey="Outdoor_F" name="Avg Outdoor (°F)" stroke="#10b981" strokeWidth={2} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}