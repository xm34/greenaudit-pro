import React, { useEffect, useState } from "react";
import { base44, desktop } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/use-toast";
import { CheckCircle, CloudDownload, Download, FolderOpen, KeyRound, Loader2, Upload, User } from "lucide-react";

const MODELS = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 (best, most expensive)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 (recommended)" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (fastest, cheapest)" },
];

const GEMINI_MODELS = [
  { id: "gemini-flash-latest", label: "Gemini Flash, latest (recommended, free tier)" },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash" },
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (fastest, highest free limits)" },
];

function ModelSelect({ id, value, options, onChange }) {
  return (
    <select
      id={id}
      className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-sm"
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
      {value && !options.some((m) => m.id === value) && <option value={value}>{value}</option>}
    </select>
  );
}

function Field({ id, label, hint, children }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function SecretInput({ id, value, onChange, placeholder }) {
  return (
    <Input
      id={id}
      type="password"
      autoComplete="off"
      value={value || ""}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function describeCounts(counts) {
  const parts = Object.entries(counts || {})
    .filter(([, n]) => n > 0)
    .map(([name, n]) => `${n} ${name}`);
  return parts.length ? parts.join(", ") : "no records";
}

export default function Settings() {
  const { checkUserAuth } = useAuth();
  const [form, setForm] = useState(null);
  const [info, setInfo] = useState(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [cloudUrl, setCloudUrl] = useState("");

  const load = async () => {
    const [s, i] = await Promise.all([desktop.getSettings(), desktop.info()]);
    setForm(s);
    setInfo(i);
    setCloudUrl((prev) => prev || i.defaultCloudUrl || "");
  };

  useEffect(() => {
    load().catch((e) => toast({ title: "Could not load settings", description: e.message, variant: "destructive" }));
  }, []);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      const updated = await desktop.updateSettings(form);
      setForm(updated);
      await checkUserAuth();
      toast({ title: "Settings saved" });
    } catch (e) {
      toast({ title: "Could not save settings", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const uploadLogo = async (file) => {
    if (!file) return;
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      set("companyLogo")(file_url);
    } catch (e) {
      toast({ title: "Could not read that image", description: e.message, variant: "destructive" });
    }
  };

  const testAi = async () => {
    setTesting(true);
    try {
      await desktop.updateSettings(form);
      const r = await desktop.testAi();
      toast({ title: "AI connection works", description: `Model: ${r.model}` });
      setForm(await desktop.getSettings());
    } catch (e) {
      toast({ title: "AI test failed", description: e.message, variant: "destructive" });
    } finally {
      setTesting(false);
    }
  };

  const exportBackup = async () => {
    try {
      const r = await desktop.exportBackup();
      if (!r.canceled) toast({ title: "Backup saved", description: r.filePath });
    } catch (e) {
      toast({ title: "Backup failed", description: e.message, variant: "destructive" });
    }
  };

  const restoreBackup = async () => {
    try {
      const r = await desktop.restoreBackup();
      if (!r.canceled) {
        toast({ title: "Backup imported", description: describeCounts(r.counts) });
        await load();
      }
    } catch (e) {
      toast({ title: "Import failed", description: e.message, variant: "destructive" });
    }
  };

  const importCloud = async () => {
    setImporting(true);
    try {
      const r = await desktop.importFromCloud(cloudUrl.trim());
      const failed = Object.keys(r.errors || {});
      toast({
        title: "Import finished",
        description: `Imported ${describeCounts(r.counts)}.${failed.length ? ` Could not read: ${failed.join(", ")}.` : ""}`,
      });
      await load();
    } catch (e) {
      if (e.code !== "CANCELLED") toast({ title: "Import failed", description: e.message, variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  if (!form) {
    return (
      <div className="p-8 flex items-center gap-2 text-slate-600">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading settings…
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-slate-600 text-sm mt-1">
          Everything is stored on this computer{info?.dataFolder ? ` in ${info.dataFolder}` : ""}.
        </p>
      </div>

      <Tabs defaultValue="ai">
        <TabsList>
          <TabsTrigger value="ai">AI</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="integrations">Data services</TabsTrigger>
          <TabsTrigger value="data">Backup &amp; import</TabsTrigger>
        </TabsList>

        <TabsContent value="ai">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><KeyRound className="w-5 h-5" /> AI features</CardTitle>
              <CardDescription>
                Bill reading, nameplate reading, envelope analysis, AI suggestions and the Energy Assistant need an AI
                provider. Reports, savings and benchmarks work without one. Google Gemini has a free tier. Claude (Anthropic) is paid per use.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field id="aiProvider" label="AI provider">
                <select
                  id="aiProvider"
                  className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-sm"
                  value={form.aiProvider || "gemini"}
                  onChange={(e) => set("aiProvider")(e.target.value)}
                >
                  <option value="gemini">Google Gemini (free tier)</option>
                  <option value="anthropic">Claude by Anthropic (paid)</option>
                </select>
              </Field>
              {(form.aiProvider || "gemini") === "gemini" ? (
                <>
                  <Field id="geminiApiKey" label="Gemini API key" hint={form.geminiApiKeySet ? "A key is saved. Type a new one to replace it." : "Free: sign in at aistudio.google.com with a Google account and click Get API key. No card needed."}>
                    <SecretInput id="geminiApiKey" value={form.geminiApiKey} onChange={set("geminiApiKey")} placeholder="AIza..." />
                  </Field>
                  <Field id="geminiModel" label="Model" hint="The free tier has daily limits. If you hit them, wait or switch to Flash-Lite.">
                    <ModelSelect id="geminiModel" value={form.geminiModel} options={GEMINI_MODELS} onChange={set("geminiModel")} />
                  </Field>
                  <p className="text-xs text-slate-500">On the free tier, Google may use what you send to improve its products. Leave out client details you don't want shared.</p>
                </>
              ) : (
                <>
                  <Field id="anthropicApiKey" label="Anthropic API key" hint={form.anthropicApiKeySet ? "A key is saved. Type a new one to replace it." : "From console.anthropic.com → API Keys. Needs prepaid credits."}>
                    <SecretInput id="anthropicApiKey" value={form.anthropicApiKey} onChange={set("anthropicApiKey")} placeholder="sk-ant-..." />
                  </Field>
                  <Field id="aiModel" label="Model">
                    <ModelSelect id="aiModel" value={form.aiModel} options={MODELS} onChange={set("aiModel")} />
                  </Field>
                </>
              )}
              {!form.encryptionAvailable && (
                <Alert><AlertDescription>This computer's key protection is not available, so keys are stored unencrypted in the data folder.</AlertDescription></Alert>
              )}
              <div className="flex gap-2">
                <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
                <Button variant="outline" onClick={testAi} disabled={testing || ((form.aiProvider || "gemini") === "gemini" ? !form.geminiApiKey && !form.geminiApiKeySet : !form.anthropicApiKey && !form.anthropicApiKeySet)}>
                  {testing ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Testing…</> : <><CheckCircle className="w-4 h-4 mr-2" />Test connection</>}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><User className="w-5 h-5" /> Auditor profile</CardTitle>
              <CardDescription>Shown in the sidebar and on reports.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field id="userName" label="Name"><Input id="userName" value={form.userName || ""} onChange={(e) => set("userName")(e.target.value)} /></Field>
              <Field id="userEmail" label="Email"><Input id="userEmail" value={form.userEmail || ""} onChange={(e) => set("userEmail")(e.target.value)} /></Field>
              <Field id="companyName" label="Company"><Input id="companyName" value={form.companyName || ""} onChange={(e) => set("companyName")(e.target.value)} /></Field>
              <Field id="companyLogo" label="Company logo" hint="PNG or JPG. Printed at the top of your reports.">
                {form.companyLogo && (
                  <div className="flex items-center gap-3">
                    <img src={form.companyLogo} alt="Company logo" className="max-h-16 max-w-[200px] object-contain border border-slate-200 rounded p-1 bg-white" />
                    <Button type="button" variant="outline" size="sm" onClick={() => set("companyLogo")("")}>Remove</Button>
                  </div>
                )}
                <Input id="companyLogo" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => uploadLogo(e.target.files?.[0])} />
              </Field>
              <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="integrations">
          <Card>
            <CardHeader>
              <CardTitle>Data services</CardTitle>
              <CardDescription>Optional. Without an NREL key the app uses NREL's shared demo key, which is heavily rate limited.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field id="nrelApiKey" label="NREL API key" hint="Free at developer.nrel.gov/signup. Used for solar (PVWatts), utility rates and weather data.">
                <SecretInput id="nrelApiKey" value={form.nrelApiKey} onChange={set("nrelApiKey")} />
              </Field>
              <Field id="nrelEmail" label="NREL account email"><Input id="nrelEmail" value={form.nrelEmail || ""} onChange={(e) => set("nrelEmail")(e.target.value)} /></Field>
              <div className="border-t pt-4 grid md:grid-cols-2 gap-4">
                <Field id="awsAccessKeyId" label="AWS access key ID"><SecretInput id="awsAccessKeyId" value={form.awsAccessKeyId} onChange={set("awsAccessKeyId")} /></Field>
                <Field id="awsSecretAccessKey" label="AWS secret access key"><SecretInput id="awsSecretAccessKey" value={form.awsSecretAccessKey} onChange={set("awsSecretAccessKey")} /></Field>
                <Field id="awsRegion" label="AWS region"><Input id="awsRegion" placeholder="us-east-1" value={form.awsRegion || ""} onChange={(e) => set("awsRegion")(e.target.value)} /></Field>
                <Field id="awsS3Bucket" label="S3 bucket"><Input id="awsS3Bucket" value={form.awsS3Bucket || ""} onChange={(e) => set("awsS3Bucket")(e.target.value)} /></Field>
                <Field id="awsBatchJobQueue" label="AWS Batch job queue"><Input id="awsBatchJobQueue" value={form.awsBatchJobQueue || ""} onChange={(e) => set("awsBatchJobQueue")(e.target.value)} /></Field>
                <Field id="awsBatchJobDefinition" label="AWS Batch job definition"><Input id="awsBatchJobDefinition" value={form.awsBatchJobDefinition || ""} onChange={(e) => set("awsBatchJobDefinition")(e.target.value)} /></Field>
              </div>
              <div className="border-t pt-4 grid md:grid-cols-2 gap-4">
                <Field id="pollinationOwner" label="Pollination account" hint="For EnergyPlus cloud simulation links."><Input id="pollinationOwner" value={form.pollinationOwner || ""} onChange={(e) => set("pollinationOwner")(e.target.value)} /></Field>
                <Field id="pollinationProject" label="Pollination project"><Input id="pollinationProject" value={form.pollinationProject || ""} onChange={(e) => set("pollinationProject")(e.target.value)} /></Field>
              </div>
              <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="data" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><CloudDownload className="w-5 h-5" /> Import from your Base44 app</CardTitle>
              <CardDescription>
                Copies your audits, M&amp;V plans, field data and equipment lists from the web version into this app.
                A window opens where you sign in; the import starts by itself once you're in. Running it again updates
                records that were already imported instead of duplicating them.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Field id="cloudUrl" label="Web app address">
                <Input id="cloudUrl" value={cloudUrl} onChange={(e) => setCloudUrl(e.target.value)} placeholder="https://your-app.base44.app" />
              </Field>
              <Button onClick={importCloud} disabled={importing || !cloudUrl}>
                {importing ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Waiting for sign-in…</> : <><CloudDownload className="w-4 h-4 mr-2" />Import data</>}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Backups</CardTitle>
              <CardDescription>
                {info ? `This computer holds ${describeCounts(info.counts)}.` : ""} A backup is a single JSON file with all records.
                Uploaded photos and documents stay in the data folder; copy that folder too for a full backup.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={exportBackup}><Download className="w-4 h-4 mr-2" />Export backup</Button>
              <Button variant="outline" onClick={restoreBackup}><Upload className="w-4 h-4 mr-2" />Import backup</Button>
              <Button variant="outline" onClick={() => desktop.openDataFolder()}><FolderOpen className="w-4 h-4 mr-2" />Open data folder</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
