import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Building2, Calendar, MapPin, ExternalLink, Plus } from "lucide-react";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";

const statusConfig = {
  draft: { label: "Draft", color: "bg-slate-100 text-slate-800 border-slate-200" },
  data_collection: { label: "Data Collection", color: "bg-blue-100 text-blue-800 border-blue-200" },
  analysis: { label: "Analysis", color: "bg-orange-100 text-orange-800 border-orange-200" },
  completed: { label: "Completed", color: "bg-green-100 text-green-800 border-green-200" }
};

export default function ProjectsGrid({ audits, isLoading, onRefresh, onDelete }) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array(6).fill(0).map((_, i) => (
          <Card key={i} className="bg-white border border-slate-200">
            <CardContent className="p-6">
              <Skeleton className="h-6 w-3/4 mb-4 bg-slate-200" />
              <Skeleton className="h-4 w-1/2 mb-6 bg-slate-200" />
              <div className="flex justify-between items-center">
                <Skeleton className="h-4 w-1/4 bg-slate-200" />
                <Skeleton className="h-8 w-1/3 bg-slate-200" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (audits.length === 0) {
    return (
      <div className="text-center py-24 bg-white border-2 border-dashed border-slate-300 rounded-xl">
        <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 bg-slate-100">
          <Building2 className="w-10 h-10 text-slate-400" />
        </div>
        <h3 className="text-2xl font-semibold text-slate-900 mb-3">No Projects Found</h3>
        <p className="text-slate-600 mb-8 max-w-sm mx-auto">
          Your energy audit projects will appear here. Get started by creating a new one.
        </p>
        <Link to={createPageUrl("NewAudit")}>
          <Button className="px-8 py-3 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-lg">
            <Plus className="w-5 h-5 mr-2" />
            Create First Project
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
      {audits.map((audit) => {
        const status = statusConfig[audit.status] || statusConfig.draft;

        return (
          <Card key={audit.id} className="group overflow-hidden transition-all duration-200 hover:shadow-lg bg-white border border-slate-200">
            <div className="h-2 bg-gradient-to-r from-green-500 to-emerald-600"></div>
            <CardContent className="p-6">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="font-bold text-xl text-slate-900 group-hover:text-green-600 transition-colors">
                    {audit.project_name}
                  </h3>
                  <p className="text-slate-600">{audit.building_name}</p>
                </div>
                <Badge className={`flex items-center gap-2 px-3 py-1 font-medium border ${status.color}`}>
                  {status.label}
                </Badge>
              </div>

              <div className="space-y-3 text-sm text-slate-600 mb-6">
                <div className="flex items-center gap-3">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <span>
                    {audit.audit_date ? format(new Date(audit.audit_date), "MMMM d, yyyy") : "Date not set"}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  <span>
                    {audit.location?.city ? `${audit.location.city}, ${audit.location.state}` : "Location not set"}
                  </span>
                </div>
              </div>

              <div className="flex justify-end">
                <Link to={createPageUrl(`AuditDetails?id=${audit.id}`)}>
                  <Button variant="outline" className="border-2 border-slate-200 text-slate-900 hover:bg-slate-50">
                    View Details
                    <ExternalLink className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}