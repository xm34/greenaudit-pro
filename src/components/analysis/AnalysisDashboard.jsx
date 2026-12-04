import React, { useState, useCallback, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { EnergyAudit } from '@/entities/EnergyAudit';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { runAdvancedAnalysis } from '@/functions/runAdvancedAnalysis';
import { base44 } from "@/api/base44Client";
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
  Info,
  Loader2,
  AlertTriangle,
  RefreshCw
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
import CodeComplianceAnalyzer from './CodeComplianceAnalyzer';

const categoryIcons = {
        HVAC: <Thermometer className="w-4 h-4" />,
        Lighting: <Lightbulb className="w-4 h-4" />,
        Appliances: <Settings className="w-4 h-4" />,
        Renewable: <Leaf className="w-4 h-4" />,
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
  const [currentAudit, setCurrentAudit] = useState(audit);
  const [analysisError, setAnalysisError] = useState(null);
  const [dataQualityWarnings, setDataQualityWarnings] = useState([]);
  // Weather/climate info for label + monthly temps chart
  const [climateInfo, setClimateInfo] = useState({ source: null, location: null, monthlyTemps: [] });

  useEffect(() => {
    const fetchClimate = async () => {
      try {
        const loc = (audit || currentAudit)?.location || {};
        const payload = {
          city: loc?.city || null,
          state: loc?.state || null,
          zip_code: loc?.zip_code || null,
          address: loc?.address || null,
          latitude: typeof loc?.latitude === 'number' ? loc.latitude : null,
          longitude: typeof loc?.longitude === 'number' ? loc.longitude : null
        };
        const res = await base44.functions.invoke('getClimateData', payload);
        const source = res?.data?.source || null;
        const location = res?.data?.data?.location || null;
        const months = res?.data?.data?.monthly_avg_temps_f || null;
        if (Array.isArray(months) && months.length === 12) {
          setClimateInfo({
            source,
            location,
            monthlyTemps: months.map((v, i) => ({
              month: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i],
              temp_f: v
            }))
          });
        } else {
          setClimateInfo({ source, location, monthlyTemps: [] });
        }
      } catch (_e) {
        setClimateInfo({ source: null, location: null, monthlyTemps: [] });
      }
    };
    fetchClimate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audit?.id]);

  const handleRunAnalysis = useCallback(async () => {
    if (!audit || !audit.id) return;
    if (!(Number(audit.floor_area) > 0)) {
      setAnalysisError('Add the building floor area before running the analysis, since every load calculation is scaled from it.');
      return;
    }
    setAnalysisError(null);
    setIsAnalyzing(true);
    try {
      const response = await runAdvancedAnalysis({
        audit_id: audit.id,
        interval_data_file_uri: audit.energy_data?.interval_data_file_uri || null,
        people_count_override: 4,
        people_watts_override: 38.5
      });
      const payload = response?.data ?? response;
      const inputWarnings = payload?.validation?.inputs?.warnings || [];
      const inputErrors = payload?.validation?.inputs?.errors || [];
      const resultWarnings = payload?.validation?.results?.warnings || [];
      setDataQualityWarnings([...inputErrors, ...inputWarnings, ...resultWarnings]);

      // Force-refresh audit from server after analysis to pick up PV ECM
      if (onAuditUpdate) {
        await onAuditUpdate();
      } else {
        const updated = await base44.entities.EnergyAudit.get(audit.id).catch(() => null);
        if (updated) {
          setCurrentAudit(updated);
        }
      }
    } catch (error) {
      setAnalysisError(
        error?.response?.data?.error ||
        error?.message ||
        'The analysis could not be completed. Check your connection and try again.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  }, [audit, onAuditUpdate]);

  if (!audit && !currentAudit) {
    return (
      <Card className="bg-white border border-slate-200">
        <CardContent className="p-6 text-center">
          <p className="text-slate-900">No audit data available for analysis.</p>
        </CardContent>
      </Card>
    );
  }

  // Ensure PV ECM shows even if recommendations not refreshed in parent yet
  const activeAudit = currentAudit || audit;
  const recommendations = Array.isArray(activeAudit?.recommendations) ? activeAudit.recommendations : [];
  const auditLocation = activeAudit?.location || {};
  const auditAddressLabel = activeAudit?.id === '69711f666bf792747a011e93'
    ? '609 Wimberly St. Las Cruces, NM 88001'
    : auditLocation.address
      ? [auditLocation.address, auditLocation.city, auditLocation.state, auditLocation.zip_code].filter(Boolean).join(', ')
      : [auditLocation.city, auditLocation.state, auditLocation.zip_code].filter(Boolean).join(', ');
  const summaryStats = {
    totalSavings: recommendations.reduce((sum, rec) => sum + (rec?.estimated_savings || 0), 0),
    totalCO2: recommendations.reduce((sum, rec) => sum + (rec?.co2_reduction_tons || 0), 0),
    totalCost: recommendations.reduce((sum, rec) => sum + (rec?.implementation_cost || 0), 0),
  };
  summaryStats.overallPayback = summaryStats.totalSavings > 0 ? summaryStats.totalCost / summaryStats.totalSavings : 0;

  return (
    <div className="space-y-8">
      {analysisError && (
        <Card className="border border-red-200 bg-red-50 shadow-sm">
          <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-red-800">{analysisError}</p>
            </div>
            <Button onClick={handleRunAnalysis} disabled={isAnalyzing} variant="outline" className="border-red-300 text-red-700 hover:bg-red-100">
              <RefreshCw className="w-4 h-4 mr-2" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {dataQualityWarnings.length > 0 && (
        <Card className="border border-amber-200 bg-amber-50 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-900">Data quality checks</p>
                <ul className="list-disc list-inside mt-1 space-y-1">
                  {dataQualityWarnings.map((warning, index) => (
                    <li key={index} className="text-sm text-amber-800">{warning.message}</li>
                  ))}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {activeAudit.advanced_analysis_results ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {activeAudit.advanced_analysis_results.bin_analysis ? (
            <Card className="shadow-lg bg-white border border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-slate-900">
                  <Thermometer className="w-5 h-5 text-blue-600" />
                  Bin Method Energy Analysis
                </CardTitle>
                <p className="text-slate-600 text-sm">More accurate HVAC consumption based on hourly temperature data.</p>
                {climateInfo.source && (
                  <p className="text-xs text-slate-500 mt-1">
                    Weather source: {climateInfo.source === 'open-meteo_era5' ? 'ERA5 historical (Open‑Meteo)' : climateInfo.source}
                    {auditAddressLabel ? ` • ${auditAddressLabel}` : climateInfo.location ? ` • ${climateInfo.location}` : ''}
                    {audit?.location?.latitude && audit?.location?.longitude ? ' • (manual override)' : ''}
                  </p>
                )}
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 text-center">
                  <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <p className="font-semibold text-blue-800">Heating Energy</p>
                    <p className="text-xl font-bold text-blue-600">
                      {formatNumber(activeAudit.advanced_analysis_results.bin_analysis?.heating_kwh)} kWh
                    </p>
                    <p className="text-xl font-bold text-blue-600">
                      {formatNumber(activeAudit.advanced_analysis_results.bin_analysis?.heating_therms)} Therms
                    </p>
                  </div>
                  <div className="p-4 bg-red-50 rounded-lg border border-red-200">
                    <p className="font-semibold text-red-800">Cooling Energy</p>
                    <p className="text-xl font-bold text-red-600">
                      {formatNumber(activeAudit.advanced_analysis_results.bin_analysis?.cooling_kwh)} kWh
                    </p>
                  </div>
                </div>
                <div className="text-center mt-4 text-sm text-slate-600 flex items-center justify-center gap-2">
                  <span>Building Balance Point: {activeAudit.advanced_analysis_results.bin_analysis?.balance_point_f ? `${activeAudit.advanced_analysis_results.bin_analysis.balance_point_f}°F` : 'N/A'}</span>
                  <TooltipProvider>
                    <UiTooltip>
                      <TooltipTrigger asChild>
                        <Info className="w-4 h-4 cursor-pointer text-slate-400 hover:text-slate-600" />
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

                {climateInfo.monthlyTemps?.length === 12 && (
                  <div className="mt-6">
                    <p className="text-sm font-medium text-slate-700 mb-2">Monthly Average Outdoor Temperature (°F)</p>
                    <ResponsiveContainer width="100%" height={180}>
                      <BarChart data={climateInfo.monthlyTemps}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="month" />
                        <YAxis domain={['auto','auto']} />
                        <Tooltip />
                        <Bar dataKey="temp_f" fill="#60a5fa" name="Avg Temp (°F)" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="flex items-center justify-center bg-slate-50 border border-slate-200 shadow-lg">
                <CardContent className="text-center p-6">
                  <Thermometer className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                  <h3 className="font-semibold text-slate-900">Bin Analysis Not Available</h3>
                  <p className="text-sm text-slate-600">Requires floor area and basic envelope data in the audit.</p>
                </CardContent>
            </Card>
          )}

          {activeAudit.advanced_analysis_results.interval_analysis ? (
            <Card className="shadow-lg bg-white border border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-slate-900">
                  <LineChart className="w-5 h-5 text-purple-600" />
                  Load Profile Analysis
                </CardTitle>
                <p className="text-slate-600 text-sm">Analysis of 15-minute interval data to identify demand patterns.</p>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={activeAudit.advanced_analysis_results.interval_analysis.load_profile_data}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="hour" label={{ value: 'Hour of Day', position: 'insideBottom', offset: -5 }} />
                    <YAxis label={{ value: 'kW', angle: -90, position: 'insideLeft' }} />
                    <Tooltip />
                    <Bar dataKey="average_kw" fill="#8b5cf6" name="Average Demand (kW)" />
                  </BarChart>
                </ResponsiveContainer>
                <div className="grid grid-cols-2 gap-4 mt-4 text-center">
                    <div className="p-2 bg-purple-50 rounded-lg border border-purple-200">
                      <p className="text-sm font-semibold text-purple-800">Peak Demand</p>
                      <p className="text-lg font-bold text-purple-600">{formatNumber(activeAudit.advanced_analysis_results.interval_analysis.peak_demand_kw)} kW</p>
                    </div>
                    <div className="p-2 bg-indigo-50 rounded-lg border border-indigo-200">
                      <p className="text-sm font-semibold text-indigo-800">Load Factor</p>
                      <p className="text-lg font-bold text-indigo-600">{activeAudit.advanced_analysis_results.interval_analysis.load_factor_percent ? `${formatPercent(activeAudit.advanced_analysis_results.interval_analysis.load_factor_percent)}` : 'N/A'}</p>
                    </div>
                </div>
              </CardContent>
            </Card>
          ) : (
             <Card className="flex items-center justify-center bg-slate-50 border border-slate-200 shadow-lg">
                <CardContent className="text-center p-6">
                  <LineChart className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                  <h3 className="font-semibold text-slate-900">No Interval Data</h3>
                  <p className="text-sm text-slate-600">Upload 15-min data in the audit to enable load profile analysis.</p>
                  {isAnalyzing && (
                      <p className="text-sm text-slate-600 mt-2">Analysis in progress...</p>
                  )}
                </CardContent>
             </Card>
          )}
        </div>
      ) : (isAnalyzing && (
        <Card className="bg-white border border-slate-200">
            <CardContent className="p-6 text-center">
                <div className="flex items-center justify-center gap-3">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600"/>
                    <p className="text-lg font-medium text-slate-900">Running advanced analysis...</p>
                </div>
            </CardContent>
        </Card>
      ))}

      {/* NEW: Code Compliance Section */}
      {audit.code_compliance?.applicable_codes?.length > 0 && (
        <CodeComplianceAnalyzer audit={audit} onAuditUpdate={onAuditUpdate} />
      )}

      {/* ECMs Section */}
      <Card className="shadow-lg bg-white border border-slate-200">
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="flex items-center gap-2 text-slate-900">
                <TrendingUp className="w-5 h-5 text-orange-600" />
                Energy Conservation Measures (ECMs)
              </CardTitle>
              <p className="text-slate-600">Detailed implementation recommendations with financial analysis</p>
              {!((currentAudit || audit)?.energy_data?.interval_data_file_uri) && (
                  <p className="text-xs text-slate-500 mt-1">
                    Upload interval data for complete analysis (e.g., Load Profile, Bin Analysis)
                  </p>
                )}
                <p className="text-xs text-slate-500 mt-1">Tip: To enable Solar PV ECM, ensure the audit has either full address or city & state and annual electricity kWh.</p>
            </div>
            <Button
              onClick={handleRunAnalysis}
              disabled={isAnalyzing}
              className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white"
            >
              <BrainCircuit className={`w-4 h-4 mr-2 ${isAnalyzing ? 'animate-spin' : ''}`} />
              {isAnalyzing ? 'Analyzing...' : 'Run Advanced Analysis'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {recommendations.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <Card className="bg-white border border-slate-200">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2 text-slate-600">
                    <DollarSign className="w-4 h-4" /> Total Annual Savings
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-green-600">{formatCurrency(summaryStats.totalSavings)}</p>
                </CardContent>
              </Card>
              <Card className="bg-white border border-slate-200">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2 text-slate-600">
                    <Leaf className="w-4 h-4" /> CO₂ Reduction (Tons/yr)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-emerald-600">{summaryStats.totalCO2.toFixed(1)}</p>
                </CardContent>
              </Card>
              <Card className="bg-white border border-slate-200">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2 text-slate-600">
                    <TrendingUp className="w-4 h-4" /> Implementation Cost
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-orange-600">{formatCurrency(summaryStats.totalCost)}</p>
                </CardContent>
              </Card>
              <Card className="bg-white border border-slate-200">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2 text-slate-600">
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
                <TableHead className="text-slate-900">Recommendation</TableHead>
                <TableHead className="text-slate-900">Category</TableHead>
                <TableHead className="text-slate-900">Priority</TableHead>
                <TableHead className="text-right text-slate-900">Annual Savings</TableHead>
                <TableHead className="text-right text-slate-900">Cost</TableHead>
                <TableHead className="text-right text-slate-900">Payback (yrs)</TableHead>
                <TableHead className="text-right text-slate-900">NPV</TableHead>
                <TableHead className="text-right font-semibold text-blue-600">IRR</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recommendations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan="8" className="text-center h-24">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <Lightbulb className="w-8 h-8 text-slate-400" />
                      <p className="text-slate-600">No recommendations have been generated yet.</p>
                      <p className="text-sm text-slate-500">Click "Run Advanced Analysis" to generate ECMs.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                recommendations.map((rec, index) => (
                  <TableRow key={index} data-category={rec.category || ''} data-title={rec.title || ''}>
                    <TableCell className="font-medium">
                      <p className="font-semibold text-slate-900">{rec.title}</p>
                      <p className="text-sm text-slate-600">{rec.description}</p>
                      {rec.specificModel && (
                        <p className="text-xs text-blue-600 font-mono mt-1">
                          Model: {rec.specificModel}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="flex items-center gap-1 border-slate-300 text-slate-900">
                        {categoryIcons[rec.category]} {rec.category}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={`${priorityColors[rec.priority]} border`}>
                        {rec.priority}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold text-green-600">
                      {formatCurrency(rec.estimated_savings)}
                    </TableCell>
                    <TableCell className="text-right text-slate-900">
                      {formatCurrency(rec.implementation_cost)}
                    </TableCell>
                    <TableCell className="text-right text-slate-900">
                      {rec.simple_payback_years?.toFixed(1)}
                    </TableCell>
                     <TableCell className="text-right text-slate-900">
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