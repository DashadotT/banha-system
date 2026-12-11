import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/FormField';
import { calculateScorePercentage } from '../../utils/calculations';
import { computeRawScoresAverage } from '../../utils/rawScoresCsv';
import { downloadCsv } from '../../utils/csv';
import type { RawScoreInput } from '../../types';

export function RawScoresModal({
  open,
  onClose,
  rows,
  totalPossibleScore = null,
  title = 'Imported Raw Scores',
  subtitle,
}: {
  open: boolean;
  onClose: () => void;
  rows: RawScoreInput[];
  totalPossibleScore?: number | null;
  title?: string;
  subtitle?: string;
}) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.student_code.toLowerCase().includes(q));
  }, [rows, search]);

  const classAverage = useMemo(() => computeRawScoresAverage(rows), [rows]);
  const pct =
    classAverage !== null && totalPossibleScore !== null && totalPossibleScore > 0
      ? calculateScorePercentage(classAverage, totalPossibleScore)
      : null;

  function handleClose() {
    setSearch('');
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={title}
      size="lg"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={<Download size={14} />}
            disabled={rows.length === 0}
            onClick={() =>
              downloadCsv(
                'banha-assessment-raw-scores',
                ['Student Code', 'Raw Score'],
                rows.map((r) => [r.student_code, r.raw_score])
              )
            }
          >
            Export CSV
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={handleClose}>
            Close
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}

        <div className="grid grid-cols-2 gap-3 rounded-md border border-border bg-surface px-4 py-3 sm:grid-cols-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Students</p>
            <p className="mono-num mt-0.5 text-sm font-semibold text-primary">{rows.length}</p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Class Average</p>
            <p className="mono-num mt-0.5 text-sm font-semibold text-primary">
              {classAverage !== null ? classAverage : '—'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Total Possible</p>
            <p className="mono-num mt-0.5 text-sm font-semibold text-primary">
              {totalPossibleScore !== null && totalPossibleScore > 0 ? totalPossibleScore : '—'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Score %</p>
            <p className="mono-num mt-0.5 text-sm font-semibold text-accent-700">
              {pct !== null ? `${pct}%` : '—'}
            </p>
          </div>
        </div>

        {rows.length > 6 && (
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by Student Code…"
          />
        )}

        <div className="max-h-72 overflow-auto rounded-lg border border-border bg-white">
          <table className="w-full min-w-[360px] text-left text-xs">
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
                {totalPossibleScore !== null && totalPossibleScore > 0 && (
                  <th className="sticky top-0 z-10 border-b border-border bg-surface px-3 py-2 font-semibold uppercase tracking-wide text-slate-500">
                    %
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={totalPossibleScore !== null && totalPossibleScore > 0 ? 4 : 3}
                    className="px-3 py-6 text-center text-slate-400"
                  >
                    No matching student records.
                  </td>
                </tr>
              ) : (
                filtered.map((r, i) => (
                  <tr key={r.student_code} className="hover:bg-surface/60">
                    <td className="mono-num border-b border-border px-3 py-2 text-slate-400">{i + 1}</td>
                    <td className="border-b border-border px-3 py-2 font-medium text-primary">{r.student_code}</td>
                    <td className="mono-num border-b border-border px-3 py-2 text-slate-700">{r.raw_score}</td>
                    {totalPossibleScore !== null && totalPossibleScore > 0 && (
                      <td className="mono-num border-b border-border px-3 py-2 text-slate-500">
                        {calculateScorePercentage(r.raw_score, totalPossibleScore)}%
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}
