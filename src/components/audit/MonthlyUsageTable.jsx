import React, { useState } from 'react';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, Calculator } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export default function MonthlyUsageTable({ monthlyData, onUpdate }) {
  const [gasUnit, setGasUnit] = useState('therms'); // 'therms' or 'btu'
  
  // Ensure we have data for all 12 months
  const completeMonthlyData = months.map((month, index) => {
    const existingData = monthlyData.find(d => d.month === month) || {};
    return {
      month,
      electricity_kwh: existingData.electricity_kwh || "",
      gas_therms: existingData.gas_therms || "",
      water_gallons: existingData.water_gallons || "",
      peak_demand_kw: existingData.peak_demand_kw || "",
      ...existingData
    };
  });

  const updateMonth = (monthIndex, field, value) => {
    const updatedData = [...completeMonthlyData];
    updatedData[monthIndex] = {
      ...updatedData[monthIndex],
      [field]: value
    };
    onUpdate(updatedData);
  };

  // Convert between therms and BTU
  const convertGasValue = (value, fromUnit, toUnit) => {
    if (!value || fromUnit === toUnit) return value;
    const numValue = parseFloat(value);
    if (isNaN(numValue)) return value;
    
    if (fromUnit === 'therms' && toUnit === 'btu') {
      return (numValue * 100000).toString(); // 1 therm = 100,000 BTU
    } else if (fromUnit === 'btu' && toUnit === 'therms') {
      return (numValue / 100000).toString(); // 1 therm = 100,000 BTU
    }
    return value;
  };

  // Display gas value in the selected unit
  const displayGasValue = (gasValue) => {
    if (gasUnit === 'btu') {
      return convertGasValue(gasValue, 'therms', 'btu');
    }
    return gasValue;
  };

  // Handle gas input change with unit conversion
  const handleGasInputChange = (monthIndex, value) => {
    let thermsValue = value;
    if (gasUnit === 'btu') {
      thermsValue = convertGasValue(value, 'btu', 'therms');
    }
    updateMonth(monthIndex, 'gas_therms', thermsValue);
  };

  const handleUnitToggle = (newUnit) => {
    setGasUnit(newUnit);
  };

  const calculateTotals = () => {
    return completeMonthlyData.reduce(
      (totals, month) => ({
        electricity: totals.electricity + (parseFloat(month.electricity_kwh) || 0),
        gas: totals.gas + (parseFloat(month.gas_therms) || 0),
        water: totals.water + (parseFloat(month.water_gallons) || 0),
        peak_demand: Math.max(totals.peak_demand, parseFloat(month.peak_demand_kw) || 0)
      }),
      { electricity: 0, gas: 0, water: 0, peak_demand: 0 }
    );
  };

  const fillWithAverages = () => {
    const nonZeroMonths = completeMonthlyData.filter(m => 
      parseFloat(m.electricity_kwh) > 0 || parseFloat(m.gas_therms) > 0
    );
    
    if (nonZeroMonths.length === 0) return;

    const averages = {
      electricity_kwh: nonZeroMonths.reduce((sum, m) => sum + (parseFloat(m.electricity_kwh) || 0), 0) / nonZeroMonths.length,
      gas_therms: nonZeroMonths.reduce((sum, m) => sum + (parseFloat(m.gas_therms) || 0), 0) / nonZeroMonths.length,
      water_gallons: nonZeroMonths.reduce((sum, m) => sum + (parseFloat(m.water_gallons) || 0), 0) / nonZeroMonths.length,
      peak_demand_kw: nonZeroMonths.reduce((sum, m) => sum + (parseFloat(m.peak_demand_kw) || 0), 0) / nonZeroMonths.length
    };

    const updatedData = completeMonthlyData.map(month => ({
      ...month,
      electricity_kwh: month.electricity_kwh || Math.round(averages.electricity_kwh).toString(),
      gas_therms: month.gas_therms || Math.round(averages.gas_therms).toString(),
      water_gallons: month.water_gallons || Math.round(averages.water_gallons).toString(),
      peak_demand_kw: month.peak_demand_kw || Math.round(averages.peak_demand_kw).toString()
    }));

    onUpdate(updatedData);
  };

  const totals = calculateTotals();

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
          <Label className="text-sm font-medium">Natural Gas Unit:</Label>
          <div className="flex bg-gray-100 rounded-lg p-1">
            <button
              className={`px-3 py-1 rounded-md text-sm transition-colors ${
                gasUnit === 'therms' 
                  ? 'bg-white shadow-sm text-gray-900' 
                  : 'text-gray-600 hover:text-gray-900'
              }`}
              onClick={() => handleUnitToggle('therms')}
            >
              Therms
            </button>
            <button
              className={`px-3 py-1 rounded-md text-sm transition-colors ${
                gasUnit === 'btu' 
                  ? 'bg-white shadow-sm text-gray-900' 
                  : 'text-gray-600 hover:text-gray-900'
              }`}
              onClick={() => handleUnitToggle('btu')}
            >
              BTU
            </button>
          </div>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={fillWithAverages}
          className="flex items-center gap-2"
        >
          <Calculator className="w-4 h-4" />
          Fill Empty with Averages
        </Button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-gray-200">
          <thead>
            <tr className="bg-gray-50">
              <th className="border border-gray-200 px-4 py-2 text-left font-medium">Month</th>
              <th className="border border-gray-200 px-4 py-2 text-center font-medium">
                Electricity<br/>
                <span className="text-xs text-gray-500">(kWh)</span>
              </th>
              <th className="border border-gray-200 px-4 py-2 text-center font-medium">
                Natural Gas<br/>
                <span className="text-xs text-gray-500">
                  ({gasUnit === 'therms' ? 'Therms' : 'BTU'})
                </span>
              </th>
              <th className="border border-gray-200 px-4 py-2 text-center font-medium">
                Water<br/>
                <span className="text-xs text-gray-500">(Gallons)</span>
              </th>
              <th className="border border-gray-200 px-4 py-2 text-center font-medium">
                Peak Demand<br/>
                <span className="text-xs text-gray-500">(kW)</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {completeMonthlyData.map((month, index) => (
              <tr key={month.month} className="hover:bg-gray-50">
                <td className="border border-gray-200 px-4 py-2 font-medium">
                  {month.month}
                </td>
                <td className="border border-gray-200 px-2 py-1">
                  <Input
                    type="number"
                    value={month.electricity_kwh}
                    onChange={(e) => updateMonth(index, 'electricity_kwh', e.target.value)}
                    placeholder="0"
                    className="text-center bg-white"
                  />
                </td>
                <td className="border border-gray-200 px-2 py-1">
                  <Input
                    type="number"
                    step={gasUnit === 'btu' ? "1000" : "0.1"}
                    value={displayGasValue(month.gas_therms)}
                    onChange={(e) => handleGasInputChange(index, e.target.value)}
                    placeholder="0"
                    className="text-center bg-white"
                  />
                </td>
                <td className="border border-gray-200 px-2 py-1">
                  <Input
                    type="number"
                    value={month.water_gallons}
                    onChange={(e) => updateMonth(index, 'water_gallons', e.target.value)}
                    placeholder="0"
                    className="text-center bg-white"
                  />
                </td>
                <td className="border border-gray-200 px-2 py-1">
                  <Input
                    type="number"
                    step="0.1"
                    value={month.peak_demand_kw}
                    onChange={(e) => updateMonth(index, 'peak_demand_kw', e.target.value)}
                    placeholder="0"
                    className="text-center bg-white"
                  />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-blue-50 font-semibold">
              <td className="border border-gray-200 px-4 py-2">Annual Totals</td>
              <td className="border border-gray-200 px-4 py-2 text-center">
                {totals.electricity.toLocaleString()}
              </td>
              <td className="border border-gray-200 px-4 py-2 text-center">
                {gasUnit === 'btu' 
                  ? (totals.gas * 100000).toLocaleString() 
                  : totals.gas.toLocaleString()}
              </td>
              <td className="border border-gray-200 px-4 py-2 text-center">
                {totals.water.toLocaleString()}
              </td>
              <td className="border border-gray-200 px-4 py-2 text-center">
                {totals.peak_demand.toLocaleString()}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="flex flex-wrap gap-4 text-sm text-gray-600">
        <div className="flex items-center gap-2">
          <Badge variant="outline">Conversion</Badge>
          <span>1 Therm = 100,000 BTU</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">Note</Badge>
          <span>Data is stored as therms internally, display unit can be changed</span>
        </div>
      </div>
    </div>
  );
}