
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  Search, 
  Filter, 
  Star, 
  Zap, 
  DollarSign, 
  Calendar,
  CheckCircle,
  ExternalLink,
  Loader2
} from "lucide-react";
import { getEquipmentData } from "@/functions/getEquipmentData";

export default function EnhancedEquipmentSelector({ 
  equipmentType, 
  onEquipmentSelect, 
  currentEquipment,
  capacityRange 
}) {
  const [searchResults, setSearchResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [filters, setFilters] = useState({
    manufacturer: '',
    capacity_min: '',
    capacity_max: '',
    efficiency_min: '',
    energy_star_only: false
  });
  const [selectedEquipment, setSelectedEquipment] = useState(currentEquipment);
  const [dataSources, setDataSources] = useState([]);

  // Memoize handleSearch to ensure a stable function reference
  const handleSearch = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const searchParams = {
        equipment_type: equipmentType,
        manufacturer: filters.manufacturer,
        capacity_range: filters.capacity_min && filters.capacity_max 
          ? `${filters.capacity_min}-${filters.capacity_max}`
          : capacityRange
      };

      const response = await getEquipmentData(searchParams);
      
      if (response.data.success) {
        let results = response.data.equipment;
        
        // Apply client-side filters
        if (filters.efficiency_min) {
          results = results.filter(eq => 
            (eq.efficiency_numeric || 0) >= parseFloat(filters.efficiency_min)
          );
        }
        
        if (filters.energy_star_only) {
          results = results.filter(eq => eq.energy_star);
        }
        
        setSearchResults(results);
        setDataSources(response.data.data_sources || []);
      } else {
        throw new Error(response.data.error);
      }
    } catch (error) {
      console.error('Equipment search failed:', error);
      setSearchResults([]);
    }
    setIsLoading(false);
  }, [
    equipmentType,
    capacityRange,
    filters.manufacturer,
    filters.capacity_min,
    filters.capacity_max,
    filters.efficiency_min,
    filters.energy_star_only,
    // getEquipmentData, setSearchResults, setDataSources, setIsLoading are stable function references or imported and assumed stable.
    // They are not listed here as they don't change across renders or are memoized by React itself.
  ]);

  useEffect(() => {
    // Load equipment data when component mounts or equipmentType changes
    if (equipmentType) {
      handleSearch();
    }
  }, [equipmentType, handleSearch]); // handleSearch is now a stable reference due to useCallback, so including it here is safe and correct.

  const handleEquipmentSelect = (equipment) => {
    setSelectedEquipment(equipment);
    onEquipmentSelect({
      system_name: equipment.model,
      system_type: equipment.category,
      fuel_type: equipment.fuel_type,
      capacity_btu: equipment.capacity_btu,
      efficiency_rating: equipment.efficiency_rating,
      manufacturer: equipment.manufacturer,
      model: equipment.model,
      estimated_cost: equipment.estimated_cost,
      typical_lifespan: equipment.typical_lifespan,
      energy_star: equipment.energy_star,
      specifications: equipment.specifications,
      data_source: equipment.source
    });
  };

  const getEfficiencyBadgeColor = (efficiency) => {
    if (!efficiency) return "bg-gray-100 text-gray-800";
    if (efficiency >= 16 || efficiency >= 90) return "bg-green-100 text-green-800"; // Assuming 16 for SEER/HSPF, 90 for AFUE/thermal efficiency
    if (efficiency >= 14 || efficiency >= 80) return "bg-yellow-100 text-yellow-800";
    return "bg-red-100 text-red-800";
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Search className="w-5 h-5" />
          Equipment Database Search
          {dataSources.length > 0 && (
            <div className="flex gap-1 ml-auto">
              {dataSources.map(source => (
                <Badge key={source} variant="outline" className="text-xs">
                  {source}
                </Badge>
              ))}
            </div>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Search Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
          <div className="space-y-2">
            <Label>Manufacturer</Label>
            <Input
              value={filters.manufacturer}
              onChange={(e) => setFilters({...filters, manufacturer: e.target.value})}
              placeholder="e.g., Carrier, Trane"
            />
          </div>
          <div className="space-y-2">
            <Label>Capacity Range (BTU/hr)</Label>
            <div className="flex gap-2">
              <Input
                type="number"
                placeholder="Min"
                value={filters.capacity_min}
                onChange={(e) => setFilters({...filters, capacity_min: e.target.value})}
              />
              <Input
                type="number"
                placeholder="Max"
                value={filters.capacity_max}
                onChange={(e) => setFilters({...filters, capacity_max: e.target.value})}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Min Efficiency</Label>
            <Input
              type="number"
              placeholder="e.g., 16 SEER"
              value={filters.efficiency_min}
              onChange={(e) => setFilters({...filters, efficiency_min: e.target.value})}
            />
          </div>
        </div>

        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="energy-star"
              checked={filters.energy_star_only}
              onChange={(e) => setFilters({...filters, energy_star_only: e.target.checked})}
            />
            <label htmlFor="energy-star" className="flex items-center gap-1">
              <Star className="w-4 h-4 text-blue-600" />
              ENERGY STAR only
            </label>
          </div>
          <Button onClick={handleSearch} disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Searching...
              </>
            ) : (
              <>
                <Search className="w-4 h-4 mr-2" />
                Search Equipment
              </>
            )}
          </Button>
        </div>

        {/* Current Selection */}
        {selectedEquipment && (
          <Alert className="border-green-200 bg-green-50">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              Selected: <strong>{selectedEquipment.manufacturer} {selectedEquipment.model}</strong>
              {selectedEquipment.energy_star && <Star className="inline w-4 h-4 ml-1 text-blue-600" />}
            </AlertDescription>
          </Alert>
        )}

        {/* Search Results */}
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <h4 className="font-semibold">
              Search Results ({searchResults.length} found)
            </h4>
            {searchResults.length > 0 && (
              <Badge variant="outline">
                Sorted by efficiency (highest first)
              </Badge>
            )}
          </div>

          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
            </div>
          ) : searchResults.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No equipment found. Try adjusting your search criteria.
            </div>
          ) : (
            <div className="max-h-96 overflow-y-auto space-y-2">
              {searchResults.map((equipment, index) => (
                <Card 
                  key={index}
                  className={`cursor-pointer transition-all hover:shadow-md ${
                    selectedEquipment?.model === equipment.model ? 'ring-2 ring-green-500' : ''
                  }`}
                  onClick={() => handleEquipmentSelect(equipment)}
                >
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h5 className="font-semibold flex items-center gap-2">
                          {equipment.manufacturer} {equipment.model}
                          {equipment.energy_star && (
                            <Star className="w-4 h-4 text-blue-600 fill-current" />
                          )}
                        </h5>
                        <div className="text-sm text-gray-600 flex items-center gap-1">
                          <ExternalLink className="w-3 h-3" />
                          {equipment.source}
                        </div>
                      </div>
                      <Badge className={getEfficiencyBadgeColor(equipment.efficiency_numeric)}>
                        {equipment.efficiency_rating}
                      </Badge>
                    </div>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
                      <div className="flex items-center gap-1">
                        <Zap className="w-3 h-3 text-orange-500" />
                        {equipment.capacity_btu?.toLocaleString()} BTU/hr
                      </div>
                      <div className="flex items-center gap-1">
                        <DollarSign className="w-3 h-3 text-green-500" />
                        ~${equipment.estimated_cost?.toLocaleString()}
                      </div>
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-blue-500" />
                        {equipment.typical_lifespan} years
                      </div>
                      <div className="text-gray-600">
                        {equipment.fuel_type?.replace('_', ' ')}
                      </div>
                    </div>

                    {equipment.specifications && Object.keys(equipment.specifications).length > 0 && (
                      <div className="mt-2 pt-2 border-t border-gray-100">
                        <div className="flex flex-wrap gap-2">
                          {Object.entries(equipment.specifications).map(([key, value]) => 
                            value && (
                              <Badge key={key} variant="outline" className="text-xs">
                                {key.toUpperCase()}: {value}
                              </Badge>
                            )
                          )}
                        </div>
                      </div>
                    )}

                    {equipment.notes && (
                      <div className="mt-2 text-xs text-gray-500">
                        {equipment.notes}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
