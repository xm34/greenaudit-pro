import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Filter } from "lucide-react";

export default function ProjectsFilters({ filters, setFilters }) {
  return (
    <div className="flex gap-4">
      <div className="flex items-center gap-2">
        <Filter className="w-4 h-4 text-white/60" />
        <Select 
          value={filters.status} 
          onValueChange={(value) => setFilters(prev => ({ ...prev, status: value }))}
        >
          <SelectTrigger className="w-40 rounded-xl text-white border-0" style={{
            background: 'rgba(255, 255, 255, 0.15)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255, 255, 255, 0.18)'
          }}>
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="data_collection">Data Collection</SelectItem>
            <SelectItem value="analysis">Analysis</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Select 
        value={filters.buildingType} 
        onValueChange={(value) => setFilters(prev => ({ ...prev, buildingType: value }))}
      >
        <SelectTrigger className="w-40 rounded-xl text-white border-0" style={{
          background: 'rgba(255, 255, 255, 0.15)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255, 255, 255, 0.18)'
        }}>
          <SelectValue placeholder="Building Type" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Types</SelectItem>
          <SelectItem value="residential">Residential</SelectItem>
          <SelectItem value="commercial">Commercial</SelectItem>
          <SelectItem value="industrial">Industrial</SelectItem>
          <SelectItem value="institutional">Institutional</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}