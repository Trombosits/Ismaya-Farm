/**
 * Dashboard aggregation.
 *
 * Pure function: every figure is derived from data passed in by the Dashboard
 * Server Component (sourced from Supabase). No stored aggregate, no mock data.
 */

import {
  computeStockMap,
  getStockStatus,
  type FeedInventoryTransaction,
  type FeedPurchase,
  type FeedType,
} from "./feed";
import type { HatcheryBatch } from "./hatchery";
import type {
  Livestock,
  LivestockBreed,
} from "./livestock";
import type { LivestockBatch } from "./livestock-batches";
import type { Sale } from "./products";
import {
  aggregateByMonth,
  currentMonthKey,
  DEFAULT_PERIOD,
  resolvePeriod,
} from "./reports";
import type {
  BirthRecordRow,
  EggCollectionRow,
  HealthRecordRow,
  ReproductionRecordRow,
} from "./supabase/types";

export type AttentionSeverity = "critical" | "warning" | "info";

export interface AttentionItem {
  id: string;
  severity: AttentionSeverity;
  title: string;
  description: string;
  actionLabel: string;
  href: string;
}

export interface ActivityItem {
  id: string;
  relative: string;
  title: string;
  reference: string;
}

export interface OperationalStat {
  label: string;
  value: string;
}

export interface DashboardData {
  livestockTotal: number;
  livestockActive: number;
  batchPopulation: number;
  batchActive: number;
  feedTypeCount: number;
  feedBelowMinimum: number;
  salesCount: number;
  salesRevenue: number;
  attention: AttentionItem[];
  activities: ActivityItem[];
  reproduction: OperationalStat[];
  hatchery: OperationalStat[];
  salesTrend: { label: string; value: number }[];
}

export interface DashboardInput {
  sales: Sale[];
  feedTypes: FeedType[];
  feedPurchases: FeedPurchase[];
  feedTransactions: FeedInventoryTransaction[];
  livestock: Livestock[];
  batches: LivestockBatch[];
  breeds: LivestockBreed[];
  healthRecords: HealthRecordRow[];
  reproductionRecords: ReproductionRecordRow[];
  birthRecords: BirthRecordRow[];
  eggCollections: EggCollectionRow[];
  hatcheryBatches: HatcheryBatch[];
}

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function relativeFromNow(iso: string, now: Date): string {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  const target = new Date(year, month - 1, day);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round(
    (today.getTime() - target.getTime()) / 86_400_000,
  );
  if (diff <= 0) return "Hari ini";
  if (diff === 1) return "Kemarin";
  return `${diff} hari lalu`;
}

function minIso(candidates: string[]): string | null {
  return candidates.reduce<string | null>(
    (min, value) => (min === null || value < min ? value : min),
    null,
  );
}

function formatShort(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const monthShort = new Intl.DateTimeFormat("id-ID", {
    month: "short",
  }).format(new Date(year, month - 1, day));
  return `${day} ${monthShort}`;
}

export function getDashboardData(
  input: DashboardInput,
  now: Date = new Date(),
): DashboardData {
  const todayIso = toIsoDate(now);
  const currentMonth = currentMonthKey(now);

  const breedById = new Map(
    input.breeds.map((entry) => [String(entry.id), entry]),
  );
  const animalById = new Map(
    input.livestock.map((entry) => [String(entry.id), entry]),
  );
  const breedName = (id: string | number | null) =>
    id === null ? "-" : (breedById.get(String(id))?.name ?? "-");
  const animalTag = (id: string | number | null) =>
    id === null ? "-" : (animalById.get(String(id))?.tag_code ?? "-");

  const livestockTotal = input.livestock.length;
  const livestockActive = input.livestock.filter(
    (animal) => animal.status === "active",
  ).length;

  const batchPopulation = input.batches.reduce(
    (sum, batch) => sum + batch.quantity,
    0,
  );
  const batchActive = input.batches.filter(
    (batch) => batch.status === "active",
  ).length;

  const stockMap = computeStockMap(input.feedTransactions);
  const activeFeedTypes = input.feedTypes.filter(
    (feedType) => feedType.is_active,
  );
  const feedTypeCount = activeFeedTypes.length;
  const feedBelowMinimum = activeFeedTypes.filter((feedType) => {
    const status = getStockStatus(
      stockMap.get(feedType.id) ?? 0,
      feedType.minimum_stock,
    );
    return status === "below";
  }).length;

  const salesInMonth = input.sales.filter((sale) =>
    sale.sale_date.startsWith(currentMonth),
  );
  const salesCount = salesInMonth.length;
  const salesRevenue = salesInMonth.reduce(
    (sum, sale) => sum + sale.total_amount,
    0,
  );

  const activeMating = input.reproductionRecords.filter(
    (record) => record.status === "ongoing",
  ).length;
  const pregnant = input.reproductionRecords.filter(
    (record) => record.status === "pregnant",
  ).length;
  const nearestExpected = minIso(
    input.reproductionRecords
      .map((record) => record.expected_birth_date)
      .filter((value): value is string => value !== null && value >= todayIso),
  );

  const runningBatches = input.hatcheryBatches.filter(
    (batch) => batch.status === "incubating",
  );
  const eggsCollected = input.eggCollections.reduce(
    (sum, record) => sum + record.quantity,
    0,
  );
  const nearestHatchBatch = runningBatches
    .filter(
      (batch) =>
        batch.expected_hatch_date !== null &&
        batch.expected_hatch_date >= todayIso,
    )
    .sort((a, b) =>
      (a.expected_hatch_date ?? "") < (b.expected_hatch_date ?? "") ? -1 : 1,
    )[0];

  const healthCutoff = toIsoDate(
    new Date(now.getTime() - 30 * 86_400_000),
  );
  const recentHealthCount = input.healthRecords.filter(
    (record) => record.record_date >= healthCutoff,
  ).length;

  const severityWeight: Record<AttentionSeverity, number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };

  const attention: AttentionItem[] = [];
  if (feedBelowMinimum > 0) {
    attention.push({
      id: "feed-stock",
      severity: "critical",
      title: "Stok Pakan",
      description: `${feedBelowMinimum} jenis pakan berada di bawah minimum stok.`,
      actionLabel: "Lihat Stok Pakan",
      href: "/feed/inventory",
    });
  }
  if (nearestHatchBatch) {
    attention.push({
      id: "hatchery",
      severity: "warning",
      title: "Penetasan",
      description: `Batch ${nearestHatchBatch.batch_code} mendekati tanggal perkiraan menetas.`,
      actionLabel: "Lihat Batch",
      href: `/hatchery/batches/${nearestHatchBatch.id}`,
    });
  }
  if (activeMating > 0 || pregnant > 0) {
    attention.push({
      id: "reproduction",
      severity: "info",
      title: "Reproduksi",
      description: `${activeMating} perkawinan aktif dan ${pregnant} sedang bunting.`,
      actionLabel: "Lihat Reproduksi",
      href: "/livestock/reproduction",
    });
  }
  if (recentHealthCount > 0) {
    attention.push({
      id: "health",
      severity: "info",
      title: "Kesehatan",
      description: `${recentHealthCount} catatan kesehatan terbaru perlu ditinjau.`,
      actionLabel: "Lihat Kesehatan",
      href: "/health",
    });
  }
  attention.sort(
    (a, b) => severityWeight[a.severity] - severityWeight[b.severity],
  );

  const rawActivities: {
    id: string;
    date: string;
    title: string;
    reference: string;
  }[] = [];

  for (const animal of input.livestock) {
    rawActivities.push({
      id: `livestock-${animal.id}`,
      date: animal.created_at,
      title: "Ternak ditambahkan",
      reference: `${animal.tag_code} - ${breedName(animal.breed_id)}`,
    });
  }
  for (const record of input.healthRecords) {
    rawActivities.push({
      id: `health-${record.id}`,
      date: record.record_date,
      title: "Pemeriksaan kesehatan dicatat",
      reference: `${animalTag(record.livestock_id)} - ${record.condition ?? "-"}`,
    });
  }
  for (const purchase of input.feedPurchases) {
    rawActivities.push({
      id: `feed-${purchase.id}`,
      date: purchase.purchase_date,
      title: "Pembelian pakan dicatat",
      reference: purchase.invoice_number || "Tanpa invoice",
    });
  }
  for (const sale of input.sales) {
    rawActivities.push({
      id: `sale-${sale.id}`,
      date: sale.sale_date,
      title: "Penjualan dibuat",
      reference: sale.invoice_number || "Tanpa invoice",
    });
  }
  for (const birth of input.birthRecords) {
    rawActivities.push({
      id: `birth-${birth.id}`,
      date: birth.birth_date,
      title: "Kelahiran dicatat",
      reference: `${animalTag(birth.mother_id)} - ${birth.number_of_offspring} anak`,
    });
  }
  for (const batch of input.hatcheryBatches) {
    rawActivities.push({
      id: `hatch-${batch.id}`,
      date: batch.start_date,
      title: "Batch penetasan dimulai",
      reference: batch.batch_code,
    });
  }

  const activities = rawActivities
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, 7)
    .map((activity) => ({
      id: activity.id,
      relative: relativeFromNow(activity.date, now),
      title: activity.title,
      reference: activity.reference,
    }));

  const trendRange = resolvePeriod(DEFAULT_PERIOD, now);
  const salesTrend = aggregateByMonth(
    input.sales,
    (sale) => sale.sale_date,
    trendRange,
    (sale) => sale.total_amount,
  ).map((point) => ({ label: point.label, value: point.value }));

  return {
    livestockTotal,
    livestockActive,
    batchPopulation,
    batchActive,
    feedTypeCount,
    feedBelowMinimum,
    salesCount,
    salesRevenue,
    attention,
    activities,
    reproduction: [
      { label: "Perkawinan aktif", value: String(activeMating) },
      { label: "Sedang bunting", value: String(pregnant) },
      {
        label: "Perkiraan kelahiran terdekat",
        value: nearestExpected ? formatShort(nearestExpected) : "-",
      },
    ],
    hatchery: [
      { label: "Batch berjalan", value: String(runningBatches.length) },
      { label: "Telur dikumpulkan", value: String(eggsCollected) },
      {
        label: "Perkiraan menetas terdekat",
        value: nearestHatchBatch?.expected_hatch_date
          ? formatShort(nearestHatchBatch.expected_hatch_date)
          : "-",
      },
    ],
    salesTrend,
  };
}
