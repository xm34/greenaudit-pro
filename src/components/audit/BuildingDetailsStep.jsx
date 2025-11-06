import React, { useEffect } from 'react';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Sparkles, Info } from "lucide-react";
import { getClimateZoneFromState, getBuildingDefaults } from './LocationLookupHelper';
import UnitConversionHelper from './UnitConversionHelper';

// IECC Climate Zones for the US
const climateZones = [
  "1A", "1B", "2A", "2B", "3A", "3B", "3C",
  "4A", "4B", "4C", "5A", "5B", "6A", "6B", "7", "8"
];

export default function BuildingDetailsStep({ data, updateData }) {
  const [autoFillApplied, setAutoFillApplied] = React.useState(false);

  // Auto-detect climate zone when state changes
  useEffect(() => {
    if (data.location?.state && !data.location?.climate_zone) {
      const detectedZone = getClimateZoneFromState(data.location.state);
      updateLocation('climate_zone', detectedZone);
      setAutoFillApplied(true);
      setTimeout(() => setAutoFillApplied(false), 3000);
    }
  }, [data.location?.state]);

  const updateLocation = (field, value) => {
    updateData({
      location: {
        ...data.location,
        [field]: value
      }
    });
  };

  const applyBuildingDefaults = () => {
    if (!data.building_type) return;
    
    const defaults = getBuildingDefaults(data.building_type);
    updateData({
      occupancy_hours: {
        hours_per_day: defaults.occupancy.hours_per_day.toString(),
        days_per_week: defaults.occupancy.days_per_week.toString(),
        weeks_per_year: defaults.occupancy.weeks_per_year.toString()
      }
    });
    
    setAutoFillApplied(true);
    setTimeout(() => setAutoFillApplied(false), 3000);
  };

  return (
    <div className="space-y-6">
      {autoFillApplied && (
        <Alert className="border-green-200 bg-green-50">
          <Sparkles className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            Smart defaults applied based on location and building type!
          </AlertDescription>
        </Alert>
      )}

      <UnitConversionHelper />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <Label htmlFor="floor_area">Floor Area (sq ft)</Label>
          <Input
            id="floor_area"
            type="number"
            value={data.floor_area}
            onChange={(e) => updateData({ floor_area: e.target.value })}
            placeholder="e.g., 50000"
            className="bg-white"
          />
          <p className="text-xs text-gray-500">
            {data.floor_area ? `≈ ${(parseFloat(data.floor_area) * 0.092903).toFixed(0)} m²` : 'Enter area for conversion'}
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="year_built">Year Built</Label>
          <Input
            id="year_built"
            type="number"
            value={data.year_built}
            onChange={(e) => updateData({ year_built: e.target.value })}
            placeholder="e.g., 1995"
            className="bg-white"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="number_of_stories">Number of Stories</Label>
          <Input
            id="number_of_stories"
            type="number"
            value={data.number_of_stories}
            onChange={(e) => updateData({ number_of_stories: e.target.value })}
            placeholder="e.g., 3"
            className="bg-white"
          />
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-semibold text-gray-900">Building Location</h3>
          {data.building_type && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={applyBuildingDefaults}
              className="gap-2"
            >
              <Sparkles className="w-4 h-4" />
              Apply Smart Defaults
            </Button>
          )}
        </div>
        
        <div className="space-y-2">
          <Label htmlFor="address">Street Address</Label>
          <Input
            id="address"
            value={data.location.address}
            onChange={(e) => updateLocation('address', e.target.value)}
            placeholder="e.g., 123 Main Street"
            className="bg-white"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="city">City *</Label>
            <Input
              id="city"
              value={data.location.city}
              onChange={(e) => updateLocation('city', e.target.value)}
              placeholder="e.g., Las Cruces"
              className="bg-white"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="state">State</Label>
            <Input
              id="state"
              value={data.location.state}
              onChange={(e) => updateLocation('state', e.target.value.toUpperCase())}
              placeholder="e.g., NM"
              maxLength={2}
              className="bg-white"
            />
            <p className="text-xs text-gray-500">2-letter code (auto-detects climate zone)</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="zip_code">ZIP Code</Label>
            <Input
              id="zip_code"
              value={data.location.zip_code}
              onChange={(e) => updateLocation('zip_code', e.target.value)}
              placeholder="e.g., 88001"
              className="bg-white"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="climate_zone">
            Climate Zone
            {data.location?.state && (
              <span className="ml-2 text-xs text-green-600">(Auto-detected)</span>
            )}
          </Label>
          <Select
            value={data.location.climate_zone}
            onValueChange={(value) => updateLocation('climate_zone', value)}
          >
            <SelectTrigger className="bg-white" id="climate_zone">
              <SelectValue placeholder="Select climate zone" />
            </SelectTrigger>
            <SelectContent>
              {climateZones.map(zone => (
                <SelectItem key={zone} value={zone}>
                  {zone}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Alert className="border-blue-200 bg-blue-50">
        <Info className="h-4 w-4 text-blue-600" />
        <AlertDescription>
          <strong>Tip:</strong> Enter your state code (e.g., NM, TX, CA) to automatically detect the climate zone and suggested building codes.
        </AlertDescription>
      </Alert>
    </div>
  );
}