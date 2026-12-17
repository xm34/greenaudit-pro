import React from 'react';
import { ResponsiveContainer, BarChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend, Bar } from 'recharts';
import { Lightbulb } from 'lucide-react';
import ComparisonCard from './ComparisonCard';
import { lightingAnnualHours, ledWattageFactor, CO2_METRIC_TONS_PER_KWH } from '@/components/analysis/EnergyCalculations';

export default function LightingComparison({ audit }) {
  if (!audit || !audit.lighting_systems || audit.lighting_systems.length === 0) {
    return null;
  }

  const electricityRate = audit.energy_data?.electricity_cost_per_kwh || 0.12;

  // Same assumptions as the recommendation engine: real operating days, LED wattage by lamp type
  const annualKwh = (system, factor = 1) =>
    ((parseFloat(system.wattage_per_fixture) || 0) * factor * (parseInt(system.quantity) || 0) * lightingAnnualHours(audit, system)) / 1000;
  const calculateCost = (system) => annualKwh(system) * electricityRate;
  const calculateRecommendedCost = (system) =>
    system.lamp_type === 'led' ? calculateCost(system) : annualKwh(system, ledWattageFactor(system.lamp_type)) * electricityRate;
  const calculateEnergySavings = (system) =>
    system.lamp_type === 'led' ? 0 : annualKwh(system) - annualKwh(system, ledWattageFactor(system.lamp_type));

  const totalExistingCost = audit.lighting_systems.reduce((sum, sys) => sum + calculateCost(sys), 0);
  const totalRecommendedCost = audit.lighting_systems.reduce((sum, sys) => sum + calculateRecommendedCost(sys), 0);
  const potentialSavings = totalExistingCost - totalRecommendedCost;
  
  // Calculate total energy savings and CO2 reduction
  const totalEnergySavings = audit.lighting_systems.reduce((sum, sys) => sum + calculateEnergySavings(sys), 0);
  const co2Reduction = totalEnergySavings * CO2_METRIC_TONS_PER_KWH; // metric tons

  const chartData = [
    { name: 'Lighting', 'Current Annual Cost': totalExistingCost.toFixed(0), 'Recommended Annual Cost': totalRecommendedCost.toFixed(0) },
  ];

  return (
    <ComparisonCard
      title="Lighting Efficiency"
      description="Comparison of current lighting costs vs. high-efficiency LED upgrades."
      icon={Lightbulb}
    >
      <div style={{ width: '100%', height: 300 }}>
        <ResponsiveContainer>
          <BarChart data={chartData} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis tickFormatter={(value) => `$${value}`} />
            <Tooltip formatter={(value) => `$${Number(value).toLocaleString()}`} />
            <Legend />
            <Bar dataKey="Current Annual Cost" fill="#f59e0b" />
            <Bar dataKey="Recommended Annual Cost" fill="#10b981" />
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
          By upgrading all non-LED fixtures.
        </p>
      </div>
    </ComparisonCard>
  );
}