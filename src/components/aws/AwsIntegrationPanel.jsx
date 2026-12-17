import React, { useState, useMemo, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Cloud,
  UploadCloud,
  Cpu,
  Database,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Copy,
} from 'lucide-react';

function errorMessage(error) {
  return (
    error?.response?.data?.error ||
    error?.data?.error ||
    error?.message ||
    'The AWS request failed. Check the AWS credentials in Settings > Data services and try again.'
  );
}

async function callFunction(name, payload) {
  const response = await base44.functions.invoke(name, payload);
  return response?.data ?? response;
}

export default function AwsIntegrationPanel({ audits = [] }) {
  const sortedAudits = useMemo(
    () => [...audits].sort((a, b) => (a.project_name || '').localeCompare(b.project_name || '')),
    [audits]
  );

  const [selectedId, setSelectedId] = useState(sortedAudits[0]?.id || '');
  const [jobId, setJobId] = useState('');
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [archiveResult, setArchiveResult] = useState(null);
  const [exportResult, setExportResult] = useState(null);
  const [jobResult, setJobResult] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!selectedId && sortedAudits.length > 0) {
      setSelectedId(sortedAudits[0].id);
    }
  }, [sortedAudits, selectedId]);

  const run = async (key, fn, payload) => {
    setBusy(key);
    setError(null);
    try {
      const data = await callFunction(fn, payload);
      if (key === 'archive') setArchiveResult(data);
      if (key === 'export') setExportResult(data);
      if (key === 'submit' || key === 'status') setJobResult(data);
      if (key === 'submit' && data?.job_id) setJobId(data.job_id);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const copyDdl = async () => {
    if (!exportResult?.athena_ddl) return;
    await navigator.clipboard.writeText(exportResult.athena_ddl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const selectedAudit = sortedAudits.find((audit) => audit.id === selectedId);

  return (
    <Card className="border border-slate-200 bg-white shadow-lg">
      <CardHeader className="border-b border-slate-100 pb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-3 text-xl text-slate-900">
              <Cloud className="w-6 h-6 text-orange-500" />
              AWS
            </CardTitle>
            <p className="text-slate-600 text-sm mt-1">
              Archive reports to S3, run EnergyPlus on AWS Batch, and export audit data for querying.
            </p>
          </div>
          <div className="w-full sm:w-72">
            <Select value={selectedId} onValueChange={setSelectedId}>
              <SelectTrigger className="border-slate-300">
                <SelectValue placeholder="Select an audit" />
              </SelectTrigger>
              <SelectContent>
                {sortedAudits.map((audit) => (
                  <SelectItem key={audit.id} value={audit.id}>
                    {audit.project_name || audit.building_name || 'Untitled audit'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6 space-y-4">
        {error && (
          <div className="flex items-start gap-3 p-3 rounded-lg border border-red-200 bg-red-50">
            <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}

        <div className="grid md:grid-cols-3 gap-4">
          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <UploadCloud className="w-5 h-5 text-orange-500" />
              <p className="font-semibold text-slate-900 text-sm">Archive to S3</p>
            </div>
            <p className="text-xs text-slate-600 flex-1">
              Writes the full audit record as JSON to your bucket and returns a link valid for one hour.
            </p>
            <Button
              onClick={() => run('archive', 'awsS3', { action: 'archive_audit', audit_id: selectedId })}
              disabled={!selectedId || busy === 'archive'}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white"
            >
              {busy === 'archive' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <UploadCloud className="w-4 h-4 mr-2" />}
              Archive audit
            </Button>
            {archiveResult?.ok && (
              <div className="text-xs text-slate-700 space-y-1">
                <div className="flex items-center gap-1 text-green-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Uploaded
                </div>
                <p className="font-mono break-all">{archiveResult.s3_uri}</p>
                <a
                  href={archiveResult.download_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                >
                  Open file <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>

          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Cpu className="w-5 h-5 text-orange-500" />
              <p className="font-semibold text-slate-900 text-sm">EnergyPlus on AWS Batch</p>
            </div>
            <p className="text-xs text-slate-600 flex-1">
              Submits a simulation job for the selected audit, passing the audit id and output prefix.
            </p>
            <Button
              onClick={() => run('submit', 'awsBatch', { action: 'submit', audit_id: selectedId })}
              disabled={!selectedId || busy === 'submit'}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white"
            >
              {busy === 'submit' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Cpu className="w-4 h-4 mr-2" />}
              Submit job
            </Button>
            <div className="flex gap-2">
              <Input
                value={jobId}
                onChange={(e) => setJobId(e.target.value)}
                placeholder="Job ID"
                className="h-8 text-xs border-slate-300 bg-white"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => run('status', 'awsBatch', { action: 'status', job_id: jobId })}
                disabled={!jobId || busy === 'status'}
                className="border-slate-300 text-slate-700"
              >
                {busy === 'status' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Check'}
              </Button>
            </div>
            {jobResult?.ok && (
              <div className="text-xs text-slate-700 space-y-1">
                {jobResult.status ? (
                  <>
                    <Badge variant="outline" className="border-slate-300 text-slate-800">{jobResult.status}</Badge>
                    {jobResult.status_reason && <p className="text-slate-600">{jobResult.status_reason}</p>}
                    {jobResult.logs && <p className="font-mono break-all text-slate-500">{jobResult.logs}</p>}
                  </>
                ) : (
                  <p className="font-mono break-all">{jobResult.job_id}</p>
                )}
              </div>
            )}
          </div>

          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-orange-500" />
              <p className="font-semibold text-slate-900 text-sm">Warehouse export</p>
            </div>
            <p className="text-xs text-slate-600 flex-1">
              Writes every audit as newline JSON under an Athena-ready prefix and returns the table definition.
            </p>
            <Button
              onClick={() => run('export', 'awsS3', { action: 'export_audits' })}
              disabled={busy === 'export'}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white"
            >
              {busy === 'export' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Database className="w-4 h-4 mr-2" />}
              Export all audits
            </Button>
            {exportResult?.ok && (
              <div className="text-xs text-slate-700 space-y-1">
                <div className="flex items-center gap-1 text-green-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {exportResult.rows} audits written
                </div>
                <p className="font-mono break-all">{exportResult.s3_uri}</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={copyDdl}
                  className="border-slate-300 text-slate-700 h-7 text-xs"
                >
                  <Copy className="w-3 h-3 mr-1" />
                  {copied ? 'Copied' : 'Copy Athena table SQL'}
                </Button>
              </div>
            )}
          </div>
        </div>

        {selectedAudit && (
          <p className="text-xs text-slate-500">
            Selected: {selectedAudit.project_name || selectedAudit.building_name} · {selectedAudit.id}
          </p>
        )}
      </CardContent>
    </Card>
  );
}