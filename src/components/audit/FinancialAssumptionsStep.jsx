import React from 'react';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, BarChart, Percent } from "lucide-react";
import { Slider } from "@/components/ui/slider";

export default function FinancialAssumptionsStep({ data, updateData }) {
  const financialData = data.financial_assumptions || {};

  const handleUpdate = (field, value) => {
    // Ensure value is a number before updating
    const numericValue = value === '' ? null : parseFloat(value);
    updateData({
      financial_assumptions: {
        ...financialData,
        [field]: numericValue
      }
    });
  };
  
  const handleSliderUpdate = (field, value) => {
    handleUpdate(field, value[0]);
  }

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <p className="text-gray-600">
          Set the financial parameters for calculating advanced metrics like Net Present Value (NPV) and Internal Rate of Return (IRR).
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-green-600" />
            Key Financial Inputs
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-8">
          {/* Discount Rate */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <Label htmlFor="discount_rate">Discount Rate (%)</Label>
              <Input
                id="discount_rate"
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
              The rate used to discount future cash flows. Represents your minimum acceptable rate of return or cost of capital.
            </p>
          </div>

          {/* Energy Escalation Rate */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <Label htmlFor="energy_escalation_rate">Energy Price Escalation Rate (%)</Label>
              <Input
                id="energy_escalation_rate"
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
              The assumed average annual increase in energy prices over the analysis period.
            </p>
          </div>
          
          {/* Analysis Period */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <Label htmlFor="analysis_period_years">Analysis Period (Years)</Label>
               <Input
                id="analysis_period_years"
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
              The number of years over which to evaluate the investment. This should typically match the lifespan of the equipment.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}