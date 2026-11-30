import type { Metadata } from "next";

import { HealthReportClient } from "@/components/reports/health-report-client";
import {
  getBreedList,
  getHealthRecords,
  getLivestockList,
  getSpeciesList,
} from "@/lib/livestock.server";

export const metadata: Metadata = {
  title: "Riwayat Kesehatan",
};

export default async function HealthReportPage() {
  const [records, livestock, species, breeds] = await Promise.all([
    getHealthRecords(),
    getLivestockList(),
    getSpeciesList(),
    getBreedList(),
  ]);

  return (
    <HealthReportClient
      records={records}
      livestock={livestock}
      species={species}
      breeds={breeds}
    />
  );
}
