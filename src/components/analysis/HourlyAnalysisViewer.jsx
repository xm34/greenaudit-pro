
import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, BarChart3, Table as TableIcon } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";

export default function HourlyAnalysisViewer({ hourlyAnalysis }) {
  // Hooks must be called unconditionally at the top
  const [metric, setMetric] = React.useState("cooling_load_btu_hr");
  const [visibleRows, setVisibleRows] = React.useState(200);

  // Normalize hours array even if prop is missing
  const hours = React.useMemo(() => (hourlyAnalysis?.hours ?? []), [hourlyAnalysis]);

  // Build daily averaged series for chart (365 points) to keep it fast
  const dailySeries = React.useMemo(() => {
    if (!hours || hours.length === 0) return []; // Early exit if no hours
    const days = [];
    let dayIdx = -1;
    let acc = { count: 0, cool: 0, heat: 0, temp: 0 };
    let currentDay = null;

    const pushDay = () => {
      if (acc.count > 0) {
        days.push({
          day: dayIdx + 1,
          avg_cooling: Math.round(acc.cool / acc.count),
          avg_heating: Math.round(acc.heat / acc.count),
          avg_temp_f: Math.round((acc.temp / acc.count) * 10) / 10,
        });
      }
      acc = { count: 0, cool: 0, heat: 0, temp: 0 };
    };

    hours.forEach((h, i) => {
      const d = h.timestamp ? h.timestamp.split("T")[0] : `day_${Math.floor(i / 24) + 1}`;
      if (d !== currentDay) {
        // new day
        if (currentDay !== null) {
          pushDay();
        }
        currentDay = d;
        dayIdx += 1;
      }
      acc.count += 1;
      acc.cool += h.cooling_load_btu_hr || 0;
      acc.heat += h.heating_load_btu_hr || 0;
      acc.temp += h.dry_bulb_f || 0;
    });
    // last day
    pushDay();
    return days;
  }, [hours]); // Dependency on the memoized hours array

  const chartData = React.useMemo(() => (
    dailySeries.map((d) => ({
      name: `Day ${d.day}`,
      Cooling: d.avg_cooling,
      Heating: d.avg_heating,
      "Dry-bulb (F)": d.avg_temp_f,
    }))
  ), [dailySeries]);

  // If no data, return after hooks are declared
  if (!hours || hours.length === 0) return null;

  const downloadCSV = () => {
    const header = ["timestamp", "dry_bulb_f", "heating_load_btu_hr", "cooling_load_btu_hr"];
    const rows = hours.map((h) => [
      h.timestamp,
      h.dry_bulb_f ?? "",
      h.heating_load_btu_hr ?? "",
      h.cooling_load_btu_hr ?? "",
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hourly_analysis_${hourlyAnalysis?.year || "year"}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();
  };

  const downloadJSON = () => {
    const blob = new Blob([JSON.stringify(hourlyAnalysis, null, 2)], { type: "application/json" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hourly_analysis_${hourlyAnalysis?.year || "year"}.json`;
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
          8760-Hour Analysis ({hourlyAnalysis.year})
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
        {/* Chart */}
        <div className="w-full h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={false} />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="Cooling" stroke="#ef4444" dot={false} />
              <Line type="monotone" dataKey="Heating" stroke="#3b82f6" dot={false} />
              <Line type="monotone" dataKey="Dry-bulb (F)" stroke="#10b981" dot={false} yAxisId={0} />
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
                <SelectItem value="cooling_load_btu_hr">Cooling Load (BTU/hr)</SelectItem>
                <SelectItem value="heating_load_btu_hr">Heating Load (BTU/hr)</SelectItem>
                <SelectItem value="dry_bulb_f">Dry-bulb Temp (F)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Table preview */}
        <div className="w-full overflow-auto border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead className="text-right">Dry-bulb (F)</TableHead>
                <TableHead className="text-right">Heating Load (BTU/hr)</TableHead>
                <TableHead className="text-right">Cooling Load (BTU/hr)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {previewRows.map((h, idx) => (
                <TableRow key={idx} className={
                  metric === "cooling_load_btu_hr" ? "hover:bg-red-50" :
                  metric === "heating_load_btu_hr" ? "hover:bg-blue-50" :
                  "hover:bg-emerald-50"
                }>
                  <TableCell className="font-mono">{h.timestamp}</TableCell>
                  <TableCell className="text-right">{h.dry_bulb_f ?? "-"}</TableCell>
                  <TableCell className="text-right">{h.heating_load_btu_hr?.toLocaleString() ?? "-"}</TableCell>
                  <TableCell className="text-right">{h.cooling_load_btu_hr?.toLocaleString() ?? "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
