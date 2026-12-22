import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { PencilLine } from "lucide-react";

/** Audits that were started or changed but not saved yet, with a way back into each. */
export default function UnfinishedAudits({ newOnly = false, excludeId = null }) {
  const [drafts, setDrafts] = useState([]);

  const load = useCallback(() => {
    base44.entities.AuditDraft.list("-updated_date")
      .then((all) => setDrafts(all.filter((d) => d.id !== excludeId && !(newOnly && d.audit_id))))
      .catch((e) => console.error("Could not load unfinished audits:", e));
  }, [newOnly, excludeId]);
  useEffect(() => {
    load();
    // A draft can still be saving when this page opens
    return base44.entities.AuditDraft.subscribe(load);
  }, [load]);

  const remove = async (draft) => {
    if (!window.confirm(`Delete the unsaved work on "${draft.name || "Untitled audit"}"? This can't be undone.`)) return;
    await base44.entities.AuditDraft.delete(draft.id);
  };

  if (!drafts.length) return null;
  return (
    <section className="mb-6 bg-amber-50 border border-amber-200 rounded-lg p-4" aria-label="Unfinished audits">
      <h2 className="font-semibold text-slate-900 flex items-center gap-2 mb-2">
        <PencilLine className="w-4 h-4 text-amber-700" />
        {drafts.length === 1 ? "You have an unfinished audit" : `You have ${drafts.length} unfinished audits`}
      </h2>
      <ul className="space-y-2">
        {drafts.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-4 flex-wrap">
            <span className="text-sm text-slate-700">
              <strong className="text-slate-900">{d.name || "Untitled audit"}</strong>
              {d.audit_id ? ", unsaved changes" : ""}, last worked on {new Date(d.updated_date || d.created_date).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
            </span>
            <span className="flex gap-2">
              <Button asChild size="sm">
                <Link to={createPageUrl(d.audit_id ? `NewAudit?edit=${d.audit_id}` : `NewAudit?draft=${d.id}`)}>Continue</Link>
              </Button>
              <Button size="sm" variant="outline" onClick={() => remove(d)}>Delete</Button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
