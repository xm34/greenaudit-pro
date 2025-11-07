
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
        <h3 className="text-xl font-semibold text-white mb-2 drop-shadow">Review Your Audit Details</h3>
        <p className="text-white/80">Please review all information before creating the audit project.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-0 rounded-xl backdrop-blur-sm" style={{
          background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.15), rgba(37, 99, 235, 0.1))',
          border: '1px solid rgba(255, 255, 255, 0.18)'
        }}>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-white">
              <Building2 className="w-5 h-5" />
              Project Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-sm text-white/60">Project Name</p>
              <p className="font-semibold text-white">{data.project_name || "Not specified"}</p>
            </div>
            <div>
              <p className="text-sm text-white/60">Building Name</p>
              <p className="font-semibold text-white">{data.building_name || "Not specified"}</p>
            </div>
            {data.client_name && (
              <div>
                <p className="text-sm text-white/60">Client</p>
                <p className="font-semibold text-white">{data.client_name}</p>
              </div>
            )}
            <div>
              <p className="text-sm text-white/60">Building Type</p>
              {data.building_type ? (
                <Badge className="bg-blue-600/20 text-white border-blue-500/30">
                  {data.building_type.charAt(0).toUpperCase() + data.building_type.slice(1)}
                </Badge>
              ) : (
                <p className="text-white/40">Not specified</p>
              )}
            </div>
            {data.audit_date && (
              <div>
                <p className="text-sm text-white/60">Audit Date</p>
                <p className="font-semibold text-white">{new Date(data.audit_date).toLocaleDateString()}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 rounded-xl backdrop-blur-sm" style={{
          background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.15), rgba(22, 163, 74, 0.1))',
          border: '1px solid rgba(255, 255, 255, 0.18)'
        }}>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-white">
              <MapPin className="w-5 h-5" />
              Building Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.floor_area && (
              <div>
                <p className="text-sm text-white/60">Floor Area</p>
                <p className="font-semibold text-white">{parseFloat(data.floor_area).toLocaleString()} sq ft</p>
              </div>
            )}
            {data.year_built && (
              <div>
                <p className="text-sm text-white/60">Year Built</p>
                <p className="font-semibold text-white">{data.year_built}</p>
              </div>
            )}
            <div>
              <p className="text-sm text-white/60">Location</p>
              <p className="font-semibold text-white">
                {[data.location.city, data.location.state].filter(Boolean).join(", ") || "Not specified"}
              </p>
              {data.location.address && (
                <p className="text-sm text-white/50">{data.location.address}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Energy Data Summary */}
      {(data.energy_data.annual_electricity_kwh || data.energy_data.annual_gas_therms) && (
        <Card className="border-0 rounded-xl backdrop-blur-sm" style={{
          background: 'linear-gradient(135deg, rgba(249, 115, 22, 0.15), rgba(234, 88, 12, 0.1))',
          border: '1px solid rgba(255, 255, 255, 0.18)'
        }}>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-white">
              <Zap className="w-5 h-5" />
              Energy Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {data.energy_data.annual_electricity_kwh && (
                <div>
                  <p className="text-sm text-white/60">Annual Electricity Usage</p>
                  <p className="text-2xl font-bold text-white">
                    {parseFloat(data.energy_data.annual_electricity_kwh).toLocaleString()} kWh
                  </p>
                </div>
              )}
              {data.energy_data.annual_gas_therms && (
                <div>
                  <p className="text-sm text-white/60">Annual Gas Usage</p>
                  <p className="text-2xl font-bold text-white">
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
        <Card className="border-0 rounded-xl backdrop-blur-sm" style={{
          background: 'linear-gradient(135deg, rgba(250, 204, 21, 0.15), rgba(234, 179, 8, 0.1))',
          border: '1px solid rgba(255, 255, 255, 0.18)'
        }}>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-white">
              <Sun className="w-5 h-5" />
              Solar Potential
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <p className="text-sm text-white/60">System Size</p>
                <p className="text-2xl font-bold text-white">
                  {data.solar_potential.system_size_kw.toLocaleString()} kW
                </p>
              </div>
              <div>
                <p className="text-sm text-white/60">Estimated Cost</p>
                <p className="text-2xl font-bold text-white">
                  ${data.solar_potential.estimated_cost.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-white/60">Lifetime Savings</p>
                <p className="text-2xl font-bold text-white">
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
