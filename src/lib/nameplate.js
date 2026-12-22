/** Reads equipment nameplates from photos with the AI provider chosen in Settings. */
import { InvokeLLM } from "@/api/integrations";

export const SYSTEM_TYPES = ["central_air", "split_system", "packaged_unit", "heat_pump", "boiler", "furnace", "radiant", "vrf", "chiller", "other"];
export const FUEL_TYPES = ["electricity", "natural_gas", "oil", "propane", "steam", "other"];

const SCHEMA = {
  type: "object",
  properties: {
    is_nameplate: { type: "boolean", description: "true only if the photo shows an equipment nameplate or rating label that can be read" },
    equipment_type: { type: "string", description: "What the equipment is, in a few plain words, such as Packaged rooftop unit" },
    system_type: { type: "string", enum: [...SYSTEM_TYPES, "not_hvac"] },
    fuel_type: { type: "string", enum: [...FUEL_TYPES, "unknown"], description: "Energy used for heating, or electricity for cooling-only equipment" },
    manufacturer: { type: "string" },
    model: { type: "string" },
    serial: { type: "string" },
    capacity_btu: { type: "number", description: "Cooling or heating output in BTU/hr as printed. Convert printed tons (12,000 BTU/hr) or MBH (1,000 BTU/hr). 0 if not printed" },
    efficiency_rating: { type: "string", description: "Rating with its unit as printed, such as 13 SEER, 11.2 EER, 80% AFUE. Empty if not printed" },
    year_made: { type: "number", description: "Only if a manufacture date is printed. 0 otherwise" },
    unreadable: { type: "string", description: "Which fields were hard to read, in a few words. Empty if none" },
  },
  required: ["is_nameplate"],
};

const text = (v) => {
  const t = String(v ?? "").trim();
  return /^(n\/?a|null|none|unknown|not (printed|visible|readable))$/i.test(t) ? "" : t;
};

/** Cleans up what the AI returned; anything missing or implausible becomes empty. */
export function cleanNameplate(raw, year = new Date().getFullYear()) {
  const capacity = Number(raw?.capacity_btu);
  const made = Number(raw?.year_made);
  const system = SYSTEM_TYPES.includes(raw?.system_type) ? raw.system_type : "";
  return {
    equipment_type: text(raw?.equipment_type),
    system_type: system,
    fuel_type: FUEL_TYPES.includes(raw?.fuel_type) ? raw.fuel_type : "",
    manufacturer: text(raw?.manufacturer),
    model: text(raw?.model),
    serial: text(raw?.serial),
    capacity_btu: capacity >= 1000 && capacity <= 50000000 ? Math.round(capacity) : "",
    efficiency_rating: text(raw?.efficiency_rating),
    age_years: made >= 1950 && made <= year ? year - made : "",
    unreadable: text(raw?.unreadable),
  };
}

export async function readNameplate(fileUrl) {
  const raw = await InvokeLLM({
    prompt: "Read the equipment nameplate in this photo. Copy only what is printed on it. Leave a field empty when it is not printed or you can't read it clearly. Never guess a model, serial number, capacity or efficiency from experience.",
    file_urls: [fileUrl],
    response_json_schema: SCHEMA,
  });
  if (raw?.is_nameplate === false) throw new Error("No readable nameplate was found in this photo. Try a closer, straight-on photo without glare.");
  return cleanNameplate(raw);
}

/** A nameplate reading or field record as an HVAC system for the audit. */
export function toHvacSystem(r) {
  return {
    system_name: r.equipment_tag || [r.manufacturer, r.equipment_type].filter(Boolean).join(" "),
    system_type: r.system_type || "other",
    fuel_type: r.fuel_type || "",
    manufacturer: r.manufacturer || "",
    model: r.model || "",
    serial_number: r.serial || "",
    capacity_btu: parseFloat(String(r.capacity_btu ?? "").replace(/,/g, "")) || undefined,
    efficiency_rating: r.efficiency_rating || "",
    age_years: Number.isFinite(parseFloat(r.age_years)) ? parseFloat(r.age_years) : undefined,
    condition: "",
    notes: r.notes || "",
    data_source: "site_visit",
  };
}
