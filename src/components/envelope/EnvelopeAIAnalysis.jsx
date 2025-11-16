import React, { useState } from "react";
import { analyzeEnvelope } from "@/functions/analyzeEnvelope";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Sparkles, AlertCircle, TrendingUp, DollarSign } from "lucide-react";

export default function EnvelopeAIAnalysis({ envelopeData, auditId }) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState("");

  const runAnalysis = async () => {
    setIsAnalyzing(true);
    setError("");
    setAnalysis(null);

    try {
      const response = await analyzeEnvelope({ 
        envelope_data: envelopeData,
        audit_id: auditId
      });
      
      if (response.data.analysis) {
        setAnalysis(response.data.analysis);
      } else {
        throw new Error("Failed to generate analysis");
      }
    } catch (err) {
      console.error("Error analyzing envelope:", err);
      setError(err.message || "Failed to analyze building envelope");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-slate-900">
            <Sparkles className="w-6 h-6 text-purple-600" />
            AI-Powered Envelope Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-slate-700">
            Get comprehensive recommendations for improving your building envelope thermal performance, 
            including specific product suggestions and detailed cost-benefit analysis.
          </p>
          
          <Button
            onClick={runAnalysis}
            disabled={isAnalyzing}
            className="w-full bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white shadow-lg"
            size="lg"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Analyzing Building Envelope...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5 mr-2" />
                Run AI Analysis
              </>
            )}
          </Button>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {analysis && (
        <div className="space-y-6">
          <Card className="bg-white border border-slate-200">
            <CardHeader className="border-b border-slate-100">
              <CardTitle className="text-slate-900">Analysis Summary</CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="prose max-w-none">
                <div dangerouslySetInnerHTML={{ __html: analysis.summary }} />
              </div>
            </CardContent>
          </Card>

          {analysis.recommendations?.map((rec, index) => (
            <Card key={index} className="bg-white border border-slate-200">
              <CardHeader className="border-b border-slate-100">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-slate-900">{rec.title}</CardTitle>
                    <p className="text-sm text-slate-600 mt-1">{rec.category}</p>
                  </div>
                  {rec.priority && (
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      rec.priority === 'high' ? 'bg-red-100 text-red-800' :
                      rec.priority === 'medium' ? 'bg-orange-100 text-orange-800' :
                      'bg-blue-100 text-blue-800'
                    }`}>
                      {rec.priority.toUpperCase()} PRIORITY
                    </span>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  <p className="text-slate-700">{rec.description}</p>
                  
                  {rec.specific_products && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h4 className="font-semibold text-slate-900 mb-2">Recommended Products:</h4>
                      <div className="text-sm text-slate-700" dangerouslySetInnerHTML={{ __html: rec.specific_products }} />
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {rec.estimated_cost && (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <DollarSign className="w-4 h-4 text-green-600" />
                          <span className="text-sm font-semibold text-slate-600">Implementation Cost</span>
                        </div>
                        <p className="text-2xl font-bold text-slate-900">${rec.estimated_cost.toLocaleString()}</p>
                      </div>
                    )}

                    {rec.annual_savings && (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <TrendingUp className="w-4 h-4 text-green-600" />
                          <span className="text-sm font-semibold text-slate-600">Annual Savings</span>
                        </div>
                        <p className="text-2xl font-bold text-green-700">${rec.annual_savings.toLocaleString()}</p>
                      </div>
                    )}

                    {rec.payback_years && (
                      <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                        <span className="text-sm font-semibold text-slate-600">Simple Payback</span>
                        <p className="text-2xl font-bold text-purple-700">{rec.payback_years} years</p>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}