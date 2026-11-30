import type { Metadata } from "next";

import { LivestockPopulationReportClient } from "@/components/reports/livestock-population-report-client";
import { getLivestockBatches } from "@/lib/livestock-batches.server";
import {
  getBreedList,
  getLivestockList,
  getSpeciesList,
} from "@/lib/livestock.server";

export const metadata: Metadata = {
  title: "Populasi Ternak",
};

export default async function LivestockPopulationReportPage() {
  const [livestock, batches, species, breeds] = await Promise.all([
    getLivestockList(),
    getLivestockBatches(),
    getSpeciesList(),
    getBreedList(),
  ]);

  return (
    <LivestockPopulationReportClient
      livestock={livestock}
      batches={batches}
      species={species}
      breeds={breeds}
    />
  );
}
