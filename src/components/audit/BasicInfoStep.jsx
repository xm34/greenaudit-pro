import React from 'react';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function BasicInfoStep({ data, updateData }) {
  const updateOccupancyHours = (field, value) => {
    updateData({
      occupancy_hours: {
        ...data.occupancy_hours,
        [field]: value
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <Label htmlFor="project_name" className="text-slate-900 font-semibold">Project Name *</Label>
          <Input
            id="project_name"
            value={data.project_name}
            onChange={(e) => updateData({ project_name: e.target.value })}
            placeholder="e.g., Office Building Energy Assessment 2024"
            className="bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="building_name" className="text-slate-900 font-semibold">Building Name *</Label>
          <Input
            id="building_name"
            value={data.building_name}
            onChange={(e) => updateData({ building_name: e.target.value })}
            placeholder="e.g., Corporate Headquarters"
            className="bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="client_name" className="text-slate-900 font-semibold">Client Name</Label>
          <Input
            id="client_name"
            value={data.client_name}
            onChange={(e) => updateData({ client_name: e.target.value })}
            placeholder="e.g., ABC Corporation"
            className="bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="audit_date" className="text-slate-900 font-semibold">Audit Date</Label>
          <Input
            id="audit_date"
            type="date"
            value={data.audit_date}
            onChange={(e) => updateData({ audit_date: e.target.value })}
            className="bg-white border-slate-300 text-slate-900"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="building_type" className="text-slate-900 font-semibold">Building Type *</Label>
          <Select
            value={data.building_type}
            onValueChange={(value) => updateData({ building_type: value })}
          >
            <SelectTrigger className="bg-white border-slate-300 text-slate-900">
              <SelectValue placeholder="Select building type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="residential">Residential</SelectItem>
              <SelectItem value="commercial">Commercial</SelectItem>
              <SelectItem value="industrial">Industrial</SelectItem>
              <SelectItem value="institutional">Institutional</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="number_of_stories" className="text-slate-900 font-semibold">Number of Stories</Label>
          <Input
            id="number_of_stories"
            type="number"
            min="1"
            value={data.number_of_stories}
            onChange={(e) => updateData({ number_of_stories: e.target.value })}
            placeholder="e.g., 3"
            className="bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
          />
        </div>
      </div>

      <Card className="border border-slate-200 bg-white shadow-sm">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-900">Building Occupancy Schedule</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6">
          <div className="space-y-2">
            <Label htmlFor="hours_per_day" className="text-slate-900 font-semibold">Hours per Day</Label>
            <Input
              id="hours_per_day"
              type="number"
              min="0"
              max="24"
              value={data.occupancy_hours.hours_per_day}
              onChange={(e) => updateOccupancyHours('hours_per_day', e.target.value)}
              placeholder="e.g., 8"
              className="bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="days_per_week" className="text-slate-900 font-semibold">Days per Week</Label>
            <Input
              id="days_per_week"
              type="number"
              min="0"
              max="7"
              value={data.occupancy_hours.days_per_week}
              onChange={(e) => updateOccupancyHours('days_per_week', e.target.value)}
              placeholder="e.g., 5"
              className="bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="weeks_per_year" className="text-slate-900 font-semibold">Weeks per Year</Label>
            <Input
              id="weeks_per_year"
              type="number"
              min="0"
              max="52"
              value={data.occupancy_hours.weeks_per_year}
              onChange={(e) => updateOccupancyHours('weeks_per_year', e.target.value)}
              placeholder="e.g., 50"
              className="bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </CardContent>
      </Card>

      <div className="space-y-2">
        <Label htmlFor="notes" className="text-slate-900 font-semibold">Project Notes</Label>
        <Textarea
          id="notes"
          value={data.notes}
          onChange={(e) => updateData({ notes: e.target.value })}
          placeholder="Any additional information about this project..."
          rows={4}
          className="bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
        />
      </div>
    </div>
  );
}