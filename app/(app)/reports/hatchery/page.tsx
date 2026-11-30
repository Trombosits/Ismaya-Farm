import type { Metadata } from "next";

import { HatcheryReportClient } from "@/components/reports/hatchery-report-client";
import {
  getHatcheryBatches,
  getHatcheryResults,
} from "@/lib/hatchery.server";
import { getSpeciesList } from "@/lib/livestock.server";

export const metadata: Metadata = {
  title: "Hasil Penetasan",
};

export default async function HatcheryReportPage() {
  const [batches, results, species] = await Promise.all([
    getHatcheryBatches(),
    getHatcheryResults(),
    getSpeciesList(),
  ]);

  return (
    <HatcheryReportClient
      batches={batches}
      results={results}
      species={species}
    />
  );
}
