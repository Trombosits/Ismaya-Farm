import type { Metadata } from "next";

import { PurchasesReportClient } from "@/components/reports/purchases-report-client";
import {
  getPurchaseCategoryList,
  getPurchaseListWithItems,
} from "@/lib/purchases.server";

export const metadata: Metadata = {
  title: "Pembelian",
};

export default async function PurchasesReportPage() {
  const [purchaseDetails, categories] = await Promise.all([
    getPurchaseListWithItems(),
    getPurchaseCategoryList(),
  ]);

  return (
    <PurchasesReportClient
      purchaseDetails={purchaseDetails}
      categories={categories}
    />
  );
}
