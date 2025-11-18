import React, { useState } from 'react';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DollarSign, TrendingUp, Percent, Calendar, Wrench } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";

export default function FinancialAssumptionsStep({ data, updateData }) {
  const financialData = data.financial_assumptions || {};

  const handleUpdate = (field, value) => {
    const numericValue = value === '' ? null : parseFloat(value);
    updateData({
      financial_assumptions: {
        ...financialData,
        [field]: numericValue
      }
    });
  };

  const handleNestedUpdate = (parent, field, value) => {
    updateData({
      financial_assumptions: {
        ...financialData,
        [parent]: {
          ...financialData[parent],
          [field]: value === '' ? null : parseFloat(value)
        }
      }
    });
  };

  const handleFinancingTypeChange = (type) => {
    updateData({
      financial_assumptions: {
        ...financialData,
        financing_type: type,
        financing_details: type === 'cash' ? {} : financialData.financing_details
      }
    });
  };

  const handleIncentiveToggle = (incentiveType, enabled) => {
    const incentives = financialData.incentives || {};
    updateData({
      financial_assumptions: {
        ...financialData,
        incentives: {
          ...incentives,
          [incentiveType]: {
            ...incentives[incentiveType],
            enabled
          }
        }
      }
    });
  };

  const handleSliderUpdate = (field, value) => handleUpdate(field, value[0]);

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <p className="text-gray-600">
          Configure comprehensive financial parameters including financing, incentives, and operational costs
        </p>
      </div>

      <Tabs defaultValue="basics" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="basics">Basics</TabsTrigger>
          <TabsTrigger value="financing">Financing</TabsTrigger>
          <TabsTrigger value="incentives">Incentives</TabsTrigger>
          <TabsTrigger value="operations">O&M Costs</TabsTrigger>
        </TabsList>

        {/* BASICS TAB */}
        <TabsContent value="basics" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Percent className="w-5 h-5 text-blue-600" />
                Core Financial Parameters
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-8">
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <Label>Discount Rate (%)</Label>
                  <Input
                    type="number"
                    value={financialData.discount_rate_percent ?? ''}
                    onChange={(e) => handleUpdate('discount_rate_percent', e.target.value)}
                    placeholder="e.g., 5"
                    className="w-24"
                  />
                </div>
                <Slider
                  value={[financialData.discount_rate_percent ?? 5]}
                  onValueChange={(value) => handleSliderUpdate('discount_rate_percent', value)}
                  max={20}
                  step={0.5}
                />
                <p className="text-sm text-gray-500">
                  Minimum acceptable rate of return or weighted average cost of capital (WACC)
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <Label>Energy Price Escalation (%/year)</Label>
                  <Input
                    type="number"
                    value={financialData.energy_escalation_rate_percent ?? ''}
                    onChange={(e) => handleUpdate('energy_escalation_rate_percent', e.target.value)}
                    placeholder="e.g., 2"
                    className="w-24"
                  />
                </div>
                <Slider
                  value={[financialData.energy_escalation_rate_percent ?? 2]}
                  onValueChange={(value) => handleSliderUpdate('energy_escalation_rate_percent', value)}
                  max={10}
                  step={0.25}
                />
                <p className="text-sm text-gray-500">
                  Expected annual increase in utility rates over the analysis period
                </p>
              </div>
              
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <Label>Analysis Period (Years)</Label>
                  <Input
                    type="number"
                    value={financialData.analysis_period_years ?? ''}
                    onChange={(e) => handleUpdate('analysis_period_years', e.target.value)}
                    placeholder="e.g., 20"
                    className="w-24"
                  />
                </div>
                <Slider
                  value={[financialData.analysis_period_years ?? 20]}
                  onValueChange={(value) => handleSliderUpdate('analysis_period_years', value)}
                  min={5}
                  max={30}
                  step={1}
                />
                <p className="text-sm text-gray-500">
                  Investment evaluation timeframe (typically matches equipment lifespan)
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* FINANCING TAB */}
        <TabsContent value="financing" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-green-600" />
                Financing Structure
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label>Financing Type</Label>
                <Select
                  value={financialData.financing_type || 'cash'}
                  onValueChange={handleFinancingTypeChange}
                >
                  <SelectTrigger className="mt-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash Purchase</SelectItem>
                    <SelectItem value="loan">Conventional Loan</SelectItem>
                    <SelectItem value="lease">Equipment Lease</SelectItem>
                    <SelectItem value="ppa">Power Purchase Agreement (PPA)</SelectItem>
                    <SelectItem value="esa">Energy Savings Agreement (ESA)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {financialData.financing_type === 'loan' && (
                <div className="grid grid-cols-2 gap-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <div>
                    <Label>Interest Rate (%)</Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={financialData.financing_details?.loan_interest_rate ?? ''}
                      onChange={(e) => handleNestedUpdate('financing_details', 'loan_interest_rate', e.target.value)}
                      placeholder="e.g., 5.5"
                    />
                  </div>
                  <div>
                    <Label>Loan Term (Years)</Label>
                    <Input
                      type="number"
                      value={financialData.financing_details?.loan_term_years ?? ''}
                      onChange={(e) => handleNestedUpdate('financing_details', 'loan_term_years', e.target.value)}
                      placeholder="e.g., 10"
                    />
                  </div>
                  <div>
                    <Label>Down Payment (%)</Label>
                    <Input
                      type="number"
                      value={financialData.financing_details?.down_payment_percent ?? ''}
                      onChange={(e) => handleNestedUpdate('financing_details', 'down_payment_percent', e.target.value)}
                      placeholder="e.g., 20"
                    />
                  </div>
                </div>
              )}

              {financialData.financing_type === 'lease' && (
                <div className="grid grid-cols-2 gap-4 p-4 bg-purple-50 rounded-lg border border-purple-200">
                  <div>
                    <Label>Monthly Lease Payment ($)</Label>
                    <Input
                      type="number"
                      value={financialData.financing_details?.lease_monthly_payment ?? ''}
                      onChange={(e) => handleNestedUpdate('financing_details', 'lease_monthly_payment', e.target.value)}
                      placeholder="e.g., 500"
                    />
                  </div>
                  <div>
                    <Label>Lease Term (Years)</Label>
                    <Input
                      type="number"
                      value={financialData.financing_details?.lease_term_years ?? ''}
                      onChange={(e) => handleNestedUpdate('financing_details', 'lease_term_years', e.target.value)}
                      placeholder="e.g., 7"
                    />
                  </div>
                </div>
              )}

              {financialData.financing_type === 'ppa' && (
                <div className="grid grid-cols-2 gap-4 p-4 bg-green-50 rounded-lg border border-green-200">
                  <div>
                    <Label>PPA Rate ($/kWh)</Label>
                    <Input
                      type="number"
                      step="0.001"
                      value={financialData.financing_details?.ppa_rate_per_kwh ?? ''}
                      onChange={(e) => handleNestedUpdate('financing_details', 'ppa_rate_per_kwh', e.target.value)}
                      placeholder="e.g., 0.09"
                    />
                  </div>
                  <div>
                    <Label>PPA Term (Years)</Label>
                    <Input
                      type="number"
                      value={financialData.financing_details?.ppa_term_years ?? ''}
                      onChange={(e) => handleNestedUpdate('financing_details', 'ppa_term_years', e.target.value)}
                      placeholder="e.g., 20"
                    />
                  </div>
                  <div>
                    <Label>Escalator (%/year)</Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={financialData.financing_details?.ppa_escalator_percent ?? ''}
                      onChange={(e) => handleNestedUpdate('financing_details', 'ppa_escalator_percent', e.target.value)}
                      placeholder="e.g., 2.5"
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* INCENTIVES TAB */}
        <TabsContent value="incentives" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-orange-600" />
                Incentives & Tax Credits
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Utility Rebates */}
              <div className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={financialData.incentives?.utility_rebate?.enabled || false}
                      onCheckedChange={(checked) => handleIncentiveToggle('utility_rebate', checked)}
                    />
                    <Label className="font-semibold">Utility Rebates</Label>
                  </div>
                </div>
                {financialData.incentives?.utility_rebate?.enabled && (
                  <div className="grid grid-cols-2 gap-4 mt-3">
                    <div>
                      <Label className="text-sm">Rebate Amount ($)</Label>
                      <Input
                        type="number"
                        value={financialData.incentives?.utility_rebate?.amount ?? ''}
                        onChange={(e) => {
                          const incentives = financialData.incentives || {};
                          updateData({
                            financial_assumptions: {
                              ...financialData,
                              incentives: {
                                ...incentives,
                                utility_rebate: {
                                  ...incentives.utility_rebate,
                                  amount: parseFloat(e.target.value) || 0
                                }
                              }
                            }
                          });
                        }}
                        placeholder="e.g., 5000"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Federal ITC */}
              <div className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={financialData.incentives?.federal_itc?.enabled || false}
                      onCheckedChange={(checked) => handleIncentiveToggle('federal_itc', checked)}
                    />
                    <Label className="font-semibold">Federal Investment Tax Credit (ITC)</Label>
                  </div>
                </div>
                {financialData.incentives?.federal_itc?.enabled && (
                  <div className="grid grid-cols-2 gap-4 mt-3">
                    <div>
                      <Label className="text-sm">Credit Percentage (%)</Label>
                      <Input
                        type="number"
                        value={financialData.incentives?.federal_itc?.percentage ?? ''}
                        onChange={(e) => {
                          const incentives = financialData.incentives || {};
                          updateData({
                            financial_assumptions: {
                              ...financialData,
                              incentives: {
                                ...incentives,
                                federal_itc: {
                                  ...incentives.federal_itc,
                                  percentage: parseFloat(e.target.value) || 0
                                }
                              }
                            }
                          });
                        }}
                        placeholder="e.g., 30"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* State Tax Credits */}
              <div className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={financialData.incentives?.state_tax_credit?.enabled || false}
                      onCheckedChange={(checked) => handleIncentiveToggle('state_tax_credit', checked)}
                    />
                    <Label className="font-semibold">State Tax Credits</Label>
                  </div>
                </div>
                {financialData.incentives?.state_tax_credit?.enabled && (
                  <div className="grid grid-cols-2 gap-4 mt-3">
                    <div>
                      <Label className="text-sm">Credit Amount ($)</Label>
                      <Input
                        type="number"
                        value={financialData.incentives?.state_tax_credit?.amount ?? ''}
                        onChange={(e) => {
                          const incentives = financialData.incentives || {};
                          updateData({
                            financial_assumptions: {
                              ...financialData,
                              incentives: {
                                ...incentives,
                                state_tax_credit: {
                                  ...incentives.state_tax_credit,
                                  amount: parseFloat(e.target.value) || 0
                                }
                              }
                            }
                          });
                        }}
                        placeholder="e.g., 2000"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* SREC (Solar Renewable Energy Credits) */}
              <div className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={financialData.incentives?.srec?.enabled || false}
                      onCheckedChange={(checked) => handleIncentiveToggle('srec', checked)}
                    />
                    <Label className="font-semibold">Solar Renewable Energy Credits (SRECs)</Label>
                  </div>
                </div>
                {financialData.incentives?.srec?.enabled && (
                  <div className="grid grid-cols-2 gap-4 mt-3">
                    <div>
                      <Label className="text-sm">SREC Price ($/MWh)</Label>
                      <Input
                        type="number"
                        value={financialData.incentives?.srec?.price_per_mwh ?? ''}
                        onChange={(e) => {
                          const incentives = financialData.incentives || {};
                          updateData({
                            financial_assumptions: {
                              ...financialData,
                              incentives: {
                                ...incentives,
                                srec: {
                                  ...incentives.srec,
                                  price_per_mwh: parseFloat(e.target.value) || 0
                                }
                              }
                            }
                          });
                        }}
                        placeholder="e.g., 50"
                      />
                    </div>
                    <div>
                      <Label className="text-sm">Term (Years)</Label>
                      <Input
                        type="number"
                        value={financialData.incentives?.srec?.term_years ?? ''}
                        onChange={(e) => {
                          const incentives = financialData.incentives || {};
                          updateData({
                            financial_assumptions: {
                              ...financialData,
                              incentives: {
                                ...incentives,
                                srec: {
                                  ...incentives.srec,
                                  term_years: parseFloat(e.target.value) || 0
                                }
                              }
                            }
                          });
                        }}
                        placeholder="e.g., 15"
                      />
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* O&M COSTS TAB */}
        <TabsContent value="operations" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wrench className="w-5 h-5 text-slate-600" />
                Operations & Maintenance
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label>Annual O&M Cost (% of Initial Cost)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={financialData.om_cost_percent ?? ''}
                  onChange={(e) => handleUpdate('om_cost_percent', e.target.value)}
                  placeholder="e.g., 1.5"
                  className="mt-2"
                />
                <p className="text-sm text-gray-500 mt-2">
                  Typical values: Solar PV (0.5-1%), HVAC (2-3%), Lighting (0.5%)
                </p>
              </div>

              <div>
                <Label>O&M Escalation Rate (%/year)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={financialData.om_escalation_percent ?? ''}
                  onChange={(e) => handleUpdate('om_escalation_percent', e.target.value)}
                  placeholder="e.g., 2.5"
                  className="mt-2"
                />
                <p className="text-sm text-gray-500 mt-2">
                  Expected annual increase in maintenance and service costs
                </p>
              </div>

              <div>
                <Label>Major Equipment Replacement Reserve ($/year)</Label>
                <Input
                  type="number"
                  value={financialData.replacement_reserve_annual ?? ''}
                  onChange={(e) => handleUpdate('replacement_reserve_annual', e.target.value)}
                  placeholder="e.g., 500"
                  className="mt-2"
                />
                <p className="text-sm text-gray-500 mt-2">
                  Annual set-aside for inverter replacement, component failures, etc.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}