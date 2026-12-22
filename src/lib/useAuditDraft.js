import { useCallback, useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";

const Draft = base44.entities.AuditDraft;
const DELAY = 700;

/**
 * Saves the audit form as the user types, separately from the finished audits.
 * `ready` turns true once the form holds its starting data; only changes after that are saved.
 */
export function useAuditDraft({ data, step, ready, auditId }) {
  const [savedAt, setSavedAt] = useState(null);
  const [error, setError] = useState(null);
  const id = useRef(null);
  const last = useRef(null); // JSON of what is stored, or of the starting form
  const latest = useRef(null);
  const queue = useRef(Promise.resolve());
  const closed = useRef(false);

  latest.current = { data, step, auditId };

  const save = useCallback(() => {
    if (closed.current || last.current === null) return;
    const { data: d, step: s, auditId: audit } = latest.current;
    const json = JSON.stringify(d);
    if (json === last.current) return;
    last.current = json;
    const record = { audit_id: audit || null, name: d.project_name || d.building_name || "", step: s, data: d };
    // One save at a time, so a first save can't create two drafts
    queue.current = queue.current.then(async () => {
      if (closed.current) return;
      try {
        if (id.current) {
          await Draft.update(id.current, record);
        } else {
          const made = await Draft.create(record);
          id.current = made.id;
        }
        setSavedAt(new Date());
        setError(null);
      } catch (e) {
        last.current = ""; // try again on the next change
        setError(e.message || "Could not save");
      }
    });
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    if (last.current === null) {
      last.current = JSON.stringify(data);
      return undefined;
    }
    const timer = setTimeout(save, DELAY);
    return () => clearTimeout(timer);
  }, [data, ready, save]);

  // Leaving the page or closing the window saves whatever the timer hasn't yet
  useEffect(() => {
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [save]);

  /** Continue an existing draft. Call before `ready` turns true. */
  const resume = useCallback((draft) => {
    id.current = draft.id;
    setSavedAt(new Date(draft.updated_date || draft.created_date));
  }, []);

  /** Stop saving and delete the draft: the audit was saved, or the user threw the draft away. */
  const close = useCallback(async () => {
    closed.current = true;
    await queue.current;
    if (id.current) await Draft.delete(id.current).catch((e) => console.error("Could not delete the draft:", e));
    id.current = null;
  }, []);

  return { savedAt, error, resume, close };
}
