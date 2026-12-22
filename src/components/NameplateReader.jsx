import React, { useRef, useState } from "react";
import { UploadFile } from "@/api/integrations";
import { readNameplate } from "@/lib/nameplate";
import { Button } from "@/components/ui/button";
import { Camera, Loader2 } from "lucide-react";

/** Button that reads a nameplate photo and hands the details to `onRead` for the user to check. */
export default function NameplateReader({ photoUrl = null, onRead, label = "Read a nameplate photo" }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);

  const read = async (getUrl) => {
    setBusy(true);
    setNote(null);
    try {
      const url = await getUrl();
      const result = await readNameplate(url);
      onRead(result, url);
      setNote({ ok: true, text: `Filled in from the photo. Check it against the nameplate${result.unreadable ? `, especially: ${result.unreadable}` : ""}.` });
    } catch (e) {
      setNote({ ok: false, text: e.message || "The photo could not be read." });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" className="bg-white" disabled={busy} onClick={() => (photoUrl ? read(async () => photoUrl) : input.current?.click())}>
        {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Camera className="w-4 h-4 mr-2" />}
        {busy ? "Reading the nameplate…" : label}
      </Button>
      {!photoUrl && (
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          aria-label="Nameplate photo"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) read(async () => (await UploadFile({ file })).file_url);
          }}
        />
      )}
      {note && <p role="status" className={`text-sm ${note.ok ? "text-slate-700" : "text-red-700"}`}>{note.text}</p>}
    </div>
  );
}
