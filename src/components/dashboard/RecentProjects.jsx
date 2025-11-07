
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

export default function RecentProjects({ audits, isLoading, onRefresh }) {
  if (isLoading) {
    return (
      <Card className="border-0 rounded-2xl shadow-xl backdrop-blur-xl" style={{
        background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.15), rgba(255, 255, 255, 0.05))',
        border: '1px solid rgba(255, 255, 255, 0.18)'
      }}>
        <CardHeader className="border-b border-white/10 pb-6">
          <CardTitle className="flex items-center gap-3 text-xl text-white">
            <Building2 className="w-6 h-6" />
            Recent Projects
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          {Array(3).fill(0).map((_, i) => (
            <div key={i} className="p-6 rounded-xl backdrop-blur-sm animate-pulse" style={{
              background: 'rgba(255, 255, 255, 0.1)',
              border: '1px solid rgba(255, 255, 255, 0.15)'
            }}>
              <div className="flex justify-between items-start mb-4">
                <div className="h-6 bg-white/20 rounded w-48"></div>
                <div className="h-6 bg-white/20 rounded w-20"></div>
              </div>
              <div className="space-y-2">
                <div className="h-4 bg-white/20 rounded w-32"></div>
                <div className="h-4 bg-white/20 rounded w-24"></div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-0 rounded-2xl shadow-xl backdrop-blur-xl" style={{
      background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.15), rgba(255, 255, 255, 0.05))',
      border: '1px solid rgba(255, 255, 255, 0.18)'
    }}>
      <CardHeader className="border-b border-white/10 pb-6">
        <div className="flex justify-between items-center">
          <CardTitle className="flex items-center gap-3 text-xl text-white">
            <Building2 className="w-6 h-6" />
            Recent Projects
            <Badge variant="outline" className="ml-2 font-normal backdrop-blur-sm" style={{
              background: 'rgba(255, 255, 255, 0.15)',
              border: '1px solid rgba(255, 255, 255, 0.25)',
              color: 'white'
            }}>
              {audits.length} total
            </Badge>
          </CardTitle>
          <Link to={createPageUrl("Projects")}>
            <Button variant="outline" className="rounded-xl text-white hover:bg-white/10 transition-all duration-300" style={{
              background: 'rgba(255, 255, 255, 0.1)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              backdropFilter: 'blur(10px)'
            }}>
              View All
              <ExternalLink className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent className="p-6">
        {audits.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 backdrop-blur-sm" style={{
              background: 'rgba(255, 255, 255, 0.15)',
              border: '1px solid rgba(255, 255, 255, 0.2)'
            }}>
              <Building2 className="w-10 h-10 text-white/70" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-3">No projects yet</h3>
            <p className="text-white/70 mb-8 max-w-sm mx-auto">
              Get started by creating your first energy audit project to track building performance.
            </p>
            <Link to={createPageUrl("NewAudit")}>
              <Button className="px-8 py-3 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105" style={{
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
        ) : (
          <div className="space-y-4">
            {audits.slice(0, 5).map((audit) => {
              const status = statusConfig[audit.status] || statusConfig.draft;
              const StatusIcon = status.icon;
              
              return (
                <div key={audit.id} className="group p-6 rounded-xl transition-all duration-300 hover:scale-[1.02] backdrop-blur-xl" style={{
                  background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.15), rgba(255, 255, 255, 0.08))',
                  border: '1px solid rgba(255, 255, 255, 0.18)',
                  boxShadow: '0 4px 15px rgba(0, 0, 0, 0.1)'
                }}>
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-3 mb-3">
                        <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 backdrop-blur-sm shadow-lg" style={{
                          background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.4), rgba(118, 75, 162, 0.4))',
                          border: '1px solid rgba(255, 255, 255, 0.25)'
                        }}>
                          <Building2 className="w-6 h-6 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-white text-lg mb-1 truncate drop-shadow">
                            {audit.project_name}
                          </h4>
                          <p className="text-white/70 mb-2 truncate">{audit.building_name}</p>
                        </div>
                      </div>
                    </div>
                    <Badge className="flex items-center gap-2 px-3 py-1.5 font-medium rounded-xl backdrop-blur-sm" style={{
                      background: 'rgba(255, 255, 255, 0.2)',
                      border: '1px solid rgba(255, 255, 255, 0.25)',
                      color: 'white'
                    }}>
                      <StatusIcon className="w-3.5 h-3.5" />
                      {status.label}
                    </Badge>
                  </div>
                  
                  {/* Project Details */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4 text-sm">
                    <div className="flex items-center gap-2 text-white/70">
                      <Calendar className="w-4 h-4" />
                      <span>
                        {audit.audit_date ? format(new Date(audit.audit_date), "MMM d, yyyy") : "Date TBD"}
                      </span>
                    </div>
                    {audit.floor_area && (
                      <div className="flex items-center gap-2 text-white/70">
                        <MapPin className="w-4 h-4" />
                        <span>{audit.floor_area.toLocaleString()} sq ft</span>
                      </div>
                    )}
                    {audit.client_name && (
                      <div className="flex items-center gap-2 text-white/70">
                        <Users className="w-4 h-4" />
                        <span className="truncate">{audit.client_name}</span>
                      </div>
                    )}
                    {audit.location?.city && (
                      <div className="flex items-center gap-2 text-white/70">
                        <MapPin className="w-4 h-4" />
                        <span className="truncate">{audit.location.city}, {audit.location.state}</span>
                      </div>
                    )}
                  </div>
                  
                  {/* Action Button */}
                  <div className="flex justify-end">
                    <Link to={createPageUrl(`AuditDetails?id=${audit.id}`)}>
                      <Button variant="ghost" className="text-white hover:bg-white/10 px-4 py-2 rounded-xl transition-all duration-300" style={{
                        backdropFilter: 'blur(10px)'
                      }}>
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
