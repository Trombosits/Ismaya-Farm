import type { Metadata } from "next";

import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { getDashboardData } from "@/lib/dashboard";
import { getFeedOverview } from "@/lib/feed.server";
import {
  getEggCollectionRecords,
  getHatcheryBatches,
} from "@/lib/hatchery.server";
import { getLivestockBatches } from "@/lib/livestock-batches.server";
import {
  getBreedList,
  getHealthRecords,
  getLivestockList,
} from "@/lib/livestock.server";
import { getSaleList } from "@/lib/products.server";
import {
  getBirthRecords,
  getReproductionRecords,
} from "@/lib/reproduction.server";

export const metadata: Metadata = {
  title: "Ringkasan",
};

export default async function DashboardPage() {
  const [
    sales,
    feed,
    livestock,
    batches,
    breeds,
    healthRecords,
    reproductionRecords,
    birthRecords,
    eggCollections,
    hatcheryBatches,
  ] = await Promise.all([
    getSaleList(),
    getFeedOverview(),
    getLivestockList(),
    getLivestockBatches(),
    getBreedList(),
    getHealthRecords(),
    getReproductionRecords(),
    getBirthRecords(),
    getEggCollectionRecords(),
    getHatcheryBatches(),
  ]);

  const data = getDashboardData({
    sales,
    feedTypes: feed.feedTypes,
    feedPurchases: feed.purchases,
    feedTransactions: feed.transactions,
    livestock,
    batches,
    breeds,
    healthRecords,
    reproductionRecords,
    birthRecords,
    eggCollections,
    hatcheryBatches,
  });

  const updatedAt = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());

  return <DashboardClient data={data} updatedAt={updatedAt} />;
}
