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
          <Label htmlFor="project_name">Project Name *</Label>
          <Input
            id="project_name"
            value={data.project_name}
            onChange={(e) => updateData({ project_name: e.target.value })}
            placeholder="e.g., Office Building Energy Assessment 2024"
            className="bg-white"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="building_name">Building Name *</Label>
          <Input
            id="building_name"
            value={data.building_name}
            onChange={(e) => updateData({ building_name: e.target.value })}
            placeholder="e.g., Corporate Headquarters"
            className="bg-white"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="client_name">Client Name</Label>
          <Input
            id="client_name"
            value={data.client_name}
            onChange={(e) => updateData({ client_name: e.target.value })}
            placeholder="e.g., ABC Corporation"
            className="bg-white"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="audit_date">Audit Date</Label>
          <Input
            id="audit_date"
            type="date"
            value={data.audit_date}
            onChange={(e) => updateData({ audit_date: e.target.value })}
            className="bg-white"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="building_type">Building Type *</Label>
          <Select
            value={data.building_type}
            onValueChange={(value) => updateData({ building_type: value })}
          >
            <SelectTrigger className="bg-white">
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
          <Label htmlFor="number_of_stories">Number of Stories</Label>
          <Input
            id="number_of_stories"
            type="number"
            min="1"
            value={data.number_of_stories}
            onChange={(e) => updateData({ number_of_stories: e.target.value })}
            placeholder="e.g., 3"
            className="bg-white"
          />
        </div>
      </div>

      <Card className="bg-blue-50 border-blue-200">
        <CardHeader>
          <CardTitle className="text-blue-800">Building Occupancy Schedule</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="hours_per_day">Hours per Day</Label>
            <Input
              id="hours_per_day"
              type="number"
              min="0"
              max="24"
              value={data.occupancy_hours.hours_per_day}
              onChange={(e) => updateOccupancyHours('hours_per_day', e.target.value)}
              placeholder="e.g., 8"
              className="bg-white"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="days_per_week">Days per Week</Label>
            <Input
              id="days_per_week"
              type="number"
              min="0"
              max="7"
              value={data.occupancy_hours.days_per_week}
              onChange={(e) => updateOccupancyHours('days_per_week', e.target.value)}
              placeholder="e.g., 5"
              className="bg-white"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="weeks_per_year">Weeks per Year</Label>
            <Input
              id="weeks_per_year"
              type="number"
              min="0"
              max="52"
              value={data.occupancy_hours.weeks_per_year}
              onChange={(e) => updateOccupancyHours('weeks_per_year', e.target.value)}
              placeholder="e.g., 50"
              className="bg-white"
            />
          </div>
        </CardContent>
      </Card>

      <div className="space-y-2">
        <Label htmlFor="notes">Project Notes</Label>
        <Textarea
          id="notes"
          value={data.notes}
          onChange={(e) => updateData({ notes: e.target.value })}
          placeholder="Any additional information about this project..."
          rows={4}
          className="bg-white"
        />
      </div>
    </div>
  );
}