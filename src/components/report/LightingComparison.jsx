import React from 'react';
import { ResponsiveContainer, BarChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend, Bar } from 'recharts';
import { Lightbulb } from 'lucide-react';
import ComparisonCard from './ComparisonCard';

export default function LightingComparison({ audit }) {
  if (!audit || !audit.lighting_systems || audit.lighting_systems.length === 0) {
    return null;
  }

  const electricityRate = audit.energy_data?.electricity_cost_per_kwh || 0.12;

  const calculateCost = (system) => {
    const watts = parseFloat(system.wattage_per_fixture) || 0;
    const quantity = parseInt(system.quantity) || 0;
    const hours = parseFloat(system.hours_per_day) || 8;
    const kwhPerYear = (watts * quantity * hours * 365) / 1000;
    return kwhPerYear * electricityRate;
  };
  
  const calculateRecommendedCost = (system) => {
    if (system.lamp_type === 'led') {
      return calculateCost(system); // Already efficient
    }
    // Assume 75% reduction for non-LED
    const watts = (parseFloat(system.wattage_per_fixture) || 0) * 0.25;
    const quantity = parseInt(system.quantity) || 0;
    const hours = parseFloat(system.hours_per_day) || 8;
    const kwhPerYear = (watts * quantity * hours * 365) / 1000;
    return kwhPerYear * electricityRate;
  };

  const calculateEnergySavings = (system) => {
    if (system.lamp_type === 'led') return 0; // Already efficient
    
    const currentWatts = (parseFloat(system.wattage_per_fixture) || 0) * (parseInt(system.quantity) || 0);
    const newWatts = currentWatts * 0.25; // LED uses 75% less energy
    const hours = parseFloat(system.hours_per_day) || 8;
    const kwhSavings = ((currentWatts - newWatts) * hours * 365) / 1000;
    return kwhSavings;
  };

  const totalExistingCost = audit.lighting_systems.reduce((sum, sys) => sum + calculateCost(sys), 0);
  const totalRecommendedCost = audit.lighting_systems.reduce((sum, sys) => sum + calculateRecommendedCost(sys), 0);
  const potentialSavings = totalExistingCost - totalRecommendedCost;
  
  // Calculate total energy savings and CO2 reduction
  const totalEnergySavings = audit.lighting_systems.reduce((sum, sys) => sum + calculateEnergySavings(sys), 0);
  const co2Reduction = (totalEnergySavings * 0.85) / 2000; // 0.85 lbs CO2/kWh, convert to tons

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