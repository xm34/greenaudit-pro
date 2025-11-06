import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Upload, Download, FileSpreadsheet, AlertCircle, CheckCircle } from 'lucide-react';

export default function BulkImportModal({ itemType, onImport, sampleData }) {
  const [csvText, setCsvText] = useState('');
  const [parseError, setParseError] = useState('');
  const [parsedCount, setParsedCount] = useState(0);
  const [open, setOpen] = useState(false);

  const parseCSV = (text) => {
    try {
      const lines = text.trim().split('\n');
      if (lines.length < 2) {
        throw new Error('CSV must have at least a header row and one data row');
      }

      const headers = lines[0].split(',').map(h => h.trim());
      const items = [];

      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        
        const values = lines[i].split(',').map(v => v.trim());
        const item = {};
        
        headers.forEach((header, idx) => {
          let value = values[idx] || '';
          
          // Try to parse numbers
          if (value && !isNaN(value) && value !== '') {
            value = parseFloat(value);
          }
          
          // Try to parse booleans
          if (value === 'true' || value === 'TRUE') value = true;
          if (value === 'false' || value === 'FALSE') value = false;
          
          item[header] = value;
        });
        
        items.push(item);
      }

      return items;
    } catch (error) {
      throw new Error(`Parse error: ${error.message}`);
    }
  };

  const handleImport = () => {
    setParseError('');
    setParsedCount(0);

    try {
      const items = parseCSV(csvText);
      
      if (items.length === 0) {
        throw new Error('No data rows found in CSV');
      }

      setParsedCount(items.length);
      onImport(items);
      
      // Clear and close after success
      setTimeout(() => {
        setCsvText('');
        setOpen(false);
        setParsedCount(0);
      }, 1500);
    } catch (error) {
      setParseError(error.message);
    }
  };

  const downloadTemplate = () => {
    const csv = generateCSVTemplate(sampleData);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${itemType}_template.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const generateCSVTemplate = (sample) => {
    if (!sample || sample.length === 0) return '';
    
    const headers = Object.keys(sample[0]);
    const rows = sample.map(item => 
      headers.map(h => {
        const val = item[h];
        // Escape values with commas
        if (typeof val === 'string' && val.includes(',')) {
          return `"${val}"`;
        }
        return val ?? '';
      }).join(',')
    );
    
    return [headers.join(','), ...rows].join('\n');
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <Upload className="w-4 h-4" />
          Bulk Import CSV
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-blue-600" />
            Bulk Import {itemType}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <Alert className="border-blue-200 bg-blue-50">
            <AlertDescription>
              <strong>CSV Format:</strong> Paste CSV data with headers in the first row. 
              Column names must match the field names exactly.
            </AlertDescription>
          </Alert>

          <div className="flex gap-2">
            <Button variant="outline" onClick={downloadTemplate} className="gap-2">
              <Download className="w-4 h-4" />
              Download Template
            </Button>
            <Button 
              variant="outline" 
              onClick={() => setCsvText(generateCSVTemplate(sampleData))}
              className="gap-2"
            >
              Load Example
            </Button>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">CSV Data</label>
            <Textarea
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="Paste CSV data here..."
              rows={12}
              className="font-mono text-sm"
            />
          </div>

          {parseError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{parseError}</AlertDescription>
            </Alert>
          )}

          {parsedCount > 0 && (
            <Alert className="border-green-200 bg-green-50">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800">
                Successfully imported {parsedCount} {itemType}!
              </AlertDescription>
            </Alert>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleImport} disabled={!csvText.trim()}>
              Import Data
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}