import React, { useState, useEffect, useCallback } from "react";
import { EnergyAudit } from "@/entities/EnergyAudit";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Plus,
  Search,
  Filter,
  Building2,
  Calendar,
  ExternalLink
} from "lucide-react";

import ProjectsGrid from "../components/projects/ProjectsGrid";
import ProjectsFilters from "../components/projects/ProjectsFilters";

export default function Projects() {
  const [audits, setAudits] = useState([]);
  const [filteredAudits, setFilteredAudits] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filters, setFilters] = useState({
    status: "all",
    buildingType: "all"
  });

  const filterAudits = useCallback(() => {
    let filtered = [...audits];

    if (searchTerm) {
      filtered = filtered.filter(audit =>
        audit.project_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        audit.building_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        audit.client_name?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (filters.status !== "all") {
      filtered = filtered.filter(audit => audit.status === filters.status);
    }

    if (filters.buildingType !== "all") {
      filtered = filtered.filter(audit => audit.building_type === filters.buildingType);
    }

    setFilteredAudits(filtered);
  }, [audits, searchTerm, filters]);

  useEffect(() => {
    loadAudits();
  }, []);

  useEffect(() => {
    filterAudits();
  }, [filterAudits]);

  const loadAudits = async () => {
    try {
      const data = await EnergyAudit.list("-created_date");
      setAudits(data);
    } catch (error) {
      console.error("Error loading audits:", error);
    }
    setIsLoading(false);
  };

  const handleDeleteAudit = async (auditId) => {
    try {
      await EnergyAudit.delete(auditId);
      loadAudits();
    } catch (error) {
      console.error("Error deleting audit:", error);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div>
            <h1 className="text-4xl font-bold text-slate-900 mb-2">Energy Audit Projects</h1>
            <p className="text-lg text-slate-600">Manage and track all your building assessments</p>
          </div>
          <Link to={createPageUrl("NewAudit")}>
            <Button className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-lg px-6 py-3">
              <Plus className="w-5 h-5 mr-2" />
              New Energy Audit
            </Button>
          </Link>
        </div>

        {/* Search and Filters */}
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
              <Input
                placeholder="Search projects by name, building, or client..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>
          <ProjectsFilters
            filters={filters}
            setFilters={setFilters}
          />
        </div>

        {/* Results Summary */}
        <div className="flex items-center justify-between">
          <p className="text-slate-600">
            Showing {filteredAudits.length} of {audits.length} projects
          </p>
        </div>

        {/* Projects Grid */}
        <ProjectsGrid
          audits={filteredAudits}
          isLoading={isLoading}
          onRefresh={loadAudits}
          onDelete={handleDeleteAudit}
        />
      </div>
    </div>
  );
}