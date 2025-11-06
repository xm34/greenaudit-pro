
import React, { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { EnergyAudit } from '@/entities/EnergyAudit';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { runAdvancedAnalysis } from '@/functions/runAdvancedAnalysis';
import {
  Building2,
  Calendar,
  TrendingUp,
  ArrowLeft,
  BarChart3,
  DollarSign,
  Zap,
  Leaf,
  Clock,
  Lightbulb,
  Thermometer,
  Settings,
  BrainCircuit,
  LineChart,
  Info, // Add Info icon
  Loader2 // Add Loader2 icon for loading state
} from 'lucide-react';
import { format } from 'date-fns';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ResponsiveContainer, BarChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend, Bar } from 'recharts';
import { Tooltip as UiTooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"; // Add Tooltip components
import LightingComparison from '../report/LightingComparison';
import HVACComparison from '../report/HVACComparison';
import ApplianceComparison from '../report/ApplianceComparison';
import CodeComplianceAnalyzer from './CodeComplianceAnalyzer';

const categoryIcons = {
  HVAC: <Thermometer className="w-4 h-4" />,
  Lighting: <Lightbulb className="w-4 h-4" />,
  Appliances: <Settings className="w-4 h-4" />,
  Other: <Zap className="w-4 h-4" />,
};

const priorityColors = {
  High: "bg-red-100 text-red-800",
  Medium: "bg-orange-100 text-orange-800",
  Low: "bg-yellow-100 text-yellow-800",
};

const formatCurrency = (value) => {
    if (typeof value !== 'number') return '$0';
    return value.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 });
};

const formatNumber = (value) => {
    if (typeof value !== 'number') return '0';
    return value.toLocaleString('en-US');
};

const formatPercent = (value) => {
    if (typeof value !== 'number') return '0.0%';
    return `${value.toFixed(1)}%`;
}

export default function AnalysisDashboard({ audit, onAuditUpdate }) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const handleRunAnalysis = useCallback(async () => {
    if (!audit || !audit.id) return;
    setIsAnalyzing(true);
    try {
      await runAdvancedAnalysis({
        audit_id: audit.id,
        interval_data_file_uri: audit.energy_data?.interval_data_file_uri || null
      });
      // Trigger a refresh of the audit data in the parent component
      if (onAuditUpdate) {
        onAuditUpdate();
      }
    } catch (error) {
      console.error("Advanced analysis failed:", error);
    } finally {
      setIsAnalyzing(false);
    }
  }, [audit, onAuditUpdate]);

  if (!audit) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <p>No audit data available for analysis.</p>
        </CardContent>
      </Card>
    );
  }

  // ALL CALCULATIONS from the old AnalysisReport page are now here
  const electricityRate = audit.energy_data?.electricity_cost_per_kwh || 0.12;
  const gasRate = audit.energy_data?.gas_cost_per_therm || 1.25;

  // Lighting Calculations
  const calculateLightingCost = (system) => {
    const watts = parseFloat(system.wattage_per_fixture) || 0;
    const quantity = parseInt(system.quantity) || 0;
    const hours = parseFloat(system.hours_per_day) || 8;
    const kwhPerYear = (watts * quantity * hours * 365) / 1000;
    return kwhPerYear * electricityRate;
  };

  const calculateLightingRecommendedCost = (system) => {
    if (system.lamp_type === 'led') {
      return calculateLightingCost(system);
    }
    const watts = (parseFloat(system.wattage_per_fixture) || 0) * 0.25;
    const quantity = parseInt(system.quantity) || 0;
    const hours = parseFloat(system.hours_per_day) || 8;
    const kwhPerYear = (watts * quantity * hours * 365) / 1000;
    return kwhPerYear * electricityRate;
  };

  const calculateLightingEnergySavings = (system) => {
    if (system.lamp_type === 'led') return 0;
    const currentWatts = (parseFloat(system.wattage_per_fixture) || 0) * (parseInt(system.quantity) || 0);
    const newWatts = currentWatts * 0.25;
    const hours = parseFloat(system.hours_per_day) || 8;
    const kwhSavings = ((currentWatts - newWatts) * hours * 365) / 1000;
    return kwhSavings;
  };

  // HVAC Calculations
  const elecCost = (audit.energy_data?.annual_electricity_kwh || 0) * electricityRate;
  const gasCost = (audit.energy_data?.annual_gas_therms || 0) * gasRate;
  const totalAnnualEnergyCost = elecCost + gasCost;
  const hvacEnergyCost = totalAnnualEnergyCost * 0.45;
  const recommendedHvacCost = hvacEnergyCost * 0.75;
  const hvacPotentialSavings = hvacEnergyCost - recommendedHvacCost;

  // Appliance Calculations
  const calculateApplianceCost = (appliance) => {
    const watts = parseFloat(appliance.power_rating_watts) || 0;
    const quantity = parseInt(appliance.quantity) || 0;
    const hours = parseFloat(appliance.hours_per_day) || 4;
    const kwhPerYear = (watts * quantity * hours * 365) / 1000;
    return kwhPerYear * electricityRate;
  };

  const calculateApplianceRecommendedCost = (appliance) => {
    if (appliance.energy_star_rated) {
      return calculateApplianceCost(appliance);
    }
    return calculateApplianceCost(appliance) * 0.80;
  };

  const lightingSystems = audit.lighting_systems || [];
  const totalLightingExistingCost = lightingSystems.reduce((sum, sys) => sum + calculateLightingCost(sys), 0);
  const totalLightingRecommendedCost = lightingSystems.reduce((sum, sys) => sum + calculateLightingRecommendedCost(sys), 0);
  const lightingPotentialSavings = totalLightingExistingCost - totalLightingRecommendedCost;

  const appliances = audit.appliances_equipment || [];
  const totalApplianceExistingCost = appliances.reduce((sum, app) => sum + calculateApplianceCost(app), 0);
  const totalApplianceRecommendedCost = appliances.reduce((sum, app) => sum + calculateApplianceRecommendedCost(app), 0);
  const appliancePotentialSavings = totalApplianceExistingCost - totalApplianceRecommendedCost;

  const totalSavings = lightingPotentialSavings + hvacPotentialSavings + appliancePotentialSavings;

  const lightingEnergySavingsKwh = lightingSystems.reduce((sum, sys) => sum + calculateLightingEnergySavings(sys), 0);
  const hvacElectricityCostSavings = (hvacPotentialSavings * 0.7);
  const hvacGasCostSavings = (hvacPotentialSavings * 0.3);
  const hvacElectricitySavingsKwh = electricityRate > 0 ? hvacElectricityCostSavings / electricityRate : 0;
  const hvacGasSavingsTherms = gasRate > 0 ? hvacGasCostSavings / gasRate : 0;
  const applianceEnergySavingsKwh = electricityRate > 0 ? appliancePotentialSavings / electricityRate : 0;
  const totalElectricitySavingsKwh = lightingEnergySavingsKwh + hvacElectricitySavingsKwh + applianceEnergySavingsKwh;
  const totalGasSavingsTherms = hvacGasSavingsTherms;
  const CO2_FACTOR_KWH_TONS = 0.0004;
  const CO2_FACTOR_THERM_TONS = 0.0053;
  const totalCO2Reduction = (totalElectricitySavingsKwh * CO2_FACTOR_KWH_TONS) + (totalGasSavingsTherms * CO2_FACTOR_THERM_TONS);
  const currentCO2Emissions = ((audit.energy_data?.annual_electricity_kwh || 0) * CO2_FACTOR_KWH_TONS) + ((audit.energy_data?.annual_gas_therms || 0) * CO2_FACTOR_THERM_TONS);

  const recommendations = audit.recommendations || [];
  const summaryStats = {
    totalSavings: recommendations.reduce((sum, rec) => sum + (rec.estimated_savings || 0), 0),
    totalCO2: recommendations.reduce((sum, rec) => sum + (rec.co2_reduction_tons || 0), 0),
    totalCost: recommendations.reduce((sum, rec) => sum + (rec.implementation_cost || 0), 0),
  };
  summaryStats.overallPayback = summaryStats.totalSavings > 0 ? summaryStats.totalCost / summaryStats.totalSavings : 0;

  return (
    <div className="space-y-8">
      <Card className="bg-white/90 backdrop-blur-sm shadow-lg">
          <CardHeader>
            <div className="flex justify-between items-center">
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-green-600" />
                  Executive Summary
                </CardTitle>
                <div className="flex flex-col items-end gap-2">
                    <Button
                      onClick={handleRunAnalysis}
                      disabled={isAnalyzing}
                      className="bg-blue-600 hover:bg-blue-700"
                    >
                      <BrainCircuit className={`w-4 h-4 mr-2 ${isAnalyzing ? 'animate-spin' : ''}`} />
                      {isAnalyzing ? 'Analyzing...' : 'Run Advanced Analysis'}
                    </Button>
                    {!audit.energy_data?.interval_data_file_uri && (
                      <p className="text-xs text-gray-500">
                        Upload interval data for complete analysis
                      </p>
                    )}
                </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600">Total Annual Savings</p>
                <p className="text-3xl font-bold text-green-700">{formatCurrency(totalSavings)}</p>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600">Savings per Sq Ft</p>
                <p className="text-3xl font-bold text-blue-700">{audit.floor_area ? formatCurrency(totalSavings / audit.floor_area) : 'N/A'}</p>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600">Annual CO₂ Reduction</p>
                <p className="text-3xl font-bold text-emerald-700">{totalCO2Reduction.toFixed(1)} tons</p>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600">CO₂ Emission Reduction</p>
                <p className="text-3xl font-bold text-purple-700">
                  {currentCO2Emissions > 0 ? `${Math.round((totalCO2Reduction / currentCO2Emissions) * 100)}%` : 'N/A'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

      {audit.advanced_analysis_results ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {audit.advanced_analysis_results.bin_analysis ? (
            <Card className="shadow-lg bg-white/90 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Thermometer className="w-5 h-5 text-blue-600" />
                  Bin Method Energy Analysis
                </CardTitle>
                <p className="text-gray-600 text-sm">More accurate HVAC consumption based on hourly temperature data.</p>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 text-center">
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <p className="font-semibold text-blue-800">Heating Energy</p>
                    <p className="text-xl font-bold text-blue-600">
                      {formatNumber(audit.advanced_analysis_results.bin_analysis?.heating_kwh)} kWh
                    </p>
                    <p className="text-xl font-bold text-blue-600">
                      {formatNumber(audit.advanced_analysis_results.bin_analysis?.heating_therms)} Therms
                    </p>
                  </div>
                  <div className="p-4 bg-red-50 rounded-lg">
                    <p className="font-semibold text-red-800">Cooling Energy</p>
                    <p className="text-xl font-bold text-red-600">
                      {formatNumber(audit.advanced_analysis_results.bin_analysis?.cooling_kwh)} kWh
                    </p>
                  </div>
                </div>
                <div className="text-center mt-4 text-sm text-gray-500 flex items-center justify-center gap-2">
                  <span>Building Balance Point: {audit.advanced_analysis_results.bin_analysis?.balance_point_f ? `${audit.advanced_analysis_results.bin_analysis.balance_point_f}°F` : 'N/A'}</span>
                  <TooltipProvider>
                    <UiTooltip>
                      <TooltipTrigger asChild>
                        <Info className="w-4 h-4 cursor-pointer text-gray-400 hover:text-gray-600" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs">
                        <p className="font-semibold mb-2">What is a Balance Point?</p>
                        <p>
                          It's the outdoor temperature where the building's internal heat gains (from lights, people, equipment) exactly match its heat loss.
                        </p>
                        <ul className="list-disc list-inside mt-2 space-y-1">
                          <li><span className="font-semibold">Below this temp:</span> Heating is required.</li>
                          <li><span className="font-semibold">Above this temp:</span> Cooling is required.</li>
                        </ul>
                      </TooltipContent>
                    </UiTooltip>
                  </TooltipProvider>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="flex items-center justify-center bg-gray-50/50 shadow-lg backdrop-blur-sm">
                <CardContent className="text-center p-6">
                  <Thermometer className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <h3 className="font-semibold text-gray-700">Bin Analysis Not Available</h3>
                  <p className="text-sm text-gray-500">Requires floor area and basic envelope data in the audit.</p>
                </CardContent>
            </Card>
          )}

          {audit.advanced_analysis_results.interval_analysis ? (
            <Card className="shadow-lg bg-white/90 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <LineChart className="w-5 h-5 text-purple-600" />
                  Load Profile Analysis
                </CardTitle>
                <p className="text-gray-600 text-sm">Analysis of 15-minute interval data to identify demand patterns.</p>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={audit.advanced_analysis_results.interval_analysis.load_profile_data}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="hour" label={{ value: 'Hour of Day', position: 'insideBottom', offset: -5 }} />
                    <YAxis label={{ value: 'kW', angle: -90, position: 'insideLeft' }} />
                    <Tooltip />
                    <Bar dataKey="average_kw" fill="#8b5cf6" name="Average Demand (kW)" />
                  </BarChart>
                </ResponsiveContainer>
                <div className="grid grid-cols-2 gap-4 mt-4 text-center">
                    <div className="p-2 bg-purple-50 rounded-lg">
                      <p className="text-sm font-semibold text-purple-800">Peak Demand</p>
                      <p className="text-lg font-bold text-purple-600">{formatNumber(audit.advanced_analysis_results.interval_analysis.peak_demand_kw)} kW</p>
                    </div>
                    <div className="p-2 bg-indigo-50 rounded-lg">
                      <p className="text-sm font-semibold text-indigo-800">Load Factor</p>
                      <p className="text-lg font-bold text-indigo-600">{audit.advanced_analysis_results.interval_analysis.load_factor_percent ? `${formatPercent(audit.advanced_analysis_results.interval_analysis.load_factor_percent)}` : 'N/A'}</p>
                    </div>
                </div>
              </CardContent>
            </Card>
          ) : (
             <Card className="flex items-center justify-center bg-gray-50/50 shadow-lg backdrop-blur-sm">
                <CardContent className="text-center p-6">
                  <LineChart className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <h3 className="font-semibold text-gray-700">No Interval Data</h3>
                  <p className="text-sm text-gray-500">Upload 15-min data in the audit to enable load profile analysis.</p>
                  {isAnalyzing && (
                      <p className="text-sm text-gray-500 mt-2">Analysis in progress...</p>
                  )}
                </CardContent>
             </Card>
          )}
        </div>
      ) : (isAnalyzing && (
        <Card>
            <CardContent className="p-6 text-center">
                <div className="flex items-center justify-center gap-3">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600"/>
                    <p className="text-lg font-medium text-gray-700">Running advanced analysis...</p>
                </div>
            </CardContent>
        </Card>
      ))}

      {/* NEW: Code Compliance Section */}
      {audit.code_compliance?.applicable_codes?.length > 0 && (
        <CodeComplianceAnalyzer audit={audit} onAuditUpdate={onAuditUpdate} />
      )}

      <div className="space-y-8">
        <LightingComparison audit={audit} />
        <HVACComparison audit={audit} />
        <ApplianceComparison audit={audit} />
      </div>

      <Card className="shadow-lg bg-white/90 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-orange-600" />
            Energy Conservation Measures (ECMs)
          </CardTitle>
          <p className="text-gray-600">Detailed implementation recommendations with financial analysis</p>
        </CardHeader>
        <CardContent>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <p className="text-sm text-blue-800">
              <strong>Note:</strong> The executive summary and comparison graphs above show potential savings derived from high-level system calculations.
              The ECM table below provides a more detailed breakdown based on our recommendation engine.
            </p>
          </div>

          {recommendations.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2 text-gray-600">
                    <DollarSign className="w-4 h-4" /> Total Annual Savings
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-green-600">{formatCurrency(summaryStats.totalSavings)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2 text-gray-600">
                    <Leaf className="w-4 h-4" /> CO₂ Reduction (Tons/yr)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-emerald-600">{formatNumber(summaryStats.totalCO2.toFixed(1))}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2 text-gray-600">
                    <TrendingUp className="w-4 h-4" /> Implementation Cost
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-orange-600">{formatCurrency(summaryStats.totalCost)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2 text-gray-600">
                    <Clock className="w-4 h-4" /> Portfolio Payback
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-blue-600">{summaryStats.overallPayback.toFixed(1)} yrs</p>
                </CardContent>
              </Card>
            </div>
          )}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Recommendation</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead className="text-right">Annual Savings</TableHead>
                <TableHead className="text-right">Cost</TableHead>
                <TableHead className="text-right">Payback (yrs)</TableHead>
                <TableHead className="text-right">NPV</TableHead>
                <TableHead className="text-right font-semibold text-blue-600">IRR</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recommendations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan="8" className="text-center h-24">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <Lightbulb className="w-8 h-8 text-gray-300" />
                      <p className="text-gray-500">No specific recommendations have been generated for this audit.</p>
                      <p className="text-sm text-gray-400">The analysis above shows potential savings from system upgrades.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                recommendations.map((rec, index) => (
                  <TableRow key={index}>
                    <TableCell className="font-medium">
                      <p className="font-semibold text-gray-800">{rec.title}</p>
                      <p className="text-sm text-gray-500">{rec.description}</p>
                      {rec.specificModel && (
                        <p className="text-xs text-blue-600 font-mono mt-1">
                          Model: {rec.specificModel}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="flex items-center gap-1">
                        {categoryIcons[rec.category]} {rec.category}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={`${priorityColors[rec.priority]}`}>
                        {rec.priority}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold text-green-600">
                      {formatCurrency(rec.estimated_savings)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(rec.implementation_cost)}
                    </TableCell>
                    <TableCell className="text-right">
                      {rec.simple_payback_years?.toFixed(1)}
                    </TableCell>
                     <TableCell className="text-right">
                      {formatCurrency(rec.npv)}
                    </TableCell>
                     <TableCell className="text-right font-semibold text-blue-600">
                      {formatPercent(rec.irr_percent)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
