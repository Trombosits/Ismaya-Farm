import type { Metadata } from "next";

import { SalesReportClient } from "@/components/reports/sales-report-client";
import {
  getProductList,
  getSaleListWithItems,
} from "@/lib/products.server";

export const metadata: Metadata = {
  title: "Penjualan",
};

export default async function SalesReportPage() {
  const [saleDetails, products] = await Promise.all([
    getSaleListWithItems(),
    getProductList(),
  ]);

  return <SalesReportClient saleDetails={saleDetails} products={products} />;
}
