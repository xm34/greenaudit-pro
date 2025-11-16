import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const insulationTypes = [
  "Fiberglass Batt", "Blown Fiberglass", "Cellulose", "Spray Foam (Open Cell)",
  "Spray Foam (Closed Cell)", "Rigid Foam Board", "Mineral Wool", "None"
];

export default function EnvelopeInsulationForm({ data, updateData }) {
  const updateSection = (section, field, value) => {
    updateData({
      ...data,
      [section]: { ...data[section], [field]: value }
    });
  };

  const sections = [
    { key: "walls", title: "Wall Insulation", icon: "🧱" },
    { key: "attic", title: "Attic/Ceiling Insulation", icon: "🏠" },
    { key: "basement", title: "Basement/Foundation Insulation", icon: "⬇️" },
    { key: "floor", title: "Floor Insulation", icon: "📐" }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {sections.map(section => (
        <Card key={section.key} className="bg-white border border-slate-200">
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="text-slate-900 flex items-center gap-2">
              <span>{section.icon}</span>
              {section.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Insulation Type</Label>
              <Select
                value={data[section.key].type}
                onValueChange={(value) => updateSection(section.key, 'type', value)}
              >
                <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                  <SelectValue placeholder="Select type..." />
                </SelectTrigger>
                <SelectContent>
                  {insulationTypes.map(type => (
                    <SelectItem key={type} value={type}>{type}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-slate-900 font-semibold">R-Value</Label>
                <Input
                  type="number"
                  value={data[section.key].r_value}
                  onChange={(e) => updateSection(section.key, 'r_value', parseFloat(e.target.value) || 0)}
                  placeholder="0"
                  className="bg-white border-slate-300 text-slate-900"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-slate-900 font-semibold">Thickness (inches)</Label>
                <Input
                  type="number"
                  value={data[section.key].thickness_inches}
                  onChange={(e) => updateSection(section.key, 'thickness_inches', parseFloat(e.target.value) || 0)}
                  placeholder="0"
                  className="bg-white border-slate-300 text-slate-900"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-slate-900 font-semibold">Condition</Label>
              <Select
                value={data[section.key].condition}
                onValueChange={(value) => updateSection(section.key, 'condition', value)}
              >
                <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="excellent">Excellent</SelectItem>
                  <SelectItem value="good">Good</SelectItem>
                  <SelectItem value="fair">Fair</SelectItem>
                  <SelectItem value="poor">Poor</SelectItem>
                  <SelectItem value="missing">Missing/None</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}