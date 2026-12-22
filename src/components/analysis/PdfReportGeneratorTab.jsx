import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { InvokeLLM } from "@/api/integrations";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import ReportPreview from "@/components/ReportPreview";
import { ACCENTS, REPORT_SECTIONS, auditReport, newNumbers, summaryText } from "@/lib/report";
import { AlertCircle, Loader2, Settings2, Sparkles } from "lucide-react";

const today = () => new Date().toLocaleDateString("en-CA"); // local date as YYYY-MM-DD

export default function PdfReportGeneratorTab({ audit }) {
  const { user } = useAuth();
  const [visits, setVisits] = useState([]);
  const [summary, setSummary] = useState(() => (audit ? summaryText(audit) : ""));
  const [clientName, setClientName] = useState(audit?.client_name || "");
  const [preparedBy, setPreparedBy] = useState(user?.full_name && user.full_name !== "Energy Auditor" ? user.full_name : "");
  const [reportDate, setReportDate] = useState(today);
  const [accent, setAccent] = useState("green");
  const [sections, setSections] = useState({});
  const [polishing, setPolishing] = useState(false);
  const [polishNote, setPolishNote] = useState(null);

  useEffect(() => {
    if (!audit) return;
    setSummary(summaryText(audit));
    setClientName(audit.client_name || "");
    base44.entities.FieldData.filter({ audit_id: audit.id }, "session_date").then(setVisits).catch((e) => {
      console.error("Could not load site visits:", e);
      setVisits([]);
    });
  }, [audit]);

  const html = useMemo(
    () => (audit ? auditReport({ audit, profile: user || {}, visits, summary, sections, accent, preparedBy, reportDate, clientName }) : ""),
    [audit, user, visits, summary, sections, accent, preparedBy, reportDate, clientName]
  );

  const polish = async () => {
    setPolishing(true);
    setPolishNote(null);
    try {
      const reply = await InvokeLLM({
        prompt: `Rewrite this summary of an energy audit so it reads well to a building owner. Keep every fact and every number exactly as written. Don't add facts, numbers, advice or headings. Keep the same number of paragraphs. Reply with the text only.\n\n${summary}`,
      });
      const text = String(reply || "").trim();
      const changed = newNumbers(text, summary);
      const lost = newNumbers(summary, text);
      if (!text || changed.length || lost.length) {
        setPolishNote("The AI changed or dropped some of the numbers, so its version was not used. Your text is unchanged.");
      } else {
        setSummary(text);
        setPolishNote("The AI reworded the summary. All the numbers are the same. Read it through before you send it.");
      }
    } catch (e) {
      setPolishNote(`${e.message || "The AI could not be reached."} The report works without it.`);
    } finally {
      setPolishing(false);
    }
  };

  if (!audit) {
    return (
      <Card className="bg-white border border-slate-200">
        <CardContent className="p-6 text-center">
          <AlertCircle className="w-12 h-12 text-slate-400 mx-auto mb-4" />
          <p className="text-slate-900">Choose an audit to see its report.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid lg:grid-cols-[minmax(300px,2fr)_3fr] gap-8 items-start">
      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-slate-900">
            <Settings2 className="w-5 h-5 text-slate-600" />
            Report details
          </CardTitle>
          <p className="text-sm text-slate-500">Every number comes from this audit. Your company name and logo come from Settings, under Profile.</p>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="report-client">Client</Label>
            <Input id="report-client" value={clientName} onChange={(e) => setClientName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="report-by">Prepared by</Label>
              <Input id="report-by" value={preparedBy} onChange={(e) => setPreparedBy(e.target.value)} placeholder="Your name" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="report-date">Report date</Label>
              <Input id="report-date" type="date" value={reportDate} onChange={(e) => setReportDate(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="report-summary">Summary</Label>
            <Textarea id="report-summary" rows={9} value={summary} onChange={(e) => setSummary(e.target.value)} />
            <div className="flex gap-2 flex-wrap">
              <Button variant="outline" size="sm" onClick={polish} disabled={polishing || !summary.trim()}>
                {polishing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
                Improve wording with AI
              </Button>
              <Button variant="ghost" size="sm" onClick={() => { setSummary(summaryText(audit)); setPolishNote(null); }}>
                Reset text
              </Button>
            </div>
            {polishNote && <p role="status" className="text-sm text-slate-600">{polishNote}</p>}
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium mb-2">Include</legend>
            {REPORT_SECTIONS.map(([key, label]) => (
              <div key={key} className="flex items-center gap-2">
                <Checkbox id={`section-${key}`} checked={sections[key] !== false} onCheckedChange={(v) => setSections((s) => ({ ...s, [key]: v === true }))} />
                <Label htmlFor={`section-${key}`} className="font-normal cursor-pointer">{label}</Label>
              </div>
            ))}
          </fieldset>

          <div className="space-y-2">
            <Label>Color</Label>
            <div className="flex gap-2">
              {Object.entries(ACCENTS).map(([name, color]) => (
                <button
                  key={name}
                  type="button"
                  aria-label={name}
                  aria-pressed={accent === name}
                  onClick={() => setAccent(name)}
                  className={`w-9 h-9 rounded-full border-2 ${accent === name ? "border-slate-900" : "border-transparent"}`}
                  style={{ background: color, boxShadow: "inset 0 0 0 2px #fff" }}
                />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <ReportPreview html={html} name={`Energy Audit Report - ${audit.project_name || audit.building_name || "Audit"}`} />
    </div>
  );
}
