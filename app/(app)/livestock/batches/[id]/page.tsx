import type { Metadata } from "next";

import { BatchDetailClient } from "@/components/livestock/batch-detail-client";
import {
  getBatchById,
  getLivestockBatches,
} from "@/lib/livestock-batches.server";
import { getBreedList, getSpeciesList } from "@/lib/livestock.server";

export const metadata: Metadata = {
  title: "Detail Batch",
};

export default async function LivestockBatchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [batch, batchList, species, breeds] = await Promise.all([
    getBatchById(id),
    getLivestockBatches(),
    getSpeciesList(),
    getBreedList(),
  ]);

  return (
    <BatchDetailClient
      batch={batch}
      batchList={batchList}
      speciesList={species}
      breedList={breeds}
    />
  );
}
