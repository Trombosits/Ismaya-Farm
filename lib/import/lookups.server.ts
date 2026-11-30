import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

import type {
  BatchLookup,
  BreedLookup,
  CategoryLookup,
  FeedTypeLookup,
  LivestockLookup,
  ProductLookup,
  SpeciesLookup,
} from "./schemas";

type Client = SupabaseClient<Database>;

const PAGE_SIZE = 1000;

async function fetchAll<T>(
  loader: (
    from: number,
    to: number,
  ) => PromiseLike<{
    data: T[] | null;
    error: { message: string } | null;
  }>,
): Promise<T[]> {
  const rows: T[] = [];
  let from = 0;

  for (;;) {
    const { data, error } = await loader(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return rows;
}

export async function getSpeciesLookups(
  client: Client,
): Promise<SpeciesLookup[]> {
  return fetchAll<SpeciesLookup>((from, to) =>
    client
      .from("livestock_species")
      .select("code, name")
      .order("code")
      .range(from, to),
  );
}

export async function getBreedLookups(client: Client): Promise<BreedLookup[]> {
  const [species, breeds] = await Promise.all([
    fetchAll<{ id: number; code: string }>((from, to) =>
      client
        .from("livestock_species")
        .select("id, code")
        .order("id")
        .range(from, to),
    ),
    fetchAll<{
      species_id: number;
      code: string | null;
      name: string;
    }>((from, to) =>
      client
        .from("livestock_breeds")
        .select("species_id, code, name")
        .order("id")
        .range(from, to),
    ),
  ]);

  const speciesCodeById = new Map(
    species.map((entry) => [entry.id, entry.code]),
  );

  return breeds
    .map((breed) => ({
      speciesCode: speciesCodeById.get(breed.species_id) ?? "",
      code: breed.code,
      name: breed.name,
    }))
    .filter((breed) => breed.speciesCode !== "");
}

export async function getFeedTypeLookups(
  client: Client,
): Promise<FeedTypeLookup[]> {
  return fetchAll<FeedTypeLookup>((from, to) =>
    client.from("feed_types").select("name").order("name").range(from, to),
  );
}

export async function getProductCategoryLookups(
  client: Client,
): Promise<CategoryLookup[]> {
  return fetchAll<CategoryLookup>((from, to) =>
    client
      .from("product_categories")
      .select("name")
      .order("name")
      .range(from, to),
  );
}

export async function getPurchaseCategoryLookups(
  client: Client,
): Promise<CategoryLookup[]> {
  return fetchAll<CategoryLookup>((from, to) =>
    client
      .from("purchase_categories")
      .select("name")
      .order("name")
      .range(from, to),
  );
}

export async function getProductLookups(
  client: Client,
): Promise<ProductLookup[]> {
  return fetchAll<ProductLookup>((from, to) =>
    client.from("products").select("sku, name").order("id").range(from, to),
  );
}

export async function getLivestockLookups(
  client: Client,
): Promise<LivestockLookup[]> {
  return fetchAll<LivestockLookup>((from, to) =>
    client
      .from("livestock")
      .select("tag_code, sex")
      .order("id")
      .range(from, to),
  );
}

export async function getBatchLookups(client: Client): Promise<BatchLookup[]> {
  return fetchAll<BatchLookup>((from, to) =>
    client
      .from("livestock_batches")
      .select("batch_code")
      .order("id")
      .range(from, to),
  );
}
