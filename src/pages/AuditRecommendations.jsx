import React, { useState, useEffect } from "react";
import { EnergyAudit } from "@/api/entities";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { runSimulation } from "@/components/analysis/EnergySimulationEngine";
import AdvancedECMEngine from "@/components/analysis/AdvancedECMEngine";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  DollarSign,
  Zap,
  Leaf, // Changed from CO2
  Clock,
  TrendingUp,
  BarChart,
  Lightbulb,
  Thermometer,
  Settings
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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
    if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
    return `${value.toFixed(1)}%`;
}

const formatYears = (value) => {
    const n = typeof value === 'number' ? value : parseFloat(value);
    if (value === null || value === undefined || !Number.isFinite(n)) return '—';
    return n.toFixed(1);
}

export default function AuditRecommendations() {
  const navigate = useNavigate();
  const [audit, setAudit] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [simLoading, setSimLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [simResults, setSimResults] = useState(null);
  const [suggested, setSuggested] = useState([]);
  const [suggestError, setSuggestError] = useState(null);
  const [addState, setAddState] = useState(null); // null | 'saving' | 'added' | error message

  useEffect(() => {
    loadAudit();
  }, []);

  const loadAudit = async () => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const auditId = urlParams.get('id');
      const audits = await EnergyAudit.list();
      const foundAudit = audits.find(a => a.id === auditId);
      setAudit(foundAudit);
    } catch (error) {
      console.error("Error loading audit:", error);
    }
    setIsLoading(false);
  };

  const recommendations = audit?.recommendations || [];

  const generateSuggestions = async () => {
    if (!audit) return;
    setSimLoading(true);
    setAiLoading(true);
    setSuggestError(null);
    try {
      const sim = await runSimulation(audit, null); // synthetic weather default
      setSimResults(sim);
      const engine = new AdvancedECMEngine();
      await engine.loadECMDatabase();
      const recs = await engine.generateFromSimulation(audit, sim);
      setSuggested(recs);
      setAddState(null);
      setSuggestError(engine.lastAIError
        ? `AI suggestions were unavailable: ${String(engine.lastAIError).replace(/\.$/, '')}. Showing engineering estimates only.`
        : null);
    } catch (e) {
      console.error('Suggestion generation failed', e);
      setSuggestError(e?.message || 'Suggestion generation failed.');
    } finally {
      setSimLoading(false);
      setAiLoading(false);
    }
  };

  const addSuggestedToAudit = async () => {
    if (!audit || suggested.length === 0) return;
    setAddState('saving');
    try {
      // Skip suggestions whose title is already on the audit, so repeated clicks don't duplicate them
      const existing = audit.recommendations || [];
      const titles = new Set(existing.map(r => (r.title || '').trim().toLowerCase()));
      const fresh = suggested.filter(r => !titles.has((r.title || '').trim().toLowerCase()));
      const merged = [...existing, ...fresh];
      await base44.entities.EnergyAudit.update(audit.id, { recommendations: merged });
      setAudit({ ...audit, recommendations: merged });
      setAddState('added');
    } catch (e) {
      console.error('Failed to save recommendations', e);
      setAddState(e?.message || 'Could not save the recommendations.');
    }
  };

  const summaryStats = {
    totalSavings: recommendations.reduce((sum, rec) => sum + (rec.estimated_savings || 0), 0),
    totalCO2: recommendations.reduce((sum, rec) => sum + (rec.co2_reduction_tons || 0), 0),
    totalCost: recommendations.reduce((sum, rec) => sum + (rec.implementation_cost || 0), 0),
  };

  summaryStats.overallPayback = summaryStats.totalSavings > 0 ? summaryStats.totalCost / summaryStats.totalSavings : null;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-green-50 p-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <Skeleton className="h-8 w-1/3" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-green-50 p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="icon"
              onClick={() => navigate(createPageUrl(`AuditDetails?id=${audit?.id}`))}
              className="hover:bg-green-50"
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Energy Conservation Measures</h1>
              <p className="text-gray-600 text-lg">{audit?.project_name}</p>
            </div>
          </div>
        </div>

        {/* AI Suggestions */}
        <Card className="shadow-lg bg-white/90 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>AI-Powered ECM Suggestions</CardTitle>
            <CardDescription>
              Analyze this audit using an in-browser simulation and AI to propose targeted ECMs with savings and payback.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-3">
              <Button onClick={generateSuggestions} disabled={aiLoading || simLoading} className="bg-emerald-600 hover:bg-emerald-700">
                {(aiLoading || simLoading) ? 'Analyzing…' : 'Generate AI ECM Suggestions'}
              </Button>
              <Button variant="outline" onClick={addSuggestedToAudit} disabled={suggested.length === 0 || addState === 'saving' || addState === 'added'}>
                {addState === 'added' ? 'Added to Audit' : addState === 'saving' ? 'Saving…' : 'Add to Audit'}
              </Button>
            </div>
            {suggestError && (
              <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-3">{suggestError}</p>
            )}
            {addState && !['saving', 'added'].includes(addState) && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md p-3">{addState}</p>
            )}
            {suggested.length > 0 && (
              <div className="border rounded-lg overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Recommendation</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Annual Savings</TableHead>
                      <TableHead className="text-right">Cost</TableHead>
                      <TableHead className="text-right">Payback (yrs)</TableHead>
                      <TableHead className="text-right">NPV</TableHead>
                      <TableHead className="text-right">IRR</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {suggested.map((rec, i) => (
                      <TableRow key={i}>
                        <TableCell>
                          <p className="font-semibold text-gray-800">{rec.title}</p>
                          <p className="text-sm text-gray-500">{rec.description}</p>
                        </TableCell>
                        <TableCell><Badge variant="outline">{rec.category}</Badge></TableCell>
                        <TableCell className="text-right text-green-600 font-semibold">{formatCurrency(rec.estimated_savings)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(rec.implementation_cost)}</TableCell>
                        <TableCell className="text-right">{formatYears(rec.simple_payback_years)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(rec.npv)}</TableCell>
                        <TableCell className="text-right">{formatPercent(rec.irr_percent)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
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
              <p className="text-3xl font-bold text-emerald-600">{formatNumber(summaryStats.totalCO2)}</p>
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
              <p className="text-3xl font-bold text-blue-600">{summaryStats.overallPayback === null ? "—" : `${summaryStats.overallPayback.toFixed(1)} yrs`}</p>
            </CardContent>
          </Card>
        </div>

        {/* Recommendations Table */}
        <Card className="shadow-lg bg-white/90 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Recommended Measures</CardTitle>
            <CardDescription>
              Detailed list of recommended energy conservation measures with financial analysis.
            </CardDescription>
          </CardHeader>
          <CardContent>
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
                  <TableHead className="text-right">IRR</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recommendations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan="8" className="text-center h-24">
                      No recommendations have been generated for this audit.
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
                        {formatYears(rec.simple_payback_years)}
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
    </div>
  );
}