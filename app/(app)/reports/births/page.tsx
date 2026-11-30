import type { Metadata } from "next";

import { BirthsReportClient } from "@/components/reports/births-report-client";
import {
  getLivestockList,
  getSpeciesList,
} from "@/lib/livestock.server";
import { getBirthRecords } from "@/lib/reproduction.server";

export const metadata: Metadata = {
  title: "Kelahiran",
};

export default async function BirthsReportPage() {
  const [records, livestock, species] = await Promise.all([
    getBirthRecords(),
    getLivestockList(),
    getSpeciesList(),
  ]);

  return (
    <BirthsReportClient
      records={records}
      livestock={livestock}
      species={species}
    />
  );
}
