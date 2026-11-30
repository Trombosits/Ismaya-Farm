"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { FeedTypeFormDialog } from "@/components/feed/feed-type-form-dialog";
import {
  TableStatePreview,
  type TableViewState,
} from "@/components/livestock/table-state-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExportButton } from "@/components/ui/export-button";
import { ImportButton } from "@/components/import/import-button";
import { downloadCsv, type CsvColumn } from "@/lib/export/csv";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { RowActions } from "@/components/ui/row-actions";
import { SearchInput } from "@/components/ui/search-input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { TableStatePanel } from "@/components/ui/table-state-panel";
import { TableToolbar, TableToolbarGroup } from "@/components/ui/table-toolbar";
import { deleteFeedType } from "@/lib/actions/feed";
import { importFeedTypes } from "@/lib/actions/import";
import {
  EMPTY_LOOKUPS,
  mapFeedTypeRows,
  summarize,
} from "@/lib/import/schemas";
import type { FeedType } from "@/lib/feed";
import { formatNumber } from "@/lib/format";

const PAGE_SIZE = 10;

export function FeedTypesPageClient({ feedTypes }: { feedTypes: FeedType[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [viewState, setViewState] = useState<TableViewState>("data");
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<FeedType | null>(null);
  const [deleting, setDeleting] = useState<FeedType | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletePending, startDelete] = useTransition();

  const normalized = query.trim().toLowerCase();
  const filtered = feedTypes.filter(
    (feed) =>
      normalized.length === 0 ||
      feed.name.toLowerCase().includes(normalized) ||
      feed.unit.toLowerCase().includes(normalized),
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const searchEmpty = normalized.length > 0 && filtered.length === 0;
  const panelState =
    viewState === "data" && feedTypes.length === 0 ? "empty" : viewState;

  function handleDelete() {
    if (!deleting) return;
    setDeleteError(null);
    startDelete(async () => {
      const result = await deleteFeedType(Number(deleting.id));
      if (result.ok) {
        setDeleting(null);
        router.refresh();
      } else {
        setDeleteError(result.message);
      }
    });
  }

  const exportColumns: CsvColumn<(typeof feedTypes)[number]>[] = [
    { header: "Nama", value: (feed) => feed.name },
    { header: "Satuan", value: (feed) => feed.unit },
    { header: "Minimum Stok", value: (feed) => feed.minimum_stock },
    {
      header: "Status Aktif",
      value: (feed) => (feed.is_active ? "Aktif" : "Nonaktif"),
    },
  ];

  const importLookups = {
    ...EMPTY_LOOKUPS,
    feedTypes: feedTypes.map((feed) => ({ name: feed.name })),
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Jenis Pakan"
        description="Master data jenis pakan beserta satuan dan batas minimum stoknya."
        actions={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <ExportButton
              filename="jenis-pakan.csv"
              columns={exportColumns}
              rows={feedTypes}
              className="w-full sm:w-auto"
            />
            <ImportButton
              title="Import Jenis Pakan"
              description="Unggah CSV dengan format yang sama seperti Export."
              templateFilename="jenis-pakan.csv"
              onDownloadTemplate={() =>
                downloadCsv("jenis-pakan.csv", exportColumns, [])
              }
              requiredHeaders={[
                "nama",
                "satuan",
                "minimum_stok",
                "status_aktif",
              ]}
              validate={(rows) =>
                summarize(rows, mapFeedTypeRows(rows, importLookups))
              }
              importRows={importFeedTypes}
            />
            <Button onClick={() => setAddOpen(true)} className="w-full sm:w-auto">
              <Plus aria-hidden className="size-4" />
              Tambah Jenis Pakan
            </Button>
          </div>
        }
      />

      <TableToolbar>
        <TableToolbarGroup className="sm:flex-1">
          <SearchInput
            value={query}
            onValueChange={(value) => {
              setQuery(value);
              setPage(1);
            }}
            placeholder="Cari jenis pakan…"
            aria-label="Cari jenis pakan berdasarkan nama atau satuan"
            className="w-full sm:max-w-xs"
          />
        </TableToolbarGroup>
        <TableToolbarGroup>
          <TableStatePreview value={viewState} onChange={setViewState} />
        </TableToolbarGroup>
      </TableToolbar>

      <TableStatePanel
        state={panelState}
        onRetry={() => setViewState("data")}
        columns={5}
        searchEmpty={searchEmpty}
        emptyTitle="Belum ada jenis pakan"
        emptyDescription="Belum ada data jenis pakan yang tersedia."
        emptyAction={
          <Button onClick={() => setAddOpen(true)}>
            <Plus aria-hidden className="size-4" />
            Tambah Jenis Pakan
          </Button>
        }
        pagination={
          <Pagination
            page={safePage}
            pageCount={pageCount}
            total={filtered.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        }
      >
        <Table className="min-w-[560px]">
          <THead>
            <tr>
              <TH>Nama Pakan</TH>
              <TH>Satuan</TH>
              <TH className="text-right">Minimum Stok</TH>
              <TH>Status</TH>
              <TH className="w-14 text-right">Aksi</TH>
            </tr>
          </THead>
          <TBody>
            {rows.map((feed) => (
              <TR key={feed.id}>
                <TD className="font-medium">{feed.name}</TD>
                <TD className="text-muted">{feed.unit}</TD>
                <TD className="text-right">
                  {formatNumber(feed.minimum_stock)}
                </TD>
                <TD>
                  <Badge variant={feed.is_active ? "success" : "neutral"}>
                    {feed.is_active ? "Aktif" : "Nonaktif"}
                  </Badge>
                </TD>
                <TD>
                  <RowActions
                    label={`Aksi untuk ${feed.name}`}
                    onEdit={() => setEditing(feed)}
                    onDelete={() => {
                      setDeleteError(null);
                      setDeleting(feed);
                    }}
                  />
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </TableStatePanel>

      {addOpen ? (
        <FeedTypeFormDialog
          open
          mode="create"
          onClose={() => setAddOpen(false)}
        />
      ) : null}

      {editing ? (
        <FeedTypeFormDialog
          open
          mode="edit"
          feedType={editing}
          onClose={() => setEditing(null)}
        />
      ) : null}

      {deleting ? (
        <ConfirmDialog
          open
          destructive
          loading={deletePending}
          error={deleteError ?? undefined}
          title="Hapus Jenis Pakan?"
          description={`Apakah Anda yakin ingin menghapus jenis pakan "${deleting.name}"?`}
          confirmLabel="Hapus"
          onClose={() => {
            if (deletePending) return;
            setDeleting(null);
            setDeleteError(null);
          }}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}
