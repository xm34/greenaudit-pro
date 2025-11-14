
import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Sun, Zap, DollarSign, Calendar, AreaChart, Loader2, MapPin, Settings } from "lucide-react";
import { getPVWattsData } from "@/functions/getPVWattsData";

// Fallback solar irradiance data (used if PVWatts fails)
const fallbackSolarIrradiance = {
  "New York": 4.2,
  "Los Angeles": 5.6,
  "Chicago": 4.1,
  "Houston": 4.8,
  "Phoenix": 6.5,
  "Philadelphia": 4.3,
  "San Antonio": 5.1,
  "San Diego": 5.7,
  "Dallas": 5.0,
  "San Jose": 5.4,
  "Default": 4.5
};

// Location coordinates lookup (simplified - in production you'd use a geocoding service)
const cityCoordinates = {
  "Phoenix": { lat: 33.4484, lon: -112.0740 },
  "Los Angeles": { lat: 34.0522, lon: -118.2437 },
  "San Diego": { lat: 32.7157, lon: -117.1611 },
  "Las Vegas": { lat: 36.1699, lon: -115.1398 },
  "Denver": { lat: 39.7392, lon: -104.9903 },
  "Albuquerque": { lat: 35.0844, lon: -106.6504 },
  "Las Cruces": { lat: 32.3199, lon: -106.7637 },
  "New York": { lat: 40.7128, lon: -74.0060 },
  "Chicago": { lat: 41.8781, lon: -87.6298 },
  "Houston": { lat: 29.7604, lon: -95.3698 },
  "Default": { lat: 39.0458, lon: -76.6413 } // Baltimore, MD
};

// More realistic cost model with economies of scale
const getCostPerWatt = (systemSizeKw) => {
  if (systemSizeKw < 10) return 3.5;
  if (systemSizeKw < 50) return 3.0;
  if (systemSizeKw < 250) return 2.7;
  return 2.5;
};

export default function SolarCalculator({ data, updateData }) {
  const [electricityOffset, setElectricityOffset] = useState(100);
  const [isCalculating, setIsCalculating] = useState(false);
  const [useNRELData, setUseNRELData] = useState(true);
  const [pvwattsData, setPvwattsData] = useState(null);
  const [calculationError, setCalculationError] = useState(null);

  // Manual location override
  const [manualLat, setManualLat] = useState('');
  const [manualLon, setManualLon] = useState('');
  const [useManualLocation, setUseManualLocation] = useState(false);

  const safeUpdateData = useCallback((updates) => {
    if (typeof updateData === 'function') {
      updateData(updates);
    } else {
      console.warn('updateData function not provided to SolarCalculator');
    }
  }, [updateData]);

  const updateSolarData = useCallback((field, value) => {
    safeUpdateData({
      solar_potential: {
        ...(data?.solar_potential || {}),
        [field]: value
      }
    });
  }, [data?.solar_potential, safeUpdateData]);

  const getLocationCoordinates = useCallback(() => {
    if (useManualLocation && manualLat && manualLon) {
      return {
        lat: parseFloat(manualLat),
        lon: parseFloat(manualLon)
      };
    }

    const city = data?.location?.city;
    if (city && cityCoordinates[city]) {
      return cityCoordinates[city];
    }

    // Default fallback
    return cityCoordinates.Default;
  }, [data?.location?.city, useManualLocation, manualLat, manualLon]);

  const calculateWithFallback = useCallback(() => {
    const annualConsumption = parseFloat(data?.energy_data?.annual_electricity_kwh) || 0;
    const electricityCost = parseFloat(data?.energy_data?.electricity_cost_per_kwh) || 0.12;

    if (annualConsumption === 0) {
      // Clear solar data if no consumption data
      safeUpdateData({
        solar_potential: {
          ...(data?.solar_potential || {}),
          system_size_kw: 0,
          panel_area_sqft: 0,
          estimated_cost: 0,
          annual_production_kwh: 0,
          payback_period_years: 0,
          lifetime_savings: 0,
          data_source: 'Enter annual electricity usage to calculate'
        }
      });
      return;
    }
    
    const targetProduction = annualConsumption * (electricityOffset / 100);
    const city = data?.location?.city?.split(',')[0];
    const dailyIrradiance = fallbackSolarIrradiance[city] || fallbackSolarIrradiance.Default;
    
    const trackingType = data?.solar_potential?.tracking_type || 'fixed';
    const trackingEfficiency = {
      fixed: 1.0,
      single_axis: 1.25,
      dual_axis: 1.40
    };
    const trackingFactor = trackingEfficiency[trackingType];

    const panelEfficiency = 0.20;
    // Estimate system size first to determine cost
    const systemSizeKw = targetProduction / (dailyIrradiance * 365 * panelEfficiency * trackingFactor * 0.85);
    const costPerWatt = getCostPerWatt(systemSizeKw);

    const panelAreaSqFt = (systemSizeKw * 1000) / (1000 * panelEfficiency) * 10.764;
    const estimatedCost = systemSizeKw * 1000 * costPerWatt;
    const annualProductionKwh = targetProduction;
    const annualSavings = annualProductionKwh * electricityCost;
    const paybackPeriodYears = annualSavings > 0 ? estimatedCost / annualSavings : 0;
    const lifetimeSavings = (annualSavings * 25) - estimatedCost;

    safeUpdateData({
      solar_potential: {
        ...(data?.solar_potential || {}),
        system_size_kw: parseFloat(systemSizeKw.toFixed(2)),
        panel_area_sqft: parseFloat(panelAreaSqFt.toFixed(0)),
        estimated_cost: parseFloat(estimatedCost.toFixed(0)),
        annual_production_kwh: parseFloat(annualProductionKwh.toFixed(0)),
        payback_period_years: parseFloat(paybackPeriodYears.toFixed(1)),
        lifetime_savings: parseFloat(lifetimeSavings.toFixed(0)),
        tracking_type: trackingType,
        data_source: 'Simplified Calculation'
      }
    });
  }, [data?.energy_data, data?.location, data?.solar_potential, electricityOffset, safeUpdateData]);

  const calculateWithNREL = useCallback(async () => {
    const annualConsumption = parseFloat(data?.energy_data?.annual_electricity_kwh) || 0;
    const electricityCost = parseFloat(data?.energy_data?.electricity_cost_per_kwh) || 0.12;

    if (annualConsumption === 0) {
      // Clear solar data if no consumption data
      safeUpdateData({
        solar_potential: {
          ...(data?.solar_potential || {}),
          system_size_kw: 0,
          panel_area_sqft: 0,
          estimated_cost: 0,
          annual_production_kwh: 0,
          payback_period_years: 0,
          lifetime_savings: 0,
          data_source: 'Enter annual electricity usage to calculate'
        }
      });
      return;
    }

    const targetProduction = annualConsumption * (electricityOffset / 100);
    
    // Estimate initial system size (we'll refine this based on PVWatts results)
    const estimatedSystemSize = targetProduction / 1400; // Rough estimate: 1400 kWh per kW per year

    // Don't proceed if the estimated system size is too small or zero
    if (estimatedSystemSize < 0.5) {
      safeUpdateData({
        solar_potential: {
          ...(data?.solar_potential || {}),
          system_size_kw: 0,
          panel_area_sqft: 0,
          estimated_cost: 0,
          annual_production_kwh: 0,
          payback_period_years: 0,
          lifetime_savings: 0,
          data_source: 'System size too small for calculation'
        }
      });
      return;
    }

    const coordinates = getLocationCoordinates();
    const trackingType = data?.solar_potential?.tracking_type || 'fixed';
    
    // Convert tracking type to PVWatts array_type
    const arrayTypeMap = {
      'fixed': 0,
      'single_axis': 1,
      'dual_axis': 2
    };

    try {
      setIsCalculating(true);
      setCalculationError(null);

      const response = await getPVWattsData({
        lat: coordinates.lat,
        lon: coordinates.lon,
        system_capacity: estimatedSystemSize,
        array_type: arrayTypeMap[trackingType] || 0,
        module_type: 0, // Standard modules
        losses: 14, // Standard system losses
        tilt: 20, // Optimal tilt for most US locations
        azimuth: 180 // South-facing
      });

      if (response.error) {
        throw new Error(response.data?.error || 'NREL API request failed');
      }

      const nrelData = response.data;
      setPvwattsData(nrelData);

      // Calculate actual system size needed based on NREL's capacity factor
      const actualProductionPerKW = nrelData.system_metrics.annual_production_kwh / nrelData.system_metrics.system_size_kw;
      const requiredSystemSize = targetProduction / actualProductionPerKW;

      // Determine cost per watt based on the required system size
      const costPerWatt = getCostPerWatt(requiredSystemSize);

      // Scale all results based on actual required system size
      const scaleFactor = requiredSystemSize / nrelData.system_metrics.system_size_kw;

      const finalMetrics = {
        system_size_kw: parseFloat(requiredSystemSize.toFixed(2)),
        panel_area_sqft: Math.round(nrelData.system_metrics.panel_area_sqft * scaleFactor),
        annual_production_kwh: Math.round(targetProduction),
        capacity_factor_percent: nrelData.system_metrics.capacity_factor_percent,
        estimated_cost: Math.round(requiredSystemSize * 1000 * costPerWatt),
        annual_savings: Math.round(targetProduction * electricityCost),
        payback_period_years: 0, // Will calculate below
        lifetime_savings: 0, // Will calculate below
        tracking_type: trackingType,
        data_source: 'NREL PVWatts'
      };

      // Calculate financial metrics
      finalMetrics.payback_period_years = finalMetrics.annual_savings > 0 ? 
        parseFloat((finalMetrics.estimated_cost / finalMetrics.annual_savings).toFixed(1)) : 0;
      finalMetrics.lifetime_savings = Math.round((finalMetrics.annual_savings * 25) - finalMetrics.estimated_cost);

      safeUpdateData({
        solar_potential: {
          ...(data?.solar_potential || {}),
          ...finalMetrics
        }
      });

    } catch (error) {
      console.error('NREL PVWatts calculation failed:', error);
      
      let errorMessage = "Calculation failed. Please check the console for details.";
      if (error.message.includes("rate limit")) {
          errorMessage = "Rate limit exceeded. Please wait a moment and try again.";
      } else if (error.message) {
          errorMessage = error.message;
      }
      
      setCalculationError(errorMessage);
      // Fall back to simple calculation
      calculateWithFallback();
    } finally {
      setIsCalculating(false);
    }
  }, [data?.energy_data, electricityOffset, getLocationCoordinates, data?.solar_potential, safeUpdateData, calculateWithFallback]);

  // Debounce effect
  useEffect(() => {
    const handler = setTimeout(() => {
      if (useNRELData) {
        calculateWithNREL();
      } else {
        calculateWithFallback();
      }
    }, 500); // 500ms delay

    return () => {
      clearTimeout(handler);
    };
  }, [electricityOffset, data?.solar_potential?.tracking_type, useNRELData, useManualLocation, manualLat, manualLon, calculateWithNREL, calculateWithFallback]);

  const {
    system_size_kw = 0,
    panel_area_sqft = 0,
    estimated_cost = 0,
    annual_production_kwh = 0,
    payback_period_years = 0,
    lifetime_savings = 0,
    capacity_factor_percent = 0,
    data_source = 'Calculating...'
  } = data?.solar_potential || {};

  const currentSystemCostPerWatt = getCostPerWatt(system_size_kw || 0);
  const currentLocation = getLocationCoordinates();

  return (
    <div className="space-y-6">
      {/* Configuration */}
      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-slate-900">
            <Sun className="w-6 h-6 text-yellow-500" />
            Solar PV System Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6 pt-6">
          <div className="space-y-2">
            <Label className="text-slate-900 font-semibold">Electricity Usage to Offset ({electricityOffset}%)</Label>
            <Slider
              value={[electricityOffset]}
              onValueChange={(value) => setElectricityOffset(value[0])}
              max={100}
              step={5}
            />
            <p className="text-sm text-slate-600">
              Offsetting {((parseFloat(data?.energy_data?.annual_electricity_kwh) || 0) * (electricityOffset/100)).toLocaleString()} kWh / year
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Panel Tracking System</Label>
              <Select
                value={data?.solar_potential?.tracking_type || 'fixed'}
                onValueChange={(value) => updateSolarData('tracking_type', value)}
              >
                <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                  <SelectValue placeholder="Select tracking type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fixed">Fixed Mount (Standard)</SelectItem>
                  <SelectItem value="single_axis">Single-Axis Tracking (+25% production)</SelectItem>
                  <SelectItem value="dual_axis">Dual-Axis Tracking (+40% production)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">System Cost ($/Watt)</Label>
              <Input
                type="number"
                value={currentSystemCostPerWatt}
                readOnly
                className="bg-slate-100 border-slate-300 text-slate-900 font-semibold"
              />
              <p className="text-xs text-slate-500">Cost varies by system size (economies of scale).</p>
            </div>
          </div>

          <div className="space-y-4 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <Label className="text-slate-900 font-semibold">Data Source</Label>
              <div className="flex gap-2">
                <Button
                  variant={useNRELData ? "default" : "outline"}
                  size="sm"
                  onClick={() => setUseNRELData(true)}
                  disabled={isCalculating}
                  className={useNRELData ? "bg-gradient-to-r from-blue-500 to-blue-600 text-white" : "border-2 border-slate-200 text-slate-900"}
                >
                  {isCalculating && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  NREL PVWatts (Accurate)
                </Button>
                <Button
                  variant={!useNRELData ? "default" : "outline"}
                  size="sm"
                  onClick={() => setUseNRELData(false)}
                  className={!useNRELData ? "bg-gradient-to-r from-blue-500 to-blue-600 text-white" : "border-2 border-slate-200 text-slate-900"}
                >
                  Simple Calculation
                </Button>
              </div>
            </div>

            <div className="flex items-center gap-2 text-sm text-slate-600">
              <MapPin className="w-4 h-4" />
              <span>
                Location: {data?.location?.city || 'Unknown'} 
                ({currentLocation.lat.toFixed(4)}, {currentLocation.lon.toFixed(4)})
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={useManualLocation}
                  onChange={(e) => setUseManualLocation(e.target.checked)}
                />
                <Label className="text-sm text-slate-900">Override location coordinates</Label>
              </div>
              
              {useManualLocation && (
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    step="0.0001"
                    placeholder="Latitude"
                    value={manualLat}
                    onChange={(e) => setManualLat(e.target.value)}
                    className="bg-white border-slate-300 text-slate-900 text-sm"
                  />
                  <Input
                    type="number"
                    step="0.0001"
                    placeholder="Longitude"
                    value={manualLon}
                    onChange={(e) => setManualLon(e.target.value)}
                    className="bg-white border-slate-300 text-slate-900 text-sm"
                  />
                </div>
              )}
            </div>

            {calculationError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-700">
                  <strong>NREL Data Error:</strong> {calculationError}
                </p>
                <p className="text-xs text-red-600 mt-1">
                  Using simplified calculation as fallback.
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      <Card className="bg-green-50 border border-green-200 shadow-lg">
        <CardHeader className="border-b border-green-200">
          <CardTitle className="flex items-center gap-2 text-green-800">
            <Zap className="w-5 h-5" />
            System Sizing & Production
            <span className="text-sm font-normal text-green-600">
              ({data_source})
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-6 pt-6">
          <div className="text-center p-4 bg-white border border-green-200 rounded-lg">
            <p className="text-sm text-slate-600">System Size</p>
            <p className="text-2xl font-bold text-green-600">{system_size_kw.toLocaleString()} kW</p>
          </div>
          <div className="text-center p-4 bg-white border border-green-200 rounded-lg">
            <p className="text-sm text-slate-600">Required Area</p>
            <p className="text-2xl font-bold text-green-600">{panel_area_sqft.toLocaleString()} sq ft</p>
          </div>
          <div className="text-center p-4 bg-white border border-green-200 rounded-lg">
            <p className="text-sm text-slate-600">Annual Production</p>
            <p className="text-2xl font-bold text-green-600">{annual_production_kwh.toLocaleString()} kWh</p>
          </div>
          {capacity_factor_percent > 0 && (
            <div className="text-center p-4 bg-white border border-green-200 rounded-lg">
              <p className="text-sm text-slate-600">Capacity Factor</p>
              <p className="text-2xl font-bold text-green-600">{capacity_factor_percent}%</p>
            </div>
          )}
        </CardContent>
      </Card>
      
      <Card className="bg-blue-50 border border-blue-200 shadow-lg">
        <CardHeader className="border-b border-blue-200">
          <CardTitle className="flex items-center gap-2 text-blue-800">
            <DollarSign className="w-5 h-5" />
            Financial Analysis (25-Year Lifespan)
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
          <div className="text-center p-4 bg-white border border-blue-200 rounded-lg">
            <p className="text-sm text-slate-600">Estimated Cost</p>
            <p className="text-2xl font-bold text-blue-600">${estimated_cost.toLocaleString()}</p>
          </div>
          <div className="text-center p-4 bg-white border border-blue-200 rounded-lg">
            <p className="text-sm text-slate-600">Payback Period</p>
            <p className="text-2xl font-bold text-blue-600">{payback_period_years.toLocaleString()} years</p>
          </div>
          <div className="text-center p-4 bg-white border border-blue-200 rounded-lg">
            <p className="text-sm text-slate-600">Lifetime Savings</p>
            <p className="text-2xl font-bold text-blue-600">${lifetime_savings.toLocaleString()}</p>
          </div>
        </CardContent>
      </Card>

      {/* Additional NREL Data Display */}
      {pvwattsData && useNRELData && (
        <Card className="bg-yellow-50 border border-yellow-200 shadow-lg">
          <CardHeader className="border-b border-yellow-200">
            <CardTitle className="flex items-center gap-2 text-yellow-800">
              <Settings className="w-5 h-5" />
              NREL PVWatts Detailed Results
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-slate-600">Annual POA Irradiance</p>
                <p className="font-semibold text-slate-900">{pvwattsData.pvwatts_data.annual_poa_irradiance?.toFixed(0)} kWh/m²</p>
              </div>
              <div>
                <p className="text-slate-600">Solar Radiation</p>
                <p className="font-semibold text-slate-900">{pvwattsData.pvwatts_data.solrad_annual?.toFixed(1)} kWh/m²/day</p>
              </div>
              <div>
                <p className="text-slate-600">Location</p>
                <p className="font-semibold text-slate-900">{pvwattsData.inputs_used.latitude.toFixed(2)}°, {pvwattsData.inputs_used.longitude.toFixed(2)}°</p>
              </div>
              <div>
                <p className="text-slate-600">System Losses</p>
                <p className="font-semibold text-slate-900">{pvwattsData.inputs_used.losses}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
