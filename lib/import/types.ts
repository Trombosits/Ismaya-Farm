export type RawCsvRow = Record<string, string>;

export interface ImportIssue {
  row: number;
  column?: string;
  message: string;
}

export interface ImportResult {
  ok: boolean;
  message: string;
  inserted?: number;
  skipped?: number;
  issues?: ImportIssue[];
}

export interface ParsedCsv {
  headers: string[];
  rows: RawCsvRow[];
}

export interface ValidationSummary {
  total: number;
  valid: number;
  skipped: number;
  issues: ImportIssue[];
}
