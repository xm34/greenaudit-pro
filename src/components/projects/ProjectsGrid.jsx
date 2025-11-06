import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Building2, 
  Calendar,
  ExternalLink,
  MapPin,
  Clock,
  CheckCircle,
  FileText,
  BarChart3,
  Plus
} from "lucide-react";
import { format } from "date-fns";

const statusConfig = {
  draft: {
    label: "Draft",
    color: "bg-gray-100 text-gray-800 border-gray-200",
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

export default function ProjectsGrid({ audits, isLoading, onRefresh, onDelete }) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array(6).fill(0).map((_, i) => (
          <Card key={i} className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-6">
              <Skeleton className="h-6 w-3/4 mb-4" />
              <Skeleton className="h-4 w-1/2 mb-6" />
              <div className="flex justify-between items-center">
                <Skeleton className="h-4 w-1/4" />
                <Skeleton className="h-8 w-1/3" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (audits.length === 0) {
    return (
      <div className="text-center py-24 border-2 border-dashed border-gray-300 rounded-xl bg-white/50">
        <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <Building2 className="w-10 h-10 text-gray-400" />
        </div>
        <h3 className="text-2xl font-semibold text-gray-900 mb-3">No Projects Found</h3>
        <p className="text-gray-500 mb-8 max-w-sm mx-auto">
          Your energy audit projects will appear here. Get started by creating a new one.
        </p>
        <Link to={createPageUrl("NewAudit")}>
          <Button className="bg-green-600 hover:bg-green-700 px-8 py-3 rounded-xl">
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
        const StatusIcon = status.icon;

        return (
          <Card key={audit.id} className="group card-shadow-lg bg-white/80 backdrop-blur-sm overflow-hidden transition-all duration-300 hover:-translate-y-1">
            <div className={`h-2 bg-gradient-to-r ${
              status.label === 'Completed' ? 'from-green-400 to-emerald-500' :
              status.label === 'Analysis' ? 'from-orange-400 to-amber-500' :
              status.label === 'Data Collection' ? 'from-blue-400 to-indigo-500' :
              'from-gray-400 to-slate-500'
            }`}></div>
            <CardContent className="p-6">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="font-bold text-xl text-gray-900 group-hover:text-green-700 transition-colors">
                    {audit.project_name}
                  </h3>
                  <p className="text-gray-600">{audit.building_name}</p>
                </div>
                <Badge className={`${status.color} border flex items-center gap-2 px-3 py-1 font-medium`}>
                  <StatusIcon className="w-3.5 h-3.5" />
                  {status.label}
                </Badge>
              </div>

              <div className="space-y-3 text-sm text-gray-700 mb-6">
                <div className="flex items-center gap-3">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  <span>
                    {audit.audit_date ? format(new Date(audit.audit_date), "MMMM d, yyyy") : "Date not set"}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <MapPin className="w-4 h-4 text-gray-400" />
                  <span>
                    {audit.location?.city ? `${audit.location.city}, ${audit.location.state}` : "Location not set"}
                  </span>
                </div>
              </div>

              <div className="flex justify-end">
                <Link to={createPageUrl(`AuditDetails?id=${audit.id}`)}>
                  <Button variant="outline" className="text-green-600 border-green-200 hover:bg-green-50 hover:text-green-700">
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