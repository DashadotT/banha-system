import { useRef, useState, type DragEvent } from 'react';
import { AlertCircle, CheckCircle2, FileSpreadsheet, FolderOpen, Upload, X } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { calculateScorePercentage } from '../../utils/calculations';
import { downloadCsv } from '../../utils/csv';
import { parseRawScoresCsv, type RawScoreCsvParseResult } from '../../utils/rawScoresCsv';
import type { RawScoreInput } from '../../types';

const MAX_FILE_BYTES = 5 * 1024 * 1024;

export function CsvRawScoresModal({
  open,
  onClose,
  totalPossibleScore,
  hasExistingImport = false,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  totalPossibleScore: number | null;
  hasExistingImport?: boolean;
  onConfirm: (rows: RawScoreInput[], classAverage: number) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<RawScoreCsvParseResult | null>(null);

  function resetState() {
    setDragging(false);
    setFileName(null);
    setReadError(null);
    setParsed(null);
    if (inputRef.current) inputRef.current.value = '';
  }

  function handleClose() {
    resetState();
    onClose();
  }

  async function processFile(file: File) {
    setReadError(null);
    setParsed(null);

    const isCsv =
      file.name.toLowerCase().endsWith('.csv') ||
      file.type === 'text/csv' ||
      file.type === 'application/vnd.ms-excel';
    if (!isCsv) {
      setFileName(file.name);
      setReadError('Please select a valid .csv file.');
      return;
    }
    if (file.size === 0) {
      setFileName(file.name);
      setReadError('The selected CSV file is empty.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileName(file.name);
      setReadError('CSV file is too large (maximum 5 MB).');
      return;
    }

    try {
      const text = await file.text();
      setFileName(file.name);
      setParsed(parseRawScoresCsv(text, totalPossibleScore));
    } catch {
      setFileName(file.name);
      setReadError('Could not read the selected file.');
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  }

  const canConfirm =
    Boolean(parsed) &&
    !readError &&
    !parsed?.fileError &&
    parsed?.errorCount === 0 &&
    (parsed?.validRows.length ?? 0) > 0 &&
    parsed?.classAverage !== null;

  const computedPct =
    parsed?.classAverage !== null &&
    parsed?.classAverage !== undefined &&
    totalPossibleScore !== null &&
    totalPossibleScore > 0
      ? calculateScorePercentage(parsed.classAverage, totalPossibleScore)
      : null;

  function handleConfirm() {
    if (!canConfirm || !parsed || parsed.classAverage === null) return;
    onConfirm(parsed.validRows, parsed.classAverage);
    resetState();
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Import Raw Scores (CSV)"
      size="lg"
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={<CheckCircle2 size={14} />}
            disabled={!canConfirm}
            onClick={handleConfirm}
          >
            Confirm Import
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <p>
            Upload a CSV file containing <span className="font-semibold text-primary">Student Code</span> and{' '}
            <span className="font-semibold text-primary">Raw Score</span> columns.
          </p>
          <button
            type="button"
            onClick={() =>
              downloadCsv('banha-raw-scores-template', ['Student Code', 'Raw Score'], [
                ['STU-001', 18],
                ['STU-002', 15],
                ['STU-003', 19.5],
              ])
            }
            className="font-medium text-secondary-700 hover:underline"
          >
            Download template CSV
          </button>
        </div>

        {hasExistingImport && (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Confirming a new import will replace the currently imported raw scores once you save changes.
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void processFile(file);
            e.target.value = '';
          }}
        />

        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(false);
          }}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-7 text-center transition-colors ${
            dragging
              ? 'border-secondary bg-secondary-50/70'
              : 'border-border bg-surface/60 hover:border-secondary-300'
          }`}
        >
          <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-primary">
            <Upload size={18} />
          </div>
          <p className="text-sm font-medium text-primary">
            {fileName ? 'Drop a replacement CSV file here' : 'Drag and drop your CSV file here'}
          </p>
          <p className="mt-1 text-xs text-slate-500">or choose a file from your device</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<FolderOpen size={14} />}
              onClick={() => inputRef.current?.click()}
            >
              Open File
            </Button>
            {fileName && (
              <Button type="button" variant="ghost" size="sm" icon={<X size={14} />} onClick={resetState}>
                Clear
              </Button>
            )}
          </div>
        </div>

        {fileName && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-white px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-2 font-medium text-primary">
              <FileSpreadsheet size={14} className="text-secondary-700" />
              {fileName}
            </span>
            {parsed && !parsed.fileError && (
              <span className="text-slate-500">
                {parsed.rows.length} row{parsed.rows.length === 1 ? '' : 's'} detected
              </span>
            )}
          </div>
        )}

        {(readError || parsed?.fileError) && (
          <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            <span>{readError ?? parsed?.fileError}</span>
          </div>
        )}

        {parsed && !parsed.fileError && (
          <>
            <div className="grid grid-cols-2 gap-3 rounded-md border border-border bg-surface px-4 py-3 sm:grid-cols-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Valid Rows</p>
                <p className="mono-num mt-0.5 text-sm font-semibold text-primary">{parsed.validRows.length}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Issues</p>
                <p
                  className={`mono-num mt-0.5 text-sm font-semibold ${
                    parsed.errorCount > 0 ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {parsed.errorCount}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Class Average</p>
                <p className="mono-num mt-0.5 text-sm font-semibold text-primary">
                  {parsed.classAverage !== null ? parsed.classAverage : '—'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Score %</p>
                <p className="mono-num mt-0.5 text-sm font-semibold text-accent-700">
                  {computedPct !== null ? `${computedPct}%` : '—'}
                </p>
              </div>
            </div>

            {parsed.errorCount > 0 && (
              <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                <span>
                  Fix the {parsed.errorCount} highlighted row{parsed.errorCount === 1 ? '' : 's'} in your CSV file
                  and upload it again before confirming.
                </span>
              </div>
            )}

            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Preview ({parsed.rows.length} {parsed.rows.length === 1 ? 'record' : 'records'})
              </p>
              <div className="max-h-64 overflow-auto rounded-lg border border-border bg-white">
                <table className="w-full min-w-[440px] text-left text-xs">
                  <thead>
                    <tr>
                      <th className="sticky top-0 z-10 border-b border-border bg-surface px-3 py-2 font-semibold uppercase tracking-wide text-slate-500">
                        #
                      </th>
                      <th className="sticky top-0 z-10 border-b border-border bg-surface px-3 py-2 font-semibold uppercase tracking-wide text-slate-500">
                        Student Code
                      </th>
                      <th className="sticky top-0 z-10 border-b border-border bg-surface px-3 py-2 font-semibold uppercase tracking-wide text-slate-500">
                        Raw Score
                      </th>
                      <th className="sticky top-0 z-10 border-b border-border bg-surface px-3 py-2 font-semibold uppercase tracking-wide text-slate-500">
                        Validation
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.rows.map((r) => (
                      <tr key={r.rowNumber} className={r.error ? 'bg-rose-50/70' : 'hover:bg-surface/60'}>
                        <td className="mono-num border-b border-border px-3 py-2 text-slate-400">{r.rowNumber}</td>
                        <td className="border-b border-border px-3 py-2 font-medium text-primary">
                          {r.studentCode || <span className="italic text-rose-500">Missing</span>}
                        </td>
                        <td className="mono-num border-b border-border px-3 py-2 text-slate-700">
                          {r.rawScoreText || <span className="italic text-rose-500">Missing</span>}
                        </td>
                        <td className="border-b border-border px-3 py-2">
                          {r.error ? (
                            <span className="font-medium text-rose-600">{r.error}</span>
                          ) : (
                            <Badge tone="normal">Valid</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
