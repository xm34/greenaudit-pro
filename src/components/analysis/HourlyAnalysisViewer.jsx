import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, BarChart3, Table as TableIcon } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Brush } from "recharts";

export default function HourlyAnalysisViewer({ hourlyAnalysis }) {
  // Hooks must be called unconditionally at the top
  const [metric, setMetric] = React.useState("cooling_load_btu");
  const [viewMode, setViewMode] = React.useState("daily"); // daily | full | monthly
  const [series, setSeries] = React.useState({
    cooling: true,
    heating: true,
    outdoor: true,
    zone: false,
    elec: false,
    gas: false,
    cfm: false,
  });
  const [smooth, setSmooth] = React.useState(1); // rolling window (points): 1,3,5,9
  const [visibleRows, setVisibleRows] = React.useState(200);

  // Normalize hours array even if prop is missing
  const hours = React.useMemo(() => (hourlyAnalysis?.hours ?? []), [hourlyAnalysis]);

  // Build daily averaged series for chart (365 points) to keep it fast
  const dailySeries = React.useMemo(() => {
    if (!hours || hours.length === 0) return [];
    const byDay = new Map(); // key: `${month}-${day}`
    hours.forEach((h) => {
      const key = `${h.month || 1}-${h.day || 1}`;
      const a = byDay.get(key) || { count: 0, cool: 0, heat: 0, out: 0, zone: 0, elec: 0, gas: 0, cfm: 0 };
      a.count += 1;
      a.cool += h.cooling_load_btu || 0;
      a.heat += h.heating_load_btu || 0;
      a.out += h.outdoor_temp_f || 0;
      a.zone += h.zone_temp_f || 0;
      a.elec += h.total_electricity_kwh || 0;
      a.gas += h.total_gas_therms || 0;
      a.cfm += h.supply_cfm_total || 0;
      byDay.set(key, a);
    });
    let idx = 0;
    return Array.from(byDay.values()).map((a) => ({
      name: `Day ${++idx}`,
      Cooling: Math.round(a.cool / a.count),
      Heating: Math.round(a.heat / a.count),
      "Outdoor (F)": Math.round((a.out / a.count) * 10) / 10,
      "Zone (F)": Math.round((a.zone / a.count) * 10) / 10,
      Elec: Math.round(a.elec * 1000) / 1000,
      Gas: Math.round(a.gas * 1000) / 1000,
      CFM: Math.round(a.cfm / a.count),
    }));
  }, [hours]); // Dependency on the memoized hours array

  const fullData = React.useMemo(() => (
    hours.map((h) => {
      const hourDec = h.hour_of_day || 0;
      const hr = Math.floor(hourDec);
      const min = Math.round((hourDec - hr) * 60);
      return {
        name: `${h.month}/${h.day} ${String(hr).padStart(2,'0')}:${String(min).padStart(2,'0')}`,
        Cooling: h.cooling_load_btu || 0,
        Heating: h.heating_load_btu || 0,
        "Outdoor (F)": h.outdoor_temp_f || null,
        "Zone (F)": h.zone_temp_f || null,
        Elec: h.total_electricity_kwh || 0,
        Gas: h.total_gas_therms || 0,
        CFM: h.supply_cfm_total || 0,
      };
    })
  ), [hours]);

  const monthlySeries = React.useMemo(() => {
    const byMonth = new Map();
    hours.forEach((h) => {
      const m = h.month || 1;
      if (!byMonth.has(m)) byMonth.set(m, { m, n: 0, cool: 0, heat: 0, out: 0, zone: 0, elec: 0, gas: 0, cfm: 0 });
      const a = byMonth.get(m);
      a.n += 1;
      a.cool += h.cooling_load_btu || 0;
      a.heat += h.heating_load_btu || 0;
      a.out += h.outdoor_temp_f || 0;
      a.zone += h.zone_temp_f || 0;
      a.elec += h.total_electricity_kwh || 0;
      a.gas += h.total_gas_therms || 0;
      a.cfm += h.supply_cfm_total || 0;
    });
    return Array.from(byMonth.values()).sort((a,b)=>a.m-b.m).map((a) => ({
      name: new Date(2026, a.m - 1).toLocaleString('default', { month: 'short' }),
      Cooling: Math.round(a.cool / a.n),
      Heating: Math.round(a.heat / a.n),
      "Outdoor (F)": Math.round((a.out / a.n) * 10) / 10,
      "Zone (F)": Math.round((a.zone / a.n) * 10) / 10,
      Elec: Math.round(a.elec * 1000) / 1000,
      Gas: Math.round(a.gas * 1000) / 1000,
      CFM: Math.round(a.cfm / a.n),
    }));
  }, [hours]);

  // Smoothing helper for full 15-min view
  const smoothedFullData = React.useMemo(() => {
    if (!fullData || smooth <= 1) return fullData;
    const keys = ["Cooling","Heating","Elec","Gas","CFM","Outdoor (F)","Zone (F)"];
    const w = smooth;
    const half = Math.floor(w/2);
    return fullData.map((row, i) => {
      const out = { ...row };
      for (const k of keys) {
        if (row[k] == null) continue;
        let sum = 0, n = 0;
        for (let j = i - half; j <= i + half; j++) {
          if (j >= 0 && j < fullData.length && fullData[j][k] != null) { sum += fullData[j][k]; n++; }
        }
        out[k] = n > 0 ? sum / n : row[k];
      }
      return out;
    });
  }, [fullData, smooth]);

  const chartData = React.useMemo(() => {
    if (viewMode === "full") return smoothedFullData;
    if (viewMode === "monthly") return monthlySeries;
    return dailySeries;
  }, [viewMode, dailySeries, smoothedFullData, monthlySeries]);

  // If no data, return after hooks are declared
  if (!hours || hours.length === 0) return null;

  const downloadCSV = () => {
    const header = ["hour", "month", "day", "hour_of_day", "outdoor_temp_f", "zone_temp_f", "heating_load_btu", "cooling_load_btu", "heating_energy_therms", "cooling_energy_kwh", "lighting_kwh", "equipment_kwh", "fans_kwh", "total_electricity_kwh", "total_gas_therms"];
    const rows = hours.map((h) => [
      h.hour ?? "",
      h.month ?? "",
      h.day ?? "",
      h.hour_of_day ?? "",
      h.outdoor_temp_f ?? "",
      h.zone_temp_f ?? "",
      h.heating_load_btu ?? "",
      h.cooling_load_btu ?? "",
      h.heating_energy_therms ?? "",
      h.cooling_energy_kwh ?? "",
      h.lighting_kwh ?? "",
      h.equipment_kwh ?? "",
      h.fans_kwh ?? "",
      h.total_electricity_kwh ?? "",
      h.total_gas_therms ?? ""
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hourly_analysis.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();
  };

  const downloadJSON = () => {
    const blob = new Blob([JSON.stringify(hours, null, 2)], { type: "application/json" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hourly_analysis.json`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();
  };

  const previewRows = hours.slice(0, visibleRows);

  return (
    <Card className="shadow-lg">
      <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between">
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-emerald-600" />
          8760-Hour Analysis
        </CardTitle>
        <div className="flex gap-2 mt-3 md:mt-0">
          <Button variant="outline" onClick={downloadCSV} className="gap-2">
            <Download className="w-4 h-4" /> CSV
          </Button>
          <Button variant="outline" onClick={downloadJSON} className="gap-2">
            <Download className="w-4 h-4" /> JSON
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* View & series controls */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-gray-600">View:</span>
            <select
              className="border rounded px-2 py-1 text-sm"
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value)}
            >
              <option value="daily">Daily averages</option>
              <option value="full">Full 8760 (15‑min)</option>
              <option value="monthly">Monthly averages</option>
            </select>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2"><Checkbox id="s-cool" checked={series.cooling} onCheckedChange={(v)=>setSeries(s=>({...s,cooling:!!v}))} /><Label htmlFor="s-cool">Cooling</Label></div>
            <div className="flex items-center gap-2"><Checkbox id="s-heat" checked={series.heating} onCheckedChange={(v)=>setSeries(s=>({...s,heating:!!v}))} /><Label htmlFor="s-heat">Heating</Label></div>
            <div className="flex items-center gap-2"><Checkbox id="s-out" checked={series.outdoor} onCheckedChange={(v)=>setSeries(s=>({...s,outdoor:!!v}))} /><Label htmlFor="s-out">Outdoor (°F)</Label></div>
            <div className="flex items-center gap-2"><Checkbox id="s-zone" checked={series.zone} onCheckedChange={(v)=>setSeries(s=>({...s,zone:!!v}))} /><Label htmlFor="s-zone">Zone (°F)</Label></div>
            <div className="flex items-center gap-2"><Checkbox id="s-elec" checked={series.elec} onCheckedChange={(v)=>setSeries(s=>({...s,elec:!!v}))} /><Label htmlFor="s-elec">Elec (kWh)</Label></div>
            <div className="flex items-center gap-2"><Checkbox id="s-gas" checked={series.gas} onCheckedChange={(v)=>setSeries(s=>({...s,gas:!!v}))} /><Label htmlFor="s-gas">Gas (therms)</Label></div>
            <div className="flex items-center gap-2"><Checkbox id="s-cfm" checked={series.cfm} onCheckedChange={(v)=>setSeries(s=>({...s,cfm:!!v}))} /><Label htmlFor="s-cfm">CFM</Label></div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-600">Smoothing:</span>
            <select
              className="border rounded px-2 py-1 text-sm"
              value={String(smooth)}
              onChange={(e)=> setSmooth(parseInt(e.target.value,10))}
              disabled={viewMode !== 'full'}
            >
              <option value="1">Off</option>
              <option value="3">3‑pt</option>
              <option value="5">5‑pt</option>
              <option value="9">9‑pt</option>
            </select>
          </div>
        </div>

        {/* Chart */}
        <div className="w-full h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" hide={viewMode === 'daily'} />
              <YAxis yAxisId="left" orientation="left" tickFormatter={(v)=>v.toLocaleString()} />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip />
              <Legend />
              {series.cooling && <Line yAxisId="left" type="monotone" dataKey="Cooling" stroke="#ef4444" dot={false} />}
              {series.heating && <Line yAxisId="left" type="monotone" dataKey="Heating" stroke="#3b82f6" dot={false} />}
              {series.elec && <Line yAxisId="left" type="monotone" dataKey="Elec" stroke="#0ea5e9" dot={false} />}
              {series.gas && <Line yAxisId="left" type="monotone" dataKey="Gas" stroke="#f97316" dot={false} />}
              {series.cfm && <Line yAxisId="left" type="monotone" dataKey="CFM" stroke="#8b5cf6" dot={false} />}
              {series.outdoor && <Line yAxisId="right" type="monotone" dataKey="Outdoor (F)" stroke="#10b981" dot={false} />}
              {series.zone && <Line yAxisId="right" type="monotone" dataKey="Zone (F)" stroke="#22c55e" dot={false} strokeDasharray="4 3" />}
              {viewMode !== 'daily' && <Brush dataKey="name" height={20} travellerWidth={8} />}
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Table preview controls */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TableIcon className="w-4 h-4 text-gray-500" />
            <span className="text-sm text-gray-600">Preview first</span>
            <Select value={String(visibleRows)} onValueChange={(v) => setVisibleRows(parseInt(v, 10))}>
              <SelectTrigger className="w-28">
                <SelectValue placeholder="Rows" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="200">200 rows</SelectItem>
                <SelectItem value="500">500 rows</SelectItem>
                <SelectItem value="1000">1000 rows</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-sm text-gray-600">of {hours.length.toLocaleString()} total hours</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">Highlight metric:</span>
            <Select value={metric} onValueChange={setMetric}>
              <SelectTrigger className="w-56">
                <SelectValue placeholder="Metric" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cooling_load_btu">Cooling Load (BTU/hr)</SelectItem>
                <SelectItem value="heating_load_btu">Heating Load (BTU/hr)</SelectItem>
                <SelectItem value="outdoor_temp_f">Outdoor Temp (F)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Table preview */}
        <div className="w-full overflow-auto border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month/Day/Hour</TableHead>
                <TableHead className="text-right">Outdoor (°F)</TableHead>
                <TableHead className="text-right">Zone (°F)</TableHead>
                <TableHead className="text-right">Heating (BTU/hr)</TableHead>
                <TableHead className="text-right">Cooling (BTU/hr)</TableHead>
                <TableHead className="text-right">Elec (kWh)</TableHead>
                <TableHead className="text-right">Gas (therms)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {previewRows.map((h, idx) => (
                <TableRow key={idx} className={
                  metric === "cooling_load_btu" ? "hover:bg-red-50" :
                  metric === "heating_load_btu" ? "hover:bg-blue-50" :
                  "hover:bg-emerald-50"
                }>
                  <TableCell className="font-mono">{h.month}/{h.day} {String(Math.floor(h.hour_of_day || 0)).padStart(2,'0')}:00</TableCell>
                  <TableCell className="text-right">{h.outdoor_temp_f ?? "-"}</TableCell>
                  <TableCell className="text-right">{h.zone_temp_f ?? "-"}</TableCell>
                  <TableCell className="text-right">{h.heating_load_btu?.toLocaleString() ?? "-"}</TableCell>
                  <TableCell className="text-right">{h.cooling_load_btu?.toLocaleString() ?? "-"}</TableCell>
                  <TableCell className="text-right">{h.total_electricity_kwh?.toFixed(3) ?? "-"}</TableCell>
                  <TableCell className="text-right">{h.total_gas_therms?.toFixed(3) ?? "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}