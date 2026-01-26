import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Brush } from "recharts";

export default function PeakDayChart({ title, loads = [], outdoorTemps = [], zoneTemps = [], supplyCfm = [], hours = [] }) {
  const [show, setShow] = React.useState({ load: true, outdoor: true, zone: false, cfm: false });

  const data = React.useMemo(() => {
    const n = (hours && hours.length) ? hours.length : Math.max(loads.length, outdoorTemps.length, zoneTemps.length, supplyCfm.length);
    return Array.from({ length: n }).map((_, i) => ({
      name: hours?.[i] ?? i,
      Load: (Number.isFinite(Number(loads[i])) ? Number(loads[i]) : null),
      Outdoor: outdoorTemps[i] ?? null,
      Zone: zoneTemps[i] ?? null,
      CFM: supplyCfm[i] ?? null,
    }));
  }, [loads, outdoorTemps, zoneTemps, supplyCfm, hours]);

  return (
    <Card className="bg-white/90">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-4 text-xs">
          <div className="flex items-center gap-2">
            <Checkbox id="pd-load" checked={show.load} onCheckedChange={(v) => setShow((s) => ({ ...s, load: !!v }))} />
            <Label htmlFor="pd-load">Load (BTU/hr)</Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="pd-out" checked={show.outdoor} onCheckedChange={(v) => setShow((s) => ({ ...s, outdoor: !!v }))} />
            <Label htmlFor="pd-out">Outdoor Temp (°F)</Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="pd-zone" checked={show.zone} onCheckedChange={(v) => setShow((s) => ({ ...s, zone: !!v }))} />
            <Label htmlFor="pd-zone">Zone Temp (°F)</Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="pd-cfm" checked={show.cfm} onCheckedChange={(v) => setShow((s) => ({ ...s, cfm: !!v }))} />
            <Label htmlFor="pd-cfm">Supply Airflow (CFM)</Label>
          </div>
        </div>

        <div className="w-full h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" tickFormatter={(v) => String(Math.floor(v)).padStart(2, '0') + ":00"} />
              <YAxis yAxisId="left" orientation="left" tickFormatter={(v) => (v ?? 0).toLocaleString()} allowDataOverflow domain={[dataMin => Math.min(0, dataMin), 'auto']} />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip formatter={(value, name) => [
               name.includes("Temp") ? (value == null ? '-' : `${value} °F`) : name === "CFM" ? (value == null ? '-' : value.toLocaleString?.()) : (value == null ? '-' : value.toLocaleString?.()),
               name
              ]} />
              <Legend />
              {show.load && <Line yAxisId="left" type="monotone" dataKey="Load" stroke="#ef4444" dot={false} isAnimationActive={false} connectNulls />}
              {show.cfm && <Line yAxisId="left" type="monotone" dataKey="CFM" stroke="#8b5cf6" dot={false} isAnimationActive={false} connectNulls />}
              {show.outdoor && <Line yAxisId="right" type="monotone" dataKey="Outdoor" stroke="#10b981" dot={false} isAnimationActive={false} connectNulls />}
              {show.zone && <Line yAxisId="right" type="monotone" dataKey="Zone" stroke="#3b82f6" dot={false} strokeDasharray="4 3" isAnimationActive={false} connectNulls />}
              <Brush dataKey="name" height={20} travellerWidth={8} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}