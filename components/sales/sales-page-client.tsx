"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import {
  TableStatePreview,
  type TableViewState,
} from "@/components/livestock/table-state-preview";
import { SaleFormDialog } from "@/components/sales/sale-form-dialog";
import { Button } from "@/components/ui/button";
import { ExportMenu } from "@/components/ui/export-menu";
import { downloadCsv, type CsvColumn } from "@/lib/export/csv";
import { DataSectionHeading } from "@/components/ui/data-section-heading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { RowActions } from "@/components/ui/row-actions";
import { SummaryCard, SummaryCards } from "@/components/ui/summary-card";
import { SearchInput } from "@/components/ui/search-input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { TableStatePanel } from "@/components/ui/table-state-panel";
import { TableToolbar, TableToolbarGroup } from "@/components/ui/table-toolbar";
import { deleteSale } from "@/lib/actions/sales";
import { formatCurrency } from "@/lib/format";
import { formatDate, type Livestock, type LivestockBreed } from "@/lib/livestock";
import type { Product, Sale, SaleDetail } from "@/lib/products";

const PAGE_SIZE = 10;

export function SalesPageClient({
  sales,
  saleDetails,
  products,
  livestock,
  breeds,
}: {
  sales: Sale[];
  saleDetails: SaleDetail[];
  products: Product[];
  livestock: Livestock[];
  breeds: LivestockBreed[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [viewState, setViewState] = useState<TableViewState>("data");
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<Sale | null>(null);
  const [deleting, setDeleting] = useState<Sale | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletePending, startDelete] = useTransition();

  const normalized = query.trim().toLowerCase();
  const isFiltered =
    normalized.length > 0 || dateFrom !== "" || dateTo !== "";

  const filtered = sales.filter((sale) => {
    const matchesQuery =
      normalized.length === 0 ||
      sale.invoice_number.toLowerCase().includes(normalized) ||
      sale.customer_name.toLowerCase().includes(normalized);
    const matchesFrom = dateFrom === "" || sale.sale_date >= dateFrom;
    const matchesTo = dateTo === "" || sale.sale_date <= dateTo;
    return matchesQuery && matchesFrom && matchesTo;
  });

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const searchEmpty = isFiltered && filtered.length === 0;

  const revenue = filtered.reduce((sum, sale) => sum + sale.total_amount, 0);
  const latestSaleDate = filtered.reduce<string | null>(
    (max, sale) =>
      max === null || sale.sale_date > max ? sale.sale_date : max,
    null,
  );
  const panelState =
    viewState === "data" && sales.length === 0 ? "empty" : viewState;

  const editingItems =
    editing === null
      ? []
      : (saleDetails.find((detail) => detail.sale.id === editing.id)?.items ??
        []);

  function handleDelete() {
    if (!deleting) return;
    setDeleteError(null);
    startDelete(async () => {
      const result = await deleteSale(Number(deleting.id));
      if (result.ok) {
        setDeleting(null);
        router.refresh();
      } else {
        setDeleteError(result.message);
      }
    });
  }

  const saleItemRows = saleDetails.flatMap((detail) => detail.items);
  const livestockRefRows = saleDetails.flatMap((detail) =>
    detail.items.flatMap((item) =>
      item.livestock_ids.map((id) => ({
        invoice: detail.sale.invoice_number,
        product:
          products.find((product) => product.id === item.product_id)?.name ??
          "",
        tag:
          livestock.find((animal) => String(animal.id) === String(id))
            ?.tag_code ?? "",
      })),
    ),
  );

  const saleColumns: CsvColumn<(typeof sales)[number]>[] = [
    { header: "Tanggal", value: (sale) => sale.sale_date },
    { header: "Invoice", value: (sale) => sale.invoice_number },
    { header: "Customer", value: (sale) => sale.customer_name },
    { header: "Telepon", value: (sale) => sale.customer_phone ?? "" },
    { header: "Total", value: (sale) => sale.total_amount },
    { header: "Catatan", value: (sale) => sale.notes ?? "" },
  ];

  const saleItemColumns: CsvColumn<(typeof saleItemRows)[number]>[] = [
    {
      header: "Invoice",
      value: (item) =>
        saleDetails.find((detail) => detail.sale.id === item.sale_id)?.sale
          .invoice_number ?? "",
    },
    {
      header: "Produk",
      value: (item) =>
        products.find((product) => product.id === item.product_id)?.name ?? "",
    },
    {
      header: "SKU",
      value: (item) =>
        products.find((product) => product.id === item.product_id)?.sku ?? "",
    },
    { header: "Quantity", value: (item) => item.quantity },
    { header: "Unit Price", value: (item) => item.unit_price },
    { header: "Subtotal", value: (item) => item.subtotal },
  ];

  const livestockRefColumns: CsvColumn<(typeof livestockRefRows)[number]>[] = [
    { header: "Invoice", value: (row) => row.invoice },
    { header: "Produk", value: (row) => row.product },
    { header: "Tag Code", value: (row) => row.tag },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Penjualan"
        description="Catatan transaksi penjualan produk beserta customer dan totalnya."
        actions={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <ExportMenu
              options={[
                {
                  label: "Penjualan",
                  onExport: () =>
                    downloadCsv("penjualan.csv", saleColumns, sales),
                },
                {
                  label: "Item Penjualan",
                  onExport: () =>
                    downloadCsv(
                      "item-penjualan.csv",
                      saleItemColumns,
                      saleItemRows,
                    ),
                },
                {
                  label: "Referensi Ternak",
                  onExport: () =>
                    downloadCsv(
                      "referensi-ternak-penjualan.csv",
                      livestockRefColumns,
                      livestockRefRows,
                    ),
                },
              ]}
            />
            <Button onClick={() => setAddOpen(true)} className="w-full sm:w-auto">
              <Plus aria-hidden className="size-4" />
              Tambah Penjualan
            </Button>
          </div>
        }
      />

      <SummaryCards>
        <SummaryCard label="Total Penjualan" value={filtered.length} />
        <SummaryCard
          label="Pendapatan"
          value={formatCurrency(revenue)}
          accent="success"
        />
        <SummaryCard
          label="Penjualan Terbaru"
          value={latestSaleDate ? formatDate(latestSaleDate) : "—"}
        />
      </SummaryCards>

      <DataSectionHeading title="Daftar Penjualan" />

      <TableToolbar>
        <TableToolbarGroup className="sm:flex-1">
          <SearchInput
            value={query}
            onValueChange={(value) => {
              setQuery(value);
              setPage(1);
            }}
            placeholder="Cari invoice atau customer…"
            aria-label="Cari penjualan berdasarkan invoice atau customer"
            className="w-full sm:max-w-xs"
          />
          <div className="flex items-center gap-2">
            <Input
              type="date"
              aria-label="Tanggal mulai"
              value={dateFrom}
              onChange={(event) => {
                setDateFrom(event.target.value);
                setPage(1);
              }}
              className="sm:w-40"
            />
            <span aria-hidden className="text-subtle">
              –
            </span>
            <Input
              type="date"
              aria-label="Tanggal akhir"
              value={dateTo}
              onChange={(event) => {
                setDateTo(event.target.value);
                setPage(1);
              }}
              className="sm:w-40"
            />
          </div>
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
        emptyTitle="Belum ada data penjualan"
        emptyDescription="Belum ada transaksi penjualan yang tersedia."
        emptyAction={
          <Button onClick={() => setAddOpen(true)}>
            <Plus aria-hidden className="size-4" />
            Tambah Penjualan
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
        <Table className="min-w-[680px]">
          <THead>
            <tr>
              <TH>No. Invoice</TH>
              <TH>Tanggal</TH>
              <TH>Customer</TH>
              <TH className="text-right">Total</TH>
              <TH className="w-14 text-right">Aksi</TH>
            </tr>
          </THead>
          <TBody>
            {rows.map((sale) => (
              <TR key={sale.id}>
                <TD>
                  <button
                    type="button"
                    onClick={() => router.push(`/sales/${sale.id}`)}
                    className="font-mono text-[13px] font-semibold text-ink transition-colors hover:text-brand-700"
                  >
                    {sale.invoice_number}
                  </button>
                </TD>
                <TD className="whitespace-nowrap text-xs text-muted">
                  {formatDate(sale.sale_date)}
                </TD>
                <TD className="font-medium">{sale.customer_name}</TD>
                <TD className="text-right font-medium">
                  {formatCurrency(sale.total_amount)}
                </TD>
                <TD>
                  <RowActions
                    label={`Aksi untuk ${sale.invoice_number}`}
                    onView={() => router.push(`/sales/${sale.id}`)}
                    onEdit={() => setEditing(sale)}
                    onDelete={() => {
                      setDeleteError(null);
                      setDeleting(sale);
                    }}
                  />
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </TableStatePanel>

      {addOpen ? (
        <SaleFormDialog
          open
          mode="create"
          products={products}
          livestock={livestock}
          breeds={breeds}
          onClose={() => setAddOpen(false)}
        />
      ) : null}

      {editing ? (
        <SaleFormDialog
          open
          mode="edit"
          sale={editing}
          saleItems={editingItems}
          products={products}
          livestock={livestock}
          breeds={breeds}
          onClose={() => setEditing(null)}
        />
      ) : null}

      {deleting ? (
        <ConfirmDialog
          open
          destructive
          loading={deletePending}
          error={deleteError ?? undefined}
          title="Hapus Penjualan?"
          description={`Apakah Anda yakin ingin menghapus penjualan "${deleting.invoice_number}"?`}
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
