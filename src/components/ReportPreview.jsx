import React, { useState } from "react";
import { desktop } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Download, FileText, Loader2 } from "lucide-react";

/** Shows a report exactly as it will print, with a button to save it as a PDF. */
export default function ReportPreview({ html, name, title = "Report preview" }) {
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);

  const save = async () => {
    setSaving(true);
    setResult(null);
    try {
      const r = await desktop.savePdf(html, name);
      if (!r.canceled) setResult({ ok: true, text: `Saved to ${r.filePath}` });
    } catch (e) {
      setResult({ ok: false, text: e.message || "The PDF could not be saved." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="bg-white border border-slate-200 shadow-lg">
      <CardHeader className="border-b border-slate-100">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <CardTitle className="flex items-center gap-2 text-slate-900">
            <FileText className="w-6 h-6 text-green-600" />
            {title}
          </CardTitle>
          <Button onClick={save} disabled={saving || !html} className="bg-blue-600 hover:bg-blue-700 text-white">
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
            {saving ? "Saving…" : "Save as PDF"}
          </Button>
        </div>
        <p className="text-sm text-slate-500">The PDF opens when it's ready, and you can print it from there.</p>
        {result && <p role="status" className={`text-sm ${result.ok ? "text-green-700" : "text-red-700"}`}>{result.text}</p>}
      </CardHeader>
      <CardContent className="p-1">
        <iframe srcDoc={html} sandbox="" className="w-full h-[800px]" title={title} />
      </CardContent>
    </Card>
  );
}
