import Papa from "papaparse";

import { MAX_IMPORT_BYTES, MAX_IMPORT_ROWS } from "./constants";
import type { ImportIssue, ParsedCsv, RawCsvRow } from "./types";

export { MAX_IMPORT_BYTES, MAX_IMPORT_ROWS };

export function normalizeHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export type CsvParseResult =
  | { ok: true; data: ParsedCsv }
  | { ok: false; message: string; issues?: ImportIssue[] };

export async function parseCsvFile(file: File): Promise<CsvParseResult> {
  if (file.size > MAX_IMPORT_BYTES) {
    return { ok: false, message: "Ukuran file maksimal 5 MB." };
  }

  let text: string;
  try {
    text = await file.text();
  } catch {
    return { ok: false, message: "Gagal membaca file." };
  }

  const parsed = Papa.parse<RawCsvRow>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: normalizeHeader,
  });

  if (parsed.errors.length > 0) {
    const issues = parsed.errors.slice(0, 20).map((error) => ({
      row: typeof error.row === "number" ? error.row + 1 : 1,
      message: error.message,
    }));
    return { ok: false, message: "File CSV tidak valid.", issues };
  }

  const headers =
    parsed.meta.fields?.map((field) => normalizeHeader(field)) ?? [];

  if (headers.length === 0) {
    return { ok: false, message: "File CSV tidak memiliki header." };
  }

  const rows = parsed.data.filter((row) =>
    Object.values(row).some((value) => String(value ?? "").trim() !== ""),
  );

  if (rows.length === 0) {
    return { ok: false, message: "File CSV tidak memiliki data." };
  }

  if (rows.length > MAX_IMPORT_ROWS) {
    return {
      ok: false,
      message: `Maksimal ${MAX_IMPORT_ROWS} baris per file.`,
    };
  }

  const extraIndex = rows.findIndex((row) => "__parsed_extra" in row);
  if (extraIndex >= 0) {
    return {
      ok: false,
      message: "Jumlah kolom pada baris melebihi jumlah header.",
      issues: [
        {
          row: extraIndex + 2,
          message: "Baris memiliki kolom tambahan di luar header.",
        },
      ],
    };
  }

  return { ok: true, data: { headers, rows } };
}

export function checkHeaders(
  headers: string[],
  required: string[],
): ImportIssue[] {
  const available = new Set(headers);
  return required
    .filter((header) => !available.has(header))
    .map((header) => ({
      row: 1,
      column: header,
      message: `Kolom wajib "${header}" tidak ditemukan.`,
    }));
}
