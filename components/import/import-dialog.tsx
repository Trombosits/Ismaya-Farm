"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, FileUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormPanel } from "@/components/ui/form-panel";
import { Input } from "@/components/ui/input";
import { checkHeaders, parseCsvFile } from "@/lib/import/csv";
import { useSubmitLock } from "@/lib/use-submit-lock";
import type {
  ImportIssue,
  ImportResult,
  RawCsvRow,
  ValidationSummary,
} from "@/lib/import/types";

export interface ImportDialogConfig {
  title: string;
  description: string;
  templateFilename: string;
  onDownloadTemplate: () => void;
  requiredHeaders: string[];
  validate: (rows: RawCsvRow[]) => ValidationSummary;
  importRows: (rows: RawCsvRow[]) => Promise<ImportResult>;
  onImported?: () => void;
  notes?: string;
}

interface ImportDialogProps extends ImportDialogConfig {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function issueLabel(issue: ImportIssue): string {
  if (issue.row <= 1) return "Header";
  return `Baris ${issue.row}`;
}

function SummaryTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "success" | "warning" | "danger";
}) {
  return (
    <div className="rounded-md border border-border bg-panel px-3 py-2">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
        {label}
      </p>
      <p
        className={
          tone === "success"
            ? "text-lg font-semibold text-emerald-700"
            : tone === "warning"
              ? "text-lg font-semibold text-amber-700"
              : tone === "danger"
                ? "text-lg font-semibold text-red-600"
                : "text-lg font-semibold text-ink"
        }
      >
        {value}
      </p>
    </div>
  );
}

export function ImportDialog({
  open,
  onOpenChange,
  title,
  description,
  templateFilename,
  onDownloadTemplate,
  requiredHeaders,
  validate,
  importRows,
  onImported,
  notes,
}: ImportDialogProps) {
  const router = useRouter();
  const [fileName, setFileName] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<RawCsvRow[]>([]);
  const [summary, setSummary] = useState<ValidationSummary | null>(null);
  const [issues, setIssues] = useState<ImportIssue[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, startTransition] = useTransition();
  const submitLock = useSubmitLock();

  function resetState() {
    setFileName(null);
    setHeaders([]);
    setRows([]);
    setSummary(null);
    setIssues([]);
    setError(null);
    setResult(null);
  }

  function handleClose() {
    if (pending) return;
    resetState();
    onOpenChange(false);
  }

  async function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setFileName(file.name);
    setHeaders([]);
    setRows([]);
    setSummary(null);
    setIssues([]);
    setError(null);
    setResult(null);

    const parsed = await parseCsvFile(file);
    if (!parsed.ok) {
      setError(parsed.message);
      setIssues(parsed.issues ?? []);
      return;
    }

    const headerIssues = checkHeaders(
      parsed.data.headers,
      requiredHeaders,
    );
    if (headerIssues.length > 0) {
      setHeaders(parsed.data.headers);
      setError("Header file tidak sesuai.");
      setIssues(headerIssues);
      return;
    }

    const validation = validate(parsed.data.rows);
    setHeaders(parsed.data.headers);
    setRows(parsed.data.rows);
    setSummary(validation);
    setIssues(validation.issues);
  }

  function handleImport() {
    if (!summary || summary.valid === 0 || issues.length > 0) return;
    if (!submitLock.tryLock()) return;

    startTransition(async () => {
      const response = await importRows(rows);
      setResult(response);
      if (response.ok) {
        router.refresh();
        onImported?.();
      } else if (response.issues) {
        setIssues(response.issues);
      }
    });
  }

  const canImport =
    !!summary &&
    summary.valid > 0 &&
    issues.length === 0 &&
    !pending &&
    !result?.ok;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title={title}
      description={description}
      className="max-w-3xl"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={pending}
          >
            Tutup
          </Button>
          <Button
            type="button"
            onClick={handleImport}
            disabled={!canImport}
          >
            {pending ? "Mengimpor..." : "Import"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <FormPanel
          title="Berkas CSV"
          description={`${templateFilename} · maksimal 5 MB / 5.000 baris.`}
        >
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2 rounded-md border border-border bg-panel p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-muted">
                {notes ??
                  "Format file harus sama dengan hasil Export. Baris yang sudah ada akan dilewati."}
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onDownloadTemplate}
                className="shrink-0"
              >
                <Download aria-hidden className="size-3.5" />
                Unduh Template
              </Button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="import-file"
                className="text-xs font-medium text-ink"
              >
                File CSV
              </label>
              <Input
                key={open ? "open" : "closed"}
                id="import-file"
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                disabled={pending}
                className="h-auto py-2"
              />
              {fileName ? (
                <p className="flex items-center gap-1.5 text-xs text-muted">
                  <FileUp aria-hidden className="size-3.5" />
                  {fileName}
                </p>
              ) : null}
            </div>
          </div>
        </FormPanel>

        {error ? (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600"
          >
            {error}
          </div>
        ) : null}

        {summary ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <SummaryTile label="Total" value={summary.total} />
            <SummaryTile
              label="Siap"
              value={summary.valid}
              tone="success"
            />
            <SummaryTile
              label="Dilewati"
              value={summary.skipped}
              tone="warning"
            />
            <SummaryTile
              label="Error"
              value={issues.length}
              tone={issues.length > 0 ? "danger" : undefined}
            />
          </div>
        ) : null}

        {issues.length > 0 ? (
          <div className="rounded-md border border-red-200 bg-red-50">
            <p className="border-b border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
              Perlu diperbaiki
            </p>
            <ul className="max-h-40 overflow-auto px-3 py-2 text-xs text-red-700">
              {issues.slice(0, 100).map((issue, index) => (
                <li key={`${issue.row}-${issue.column ?? ""}-${index}`}>
                  {issueLabel(issue)}
                  {issue.column ? ` · ${issue.column}` : ""}: {issue.message}
                </li>
              ))}
              {issues.length > 100 ? (
                <li>+{issues.length - 100} error lainnya.</li>
              ) : null}
            </ul>
          </div>
        ) : null}

        {rows.length > 0 && headers.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-medium text-ink">
              Pratinjau 5 baris pertama
            </p>
            <div className="max-h-44 overflow-auto rounded-md border border-border">
              <table className="w-full min-w-max text-left text-xs">
                <thead className="sticky top-0 bg-panel">
                  <tr>
                    {headers.map((header) => (
                      <th
                        key={header}
                        className="whitespace-nowrap px-2 py-1.5 font-semibold text-muted"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 5).map((row, rowIndex) => (
                    <tr
                      key={rowIndex}
                      className="border-t border-border"
                    >
                      {headers.map((header) => (
                        <td
                          key={header}
                          className="whitespace-nowrap px-2 py-1.5 text-ink"
                        >
                          {row[header] ?? ""}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {result ? (
          <div
            role="status"
            className={
              result.ok
                ? "rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700"
                : "rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            }
          >
            <p className="font-semibold">{result.message}</p>
            {result.ok ? (
              <p className="mt-0.5">
                {result.inserted ?? 0} ditambahkan, {result.skipped ?? 0}{" "}
                dilewati.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}
