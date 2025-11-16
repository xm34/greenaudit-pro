import React, { useState } from "react";
import { generateMVReport } from "@/functions/generateMVReport";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, FileText, Printer, CheckCircle, AlertCircle, Sparkles } from "lucide-react";

export default function MVReportGenerator({ plan, audit }) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [reportHtml, setReportHtml] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const generateReport = async () => {
    setIsGenerating(true);
    setError("");
    setSuccess(false);
    setReportHtml("");

    try {
      const response = await generateMVReport({ 
        mv_plan: plan,
        audit_data: audit
      });
      
      if (response.data.reportHtml) {
        setReportHtml(response.data.reportHtml);
        setSuccess(true);
      } else {
        throw new Error("Failed to generate report");
      }
    } catch (err) {
      console.error("Error generating M&V report:", err);
      setError(err.message || "Failed to generate M&V report");
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    printWindow.document.write(reportHtml);
    printWindow.document.close();
    printWindow.print();
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* Controls */}
      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-slate-900">
            <Sparkles className="w-6 h-6 text-purple-600" />
            AI M&V Report Generator
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <h4 className="font-semibold text-slate-900 mb-2">Report Includes:</h4>
            <ul className="space-y-2 text-sm text-slate-700">
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span>Executive summary with key findings</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span>Predicted vs. actual savings comparison</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span>Variance analysis with identified reasons</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span>Performance trends and charts</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span>IPMVP compliance documentation</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span>Recommendations for optimization</span>
              </li>
            </ul>
          </div>

          <Button
            onClick={generateReport}
            disabled={isGenerating}
            className="w-full bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white shadow-lg"
            size="lg"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Generating M&V Report...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5 mr-2" />
                Generate M&V Report with AI
              </>
            )}
          </Button>

          {reportHtml && (
            <Button
              onClick={handlePrint}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
              size="lg"
            >
              <Printer className="w-5 h-5 mr-2" />
              Print / Save as PDF
            </Button>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {success && (
            <Alert className="bg-green-50 border-green-200">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800">
                M&V report generated successfully!
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Preview */}
      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-slate-900">
            <FileText className="w-6 h-6 text-blue-600" />
            Report Preview
          </CardTitle>
        </CardHeader>
        <CardContent className="p-1">
          {reportHtml ? (
            <div className="w-full h-[600px] border border-slate-200 rounded-lg">
              <iframe srcDoc={reportHtml} className="w-full h-full" title="M&V Report Preview" />
            </div>
          ) : (
            <div className="text-center py-12 h-[600px] flex flex-col justify-center items-center bg-slate-50 rounded-lg">
              <FileText className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 mb-2">M&V Report Preview</h3>
              <p className="text-slate-600">Click "Generate" to create your M&V report</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}