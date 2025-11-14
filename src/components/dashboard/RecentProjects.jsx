import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { 
  Building2, 
  Calendar, 
  ExternalLink, 
  Plus,
  Clock,
  CheckCircle,
  FileText,
  BarChart3,
  MapPin,
  Users
} from "lucide-react";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";

const statusConfig = {
  draft: {
    label: "Draft",
    color: "bg-slate-100 text-slate-800 border-slate-200",
    icon: FileText
  },
  data_collection: {
    label: "Data Collection", 
    color: "bg-blue-100 text-blue-800 border-blue-200",
    icon: BarChart3
  },
  analysis: {
    label: "Analysis",
    color: "bg-orange-100 text-orange-800 border-orange-200", 
    icon: Clock
  },
  completed: {
    label: "Completed",
    color: "bg-green-100 text-green-800 border-green-200",
    icon: CheckCircle
  }
};

export default function RecentProjects({ audits, isLoading, onRefresh }) {
  if (isLoading) {
    return (
      <Card className="border border-slate-200 bg-white shadow-lg">
        <CardHeader className="border-b border-slate-100 pb-6">
          <CardTitle className="flex items-center gap-3 text-xl text-slate-900">
            <Building2 className="w-6 h-6 text-green-600" />
            Recent Projects
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          {Array(3).fill(0).map((_, i) => (
            <div key={i} className="p-6 rounded-lg bg-slate-50 border border-slate-200 animate-pulse">
              <div className="flex justify-between items-start mb-4">
                <div className="h-6 bg-slate-200 rounded w-48"></div>
                <div className="h-6 bg-slate-200 rounded w-20"></div>
              </div>
              <div className="space-y-2">
                <div className="h-4 bg-slate-200 rounded w-32"></div>
                <div className="h-4 bg-slate-200 rounded w-24"></div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border border-slate-200 bg-white shadow-lg">
      <CardHeader className="border-b border-slate-100 pb-6">
        <div className="flex justify-between items-center">
          <CardTitle className="flex items-center gap-3 text-xl text-slate-900">
            <Building2 className="w-6 h-6 text-green-600" />
            Recent Projects
            <Badge variant="outline" className="ml-2 font-normal border-slate-300 bg-slate-50 text-slate-700">
              {audits.length} total
            </Badge>
          </CardTitle>
          <Link to={createPageUrl("Projects")}>
            <Button variant="outline" className="border-2 border-slate-200 text-slate-900 hover:bg-slate-50">
              View All
              <ExternalLink className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent className="p-6">
        {audits.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 bg-slate-100 border border-slate-200">
              <Building2 className="w-10 h-10 text-slate-400" />
            </div>
            <h3 className="text-xl font-semibold text-slate-900 mb-3">No projects yet</h3>
            <p className="text-slate-600 mb-8 max-w-sm mx-auto">
              Get started by creating your first energy audit project to track building performance.
            </p>
            <Link to={createPageUrl("NewAudit")}>
              <Button className="px-8 py-3 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-lg">
                <Plus className="w-5 h-5 mr-2" />
                Create First Project
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {audits.slice(0, 5).map((audit) => {
              const status = statusConfig[audit.status] || statusConfig.draft;
              const StatusIcon = status.icon;
              
              return (
                <div key={audit.id} className="group p-6 rounded-lg transition-all duration-200 hover:shadow-md bg-slate-50 border border-slate-200 hover:border-slate-300">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-3 mb-3">
                        <div className="w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0 bg-gradient-to-br from-green-500 to-emerald-600 shadow-lg">
                          <Building2 className="w-6 h-6 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-slate-900 text-lg mb-1 truncate">
                            {audit.project_name}
                          </h4>
                          <p className="text-slate-600 mb-2 truncate">{audit.building_name}</p>
                        </div>
                      </div>
                    </div>
                    <Badge className={`flex items-center gap-2 px-3 py-1.5 font-medium border ${status.color}`}>
                      <StatusIcon className="w-3.5 h-3.5" />
                      {status.label}
                    </Badge>
                  </div>
                  
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4 text-sm">
                    <div className="flex items-center gap-2 text-slate-600">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      <span>
                        {audit.audit_date ? format(new Date(audit.audit_date), "MMM d, yyyy") : "Date TBD"}
                      </span>
                    </div>
                    {audit.floor_area && (
                      <div className="flex items-center gap-2 text-slate-600">
                        <MapPin className="w-4 h-4 text-slate-400" />
                        <span>{audit.floor_area.toLocaleString()} sq ft</span>
                      </div>
                    )}
                    {audit.client_name && (
                      <div className="flex items-center gap-2 text-slate-600">
                        <Users className="w-4 h-4 text-slate-400" />
                        <span className="truncate">{audit.client_name}</span>
                      </div>
                    )}
                    {audit.location?.city && (
                      <div className="flex items-center gap-2 text-slate-600">
                        <MapPin className="w-4 h-4 text-slate-400" />
                        <span className="truncate">{audit.location.city}, {audit.location.state}</span>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex justify-end">
                    <Link to={createPageUrl(`AuditDetails?id=${audit.id}`)}>
                      <Button variant="ghost" className="text-green-600 hover:bg-green-50 px-4 py-2">
                        View Details
                        <ExternalLink className="w-4 h-4 ml-2" />
                      </Button>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}