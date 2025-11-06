
import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Brain, 
  TrendingUp, 
  Zap, 
  DollarSign, 
  Lightbulb,
  Thermometer,
  Settings,
  AlertTriangle,
  CheckCircle,
  Star
} from "lucide-react";
import { InvokeLLM } from "@/integrations/Core";

export default function SmartRecommendationEngine({ auditData, onRecommendationsGenerated }) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiRecommendations, setAiRecommendations] = useState([]);
  const [analysisInsights, setAnalysisInsights] = useState(null);
  const [confidenceScore, setConfidenceScore] = useState(0);

  const performIntelligentAnalysis = async (auditData) => {
    const analysisPrompt = `
    You are an expert energy engineer with 20+ years of experience in commercial building energy audits. 
    Analyze this comprehensive building energy audit data and provide intelligent, prioritized recommendations.

    AUDIT DATA SUMMARY:
    Building: ${auditData.building_name || 'Unknown'} (${auditData.building_type || 'Unknown'})
    Location: ${auditData.location?.city || 'Unknown'}, ${auditData.location?.state || 'Unknown'}
    Floor Area: ${auditData.floor_area || 'Unknown'} sq ft
    Year Built: ${auditData.year_built || 'Unknown'}
    Annual Electricity: ${auditData.energy_data?.annual_electricity_kwh || 'Unknown'} kWh
    Annual Gas: ${auditData.energy_data?.annual_gas_therms || 'Unknown'} therms
    Electricity Cost: $${auditData.energy_data?.electricity_cost_per_kwh || 'Unknown'}/kWh
    Gas Cost: $${auditData.energy_data?.gas_cost_per_therm || 'Unknown'}/therm

    HVAC SYSTEMS: ${JSON.stringify(auditData.hvac_systems || [])}
    LIGHTING SYSTEMS: ${JSON.stringify(auditData.lighting_systems || [])}
    BUILDING ENVELOPE: ${JSON.stringify(auditData.building_envelope || {})}
    APPLIANCES/EQUIPMENT: ${JSON.stringify(auditData.appliances_equipment || [])}

    Based on this data, provide:

    1. BUILDING PERFORMANCE INSIGHTS:
    - Energy Use Intensity (EUI) analysis vs benchmarks
    - Load profile assessment  
    - Equipment age and condition evaluation
    - Building envelope performance
    - Operational inefficiencies

    2. PRIORITIZED RECOMMENDATIONS:
    For each recommendation provide:
    - Category (HVAC, Lighting, Envelope, Controls, etc.)
    - Specific measure name
    - Detailed technical description
    - Why this is recommended for THIS specific building
    - Estimated annual energy savings (kWh and therms)
    - Estimated cost savings per year
    - Implementation cost estimate
    - Simple payback period
    - Priority level (High/Medium/Low) with justification
    - Implementation complexity (Low/Medium/High)
    - Specific equipment or product recommendations when applicable

    3. ANALYSIS INSIGHTS:
    - Key findings about building performance
    - Benchmarking vs similar buildings
    - Seasonal patterns or anomalies identified
    - Risk factors or maintenance issues
    - Opportunities beyond traditional ECMs

    Consider:
    - Building age, type, and location climate
    - Current equipment efficiency and condition
    - Energy costs and rate structures
    - Realistic implementation constraints
    - Synergies between different measures
    - Latest technology and rebate opportunities

    Be specific, practical, and focus on the highest-impact measures first.
    `;

    const responseSchema = {
      type: "object",
      properties: {
        confidence_score: { type: "number" },
        building_performance: {
          type: "object",
          properties: {
            eui_kbtu_sqft: { type: "number" },
            benchmark_comparison: { type: "string" },
            performance_rating: { type: "string" },
            key_issues: { type: "array", items: { type: "string" } }
          }
        },
        recommendations: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              category: { type: "string" },
              title: { type: "string" },
              description: { type: "string" },
              technical_details: { type: "string" },
              why_recommended: { type: "string" },
              annual_energy_savings_kwh: { type: "number" },
              annual_energy_savings_therms: { type: "number" },
              annual_cost_savings: { type: "number" },
              implementation_cost: { type: "number" },
              simple_payback_years: { type: "number" },
              priority: { type: "string" },
              complexity: { type: "string" },
              co2_reduction_tons: { type: "number" },
              specific_products: { type: "array", items: { type: "string" } },
              rebates_incentives: { type: "string" },
              maintenance_impact: { type: "string" }
            }
          }
        },
        insights: {
          type: "object", 
          properties: {
            key_findings: { type: "array", items: { type: "string" } },
            benchmark_analysis: { type: "string" },
            seasonal_patterns: { type: "string" },
            risk_factors: { type: "array", items: { type: "string" } },
            advanced_opportunities: { type: "array", items: { type: "string" } }
          }
        }
      }
    };

    try {
      const result = await InvokeLLM({
        prompt: analysisPrompt,
        response_json_schema: responseSchema,
        add_context_from_internet: false
      });

      return result;
    } catch (error) {
      console.error('AI analysis failed:', error);
      throw new Error('Failed to generate smart recommendations');
    }
  };

  const generateSmartRecommendations = useCallback(async () => {
    setIsAnalyzing(true);
    try {
      const analysis = await performIntelligentAnalysis(auditData);
      
      setAiRecommendations(analysis.recommendations);
      setAnalysisInsights(analysis.insights);
      setConfidenceScore(analysis.confidence_score);
      
      if (onRecommendationsGenerated) {
        onRecommendationsGenerated(analysis.recommendations);
      }
    } catch (error) {
      console.error('Smart recommendation generation failed:', error);
    }
    setIsAnalyzing(false);
  }, [auditData, onRecommendationsGenerated]); // Dependencies for useCallback

  useEffect(() => {
    if (auditData && Object.keys(auditData).length > 0) {
      generateSmartRecommendations();
    }
  }, [auditData, generateSmartRecommendations]); // Added generateSmartRecommendations to dependencies

  const getPriorityColor = (priority) => {
    switch (priority?.toLowerCase()) {
      case 'high': return 'bg-red-100 text-red-800 border-red-200';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low': return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getCategoryIcon = (category) => {
    switch (category?.toLowerCase()) {
      case 'hvac': return <Thermometer className="w-4 h-4" />;
      case 'lighting': return <Lightbulb className="w-4 h-4" />;
      case 'controls': return <Settings className="w-4 h-4" />;
      case 'envelope': return <Thermometer className="w-4 h-4" />;
      default: return <Zap className="w-4 h-4" />;
    }
  };

  if (isAnalyzing) {
    return (
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="p-8 text-center">
          <Brain className="w-12 h-12 text-blue-600 mx-auto mb-4 animate-pulse" />
          <h3 className="text-lg font-medium text-blue-900 mb-2">AI Analysis in Progress</h3>
          <p className="text-blue-700">Analyzing your building data and generating intelligent recommendations...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Analysis Summary */}
      {analysisInsights && (
        <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-900">
              <Brain className="w-5 h-5" />
              AI Analysis Summary
              <Badge className="bg-blue-100 text-blue-800 ml-2">
                {Math.round(confidenceScore * 100)}% Confidence
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="font-semibold text-blue-900 mb-2">Key Findings</h4>
                <ul className="space-y-1 text-sm">
                  {analysisInsights.key_findings?.map((finding, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                      {finding}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-semibold text-blue-900 mb-2">Risk Factors</h4>
                <ul className="space-y-1 text-sm">
                  {analysisInsights.risk_factors?.map((risk, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-orange-600 flex-shrink-0 mt-0.5" />
                      {risk}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Smart Recommendations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Star className="w-5 h-5 text-yellow-500" />
            AI-Powered Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {aiRecommendations.map((rec, index) => (
              <Card key={rec.id || index} className="border-l-4 border-l-blue-500">
                <CardContent className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                      {getCategoryIcon(rec.category)}
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">{rec.title}</h3>
                        <p className="text-sm text-gray-600">{rec.category}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Badge className={getPriorityColor(rec.priority)}>
                        {rec.priority} Priority
                      </Badge>
                      <Badge variant="outline">
                        {rec.complexity} Complexity
                      </Badge>
                    </div>
                  </div>

                  <p className="text-gray-700 mb-4">{rec.description}</p>
                  
                  <div className="bg-gray-50 p-4 rounded-lg mb-4">
                    <h4 className="font-semibold text-gray-900 mb-2">Why Recommended for This Building:</h4>
                    <p className="text-sm text-gray-700">{rec.why_recommended}</p>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                    <div className="text-center p-3 bg-green-50 rounded-lg">
                      <p className="text-sm text-gray-600">Annual Savings</p>
                      <p className="text-lg font-bold text-green-600">
                        ${rec.annual_cost_savings?.toLocaleString() || 'TBD'}
                      </p>
                    </div>
                    <div className="text-center p-3 bg-blue-50 rounded-lg">
                      <p className="text-sm text-gray-600">Implementation Cost</p>
                      <p className="text-lg font-bold text-blue-600">
                        ${rec.implementation_cost?.toLocaleString() || 'TBD'}
                      </p>
                    </div>
                    <div className="text-center p-3 bg-yellow-50 rounded-lg">
                      <p className="text-sm text-gray-600">Payback Period</p>
                      <p className="text-lg font-bold text-yellow-600">
                        {rec.simple_payback_years?.toFixed(1) || 'TBD'} years
                      </p>
                    </div>
                    <div className="text-center p-3 bg-emerald-50 rounded-lg">
                      <p className="text-sm text-gray-600">CO₂ Reduction</p>
                      <p className="text-lg font-bold text-emerald-600">
                        {rec.co2_reduction_tons?.toFixed(1) || 'TBD'} tons
                      </p>
                    </div>
                  </div>

                  {rec.specific_products && rec.specific_products.length > 0 && (
                    <div className="mb-4">
                      <h4 className="font-semibold text-gray-900 mb-2">Recommended Products:</h4>
                      <div className="flex flex-wrap gap-2">
                        {rec.specific_products.map((product, idx) => (
                          <Badge key={idx} variant="secondary">{product}</Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {rec.rebates_incentives && (
                    <div className="bg-green-50 border border-green-200 p-3 rounded-lg">
                      <h4 className="font-semibold text-green-900 mb-1">Available Incentives:</h4>
                      <p className="text-sm text-green-800">{rec.rebates_incentives}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Regenerate Button */}
      <div className="text-center">
        <Button 
          onClick={generateSmartRecommendations}
          disabled={isAnalyzing}
          className="bg-blue-600 hover:bg-blue-700"
        >
          <Brain className="w-4 h-4 mr-2" />
          Regenerate AI Analysis
        </Button>
      </div>
    </div>
  );
}
