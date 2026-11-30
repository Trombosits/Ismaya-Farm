import type { Metadata } from "next";

import { LivestockReportClient } from "@/components/reports/livestock-report-client";
import {
  getBreedList,
  getLivestockList,
  getSpeciesList,
} from "@/lib/livestock.server";

export const metadata: Metadata = {
  title: "Data Ternak",
};

export default async function LivestockDataReportPage() {
  const [livestock, species, breeds] = await Promise.all([
    getLivestockList(),
    getSpeciesList(),
    getBreedList(),
  ]);

  return (
    <LivestockReportClient
      livestock={livestock}
      species={species}
      breeds={breeds}
    />
  );
}
