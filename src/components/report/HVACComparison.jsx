import React from 'react';
import { ResponsiveContainer, BarChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend, Bar } from 'recharts';
import { Thermometer } from 'lucide-react';
import ComparisonCard from './ComparisonCard';
import { CO2_METRIC_TONS_PER_KWH, CO2_METRIC_TONS_PER_THERM } from '@/components/analysis/EnergyCalculations';

export default function HVACComparison({ audit }) {
  if (!audit || !audit.energy_data) {
    return null;
  }
  
  const elecCost = (audit.energy_data.annual_electricity_kwh || 0) * (audit.energy_data.electricity_cost_per_kwh || 0.12);
  const gasCost = (audit.energy_data.annual_gas_therms || 0) * (audit.energy_data.gas_cost_per_therm || 1.25);
  
  const totalAnnualEnergyCost = elecCost + gasCost;
  
  // Assumption: HVAC accounts for 45% of total energy costs.
  const hvacEnergyCost = totalAnnualEnergyCost * 0.45;
  
  // Use the audit's own HVAC recommendations when there are any; otherwise assume a 25% gain.
  const hvacRecs = (audit.recommendations || []).filter(r => String(r.category || '').toLowerCase() === 'hvac' && r.estimated_savings > 0);
  const fromRecs = hvacRecs.length > 0;
  const potentialSavings = fromRecs
    ? Math.min(hvacEnergyCost, hvacRecs.reduce((s, r) => s + r.estimated_savings, 0))
    : hvacEnergyCost * 0.25;
  const recommendedHvacCost = hvacEnergyCost - potentialSavings;

  // CO2: from the recommendations, or split the estimate by the building's electric/gas cost shares
  const elecShare = totalAnnualEnergyCost > 0 ? elecCost / totalAnnualEnergyCost : 1;
  const electricityRate = audit.energy_data?.electricity_cost_per_kwh || 0.12;
  const gasRate = audit.energy_data?.gas_cost_per_therm || 1.25;
  const co2Reduction = fromRecs
    ? hvacRecs.reduce((s, r) => s + (r.co2_reduction_tons || 0), 0)
    : ((potentialSavings * elecShare) / electricityRate) * CO2_METRIC_TONS_PER_KWH +
      ((potentialSavings * (1 - elecShare)) / gasRate) * CO2_METRIC_TONS_PER_THERM;

  // Only show chart if there's an actual cost.
  if (hvacEnergyCost === 0) return null;
  
  const chartData = [
    { name: 'HVAC', 'Current Annual Cost': hvacEnergyCost.toFixed(0), 'Recommended Annual Cost': recommendedHvacCost.toFixed(0) },
  ];

  return (
    <ComparisonCard
      title="HVAC Efficiency"
      description="Estimated comparison of current HVAC costs vs. high-efficiency upgrades."
      icon={Thermometer}
    >
      <div style={{ width: '100%', height: 300 }}>
        <ResponsiveContainer>
          <BarChart data={chartData} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis tickFormatter={(value) => `$${value}`} />
            <Tooltip formatter={(value) => `$${Number(value).toLocaleString()}`} />
            <Legend />
            <Bar dataKey="Current Annual Cost" fill="#f43f5e" />
            <Bar dataKey="Recommended Annual Cost" fill="#3b82f6" />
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
          {fromRecs
            ? `Based on ${hvacRecs.length} HVAC recommendation${hvacRecs.length === 1 ? '' : 's'} in this audit.`
            : 'Based on an estimated 25% efficiency gain from new equipment.'}
        </p>
      </div>
    </ComparisonCard>
  );
}