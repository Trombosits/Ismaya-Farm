"use client";

import {
  AttentionList,
  OperationalPanel,
  RecentActivity,
} from "@/components/dashboard/panels";
import { LineChart } from "@/components/reports/charts";
import { ReportSection } from "@/components/reports/report-ui";
import { Button } from "@/components/ui/button";
import { DataSectionHeading } from "@/components/ui/data-section-heading";
import { PageHeader } from "@/components/ui/page-header";
import { SummaryCard, SummaryCards } from "@/components/ui/summary-card";
import type { DashboardData } from "@/lib/dashboard";
import { formatCurrency, formatNumber } from "@/lib/format";

interface DashboardClientProps {
  data: DashboardData;
  updatedAt: string;
}

export function DashboardClient({ data, updatedAt }: DashboardClientProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <PageHeader
          title="Ringkasan"
          description="Pantau kondisi operasional peternakan secara keseluruhan."
        />
        <p className="text-xs text-subtle">Data diperbarui: {updatedAt}</p>
      </div>

      <div className="flex flex-col gap-3">
        <DataSectionHeading title="Ringkasan Utama" />
        <SummaryCards columns={4}>
          <SummaryCard
            label="Ternak Individu"
            value={formatNumber(data.livestockTotal)}
            hint={`${data.livestockActive} aktif`}
          />
          <SummaryCard
            label="Populasi Batch"
            value={formatNumber(data.batchPopulation)}
            hint={`${data.batchActive} batch aktif`}
            accent="info"
          />
          <SummaryCard
            label="Stok Pakan"
            value={`${data.feedTypeCount} jenis`}
            hint={`${data.feedBelowMinimum} di bawah minimum`}
            accent={data.feedBelowMinimum > 0 ? "danger" : "brand"}
          />
          <SummaryCard
            label="Penjualan"
            value={`${data.salesCount} transaksi`}
            hint={`${formatCurrency(data.salesRevenue)} bulan ini`}
            accent="success"
          />
        </SummaryCards>
      </div>

      <ReportSection
        title="Perlu Perhatian"
        description="Beberapa kondisi yang mungkin memerlukan tindakan."
      >
        <AttentionList items={data.attention} />
      </ReportSection>

      <ReportSection
        title="Aktivitas Terbaru"
        description="Ringkasan aktivitas operasional terakhir."
        actions={
          <Button variant="ghost" size="sm" disabled>
            Lihat semua
          </Button>
        }
      >
        <RecentActivity items={data.activities} />
      </ReportSection>

      <div className="grid gap-4 lg:grid-cols-2">
        <OperationalPanel
          title="Reproduksi"
          actionLabel="Lihat Reproduksi"
          href="/livestock/reproduction"
          stats={data.reproduction}
        />
        <OperationalPanel
          title="Penetasan"
          actionLabel="Lihat Penetasan"
          href="/hatchery/batches"
          stats={data.hatchery}
        />
      </div>

      <ReportSection
        title="Tren Penjualan"
        description="Nilai penjualan enam bulan terakhir."
      >
        <LineChart
          data={data.salesTrend}
          tone="success"
          height={180}
          valueFormat={formatCurrency}
        />
      </ReportSection>
    </div>
  );
}
