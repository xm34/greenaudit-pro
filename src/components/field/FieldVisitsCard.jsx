import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { longDate, visitHasContent } from "@/lib/report";
import { toHvacSystem } from "@/lib/nameplate";
import { Camera, Check, Plus } from "lucide-react";

const words = (v) => String(v || "").replace(/_/g, " ");

/** What was collected on site for this audit, with a way to turn recorded equipment into audit systems. */
export default function FieldVisitsCard({ audit, onAuditChange }) {
  const [visits, setVisits] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    base44.entities.FieldData.filter({ audit_id: audit.id }, "-session_date")
      .then((all) => setVisits(all.filter(visitHasContent)))
      .catch((e) => setError(e.message));
  }, [audit.id]);

  const isAdded = (scan) => (audit.hvac_systems || []).some((s) =>
    scan.serial ? s.serial_number === scan.serial : s.data_source === "site_visit" && s.model === (scan.model || "") && s.system_name === toHvacSystem(scan).system_name);

  const addSystem = async (scan) => {
    setError(null);
    try {
      // Read the audit again so a change made elsewhere isn't overwritten
      const fresh = await base44.entities.EnergyAudit.get(audit.id);
      const hvac_systems = [...(fresh.hvac_systems || []), toHvacSystem(scan)];
      await base44.entities.EnergyAudit.update(audit.id, { hvac_systems });
      onAuditChange({ ...fresh, hvac_systems });
    } catch (e) {
      setError(e.message || "The equipment could not be added.");
    }
  };

  return (
    <Card className="border border-slate-300">
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="flex items-center gap-2 text-slate-900">
            <Camera className="w-5 h-5 text-slate-700" />
            Site visits
          </CardTitle>
          <Button asChild size="sm" variant="outline">
            <Link to={createPageUrl(`FieldDataCollection?audit=${audit.id}`)}><Plus className="w-4 h-4 mr-1" />Add a visit</Link>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {visits?.length === 0 && <p className="text-sm text-slate-600">Nothing collected on site yet. Photos, notes and measurements you save under Field Data appear here and in the report.</p>}
        {(visits || []).map((v) => {
          const notes = (v.checklist_items || []).filter((i) => i.notes);
          return (
            <section key={v.id} className="space-y-3">
              <h3 className="font-semibold text-slate-900">{longDate(v.session_date)}</h3>
              {v.photos?.length > 0 && (
                <div className="grid grid-cols-3 md:grid-cols-5 gap-2">
                  {v.photos.map((p) => (
                    <a key={p.url} href={p.url} target="_blank" rel="noreferrer" title={p.equipment_tag || words(p.category)}>
                      <img src={p.url} alt={p.equipment_tag || `${words(p.category)} photo`} className="w-full h-24 object-cover rounded border border-slate-200" />
                    </a>
                  ))}
                </div>
              )}
              {v.equipment_scans?.length > 0 && (
                <ul className="space-y-2">
                  {v.equipment_scans.map((s, i) => (
                    <li key={i} className="flex items-center justify-between gap-3 text-sm border border-slate-200 rounded p-2">
                      <span className="text-slate-700">
                        <strong className="text-slate-900">{s.equipment_type}</strong>
                        {[s.manufacturer, s.model, s.capacity_btu && `${Number(s.capacity_btu).toLocaleString()} BTU/hr`, s.efficiency_rating].filter(Boolean).map((t) => `, ${t}`).join("")}
                      </span>
                      {isAdded(s)
                        ? <span className="flex items-center text-green-700 whitespace-nowrap"><Check className="w-4 h-4 mr-1" />In the audit</span>
                        : <Button size="sm" variant="outline" onClick={() => addSystem(s)}>Add to HVAC systems</Button>}
                    </li>
                  ))}
                </ul>
              )}
              {v.measurements?.length > 0 && (
                <ul className="text-sm text-slate-700 list-disc pl-5">
                  {v.measurements.map((m, i) => <li key={i} className="first-letter:uppercase">{words(m.type)} at {m.location}: <strong>{m.value} {m.unit}</strong></li>)}
                </ul>
              )}
              {notes.length > 0 && <ul className="text-sm text-slate-700 list-disc pl-5">{notes.map((n, i) => <li key={i}>{n.item}: {n.notes}</li>)}</ul>}
              {(v.voice_notes || []).map((n, i) => (
                <div key={i} className="text-sm text-slate-700 space-y-1">
                  {/* Recordings saved by older versions only lasted until the app was closed */}
                  {n.audio_url?.startsWith("app://") ? <audio controls src={n.audio_url} className="w-full h-9" /> : <p className="text-slate-500">Voice note without a saved recording.</p>}
                  {n.transcription && <p>{n.transcription}</p>}
                </div>
              ))}
            </section>
          );
        })}
      </CardContent>
    </Card>
  );
}
