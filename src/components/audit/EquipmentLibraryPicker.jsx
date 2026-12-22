import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Label } from "@/components/ui/label";

/** Fills the HVAC form from the app's equipment library (typical units, plus any the user added). */
export default function EquipmentLibraryPicker({ systemType, onSelect }) {
  const [models, setModels] = useState([]);
  useEffect(() => {
    base44.entities.HVACModel.list("name", 500).then(setModels).catch((e) => console.error("Could not load the equipment library:", e));
  }, []);

  const options = models.filter((m) => !systemType || m.system_type === systemType);
  return (
    <div className="space-y-2">
      <Label htmlFor="library-unit">Start from a typical unit</Label>
      <select
        id="library-unit"
        value=""
        onChange={(e) => {
          const m = models.find((x) => x.id === e.target.value);
          if (m) onSelect(m);
        }}
        className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <option value="">{options.length ? "Choose from the equipment library" : "No units of this type in the library"}</option>
        {options.map((m) => (
          <option key={m.id} value={m.id}>
            {[m.name || [m.manufacturer, m.model].filter(Boolean).join(" "), m.efficiency_rating].filter(Boolean).join(", ")}
          </option>
        ))}
      </select>
    </div>
  );
}
