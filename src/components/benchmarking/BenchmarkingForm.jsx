import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PROPERTY_TYPES, propertyType } from "@/lib/benchmarks";
import BenchmarkResult from "./BenchmarkResult";

export default function BenchmarkingForm({ data, updateData, auditData }) {
  const numberOrNull = (value) => {
    const n = parseFloat(value);
    return Number.isFinite(n) ? n : null;
  };
  const known = propertyType(data.building_archetype);

  return (
    <div className="space-y-6">
      <Card className="bg-white border border-slate-200">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-900">Compare with similar buildings</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="space-y-2">
            <Label className="text-slate-900 font-semibold" htmlFor="property-type">Property type</Label>
            <Select
              value={known ? data.building_archetype : ""}
              onValueChange={(value) => updateData({ ...data, building_archetype: value, peer_median_eui: propertyType(value).site, peer_75th_percentile_eui: null })}
            >
              <SelectTrigger id="property-type" className="bg-white border-slate-300 text-slate-900">
                <SelectValue placeholder="Choose the closest match" />
              </SelectTrigger>
              <SelectContent>
                {PROPERTY_TYPES.map((p) => <SelectItem key={p.name} value={p.name}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="text-xs text-slate-500">Figures are published by ENERGY STAR and the U.S. Energy Information Administration. There is none for factories.</p>
          </div>
          {!known && (
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold" htmlFor="own-eui">Or enter your own comparison figure (kBtu/ft² a year)</Label>
              <Input
                id="own-eui"
                type="number"
                step="0.1"
                value={data.peer_median_eui || ""}
                onChange={(e) => updateData({ ...data, peer_median_eui: numberOrNull(e.target.value) })}
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>
          )}
          <BenchmarkResult audit={{ ...auditData, benchmarking_data: data }} />
        </CardContent>
      </Card>

      <Card className="bg-white border border-slate-200">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-900">ENERGY STAR Portfolio Manager</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <p className="text-sm text-slate-600">If this building has a score in Portfolio Manager, copy it here. Only Portfolio Manager can calculate it.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold" htmlFor="es-score">ENERGY STAR score (1 to 100)</Label>
              <Input
                id="es-score"
                type="number"
                min="1"
                max="100"
                value={data.energy_star_score || ""}
                onChange={(e) => updateData({ ...data, energy_star_score: numberOrNull(e.target.value) })}
                className="bg-white border-slate-300 text-slate-900"
              />
              <p className="text-xs text-slate-500">75 or higher can qualify for certification</p>
            </div>
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold" htmlFor="pm-id">Property ID</Label>
              <Input
                id="pm-id"
                value={data.portfolio_manager_id || ""}
                onChange={(e) => updateData({ ...data, portfolio_manager_id: e.target.value })}
                placeholder="Optional"
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
