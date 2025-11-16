import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

export default function EnvelopeRoofForm({ data, updateData }) {
  return (
    <Card className="bg-white border border-slate-200">
      <CardHeader className="border-b border-slate-100">
        <CardTitle className="text-slate-900">Roof Assembly Details</CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="text-slate-900 font-semibold">Roof Type</Label>
            <Select value={data.type} onValueChange={(value) => updateData({ ...data, type: value })}>
              <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                <SelectValue placeholder="Select type..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pitched">Pitched/Sloped</SelectItem>
                <SelectItem value="flat">Flat</SelectItem>
                <SelectItem value="hip">Hip</SelectItem>
                <SelectItem value="gable">Gable</SelectItem>
                <SelectItem value="mansard">Mansard</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-slate-900 font-semibold">Roof Material</Label>
            <Select value={data.material} onValueChange={(value) => updateData({ ...data, material: value })}>
              <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                <SelectValue placeholder="Select material..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="asphalt_shingle">Asphalt Shingle</SelectItem>
                <SelectItem value="metal">Metal</SelectItem>
                <SelectItem value="tile">Tile (Clay/Concrete)</SelectItem>
                <SelectItem value="slate">Slate</SelectItem>
                <SelectItem value="membrane">Membrane (TPO/EPDM)</SelectItem>
                <SelectItem value="built_up">Built-Up Roofing</SelectItem>
                <SelectItem value="green_roof">Green Roof</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-slate-900 font-semibold">Roof Color/Reflectance</Label>
            <Select value={data.color} onValueChange={(value) => updateData({ ...data, color: value })}>
              <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                <SelectValue placeholder="Select color..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="white">White (High Reflectance)</SelectItem>
                <SelectItem value="light">Light Color</SelectItem>
                <SelectItem value="medium">Medium Color</SelectItem>
                <SelectItem value="dark">Dark Color</SelectItem>
                <SelectItem value="black">Black (Low Reflectance)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-slate-900 font-semibold">Insulation R-Value</Label>
            <Input
              type="number"
              value={data.r_value}
              onChange={(e) => updateData({ ...data, r_value: parseFloat(e.target.value) || 0 })}
              placeholder="e.g., 38"
              className="bg-white border-slate-300 text-slate-900"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-slate-900 font-semibold">Age (years)</Label>
            <Input
              type="number"
              value={data.age_years}
              onChange={(e) => updateData({ ...data, age_years: parseInt(e.target.value) || 0 })}
              className="bg-white border-slate-300 text-slate-900"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-slate-900 font-semibold">Condition</Label>
            <Select value={data.condition} onValueChange={(value) => updateData({ ...data, condition: value })}>
              <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="excellent">Excellent</SelectItem>
                <SelectItem value="good">Good</SelectItem>
                <SelectItem value="fair">Fair</SelectItem>
                <SelectItem value="poor">Poor</SelectItem>
                <SelectItem value="needs_replacement">Needs Replacement</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-slate-900 font-semibold">Ventilation</Label>
            <Select value={data.ventilation} onValueChange={(value) => updateData({ ...data, ventilation: value })}>
              <SelectTrigger className="bg-white border-slate-300 text-slate-900">
                <SelectValue placeholder="Select ventilation..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="adequate">Adequate (Ridge + Soffit Vents)</SelectItem>
                <SelectItem value="partial">Partial Ventilation</SelectItem>
                <SelectItem value="inadequate">Inadequate</SelectItem>
                <SelectItem value="none">None/Sealed Attic</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center space-x-2 pt-6">
            <Checkbox
              id="cool-roof"
              checked={data.cool_roof}
              onCheckedChange={(checked) => updateData({ ...data, cool_roof: checked })}
            />
            <Label htmlFor="cool-roof" className="text-slate-900 cursor-pointer">
              Cool Roof (ENERGY STAR or CRRC rated)
            </Label>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}