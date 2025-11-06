import React from 'react';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// IECC Climate Zones for the US
const climateZones = [
  "1A (Hot-Humid)", "1B (Hot-Dry)",
  "2A (Hot-Humid)", "2B (Hot-Dry)",
  "3A (Warm-Humid)", "3B (Warm-Dry)", "3C (Warm-Marine)",
  "4A (Mixed-Humid)", "4B (Mixed-Dry)", "4C (Temperate-Marine)",
  "5A (Cool-Humid)", "5B (Cool-Dry)",
  "6A (Cold-Humid)", "6B (Cold-Dry)",
  "7 (Very Cold)",
  "8 (Subarctic/Arctic)"
];

export default function BuildingDetailsStep({ data, updateData }) {
  const updateLocation = (field, value) => {
    updateData({
      location: {
        ...data.location,
        [field]: value
      }
    });
  };

  return (
    <div className="space-y-6">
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
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-900">Building Location</h3>
        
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
              placeholder="e.g., New York"
              className="bg-white"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="state">State</Label>
            <Input
              id="state"
              value={data.location.state}
              onChange={(e) => updateLocation('state', e.target.value)}
              placeholder="e.g., NY"
              className="bg-white"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="zip_code">ZIP Code</Label>
            <Input
              id="zip_code"
              value={data.location.zip_code}
              onChange={(e) => updateLocation('zip_code', e.target.value)}
              placeholder="e.g., 10001"
              className="bg-white"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="climate_zone">Climate Zone</Label>
          <Select
            value={data.location.climate_zone}
            onValueChange={(value) => updateLocation('climate_zone', value)}
          >
            <SelectTrigger className="bg-white" id="climate_zone">
              <SelectValue placeholder="Select climate zone" />
            </SelectTrigger>
            <SelectContent>
              {climateZones.map(zone => (
                <SelectItem key={zone} value={zone.split(' ')[0]}>
                  {zone}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}