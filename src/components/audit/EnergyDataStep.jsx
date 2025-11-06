import React, { useState } from 'react';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Zap, DollarSign, Droplets, BarChart2, Globe } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import MonthlyUsageTable from './MonthlyUsageTable';
import { Button } from "@/components/ui/button";
import { getUtilityRates } from "@/functions/getUtilityRates";
import UtilityBillUpload from './UtilityBillUpload';
import IntervalDataUploader from './IntervalDataUploader'; // Import new component


export default function EnergyDataStep({ data, updateData }) {
  const [isFetchingRates, setIsFetchingRates] = useState(false);
  const [fetchError, setFetchError] = useState('');

  const updateEnergyData = (field, value) => {
    updateData({
      energy_data: {
        ...data.energy_data,
        [field]: value
      }
    });
  };

  const updateMonthlyData = (monthlyData) => {
    updateData({
      energy_data: {
        ...data.energy_data,
        monthly_utility_data: monthlyData
      }
    });
  };
  
  const handleFetchRates = async () => {
    setIsFetchingRates(true);
    setFetchError('');
    const location = data.location;
    if (!location || !location.city || !location.state) {
        setFetchError("Please enter at least a city and state in the 'Building Details' step first.");
        setIsFetchingRates(false);
        return;
    }

    try {
        // Try with full address first, then fallback to city/state
        let addressString;
        if (location.address && location.zip_code) {
            addressString = `${location.address}, ${location.city}, ${location.state} ${location.zip_code}`;
        } else {
            addressString = `${location.city}, ${location.state}`;
        }
        
        const { data: responseData } = await getUtilityRates({ address: addressString });
        
        const rates = responseData.rates;
        const message = responseData.message;
        const source = responseData.source;

        if (rates) {
            const updatedEnergyData = { ...data.energy_data };

            // Update rates from API response
            if (rates.electricity_cost_per_kwh) {
                updatedEnergyData.electricity_cost_per_kwh = parseFloat(rates.electricity_cost_per_kwh).toFixed(4);
            }
            
            if (rates.gas_cost_per_therm) {
                updatedEnergyData.gas_cost_per_therm = parseFloat(rates.gas_cost_per_therm).toFixed(3);
            }

            // Store the full rate data for future use
            if (rates.utility_rate_data) {
                updatedEnergyData.utility_rate_data = rates.utility_rate_data;
            }

            updateData({
                energy_data: updatedEnergyData
            });
            
            // Show appropriate success message based on source
            if (source === 'nrel_api') {
                setFetchError("✅ Official utility rates retrieved successfully!");
            } else if (source === 'regional_average') {
                setFetchError(`✅ ${message || 'Regional average rates applied successfully!'}`);
            } else {
                setFetchError(`✅ ${message || 'Utility rates updated successfully!'}`);
            }
        } else {
            setFetchError("Unable to retrieve utility rates. Please enter rates manually.");
        }

    } catch (err) {
        console.error("Failed to fetch rates:", err);
        setFetchError("Unable to fetch utility rates. Please enter rates manually.");
    } finally {
        setIsFetchingRates(false);
    }
  };

  const handleBillDataExtracted = (extractedData) => {
    const updatedEnergyData = { ...data.energy_data };
    
    // Apply electricity data
    if (extractedData.electricity) {
      if (extractedData.electricity.usage_kwh !== undefined && extractedData.electricity.usage_kwh !== null) {
        updatedEnergyData.annual_electricity_kwh = extractedData.electricity.usage_kwh.toString();
      }
      if (extractedData.electricity.rate_per_kwh !== undefined && extractedData.electricity.rate_per_kwh !== null) {
        updatedEnergyData.electricity_cost_per_kwh = extractedData.electricity.rate_per_kwh.toString();
      }
      if (extractedData.electricity.peak_demand_kw !== undefined && extractedData.electricity.peak_demand_kw !== null) {
        updatedEnergyData.peak_demand_kw = extractedData.electricity.peak_demand_kw.toString();
      }
    }
    
    // Apply gas data
    if (extractedData.gas) {
      if (extractedData.gas.usage_therms !== undefined && extractedData.gas.usage_therms !== null) {
        updatedEnergyData.annual_gas_therms = extractedData.gas.usage_therms.toString();
      }
      if (extractedData.gas.rate_per_therm !== undefined && extractedData.gas.rate_per_therm !== null) {
        updatedEnergyData.gas_cost_per_therm = extractedData.gas.rate_per_therm.toString();
      }
    }
    
    // Apply monthly data if available
    if (extractedData.monthly_data && extractedData.monthly_data.length > 0) {
      const monthNames = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
      ];
      
      const updatedMonthlyData = monthNames.map((monthName, index) => {
        const extractedMonth = extractedData.monthly_data.find(m => 
          m.month && m.month.toLowerCase().includes(monthName.toLowerCase().substring(0, 3))
        ) || extractedData.monthly_data[index];
        
        return {
          month: monthName,
          electricity_kwh: extractedMonth?.electricity_kwh !== undefined && extractedMonth?.electricity_kwh !== null ? extractedMonth.electricity_kwh.toString() : "",
          gas_therms: extractedMonth?.gas_therms !== undefined && extractedMonth?.gas_therms !== null ? extractedMonth.gas_therms.toString() : "",
          water_gallons: "", // Not typically on utility bills
          peak_demand_kw: extractedMonth?.peak_demand_kw !== undefined && extractedMonth?.peak_demand_kw !== null ? extractedMonth.peak_demand_kw.toString() : "",
        };
      });
      
      updatedEnergyData.monthly_utility_data = updatedMonthlyData;
    }
    
    updateData({
      energy_data: updatedEnergyData
    });
  };


  const chartData = data.energy_data.monthly_utility_data?.map(d => ({
    ...d,
    month: d.month.substring(0, 3)
  }));

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <p className="text-gray-600">
          Upload your utility bills for automatic data extraction, or enter monthly/annual energy usage and cost data manually.
        </p>
      </div>

      {/* New Utility Bill Upload Component */}
      <UtilityBillUpload onDataExtracted={handleBillDataExtracted} />
      
      {/* New Interval Data Upload Component */}
      <IntervalDataUploader auditData={data} updateData={updateData} />

      <Card>
        <CardHeader>
           <div className="flex justify-between items-center">
            <CardTitle className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-blue-600" />
                Monthly Utility Consumption
            </CardTitle>
            <Button onClick={handleFetchRates} disabled={isFetchingRates} variant="outline" size="sm">
                <Globe className={`w-4 h-4 mr-2 ${isFetchingRates ? 'animate-spin' : ''}`} />
                {isFetchingRates ? 'Fetching...' : 'Fetch Local Utility Rates'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {fetchError && <p className="text-red-500 text-sm mb-4">{fetchError}</p>}
          <MonthlyUsageTable 
            monthlyData={data.energy_data.monthly_utility_data || []}
            onUpdate={updateMonthlyData}
          />
        </CardContent>
      </Card>
      
      {chartData && chartData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-green-600" />
              Consumption Analysis
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-8">
            <div>
              <h4 className="font-semibold mb-4 text-center">Monthly Electricity Usage (kWh)</h4>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="electricity_kwh" fill="#3b82f6" name="Electricity" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div>
              <h4 className="font-semibold mb-4 text-center">Monthly Gas Usage (Therms)</h4>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="gas_therms" fill="#f97316" name="Natural Gas" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div>
              <h4 className="font-semibold mb-4 text-center">Monthly Water Usage (Gallons)</h4>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="water_gallons" fill="#06b6d4" name="Water" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Energy Costs Section */}
      <Card className="bg-green-50 border-green-200">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-green-800">
            <DollarSign className="w-5 h-5" />
            Utility Rates & Other Info
          </CardTitle>
        </CardHeader>
        <CardContent>
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="electricity_cost">Electricity Cost ($/kWh)</Label>
              <Input
                id="electricity_cost"
                type="number"
                step="0.001"
                value={data.energy_data.electricity_cost_per_kwh}
                onChange={(e) => updateEnergyData('electricity_cost_per_kwh', e.target.value)}
                placeholder="e.g., 0.12"
                className="bg-white"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="gas_cost">Gas Cost ($/Therm)</Label>
              <Input
                id="gas_cost"
                type="number"
                step="0.01"
                value={data.energy_data.gas_cost_per_therm}
                onChange={(e) => updateEnergyData('gas_cost_per_therm', e.target.value)}
                placeholder="e.g., 1.25"
                className="bg-white"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="water_cost">Water Cost ($/Gallon)</Label>
              <Input
                id="water_cost"
                type="number"
                step="0.0001"
                value={data.energy_data.water_cost_per_gallon}
                onChange={(e) => updateEnergyData('water_cost_per_gallon', e.target.value)}
                placeholder="e.g., 0.004"
                className="bg-white"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="sewer_cost">Sewer/Wastewater ($/Gallon)</Label>
              <Input
                id="sewer_cost"
                type="number"
                step="0.0001"
                value={data.energy_data.sewer_cost_per_gallon}
                onChange={(e) => updateEnergyData('sewer_cost_per_gallon', e.target.value)}
                placeholder="e.g., 0.003"
                className="bg-white"
              />
            </div>
            
             <div className="space-y-2">
              <Label htmlFor="peak_demand">Peak Demand (kW)</Label>
              <Input
                id="peak_demand"
                type="number"
                value={data.energy_data.peak_demand_kw}
                onChange={(e) => updateEnergyData('peak_demand_kw', e.target.value)}
                placeholder="e.g., 250"
                className="bg-white"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="water_heating_fuel">Water Heating Fuel Type</Label>
              <select
                id="water_heating_fuel"
                value={data.energy_data.water_heating_fuel || ''}
                onChange={(e) => updateEnergyData('water_heating_fuel', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500"
              >
                <option value="">Select fuel type</option>
                <option value="electricity">Electricity</option>
                <option value="natural_gas">Natural Gas</option>
                <option value="oil">Oil</option>
                <option value="propane">Propane</option>
                <option value="solar">Solar</option>
                <option value="heat_pump">Heat Pump</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}