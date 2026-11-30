import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/ui/empty-state";
import { LivestockDetailClient } from "@/components/livestock/livestock-detail-client";
import type { LivestockHealthRecord } from "@/lib/livestock";
import {
  getBreedList,
  getHealthRecords,
  getLivestockById,
  getLivestockList,
  getSpeciesList,
} from "@/lib/livestock.server";
import { getReproductionRecords } from "@/lib/reproduction.server";

export const metadata: Metadata = {
  title: "Detail Ternak",
};

function NotFoundView() {
  return (
    <EmptyState
      title="Data ternak tidak ditemukan"
      description="Data ternak yang Anda cari tidak tersedia atau telah dihapus."
      action={
        <Link
          href="/livestock"
          className="inline-flex h-9 items-center justify-center rounded-md bg-brand-600 px-3.5 text-sm font-medium text-white transition-colors hover:bg-brand-700"
        >
          Kembali ke Data Ternak
        </Link>
      }
    />
  );
}

export default async function LivestockDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = Number(id);

  if (!Number.isInteger(numericId) || numericId <= 0) {
    return <NotFoundView />;
  }

  const [animal, livestock, species, breeds, healthAll, reproductionAll] =
    await Promise.all([
      getLivestockById(numericId),
      getLivestockList(),
      getSpeciesList(),
      getBreedList(),
      getHealthRecords(),
      getReproductionRecords(),
    ]);

  if (!animal) {
    return <NotFoundView />;
  }

  const healthRecords: LivestockHealthRecord[] = healthAll
    .filter((record) => String(record.livestock_id) === String(animal.id))
    .map((record) => ({
      ...record,
      id: String(record.id),
      livestock_id: String(record.livestock_id),
      condition: record.condition ?? "",
    }));

  const reproductionRecords = reproductionAll.filter(
    (record) =>
      String(record.female_livestock_id) === String(animal.id) ||
      (record.male_livestock_id !== null &&
        String(record.male_livestock_id) === String(animal.id)),
  );

  return (
    <LivestockDetailClient
      animal={animal}
      livestock={livestock}
      species={species}
      breeds={breeds}
      healthRecords={healthRecords}
      reproductionRecords={reproductionRecords}
    />
  );
}
