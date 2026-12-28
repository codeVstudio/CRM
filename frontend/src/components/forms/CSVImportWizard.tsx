import { useState } from 'react';
import { Upload, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function CSVImportWizard({
  open,
  onClose,
  entityName,
  sampleHeaders,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  entityName: string;
  sampleHeaders: string[];
  onImport: (rows: Array<Record<string, string>>) => Promise<void>;
}) {
  const [rows, setRows] = useState<Array<Record<string, string>>>([]);
  const [loading, setLoading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return;
    const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
    const parsed = lines.slice(1).map((line) => {
      const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => {
        obj[h] = cols[i] || '';
      });
      return obj;
    });
    setRows(parsed);
  };

  const submit = async () => {
    setLoading(true);
    try {
      await onImport(rows);
      setRows([]);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={`Import ${entityName} CSV`}
      description={`Expected columns: ${sampleHeaders.join(', ')}`}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            loading={loading}
            disabled={rows.length === 0}
            onClick={submit}
          >
            Import {rows.length > 0 ? `${rows.length} rows` : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border border-dashed border-cv-border bg-cv-surface-subtle cursor-pointer hover:border-cv-primary transition-colors">
          <Upload size={22} className="text-cv-primary" />
          <span className="text-sm font-medium text-cv-text-primary">Choose a .csv file</span>
          <span className="text-xs text-cv-text-muted">Comma-separated with header row</span>
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleFile} />
        </label>

        {rows.length > 0 && (
          <div className="p-3 rounded-xl bg-cv-success-light text-cv-success flex items-center gap-2 text-xs font-medium">
            <CheckCircle2 size={15} />
            Ready to import {rows.length} {entityName.toLowerCase()} records.
          </div>
        )}
      </div>
    </Modal>
  );
}
