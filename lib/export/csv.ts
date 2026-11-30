"use client";

export type CsvPrimitive = string | number | boolean | null | undefined;

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => CsvPrimitive;
}

function normalize(value: CsvPrimitive): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  let text = value;
  // Prevent spreadsheet formula injection on free-text values.
  if (/^[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  return text;
}

function escapeCell(value: CsvPrimitive): string {
  const text = normalize(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv<T>(columns: CsvColumn<T>[], rows: T[]): string {
  const header = columns.map((column) => escapeCell(column.header)).join(",");
  const body = rows
    .map((row) =>
      columns.map((column) => escapeCell(column.value(row))).join(","),
    )
    .join("\r\n");

  return `\uFEFF${header}\r\n${body}`;
}

export function downloadCsv<T>(
  filename: string,
  columns: CsvColumn<T>[],
  rows: T[],
): void {
  const csv = toCsv(columns, rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
