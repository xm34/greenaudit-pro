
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
    color: "bg-gray-100 text-gray-800 border-gray-200", // This color will be overridden by inline style in the final card, but kept for consistency if it were used elsewhere.
    icon: FileText
  },
  data_collection: {
    label: "Data Collection", 
    color: "bg-blue-100 text-blue-800 border-blue-200", // Same as above
    icon: BarChart3
  },
  analysis: {
    label: "Analysis",
    color: "bg-orange-100 text-orange-800 border-orange-200", // Same as above
    icon: Clock
  },
  completed: {
    label: "Completed",
    color: "bg-green-100 text-green-800 border-green-200", // Same as above
    icon: CheckCircle
  }
};

export default function ProjectsGrid({ audits, isLoading, onRefresh, onDelete }) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array(6).fill(0).map((_, i) => (
          <Card key={i} className="border-0 rounded-2xl backdrop-blur-xl" style={{
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.15), rgba(255, 255, 255, 0.05))',
            border: '1px solid rgba(255, 255, 255, 0.18)'
          }}>
            <CardContent className="p-6">
              <Skeleton className="h-6 w-3/4 mb-4 bg-white/20" />
              <Skeleton className="h-4 w-1/2 mb-6 bg-white/20" />
              <div className="flex justify-between items-center">
                <Skeleton className="h-4 w-1/4 bg-white/20" />
                <Skeleton className="h-8 w-1/3 bg-white/20" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (audits.length === 0) {
    return (
      <div className="text-center py-24 rounded-2xl backdrop-blur-xl" style={{
        background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.05))',
        border: '2px dashed rgba(255, 255, 255, 0.3)'
      }}>
        <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6" style={{
          background: 'rgba(255, 255, 255, 0.15)',
          border: '1px solid rgba(255, 255, 255, 0.2)'
        }}>
          <Building2 className="w-10 h-10 text-white/70" />
        </div>
        <h3 className="text-2xl font-semibold text-white mb-3 drop-shadow">No Projects Found</h3>
        <p className="text-white/70 mb-8 max-w-sm mx-auto drop-shadow">
          Your energy audit projects will appear here. Get started by creating a new one.
        </p>
        <Link to={createPageUrl("NewAudit")}>
          <Button className="px-8 py-3 rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105" style={{
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0.7))',
            color: '#667eea',
            border: '1px solid rgba(255, 255, 255, 0.3)',
            backdropFilter: 'blur(10px)'
          }}>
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
          <Card key={audit.id} className="group overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl border-0 rounded-2xl backdrop-blur-xl" style={{
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.15), rgba(255, 255, 255, 0.05))',
            border: '1px solid rgba(255, 255, 255, 0.18)'
          }}>
            <div className="h-2" style={{
              background: status.label === 'Completed' 
                ? 'linear-gradient(135deg, rgba(34, 197, 94, 0.8), rgba(16, 185, 129, 0.8))' :
                status.label === 'Analysis' 
                ? 'linear-gradient(135deg, rgba(249, 115, 22, 0.8), rgba(234, 88, 12, 0.8))' :
                status.label === 'Data Collection' 
                ? 'linear-gradient(135deg, rgba(59, 130, 246, 0.8), rgba(37, 99, 235, 0.8))' :
                'linear-gradient(135deg, rgba(156, 163, 175, 0.8), rgba(107, 114, 128, 0.8))'
            }}></div>
            <CardContent className="p-6">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="font-bold text-xl text-white group-hover:text-blue-200 transition-colors drop-shadow">
                    {audit.project_name}
                  </h3>
                  <p className="text-white/70">{audit.building_name}</p>
                </div>
                <Badge className="flex items-center gap-2 px-3 py-1 font-medium backdrop-blur-sm" style={{
                  background: 'rgba(255, 255, 255, 0.2)',
                  border: '1px solid rgba(255, 255, 255, 0.25)',
                  color: 'white'
                }}>
                  <StatusIcon className="w-3.5 h-3.5" />
                  {status.label}
                </Badge>
              </div>

              <div className="space-y-3 text-sm text-white/80 mb-6">
                <div className="flex items-center gap-3">
                  <Calendar className="w-4 h-4 text-white/50" />
                  <span>
                    {audit.audit_date ? format(new Date(audit.audit_date), "MMMM d, yyyy") : "Date not set"}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <MapPin className="w-4 h-4 text-white/50" />
                  <span>
                    {audit.location?.city ? `${audit.location.city}, ${audit.location.state}` : "Location not set"}
                  </span>
                </div>
              </div>

              <div className="flex justify-end">
                <Link to={createPageUrl(`AuditDetails?id=${audit.id}`)}>
                  <Button variant="outline" className="text-white hover:bg-white/10 rounded-xl transition-all duration-300" style={{
                    background: 'rgba(255, 255, 255, 0.1)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    backdropFilter: 'blur(10px)'
                  }}>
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
