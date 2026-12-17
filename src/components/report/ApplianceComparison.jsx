import React from 'react';
import { ResponsiveContainer, BarChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend, Bar } from 'recharts';
import { Settings } from 'lucide-react';
import ComparisonCard from './ComparisonCard';
import { annualOperatingHours, CO2_METRIC_TONS_PER_KWH } from '@/components/analysis/EnergyCalculations';

export default function ApplianceComparison({ audit }) {
  if (!audit || !audit.appliances_equipment || audit.appliances_equipment.length === 0) {
    return null;
  }

  const electricityRate = audit.energy_data?.electricity_cost_per_kwh || 0.12;

  const calculateCost = (appliance) => {
    const watts = parseFloat(appliance.power_rating_watts) || 0;
    const quantity = parseInt(appliance.quantity) || 0;
    const hours = parseFloat(appliance.typical_hours) || parseFloat(appliance.hours_per_day) || 4; // hours per day
    const kwhPerYear = (watts * quantity * annualOperatingHours(audit, hours)) / 1000;
    return kwhPerYear * electricityRate;
  };
  
  const calculateRecommendedCost = (appliance) => {
    if (appliance.energy_star_rated) {
      return calculateCost(appliance);
    }
    // Assume 20% reduction for ENERGY STAR
    return calculateCost(appliance) * 0.80;
  };

  const totalExistingCost = audit.appliances_equipment.reduce((sum, app) => sum + calculateCost(app), 0);
  const totalRecommendedCost = audit.appliances_equipment.reduce((sum, app) => sum + calculateRecommendedCost(app), 0);
  const potentialSavings = totalExistingCost - totalRecommendedCost;
  
  // Calculate CO2 reduction
  const energySavingsKwh = (potentialSavings / electricityRate);
  const co2Reduction = energySavingsKwh * CO2_METRIC_TONS_PER_KWH; // metric tons

  if (totalExistingCost === 0) return null;

  const chartData = [
    { name: 'Appliances', 'Current Annual Cost': totalExistingCost.toFixed(0), 'Recommended Annual Cost': totalRecommendedCost.toFixed(0) },
  ];

  return (
    <ComparisonCard
      title="Appliance & Equipment Efficiency"
      description="Comparison of current appliance costs vs. ENERGY STAR models."
      icon={Settings}
    >
      <div style={{ width: '100%', height: 300 }}>
        <ResponsiveContainer>
          <BarChart data={chartData} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis tickFormatter={(value) => `$${value}`} />
            <Tooltip formatter={(value) => `$${Number(value).toLocaleString()}`} />
            <Legend />
            <Bar dataKey="Current Annual Cost" fill="#8b5cf6" />
            <Bar dataKey="Recommended Annual Cost" fill="#14b8a6" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-4 text-center space-y-2">
        <p className="text-lg font-semibold text-gray-900">
          Potential Annual Savings: <span className="text-green-600">${Math.round(potentialSavings).toLocaleString()}</span>
        </p>
        <p className="text-sm font-medium text-emerald-600">
          CO₂ Reduction: {co2Reduction.toFixed(1)} tons annually
        </p>
        <p className="text-sm text-gray-600">
          By upgrading all non-ENERGY STAR equipment.
        </p>
      </div>
    </ComparisonCard>
  );
}