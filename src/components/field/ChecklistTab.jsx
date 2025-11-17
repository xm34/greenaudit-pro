import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, CheckCircle, Circle } from "lucide-react";

const checklistTemplates = {
  commercial: [
    "Document building nameplate data",
    "Photograph all HVAC equipment",
    "Check lighting fixtures in each zone",
    "Inspect roof insulation and condition",
    "Test thermostat controls",
    "Document utility meters",
    "Check for air leaks at doors/windows",
    "Inspect building automation system",
    "Review maintenance records",
    "Take indoor temperature readings"
  ],
  residential: [
    "Inspect attic insulation",
    "Check HVAC system age and model",
    "Test all lighting fixtures",
    "Inspect windows and doors",
    "Check water heater type and age",
    "Test refrigerator/appliances",
    "Inspect crawl space/basement",
    "Check for air leaks",
    "Document thermostat settings",
    "Review utility bills"
  ],
  industrial: [
    "Document major process equipment",
    "Inspect compressed air systems",
    "Check motor nameplates and VFDs",
    "Inspect lighting in production areas",
    "Review HVAC for production spaces",
    "Check steam/boiler systems",
    "Inspect chillers and cooling towers",
    "Document equipment schedules",
    "Check building envelope for leaks",
    "Review energy management system"
  ]
};

export default function ChecklistTab({ items, onItemsChange, selectedAudit }) {
  const [customItem, setCustomItem] = useState("");

  const loadTemplate = (buildingType) => {
    const template = checklistTemplates[buildingType] || checklistTemplates.commercial;
    const newItems = template.map(item => ({
      item,
      completed: false,
      notes: "",
      photo_refs: []
    }));
    onItemsChange(newItems);
  };

  useEffect(() => {
    if (selectedAudit?.building_type && items.length === 0) {
      loadTemplate(selectedAudit.building_type);
    }
  }, [selectedAudit]);

  const toggleItem = (index) => {
    const updated = [...items];
    updated[index].completed = !updated[index].completed;
    onItemsChange(updated);
  };

  const updateNotes = (index, notes) => {
    const updated = [...items];
    updated[index].notes = notes;
    onItemsChange(updated);
  };

  const addCustomItem = () => {
    if (!customItem.trim()) return;
    
    onItemsChange([...items, {
      item: customItem,
      completed: false,
      notes: "",
      photo_refs: []
    }]);
    setCustomItem("");
  };

  const completedCount = items.filter(i => i.completed).length;
  const progress = items.length > 0 ? (completedCount / items.length) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Template Selector */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <Select onValueChange={loadTemplate}>
            <SelectTrigger className="bg-white">
              <SelectValue placeholder="Load checklist template..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="commercial">Commercial Building</SelectItem>
              <SelectItem value="residential">Residential Building</SelectItem>
              <SelectItem value="industrial">Industrial Facility</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Progress Bar */}
      {items.length > 0 && (
        <div className="bg-slate-100 rounded-lg p-4">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-slate-700 font-medium">Progress</span>
            <span className="text-slate-900 font-bold">{completedCount} / {items.length} completed</span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-3">
            <div
              className="bg-green-600 h-3 rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Checklist Items */}
      <div className="space-y-3">
        {items.map((item, index) => (
          <div
            key={index}
            className={`border-2 rounded-lg p-4 transition-all ${
              item.completed ? 'border-green-200 bg-green-50' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-start gap-3">
              <Checkbox
                checked={item.completed}
                onCheckedChange={() => toggleItem(index)}
                className="mt-1"
              />
              <div className="flex-1 space-y-2">
                <p className={`font-medium ${item.completed ? 'text-slate-500 line-through' : 'text-slate-900'}`}>
                  {item.item}
                </p>
                
                <Textarea
                  value={item.notes}
                  onChange={(e) => updateNotes(index, e.target.value)}
                  placeholder="Add notes..."
                  className="text-sm bg-white border-slate-300"
                  rows={2}
                />
              </div>
              
              {item.completed && (
                <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add Custom Item */}
      <div className="border-2 border-dashed border-slate-300 rounded-lg p-4">
        <div className="flex gap-2">
          <Input
            value={customItem}
            onChange={(e) => setCustomItem(e.target.value)}
            placeholder="Add custom checklist item..."
            className="flex-1 bg-white"
            onKeyPress={(e) => e.key === 'Enter' && addCustomItem()}
          />
          <Button onClick={addCustomItem} disabled={!customItem.trim()}>
            <Plus className="w-4 h-4 mr-2" />
            Add
          </Button>
        </div>
      </div>
    </div>
  );
}