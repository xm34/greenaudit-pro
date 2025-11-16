
import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Sun, Zap, DollarSign, Loader2, MapPin, Settings } from "lucide-react";
import { getPVWattsData } from "@/functions/getPVWattsData";

// Fallback solar irradiance data
const fallbackSolarIrradiance = {
  "New York": 4.2, "Los Angeles": 5.6, "Chicago": 4.1, "Houston": 4.8,
  "Phoenix": 6.5, "Philadelphia": 4.3, "San Antonio": 5.1, "San Diego": 5.7,
  "Dallas": 5.0, "San Jose": 5.4, "Default": 4.5
};

const cityCoordinates = {
  "Phoenix": { lat: 33.4484, lon: -112.0740 },
  "Los Angeles": { lat: 34.0522, lon: -118.2437 },
  "San Diego": { lat: 32.7157, lon: -117.1611 },
  "Las Vegas": { lat: 36.1699, lon: -115.1398 },
  "Denver": { lat: 39.7392, lon: -104.9903 },
  "New York": { lat: 40.7128, lon: -74.0060 },
  "Chicago": { lat: 41.8781, lon: -87.6298 },
  "Houston": { lat: 29.7604, lon: -95.3698 },
  "Default": { lat: 39.0458, lon: -76.6413 }
};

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
  const [manualLat, setManualLat] = useState('');
  const [manualLon, setManualLon] = useState('');
  const [useManualLocation, setUseManualLocation] = useState(false);

  const getLocationCoordinates = () => {
    if (useManualLocation && manualLat && manualLon) {
      return { lat: parseFloat(manualLat), lon: parseFloat(manualLon) };
    }
    const city = data?.location?.city;
    if (city && cityCoordinates[city]) {
      return cityCoordinates[city];
    }
    return cityCoordinates.Default;
  };

  const calculateWithFallback = () => {
    const annualConsumption = parseFloat(data?.energy_data?.annual_electricity_kwh) || 0;
    const electricityCost = parseFloat(data?.energy_data?.electricity_cost_per_kwh) || 0.12;

    if (annualConsumption === 0) {
      updateData({
        solar_potential: {
          ...(data?.solar_potential || {}),
          system_size_kw: 0,
          panel_area_sqft: 0,
          estimated_cost: 0,
          annual_production_kwh: 0,
          payback_period_years: 0,
          lifetime_savings: 0,
          capacity_factor_percent: 0, // Added capacity_factor_percent
          data_source: 'Enter annual electricity usage'
        }
      });
      return;
    }
    
    const targetProduction = annualConsumption * (electricityOffset / 100);
    const city = data?.location?.city?.split(',')[0];
    const dailyIrradiance = fallbackSolarIrradiance[city] || fallbackSolarIrradiance.Default;
    const trackingType = data?.solar_potential?.tracking_type || 'fixed';
    const trackingFactor = trackingType === 'single_axis' ? 1.25 : trackingType === 'dual_axis' ? 1.40 : 1.0;

    const panelEfficiency = 0.20;
    const systemSizeKw = targetProduction / (dailyIrradiance * 365 * panelEfficiency * trackingFactor * 0.85);
    
    // Calculate capacity factor: (Annual Production kWh) / (System Size kW × 8760 hours)
    const capacityFactor = (systemSizeKw > 0) ? (targetProduction / (systemSizeKw * 8760)) * 100 : 0; // Avoid division by zero
    
    const costPerWatt = getCostPerWatt(systemSizeKw);
    const panelAreaSqFt = (systemSizeKw * 1000) / (1000 * panelEfficiency) * 10.764;
    const estimatedCost = systemSizeKw * 1000 * costPerWatt;
    const annualSavings = targetProduction * electricityCost;
    const paybackPeriodYears = annualSavings > 0 ? estimatedCost / annualSavings : 0;
    const lifetimeSavings = (annualSavings * 25) - estimatedCost;

    updateData({
      solar_potential: {
        ...(data?.solar_potential || {}),
        system_size_kw: parseFloat(systemSizeKw.toFixed(2)),
        panel_area_sqft: parseFloat(panelAreaSqFt.toFixed(0)),
        estimated_cost: parseFloat(estimatedCost.toFixed(0)),
        annual_production_kwh: parseFloat(targetProduction.toFixed(0)),
        capacity_factor_percent: parseFloat(capacityFactor.toFixed(1)), // Added capacity_factor_percent
        payback_period_years: parseFloat(paybackPeriodYears.toFixed(1)),
        lifetime_savings: parseFloat(lifetimeSavings.toFixed(0)),
        tracking_type: trackingType,
        data_source: 'Simplified Calculation'
      }
    });
  };

  const calculateWithNREL = async () => {
    const annualConsumption = parseFloat(data?.energy_data?.annual_electricity_kwh) || 0;
    const electricityCost = parseFloat(data?.energy_data?.electricity_cost_per_kwh) || 0.12;

    if (annualConsumption === 0) {
      updateData({
        solar_potential: {
          ...(data?.solar_potential || {}),
          system_size_kw: 0,
          panel_area_sqft: 0,
          estimated_cost: 0,
          annual_production_kwh: 0,
          payback_period_years: 0,
          lifetime_savings: 0,
          capacity_factor_percent: 0, // Ensure capacity_factor_percent is zero
          data_source: 'Enter annual electricity usage'
        }
      });
      return;
    }

    const targetProduction = annualConsumption * (electricityOffset / 100);
    const estimatedSystemSize = targetProduction / 1400; // Heuristic for initial PVWatts call

    if (estimatedSystemSize < 0.5) { // PVWatts might struggle with very small systems
      calculateWithFallback();
      return;
    }

    const coordinates = getLocationCoordinates();
    const trackingType = data?.solar_potential?.tracking_type || 'fixed';
    const arrayTypeMap = { 'fixed': 0, 'single_axis': 1, 'dual_axis': 2 };

    try {
      setIsCalculating(true);
      setCalculationError(null);

      const response = await getPVWattsData({
        lat: coordinates.lat,
        lon: coordinates.lon,
        system_capacity: estimatedSystemSize,
        array_type: arrayTypeMap[trackingType] || 0,
        module_type: 0,
        losses: 14,
        tilt: 20,
        azimuth: 180
      });

      if (response.error || !response.data) {
        throw new Error(response.data?.error || 'NREL API failed');
      }

      const nrelData = response.data;
      setPvwattsData(nrelData);

      const actualProductionPerKW = nrelData.system_metrics.annual_production_kwh / nrelData.system_metrics.system_size_kw;
      const requiredSystemSize = targetProduction / actualProductionPerKW;
      const costPerWatt = getCostPerWatt(requiredSystemSize);
      const scaleFactor = requiredSystemSize / nrelData.system_metrics.system_size_kw;

      const finalMetrics = {
        system_size_kw: parseFloat(requiredSystemSize.toFixed(2)),
        panel_area_sqft: Math.round(nrelData.system_metrics.panel_area_sqft * scaleFactor),
        annual_production_kwh: Math.round(targetProduction),
        capacity_factor_percent: nrelData.system_metrics.capacity_factor_percent,
        estimated_cost: Math.round(requiredSystemSize * 1000 * costPerWatt),
        annual_savings: Math.round(targetProduction * electricityCost),
        tracking_type: trackingType,
        data_source: 'NREL PVWatts'
      };

      finalMetrics.payback_period_years = finalMetrics.annual_savings > 0 ? 
        parseFloat((finalMetrics.estimated_cost / finalMetrics.annual_savings).toFixed(1)) : 0;
      finalMetrics.lifetime_savings = Math.round((finalMetrics.annual_savings * 25) - finalMetrics.estimated_cost);

      updateData({
        solar_potential: {
          ...(data?.solar_potential || {}),
          ...finalMetrics
        }
      });

    } catch (error) {
      console.error('NREL PVWatts failed:', error);
      setCalculationError(error.message || "NREL calculation failed");
      calculateWithFallback();
    } finally {
      setIsCalculating(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (useNRELData) {
        calculateWithNREL();
      } else {
        calculateWithFallback();
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [electricityOffset, data?.solar_potential?.tracking_type, useNRELData, useManualLocation, manualLat, manualLon, data?.energy_data?.annual_electricity_kwh]);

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

  const currentLocation = getLocationCoordinates();

  return (
    <div className="space-y-6">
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
                onValueChange={(value) => updateData({ solar_potential: { ...(data?.solar_potential || {}), tracking_type: value }})}
              >
                <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                  <SelectValue placeholder="Select tracking type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fixed">Fixed Mount</SelectItem>
                  <SelectItem value="single_axis">Single-Axis (+25%)</SelectItem>
                  <SelectItem value="dual_axis">Dual-Axis (+40%)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">System Cost ($/Watt)</Label>
              <Input
                type="number"
                value={getCostPerWatt(system_size_kw || 0)}
                readOnly
                className="bg-slate-100 border-slate-300 text-slate-900 font-semibold"
              />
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
                  className={useNRELData ? "bg-blue-600 text-white" : ""}
                >
                  {isCalculating && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  NREL PVWatts
                </Button>
                <Button
                  variant={!useNRELData ? "default" : "outline"}
                  size="sm"
                  onClick={() => setUseNRELData(false)}
                  className={!useNRELData ? "bg-blue-600 text-white" : ""}
                >
                  Simple Calc
                </Button>
              </div>
            </div>

            <div className="flex items-center gap-2 text-sm text-slate-600">
              <MapPin className="w-4 h-4" />
              <span>Location: {data?.location?.city || 'Unknown'} ({currentLocation.lat.toFixed(4)}, {currentLocation.lon.toFixed(4)})</span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={useManualLocation}
                  onChange={(e) => setUseManualLocation(e.target.checked)}
                />
                <Label className="text-sm text-slate-900">Override coordinates</Label>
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
                <p className="text-sm text-red-700"><strong>Error:</strong> {calculationError}</p>
                <p className="text-xs text-red-600 mt-1">Using simplified calculation.</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="bg-green-50 border border-green-200 shadow-lg">
        <CardHeader className="border-b border-green-200">
          <CardTitle className="flex items-center gap-2 text-green-800">
            <Zap className="w-5 h-5" />
            System Sizing & Production
            <span className="text-sm font-normal text-green-600">({data_source})</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-6">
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
                <p className="text-slate-600">POA Irradiance</p>
                <p className="font-semibold text-slate-900">{pvwattsData.pvwatts_data?.annual_poa_irradiance?.toFixed(0) || 'N/A'} kWh/m²</p>
              </div>
              <div>
                <p className="text-slate-600">Solar Radiation</p>
                <p className="font-semibold text-slate-900">{pvwattsData.pvwatts_data?.solrad_annual?.toFixed(1) || 'N/A'} kWh/m²/day</p>
              </div>
              <div>
                <p className="text-slate-600">Location</p>
                <p className="font-semibold text-slate-900">{pvwattsData.inputs_used?.latitude?.toFixed(2) || 'N/A'}°, {pvwattsData.inputs_used?.longitude?.toFixed(2) || 'N/A'}°</p>
              </div>
              <div>
                <p className="text-slate-600">System Losses</p>
                <p className="font-semibold text-slate-900">{pvwattsData.inputs_used?.losses || 'N/A'}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
