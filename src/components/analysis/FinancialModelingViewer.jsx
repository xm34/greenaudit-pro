import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { 
  TrendingUp, 
  DollarSign, 
  Percent, 
  Calendar,
  PieChart,
  BarChart3
} from "lucide-react";
import { 
  generateFinancialSummary,
  calculateDetailedCashFlows 
} from './AdvancedFinancialCalculations';
import { Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
);

export default function FinancialModelingViewer({ ecm, auditData }) {
  const [financialSummary, setFinancialSummary] = useState(null);

  useEffect(() => {
    if (ecm && auditData) {
      const summary = generateFinancialSummary(ecm, auditData);
      setFinancialSummary(summary);
    }
  }, [ecm, auditData]);

  if (!financialSummary) {
    return <div className="p-4 text-center text-slate-600">Loading financial analysis...</div>;
  }

  const cashFlowChartData = {
    labels: financialSummary.cashFlows.map(cf => `Year ${cf.year}`),
    datasets: [
      {
        label: 'Energy Savings',
        data: financialSummary.cashFlows.map(cf => cf.energySavings),
        borderColor: 'rgb(34, 197, 94)',
        backgroundColor: 'rgba(34, 197, 94, 0.1)',
        fill: true
      },
      {
        label: 'Net Cash Flow',
        data: financialSummary.cashFlows.map(cf => cf.netCashFlow),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        fill: true
      },
      {
        label: 'Cumulative Cash Flow',
        data: financialSummary.cashFlows.map(cf => cf.cumulativeCashFlow),
        borderColor: 'rgb(168, 85, 247)',
        backgroundColor: 'rgba(168, 85, 247, 0.1)',
        fill: true
      }
    ]
  };

  const costBreakdownData = {
    labels: ['Initial Cost', 'Incentives', 'Financing Costs', 'O&M Costs'],
    datasets: [{
      label: 'Costs ($)',
      data: [
        financialSummary.initialCost,
        -financialSummary.incentives.totalIncentives,
        financialSummary.totalFinancingCosts,
        financialSummary.totalOMCosts
      ],
      backgroundColor: [
        'rgba(239, 68, 68, 0.6)',
        'rgba(34, 197, 94, 0.6)',
        'rgba(251, 146, 60, 0.6)',
        'rgba(59, 130, 246, 0.6)'
      ]
    }]
  };

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600">Net Present Value</p>
                <p className={`text-2xl font-bold ${financialSummary.npv >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  ${financialSummary.npv.toLocaleString()}
                </p>
              </div>
              <TrendingUp className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600">Internal Rate of Return</p>
                <p className="text-2xl font-bold text-blue-600">{financialSummary.irr === null ? "—" : `${financialSummary.irr}%`}</p>
              </div>
              <Percent className="w-8 h-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600">Simple Payback</p>
                <p className="text-2xl font-bold text-purple-600">
                  {financialSummary.paybackPeriod.simple === null ? "Beyond analysis period" : `${financialSummary.paybackPeriod.simple} yrs`}
                </p>
              </div>
              <Calendar className="w-8 h-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600">SIR</p>
                <p className="text-2xl font-bold text-orange-600">{financialSummary.sir}</p>
              </div>
              <PieChart className="w-8 h-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Tabs */}
      <Tabs defaultValue="cashflow" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="cashflow">Cash Flow</TabsTrigger>
          <TabsTrigger value="breakdown">Cost Breakdown</TabsTrigger>
          <TabsTrigger value="incentives">Incentives</TabsTrigger>
          <TabsTrigger value="financing">Financing</TabsTrigger>
        </TabsList>

        <TabsContent value="cashflow" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Annual Cash Flow Projection</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-96">
                <Line
                  data={cashFlowChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                      y: {
                        beginAtZero: true,
                        ticks: {
                          callback: (value) => `$${value.toLocaleString()}`
                        }
                      }
                    }
                  }}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Cash Flow Table</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="p-2 text-left">Year</th>
                      <th className="p-2 text-right">Energy Savings</th>
                      <th className="p-2 text-right">O&M Costs</th>
                      <th className="p-2 text-right">Financing</th>
                      <th className="p-2 text-right">SREC Revenue</th>
                      <th className="p-2 text-right">Net Cash Flow</th>
                      <th className="p-2 text-right">Cumulative</th>
                    </tr>
                  </thead>
                  <tbody>
                    {financialSummary.cashFlows.slice(0, 10).map(cf => (
                      <tr key={cf.year} className="border-b">
                        <td className="p-2">{cf.year}</td>
                        <td className="p-2 text-right text-green-600">${cf.energySavings.toLocaleString()}</td>
                        <td className="p-2 text-right text-red-600">-${(cf.omCost + cf.replacementReserve).toLocaleString()}</td>
                        <td className="p-2 text-right text-orange-600">-${cf.financingPayment.toLocaleString()}</td>
                        <td className="p-2 text-right text-blue-600">${cf.srecRevenue.toLocaleString()}</td>
                        <td className={`p-2 text-right font-semibold ${cf.netCashFlow >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          ${cf.netCashFlow.toLocaleString()}
                        </td>
                        <td className={`p-2 text-right font-semibold ${cf.cumulativeCashFlow >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          ${cf.cumulativeCashFlow.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="breakdown">
          <Card>
            <CardHeader>
              <CardTitle>Project Cost Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-96 mb-6">
                <Bar
                  data={costBreakdownData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                      y: {
                        ticks: {
                          callback: (value) => `$${value.toLocaleString()}`
                        }
                      }
                    }
                  }}
                />
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center p-3 bg-red-50 rounded">
                  <span className="font-medium">Initial Cost</span>
                  <span className="font-bold text-red-600">${financialSummary.initialCost.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-green-50 rounded">
                  <span className="font-medium">Total Incentives</span>
                  <span className="font-bold text-green-600">-${financialSummary.incentives.totalIncentives.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-blue-50 rounded">
                  <span className="font-medium">Net Initial Cost</span>
                  <span className="font-bold text-blue-600">${financialSummary.netInitialCost.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-orange-50 rounded">
                  <span className="font-medium">Total Financing Costs</span>
                  <span className="font-bold text-orange-600">${financialSummary.totalFinancingCosts.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-50 rounded">
                  <span className="font-medium">Total O&M Costs</span>
                  <span className="font-bold text-slate-600">${financialSummary.totalOMCosts.toLocaleString()}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="incentives">
          <Card>
            <CardHeader>
              <CardTitle>Incentives & Tax Credits</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {Object.entries(financialSummary.incentives.breakdown).map(([key, value]) => (
                  <div key={key} className="flex justify-between items-center p-4 border rounded-lg">
                    <span className="font-medium capitalize">
                      {key.replace(/([A-Z])/g, ' $1').trim()}
                    </span>
                    <Badge className="bg-green-600 text-white text-lg px-4 py-1">
                      ${value.toLocaleString()}
                    </Badge>
                  </div>
                ))}
                
                {financialSummary.totalSRECRevenue > 0 && (
                  <div className="flex justify-between items-center p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <span className="font-medium">Total SREC Revenue (Lifetime)</span>
                    <Badge className="bg-blue-600 text-white text-lg px-4 py-1">
                      ${financialSummary.totalSRECRevenue.toLocaleString()}
                    </Badge>
                  </div>
                )}

                <div className="mt-6 p-4 bg-green-100 border-2 border-green-300 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-bold text-green-900">Total Incentive Value</span>
                    <span className="text-2xl font-bold text-green-700">
                      ${(financialSummary.incentives.totalIncentives + financialSummary.totalSRECRevenue).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="financing">
          <Card>
            <CardHeader>
              <CardTitle>Financing Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-slate-600 mb-2">Financing Type</p>
                  <p className="text-xl font-bold text-blue-900 capitalize">
                    {financialSummary.financing.type}
                  </p>
                </div>

                {financialSummary.financing.type === 'loan' && (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 border rounded-lg">
                        <p className="text-sm text-slate-600">Down Payment</p>
                        <p className="text-lg font-bold">${financialSummary.financing.downPayment.toLocaleString()}</p>
                      </div>
                      <div className="p-4 border rounded-lg">
                        <p className="text-sm text-slate-600">Loan Amount</p>
                        <p className="text-lg font-bold">${financialSummary.financing.loanAmount.toLocaleString()}</p>
                      </div>
                      <div className="p-4 border rounded-lg">
                        <p className="text-sm text-slate-600">Annual Payment</p>
                        <p className="text-lg font-bold">${financialSummary.financing.annualPayment.toLocaleString()}</p>
                      </div>
                      <div className="p-4 border rounded-lg">
                        <p className="text-sm text-slate-600">Total Interest</p>
                        <p className="text-lg font-bold text-red-600">${financialSummary.financing.totalInterest.toLocaleString()}</p>
                      </div>
                    </div>
                  </>
                )}

                {financialSummary.financing.type === 'cash' && (
                  <div className="p-4 bg-slate-50 border rounded-lg">
                    <p className="text-sm text-slate-600">Cash Payment</p>
                    <p className="text-2xl font-bold">${financialSummary.financing.downPayment.toLocaleString()}</p>
                    <p className="text-sm text-slate-500 mt-2">No financing costs</p>
                  </div>
                )}

                <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                  <p className="text-sm text-slate-600 mb-2">Lifetime Savings</p>
                  <p className={`text-2xl font-bold ${financialSummary.lifetimeSavings >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    ${financialSummary.lifetimeSavings.toLocaleString()}
                  </p>
                  <p className="text-sm text-slate-500 mt-2">
                    Total energy savings minus all costs over project lifetime
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}