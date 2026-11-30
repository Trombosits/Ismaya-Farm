"use client";

import { useState } from "react";
import { Upload } from "lucide-react";

import { Button } from "@/components/ui/button";

import {
  ImportDialog,
  type ImportDialogConfig,
} from "./import-dialog";

export function ImportButton({
  label = "Import",
  ...config
}: ImportDialogConfig & { label?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        className="w-full sm:w-auto"
        onClick={() => setOpen(true)}
      >
        <Upload aria-hidden className="size-3.5" />
        {label}
      </Button>
      <ImportDialog open={open} onOpenChange={setOpen} {...config} />
    </>
  );
}
