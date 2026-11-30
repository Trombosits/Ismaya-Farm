"use client";

import { ChevronDown, Download } from "lucide-react";

import { Button } from "@/components/ui/button";

import { DropdownItem, DropdownMenu } from "./dropdown";

export interface ExportMenuOption {
  label: string;
  onExport: () => void;
}

export function ExportMenu({
  options,
  label = "Export",
}: {
  options: ExportMenuOption[];
  label?: string;
}) {
  if (options.length === 0) return null;

  return (
    <DropdownMenu
      trigger={
        <Button variant="secondary" size="sm">
          <Download aria-hidden className="size-3.5" />
          {label}
          <ChevronDown aria-hidden className="size-3.5" />
        </Button>
      }
    >
      {options.map((option) => (
        <DropdownItem
          key={option.label}
          icon={<Download className="size-3.5" />}
          onClick={option.onExport}
        >
          {option.label}
        </DropdownItem>
      ))}
    </DropdownMenu>
  );
}
