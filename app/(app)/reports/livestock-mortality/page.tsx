import type { Metadata } from "next";

import { LivestockMortalityReportClient } from "@/components/reports/livestock-mortality-report-client";
import {
  getBreedList,
  getLivestockDeathRecords,
  getLivestockList,
  getSpeciesList,
} from "@/lib/livestock.server";

export const metadata: Metadata = {
  title: "Tren Kematian Ternak",
};

export default async function LivestockMortalityReportPage() {
  const [deaths, livestock, species, breeds] = await Promise.all([
    getLivestockDeathRecords(),
    getLivestockList(),
    getSpeciesList(),
    getBreedList(),
  ]);

  return (
    <LivestockMortalityReportClient
      deaths={deaths}
      livestock={livestock}
      species={species}
      breeds={breeds}
    />
  );
}
