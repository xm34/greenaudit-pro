
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Building2, 
  MapPin, 
  Calendar, 
  User,
  Zap,
  DollarSign,
  Square,
  Sun
} from "lucide-react";

export default function ReviewStep({ data }) {
  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h3 className="text-xl font-semibold text-gray-900 mb-2">Review Your Audit Details</h3>
        <p className="text-gray-600">Please review all information before creating the audit project.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-blue-50 border-blue-200">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-blue-800">
              <Building2 className="w-5 h-5" />
              Project Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-sm text-gray-600">Project Name</p>
              <p className="font-semibold">{data.project_name || "Not specified"}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Building Name</p>
              <p className="font-semibold">{data.building_name || "Not specified"}</p>
            </div>
            {data.client_name && (
              <div>
                <p className="text-sm text-gray-600">Client</p>
                <p className="font-semibold">{data.client_name}</p>
              </div>
            )}
            <div>
              <p className="text-sm text-gray-600">Building Type</p>
              {data.building_type ? (
                <Badge className="bg-blue-100 text-blue-800 border-blue-200">
                  {data.building_type.charAt(0).toUpperCase() + data.building_type.slice(1)}
                </Badge>
              ) : (
                <p className="text-gray-400">Not specified</p>
              )}
            </div>
            {data.audit_date && (
              <div>
                <p className="text-sm text-gray-600">Audit Date</p>
                <p className="font-semibold">{new Date(data.audit_date).toLocaleDateString()}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-green-50 border-green-200">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-green-800">
              <MapPin className="w-5 h-5" />
              Building Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.floor_area && (
              <div>
                <p className="text-sm text-gray-600">Floor Area</p>
                <p className="font-semibold">{parseFloat(data.floor_area).toLocaleString()} sq ft</p>
              </div>
            )}
            {data.year_built && (
              <div>
                <p className="text-sm text-gray-600">Year Built</p>
                <p className="font-semibold">{data.year_built}</p>
              </div>
            )}
            <div>
              <p className="text-sm text-gray-600">Location</p>
              <p className="font-semibold">
                {[data.location.city, data.location.state].filter(Boolean).join(", ") || "Not specified"}
              </p>
              {data.location.address && (
                <p className="text-sm text-gray-500">{data.location.address}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Energy Data Summary */}
      {(data.energy_data.annual_electricity_kwh || data.energy_data.annual_gas_therms) && (
        <Card className="bg-orange-50 border-orange-200">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-orange-800">
              <Zap className="w-5 h-5" />
              Energy Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {data.energy_data.annual_electricity_kwh && (
                <div>
                  <p className="text-sm text-gray-600">Annual Electricity Usage</p>
                  <p className="text-2xl font-bold text-orange-600">
                    {parseFloat(data.energy_data.annual_electricity_kwh).toLocaleString()} kWh
                  </p>
                </div>
              )}
              {data.energy_data.annual_gas_therms && (
                <div>
                  <p className="text-sm text-gray-600">Annual Gas Usage</p>
                  <p className="text-2xl font-bold text-orange-600">
                    {parseFloat(data.energy_data.annual_gas_therms).toLocaleString()} Therms
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Solar Potential Summary */}
      {data.solar_potential?.system_size_kw > 0 && (
        <Card className="bg-yellow-50 border-yellow-200">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-yellow-800">
              <Sun className="w-5 h-5" />
              Solar Potential
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <p className="text-sm text-gray-600">System Size</p>
                <p className="text-2xl font-bold text-yellow-600">
                  {data.solar_potential.system_size_kw.toLocaleString()} kW
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Estimated Cost</p>
                <p className="text-2xl font-bold text-yellow-600">
                  ${data.solar_potential.estimated_cost.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Lifetime Savings</p>
                <p className="text-2xl font-bold text-yellow-600">
                  ${data.solar_potential.lifetime_savings.toLocaleString()}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
