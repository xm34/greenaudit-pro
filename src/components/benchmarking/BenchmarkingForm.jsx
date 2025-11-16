import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Sparkles, Calculator, Award, Loader2 } from "lucide-react";
import { calculateBenchmarks } from "@/functions/calculateBenchmarks";

const buildingArchetypes = [
  "Office - Small", "Office - Medium", "Office - Large",
  "Retail - Standalone", "Retail - Strip Mall", "Retail - Enclosed Mall",
  "Warehouse - Unrefrigerated", "Warehouse - Refrigerated",
  "School - Primary", "School - Secondary",
  "Hospital - General", "Hospital - Outpatient",
  "Hotel - Small", "Hotel - Large",
  "Restaurant - Full Service", "Restaurant - Quick Service",
  "Apartment - Mid-Rise", "Apartment - High-Rise"
];

export default function BenchmarkingForm({ data, updateData, auditData }) {
  const [isCalculating, setIsCalculating] = useState(false);
  const [calculationMessage, setCalculationMessage] = useState("");

  const handleAutoCalculate = async () => {
    setIsCalculating(true);
    setCalculationMessage("");
    
    try {
      const response = await calculateBenchmarks({
        building_type: auditData.building_type,
        floor_area: auditData.floor_area,
        annual_kwh: auditData.energy_data?.annual_electricity_kwh,
        annual_therms: auditData.energy_data?.annual_gas_therms,
        climate_zone: auditData.location?.climate_zone
      });

      if (response.data.benchmarks) {
        updateData(response.data.benchmarks);
        setCalculationMessage("Benchmarks calculated successfully!");
      }
    } catch (error) {
      console.error("Error calculating benchmarks:", error);
      setCalculationMessage("Error calculating benchmarks. Please enter manually.");
    } finally {
      setIsCalculating(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-slate-900">
            <Sparkles className="w-5 h-5 text-blue-600" />
            Auto-Calculate Benchmarks
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-slate-700 mb-4">
            Use AI to automatically calculate benchmarks based on your building data and industry standards.
          </p>
          <Button
            onClick={handleAutoCalculate}
            disabled={isCalculating}
            className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white"
          >
            {isCalculating ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Calculating...
              </>
            ) : (
              <>
                <Calculator className="w-4 h-4 mr-2" />
                Calculate Benchmarks with AI
              </>
            )}
          </Button>
          {calculationMessage && (
            <Alert className="mt-4 bg-green-50 border-green-200">
              <AlertDescription className="text-green-800">{calculationMessage}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card className="bg-white border border-slate-200">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-900">ENERGY STAR Portfolio Manager</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">ENERGY STAR Score (1-100)</Label>
              <Input
                type="number"
                value={data.energy_star_score || ""}
                onChange={(e) => updateData({ ...data, energy_star_score: parseInt(e.target.value) || 0 })}
                placeholder="75"
                className="bg-white border-slate-300 text-slate-900"
              />
              <p className="text-xs text-slate-500">75+ qualifies for ENERGY STAR certification</p>
            </div>

            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Portfolio Manager Property ID</Label>
              <Input
                value={data.portfolio_manager_id || ""}
                onChange={(e) => updateData({ ...data, portfolio_manager_id: e.target.value })}
                placeholder="Optional"
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-white border border-slate-200">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-900">Energy Use Intensity (EUI)</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Site EUI (kBtu/sqft/year)</Label>
              <Input
                type="number"
                step="0.1"
                value={data.site_eui || ""}
                onChange={(e) => updateData({ ...data, site_eui: parseFloat(e.target.value) || 0 })}
                placeholder="e.g., 85.5"
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Source EUI (kBtu/sqft/year)</Label>
              <Input
                type="number"
                step="0.1"
                value={data.source_eui || ""}
                onChange={(e) => updateData({ ...data, source_eui: parseFloat(e.target.value) || 0 })}
                placeholder="e.g., 145.2"
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-white border border-slate-200">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-900">Peer Comparison</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="space-y-2">
            <Label className="text-slate-900 font-semibold">Building Archetype</Label>
            <Select
              value={data.building_archetype || ""}
              onValueChange={(value) => updateData({ ...data, building_archetype: value })}
            >
              <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                <SelectValue placeholder="Select archetype..." />
              </SelectTrigger>
              <SelectContent>
                {buildingArchetypes.map(arch => (
                  <SelectItem key={arch} value={arch}>{arch}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Peer Median EUI (kBtu/sqft/yr)</Label>
              <Input
                type="number"
                step="0.1"
                value={data.peer_median_eui || ""}
                onChange={(e) => updateData({ ...data, peer_median_eui: parseFloat(e.target.value) || 0 })}
                placeholder="e.g., 95.0"
                className="bg-white border-slate-300 text-slate-900"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Top 25% EUI (kBtu/sqft/yr)</Label>
              <Input
                type="number"
                step="0.1"
                value={data.peer_75th_percentile_eui || ""}
                onChange={(e) => updateData({ ...data, peer_75th_percentile_eui: parseFloat(e.target.value) || 0 })}
                placeholder="e.g., 65.0"
                className="bg-white border-slate-300 text-slate-900"
              />
              <p className="text-xs text-slate-500">Lower is better for top performers</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}