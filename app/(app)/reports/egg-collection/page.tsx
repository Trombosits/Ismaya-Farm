import type { Metadata } from "next";

import { EggCollectionReportClient } from "@/components/reports/egg-collection-report-client";
import { getEggCollectionRecords } from "@/lib/hatchery.server";
import { getSpeciesList } from "@/lib/livestock.server";

export const metadata: Metadata = {
  title: "Pengumpulan Telur",
};

export default async function EggCollectionReportPage() {
  const [records, species] = await Promise.all([
    getEggCollectionRecords(),
    getSpeciesList(),
  ]);

  return <EggCollectionReportClient records={records} species={species} />;
}
