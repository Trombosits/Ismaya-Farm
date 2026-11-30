"use client";

import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  downloadCsv,
  type CsvColumn,
} from "@/lib/export/csv";

interface ExportButtonProps<T> {
  filename: string;
  columns: CsvColumn<T>[];
  rows: T[];
  label?: string;
  className?: string;
}

export function ExportButton<T>({
  filename,
  columns,
  rows,
  label = "Export",
  className,
}: ExportButtonProps<T>) {
  return (
    <Button
      variant="secondary"
      size="sm"
      className={className}
      onClick={() => downloadCsv(filename, columns, rows)}
    >
      <Download aria-hidden className="size-3.5" />
      {label}
    </Button>
  );
}
