import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  FileCheck,
  AlertTriangle,
  CheckCircle,
  XCircle,
  TrendingUp,
  Loader2,
  Download,
  RefreshCw
} from 'lucide-react';
import { analyzeCodeCompliance } from '@/functions/analyzeCodeCompliance';

const STATUS_ICONS = {
  compliant: <CheckCircle className="w-5 h-5 text-green-600" />,
  non_compliant: <XCircle className="w-5 h-5 text-red-600" />,
  marginal: <AlertTriangle className="w-5 h-5 text-yellow-600" />,
  not_applicable: <span className="text-gray-400">N/A</span>
};

const STATUS_COLORS = {
  compliant: 'bg-green-100 text-green-800',
  non_compliant: 'bg-red-100 text-red-800',
  marginal: 'bg-yellow-100 text-yellow-800',
  not_applicable: 'bg-gray-100 text-gray-600'
};

const PRIORITY_COLORS = {
  critical: 'bg-red-100 text-red-800 border-red-300',
  high: 'bg-orange-100 text-orange-800 border-orange-300',
  medium: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  low: 'bg-blue-100 text-blue-800 border-blue-300'
};

export default function CodeComplianceAnalyzer({ audit, onAuditUpdate }) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState('');

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    setError('');
    
    try {
      await analyzeCodeCompliance({ audit_id: audit.id });
      if (onAuditUpdate) {
        await onAuditUpdate();
      }
    } catch (err) {
      console.error('Code compliance analysis error:', err);
      setError(err.response?.data?.error || err.message || 'Analysis failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const exportReport = () => {
    const results = audit.code_compliance?.analysis_results;
    if (!results) return;

    const report = generateComplianceReport(audit, results);
    const blob = new Blob([report], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${audit.project_name}_Code_Compliance_Report.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const codes = audit.code_compliance?.applicable_codes || [];
  const results = audit.code_compliance?.analysis_results;

  if (codes.length === 0) {
    return (
      <Card className="shadow-lg">
        <CardContent className="p-12 text-center">
          <FileCheck className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            No Building Codes Specified
          </h3>
          <p className="text-gray-600 mb-4">
            Add applicable building codes in the audit to enable compliance analysis.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="shadow-lg bg-white/90 backdrop-blur-sm">
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileCheck className="w-6 h-6 text-blue-600" />
                Building Code Compliance Analysis
              </CardTitle>
              <p className="text-sm text-gray-600 mt-1">
                Analyzing against {codes.length} selected {codes.length === 1 ? 'code' : 'codes'}
              </p>
            </div>
            <div className="flex gap-2">
              {results && (
                <Button
                  variant="outline"
                  onClick={exportReport}
                  className="gap-2"
                >
                  <Download className="w-4 h-4" />
                  Export Report
                </Button>
              )}
              <Button
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                className="bg-blue-600 hover:bg-blue-700 gap-2"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    {results ? <RefreshCw className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
                    {results ? 'Re-analyze' : 'Run Analysis'}
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {codes.map((code, idx) => (
              <div key={idx} className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                <p className="font-medium text-blue-900 text-sm">
                  {code.code_name === 'CUSTOM' ? code.custom_name : code.code_name.replace(/_/g, ' ')}
                </p>
                {code.version && (
                  <p className="text-xs text-blue-600">Version: {code.version}</p>
                )}
              </div>
            ))}
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {results && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <FileCheck className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-gray-900">{results.summary?.total_items || 0}</p>
                  <p className="text-sm text-gray-600">Total Items Checked</p>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-green-50">
              <CardContent className="pt-6">
                <div className="text-center">
                  <CheckCircle className="w-8 h-8 text-green-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-green-900">{results.summary?.compliant_items || 0}</p>
                  <p className="text-sm text-green-700">Compliant</p>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-red-50">
              <CardContent className="pt-6">
                <div className="text-center">
                  <XCircle className="w-8 h-8 text-red-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-red-900">{results.summary?.non_compliant_items || 0}</p>
                  <p className="text-sm text-red-700">Non-Compliant</p>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-orange-50">
              <CardContent className="pt-6">
                <div className="text-center">
                  <AlertTriangle className="w-8 h-8 text-orange-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-orange-900">{results.summary?.critical_issues || 0}</p>
                  <p className="text-sm text-orange-700">Critical Issues</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Overall Status */}
          <Card className={`shadow-lg ${results.overall_compliance === 'compliant' ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  {results.overall_compliance === 'compliant' ? (
                    <CheckCircle className="w-12 h-12 text-green-600" />
                  ) : (
                    <XCircle className="w-12 h-12 text-red-600" />
                  )}
                  <div>
                    <h3 className={`text-2xl font-bold ${results.overall_compliance === 'compliant' ? 'text-green-900' : 'text-red-900'}`}>
                      {results.overall_compliance === 'compliant' ? 'Code Compliant' : 'Non-Compliant'}
                    </h3>
                    <p className={`text-sm ${results.overall_compliance === 'compliant' ? 'text-green-700' : 'text-red-700'}`}>
                      {results.overall_compliance === 'compliant' 
                        ? 'Building meets all applicable code requirements'
                        : `${results.summary?.non_compliant_items} items require attention`
                      }
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-600">
                    Analyzed: {new Date(results.last_analysis_date).toLocaleDateString()}
                  </p>
                  <Progress
                    value={(results.summary?.compliant_items / results.summary?.total_items) * 100}
                    className="w-32 mt-2"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Detailed Compliance Items */}
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>Detailed Compliance Checklist</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead>Requirement</TableHead>
                    <TableHead>Code Value</TableHead>
                    <TableHead>Actual Value</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.compliance_items?.map((item, idx) => (
                    <TableRow key={idx} className={item.status === 'non_compliant' ? 'bg-red-50' : ''}>
                      <TableCell className="font-medium">{item.category}</TableCell>
                      <TableCell>{item.requirement}</TableCell>
                      <TableCell className="text-sm text-gray-600">{item.code_value}</TableCell>
                      <TableCell className="text-sm">{item.actual_value}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {STATUS_ICONS[item.status]}
                          <Badge className={STATUS_COLORS[item.status]}>
                            {item.status.replace('_', ' ')}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={PRIORITY_COLORS[item.priority]}>
                          {item.priority}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {item.suggested_ecms?.length > 0 && (
                          <details className="text-sm">
                            <summary className="cursor-pointer text-blue-600 hover:text-blue-800">
                              View ECMs ({item.suggested_ecms.length})
                            </summary>
                            <ul className="mt-2 ml-4 list-disc space-y-1 text-gray-700">
                              {item.suggested_ecms.map((ecm, i) => (
                                <li key={i}>{ecm}</li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function generateComplianceReport(audit, results) {
  const lines = [];
  
  lines.push('═══════════════════════════════════════════════════════════');
  lines.push('           BUILDING CODE COMPLIANCE REPORT');
  lines.push('═══════════════════════════════════════════════════════════');
  lines.push('');
  lines.push(`Project: ${audit.project_name}`);
  lines.push(`Building: ${audit.building_name}`);
  lines.push(`Analysis Date: ${new Date(results.last_analysis_date).toLocaleString()}`);
  lines.push('');
  lines.push('───────────────────────────────────────────────────────────');
  lines.push('APPLICABLE CODES:');
  lines.push('───────────────────────────────────────────────────────────');
  
  const codes = audit.code_compliance?.applicable_codes || [];
  codes.forEach((code, idx) => {
    lines.push(`${idx + 1}. ${code.code_name === 'CUSTOM' ? code.custom_name : code.code_name.replace(/_/g, ' ')}`);
    if (code.version) lines.push(`   Version: ${code.version}`);
    if (code.jurisdiction) lines.push(`   Jurisdiction: ${code.jurisdiction}`);
  });
  
  lines.push('');
  lines.push('───────────────────────────────────────────────────────────');
  lines.push('EXECUTIVE SUMMARY:');
  lines.push('───────────────────────────────────────────────────────────');
  lines.push(`Overall Status: ${results.overall_compliance.toUpperCase()}`);
  lines.push(`Total Items Checked: ${results.summary?.total_items || 0}`);
  lines.push(`Compliant: ${results.summary?.compliant_items || 0}`);
  lines.push(`Non-Compliant: ${results.summary?.non_compliant_items || 0}`);
  lines.push(`Critical Issues: ${results.summary?.critical_issues || 0}`);
  lines.push('');
  
  // Group by category
  const byCategory = {};
  results.compliance_items?.forEach(item => {
    if (!byCategory[item.category]) {
      byCategory[item.category] = [];
    }
    byCategory[item.category].push(item);
  });
  
  Object.keys(byCategory).forEach(category => {
    lines.push('───────────────────────────────────────────────────────────');
    lines.push(`${category.toUpperCase()}:`);
    lines.push('───────────────────────────────────────────────────────────');
    lines.push('');
    
    byCategory[category].forEach((item, idx) => {
      lines.push(`${idx + 1}. ${item.requirement}`);
      lines.push(`   Code Requirement: ${item.code_value}`);
      lines.push(`   Actual Value: ${item.actual_value}`);
      lines.push(`   Status: ${item.status.toUpperCase()} [Priority: ${item.priority.toUpperCase()}]`);
      
      if (item.suggested_ecms && item.suggested_ecms.length > 0) {
        lines.push(`   Recommended Actions:`);
        item.suggested_ecms.forEach(ecm => {
          lines.push(`   • ${ecm}`);
        });
      }
      lines.push('');
    });
  });
  
  lines.push('═══════════════════════════════════════════════════════════');
  lines.push('                    END OF REPORT');
  lines.push('═══════════════════════════════════════════════════════════');
  lines.push('');
  lines.push('DISCLAIMER: This analysis provides general guidance based on');
  lines.push('common code requirements. Always consult with local authorities,');
  lines.push('licensed engineers, and code officials for official compliance');
  lines.push('determinations. This tool does not replace professional code');
  lines.push('compliance review.');
  
  return lines.join('\n');
}