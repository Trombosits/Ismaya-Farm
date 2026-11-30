import type { Metadata } from "next";

import { ReproductionReportClient } from "@/components/reports/reproduction-report-client";
import {
  getLivestockList,
  getSpeciesList,
} from "@/lib/livestock.server";
import { getReproductionRecords } from "@/lib/reproduction.server";

export const metadata: Metadata = {
  title: "Perkawinan & Kehamilan",
};

export default async function ReproductionReportPage() {
  const [records, livestock, species] = await Promise.all([
    getReproductionRecords(),
    getLivestockList(),
    getSpeciesList(),
  ]);

  return (
    <ReproductionReportClient
      records={records}
      livestock={livestock}
      species={species}
    />
  );
}
