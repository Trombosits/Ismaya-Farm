import type { Metadata } from "next";

import { SalesPageClient } from "@/components/sales/sales-page-client";
import { getLivestockList } from "@/lib/livestock.server";
import {
  getProductList,
  getSaleListWithItems,
} from "@/lib/products.server";

export const metadata: Metadata = {
  title: "Penjualan",
};

export default async function SalesPage() {
  const [saleDetails, products, livestock] = await Promise.all([
    getSaleListWithItems(),
    getProductList(),
    getLivestockList(),
  ]);

  return (
    <SalesPageClient
      sales={saleDetails.map((detail) => detail.sale)}
      saleDetails={saleDetails}
      products={products}
      livestock={livestock}
    />
  );
}
