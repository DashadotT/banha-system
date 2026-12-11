import type { RawScoreInput } from '../types';

export interface ParsedRawScoreRow {
  /** 1-based data row index (excluding header). */
  rowNumber: number;
  studentCode: string;
  rawScoreText: string;
  rawScore: number | null;
  error: string | null;
}

export interface RawScoreCsvParseResult {
  rows: ParsedRawScoreRow[];
  validRows: RawScoreInput[];
  fileError: string | null;
  errorCount: number;
  classAverage: number | null;
}

/**
 * Splits CSV text into a matrix of trimmed cells, supporting UTF-8 BOM,
 * quoted fields, escaped quotes (`""`), and CRLF/LF line endings.
 */
export function parseCsvMatrix(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];

    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i += 1;
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((v) => v !== '')) rows.push(row);

  return rows;
}

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}

/** Calculates the arithmetic mean of raw scores rounded to 2 decimal places. */
export function computeRawScoresAverage(rows: Pick<RawScoreInput, 'raw_score'>[]): number | null {
  if (rows.length === 0) return null;
  const total = rows.reduce((sum, r) => sum + r.raw_score, 0);
  return Math.round((total / rows.length) * 100) / 100;
}

/**
 * Parses and validates a CSV file expecting `Student Code` and `Raw Score`
 * columns. Rejects missing values, invalid/negative scores, scores exceeding
 * `totalPossibleScore` (when set), and duplicate student codes.
 */
export function parseRawScoresCsv(
  csvText: string,
  totalPossibleScore: number | null = null
): RawScoreCsvParseResult {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length === 0) {
    return {
      rows: [],
      validRows: [],
      fileError: 'The CSV file is empty. Include a header row with Student Code and Raw Score.',
      errorCount: 0,
      classAverage: null,
    };
  }

  const headers = matrix[0].map(normalizeHeader);
  const codeIdx = headers.findIndex((h) => h === 'student code');
  const scoreIdx = headers.findIndex((h) => h === 'raw score');

  const missingHeaders: string[] = [];
  if (codeIdx === -1) missingHeaders.push('Student Code');
  if (scoreIdx === -1) missingHeaders.push('Raw Score');
  if (missingHeaders.length > 0) {
    return {
      rows: [],
      validRows: [],
      fileError: `Missing required column(s): ${missingHeaders.join(', ')}. Expected headers: Student Code, Raw Score.`,
      errorCount: 0,
      classAverage: null,
    };
  }

  const dataRows = matrix.slice(1);
  if (dataRows.length === 0) {
    return {
      rows: [],
      validRows: [],
      fileError: 'No student rows found below the header row.',
      errorCount: 0,
      classAverage: null,
    };
  }

  // Count normalized student codes first so all duplicate occurrences are flagged.
  const codeCounts = new Map<string, number>();
  for (const r of dataRows) {
    const code = (r[codeIdx] ?? '').trim();
    if (code) {
      const key = code.toLowerCase();
      codeCounts.set(key, (codeCounts.get(key) ?? 0) + 1);
    }
  }

  const parsedRows: ParsedRawScoreRow[] = [];
  const validRows: RawScoreInput[] = [];
  let errorCount = 0;

  dataRows.forEach((cells, idx) => {
    const studentCode = (cells[codeIdx] ?? '').trim();
    const rawScoreText = (cells[scoreIdx] ?? '').trim();
    const rowErrors: string[] = [];

    if (!studentCode) {
      rowErrors.push('Missing Student Code');
    } else if ((codeCounts.get(studentCode.toLowerCase()) ?? 0) > 1) {
      rowErrors.push('Duplicate Student Code');
    }

    let parsedScore: number | null = null;
    if (!rawScoreText) {
      rowErrors.push('Missing Raw Score');
    } else {
      const numeric = Number(rawScoreText);
      if (!Number.isFinite(numeric)) {
        rowErrors.push('Invalid score (must be a number)');
      } else if (numeric < 0) {
        rowErrors.push('Raw Score cannot be negative');
      } else if (totalPossibleScore !== null && totalPossibleScore > 0 && numeric > totalPossibleScore) {
        rowErrors.push(`Exceeds Total Possible Score (${totalPossibleScore})`);
      } else {
        parsedScore = Math.round(numeric * 100) / 100;
      }
    }

    const error = rowErrors.length > 0 ? rowErrors.join('; ') : null;
    if (error) {
      errorCount += 1;
    } else if (parsedScore !== null) {
      validRows.push({ student_code: studentCode, raw_score: parsedScore });
    }

    parsedRows.push({
      rowNumber: idx + 1,
      studentCode,
      rawScoreText,
      rawScore: parsedScore,
      error,
    });
  });

  return {
    rows: parsedRows,
    validRows,
    fileError: null,
    errorCount,
    classAverage: errorCount === 0 ? computeRawScoresAverage(validRows) : null,
  };
}
