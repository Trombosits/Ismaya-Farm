"use client";

import { useState } from "react";
import Link from "next/link";

import { BarChart, LineChart } from "@/components/reports/charts";
import {
  ReportFilters,
  ReportHeader,
  ReportPeriodFilter,
  ReportSection,
  ReportStatePanel,
} from "@/components/reports/report-ui";
import { downloadCsv, type CsvColumn } from "@/lib/export/csv";
import {
  TableStatePreview,
  type TableViewState,
} from "@/components/livestock/table-state-preview";
import { Select } from "@/components/ui/select";
import { SummaryCard, SummaryCards } from "@/components/ui/summary-card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatCurrency } from "@/lib/format";
import { formatDate } from "@/lib/livestock";
import type {
  PurchaseCategory,
  PurchaseDetail,
} from "@/lib/purchases";
import {
  aggregateByMonth,
  DEFAULT_PERIOD,
  latestIso,
  resolvePeriod,
  sumBy,
  withinRange,
  type ReportPeriod,
} from "@/lib/reports";

interface Props {
  purchaseDetails: PurchaseDetail[];
  categories: PurchaseCategory[];
}

export function PurchasesReportClient({
  purchaseDetails,
  categories,
}: Props) {
  const [period, setPeriod] = useState<ReportPeriod>(DEFAULT_PERIOD);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [supplierFilter, setSupplierFilter] = useState("all");
  const [viewState, setViewState] = useState<TableViewState>("data");

  const categoryNameById = new Map(
    categories.map((category) => [category.id, category.name]),
  );

  const range = resolvePeriod(period);

  const supplierOptions = Array.from(
    new Set(
      purchaseDetails
        .map((detail) => detail.purchase.supplier.trim())
        .filter((name) => name.length > 0),
    ),
  ).sort((a, b) => a.localeCompare(b, "id"));

  const filtered = purchaseDetails.filter((detail) => {
    const purchase = detail.purchase;
    const matchesPeriod = withinRange(purchase.purchase_date, range);
    const matchesCategory =
      categoryFilter === "all" || purchase.category_id === categoryFilter;
    const matchesSupplier =
      supplierFilter === "all" || purchase.supplier === supplierFilter;
    return matchesPeriod && matchesCategory && matchesSupplier;
  });

  const totalSpending = filtered.reduce(
    (sum, detail) => sum + detail.purchase.total_amount,
    0,
  );
  const latestPurchase = latestIso(
    filtered,
    (detail) => detail.purchase.purchase_date,
  );

  const trend = aggregateByMonth(
    filtered,
    (detail) => detail.purchase.purchase_date,
    range,
    (detail) => detail.purchase.total_amount,
  );

  const categoryByPurchase = new Map(
    filtered.map((detail) => [detail.purchase.id, detail.purchase.category_id]),
  );
  const byCategory = sumBy(
    filtered.flatMap((detail) => detail.items),
    (item) =>
      categoryNameById.get(categoryByPurchase.get(item.purchase_id) ?? "") ??
      "—",
    (item) => item.subtotal,
  ).map((entry) => ({ label: entry.key, value: entry.total }));

  const exportColumns: CsvColumn<(typeof filtered)[number]>[] = [
    { header: "Tanggal", value: (detail) => detail.purchase.purchase_date },
    { header: "Supplier", value: (detail) => detail.purchase.supplier ?? "" },
    {
      header: "Kategori",
      value: (detail) =>
        categoryNameById.get(detail.purchase.category_id) ?? "",
    },
    { header: "Total", value: (detail) => detail.purchase.total_amount },
    { header: "Catatan", value: (detail) => detail.purchase.notes ?? "" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <ReportHeader
        title="Pembelian"
        description="Tren pengeluaran pembelian operasional dan pembelian per kategori."
        onExport={() =>
          downloadCsv("pembelian.csv", exportColumns, filtered)
        }
      />

      <ReportFilters>
        <ReportPeriodFilter value={period} onChange={setPeriod} />
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <div className="sm:w-48">
            <Select
              aria-label="Filter kategori"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="all">Semua Kategori</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:w-48">
            <Select
              aria-label="Filter supplier"
              value={supplierFilter}
              onChange={(event) => setSupplierFilter(event.target.value)}
            >
              <option value="all">Semua Supplier</option>
              {supplierOptions.map((supplier) => (
                <option key={supplier} value={supplier}>
                  {supplier}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <TableStatePreview value={viewState} onChange={setViewState} />
      </ReportFilters>

      <SummaryCards>
        <SummaryCard label="Total Pembelian" value={filtered.length} />
        <SummaryCard
          label="Total Pengeluaran"
          value={formatCurrency(totalSpending)}
        />
        <SummaryCard
          label="Pembelian Terbaru"
          value={latestPurchase ? formatDate(latestPurchase) : "—"}
        />
      </SummaryCards>

      <ReportStatePanel
        state={viewState}
        onRetry={() => setViewState("data")}
        isEmpty={filtered.length === 0}
        emptyTitle="Belum ada data pembelian"
        emptyDescription="Belum ada pembelian pada filter/periode yang dipilih."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <ReportSection title="Tren Pengeluaran Pembelian">
            <LineChart data={trend} tone="brand" valueFormat={formatCurrency} />
          </ReportSection>
          <ReportSection title="Pembelian Berdasarkan Kategori">
            <BarChart
              data={byCategory}
              tone="info"
              valueFormat={formatCurrency}
            />
          </ReportSection>
        </div>

        <ReportSection title="Daftar Pembelian">
          <Table className="min-w-[820px]">
            <THead>
              <tr>
                <TH>Tanggal</TH>
                <TH>Supplier</TH>
                <TH>Kategori</TH>
                <TH className="text-right">Total</TH>
                <TH>Catatan</TH>
                <TH className="w-16 text-right">Aksi</TH>
              </tr>
            </THead>
            <TBody>
              {filtered.map((detail) => (
                <TR key={detail.purchase.id}>
                  <TD className="whitespace-nowrap text-xs text-muted">
                    {formatDate(detail.purchase.purchase_date)}
                  </TD>
                  <TD className="font-medium">
                    {detail.purchase.supplier || "—"}
                  </TD>
                  <TD className="text-muted">
                    {categoryNameById.get(detail.purchase.category_id) ?? "—"}
                  </TD>
                  <TD className="text-right font-medium">
                    {formatCurrency(detail.purchase.total_amount)}
                  </TD>
                  <TD className="max-w-56 truncate text-xs text-muted">
                    {detail.purchase.notes || "—"}
                  </TD>
                  <TD className="text-right">
                    <Link
                      href={`/purchases/${detail.purchase.id}`}
                      className="text-xs font-medium text-brand-700 hover:underline"
                    >
                      Detail
                    </Link>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </ReportSection>
      </ReportStatePanel>
    </div>
  );
}
