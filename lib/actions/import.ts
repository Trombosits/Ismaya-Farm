"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

import { MAX_IMPORT_ROWS } from "@/lib/import/constants";
import {
  EMPTY_LOOKUPS,
  mapBatchRows,
  mapBreedRows,
  mapFeedTypeRows,
  mapLivestockRows,
  mapProductCategoryRows,
  mapProductRows,
  mapPurchaseCategoryRows,
  mapSpeciesRows,
  type ImportLookups,
} from "@/lib/import/schemas";
import {
  getBatchLookups,
  getBreedLookups,
  getLivestockLookups,
  getProductCategoryLookups,
  getSpeciesLookups,
} from "@/lib/import/lookups.server";
import type { ImportIssue, ImportResult, RawCsvRow } from "@/lib/import/types";

type SupabaseClientType = Awaited<ReturnType<typeof createClient>>;
type RpcResult = { inserted?: number; skipped?: number };

function sanitizeRows(input: unknown): RawCsvRow[] | null {
  if (
    !Array.isArray(input) ||
    input.length === 0 ||
    input.length > MAX_IMPORT_ROWS
  ) {
    return null;
  }

  const rows: RawCsvRow[] = [];
  for (const entry of input) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return null;
    }
    const row: RawCsvRow = {};
    for (const [key, value] of Object.entries(
      entry as Record<string, unknown>,
    )) {
      if (key.length > 100) return null;
      row[key] = value === null || value === undefined ? "" : String(value);
    }
    rows.push(row);
  }
  return rows;
}

async function getSessionClient(): Promise<SupabaseClientType | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? supabase : null;
}

function invalidRows(): ImportResult {
  return {
    ok: false,
    message: "Data import tidak valid atau melebihi 5.000 baris.",
  };
}

function noSession(): ImportResult {
  return { ok: false, message: "Sesi tidak valid. Silakan masuk kembali." };
}

function issueResult(issues: ImportIssue[]): ImportResult {
  return {
    ok: false,
    message: "Periksa kembali data yang diimpor.",
    issues,
  };
}

function rpcErrorMessage(error: { message: string; code?: string }): string {
  if (error.code === "23505") {
    return "Data dengan kode yang sama sudah ada.";
  }
  if (error.code === "23503") {
    return "Data terkait tidak ditemukan.";
  }
  if (error.code === "23514") {
    return "Nilai data tidak valid.";
  }
  return error.message || "Import gagal.";
}

async function runImportRpc(
  supabase: SupabaseClientType,
  name: string,
  rows: unknown,
): Promise<
  | { ok: true; inserted: number; skipped: number }
  | { ok: false; message: string }
> {
  const { data, error } = await supabase.rpc(
    name as never,
    { rows } as never,
  );

  if (error) {
    return { ok: false, message: rpcErrorMessage(error) };
  }

  const result = (data ?? {}) as unknown as RpcResult;
  return {
    ok: true,
    inserted: Number(result.inserted ?? 0),
    skipped: Number(result.skipped ?? 0),
  };
}

function successResult(
  inserted: number,
  skipped: number,
): ImportResult {
  return {
    ok: true,
    message: `Import selesai: ${inserted} ditambahkan, ${skipped} dilewati.`,
    inserted,
    skipped,
  };
}

export async function importSpecies(input: unknown): Promise<ImportResult> {
  const rows = sanitizeRows(input);
  if (!rows) return invalidRows();

  const supabase = await getSessionClient();
  if (!supabase) return noSession();

  const mapped = mapSpeciesRows(rows);
  if (mapped.issues.length > 0) return issueResult(mapped.issues);

  const result = await runImportRpc(
    supabase,
    "import_livestock_species",
    mapped.data,
  );
  if (!result.ok) return { ok: false, message: result.message };

  revalidatePath("/livestock/species");
  revalidatePath("/livestock/breeds");
  revalidatePath("/livestock");
  revalidatePath("/hatchery/batches");
  revalidatePath("/hatchery/egg-collection");

  return successResult(result.inserted, result.skipped);
}

export async function importBreeds(input: unknown): Promise<ImportResult> {
  const rows = sanitizeRows(input);
  if (!rows) return invalidRows();

  const supabase = await getSessionClient();
  if (!supabase) return noSession();

  try {
    const species = await getSpeciesLookups(supabase);
    const lookups: ImportLookups = { ...EMPTY_LOOKUPS, species };
    const mapped = mapBreedRows(rows, lookups);
    if (mapped.issues.length > 0) return issueResult(mapped.issues);

    const result = await runImportRpc(
      supabase,
      "import_livestock_breeds",
      mapped.data,
    );
    if (!result.ok) return { ok: false, message: result.message };

    revalidatePath("/livestock/breeds");
    revalidatePath("/livestock");
    revalidatePath("/hatchery/batches");

    return successResult(result.inserted, result.skipped);
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Import gagal.",
    };
  }
}

export async function importFeedTypes(input: unknown): Promise<ImportResult> {
  const rows = sanitizeRows(input);
  if (!rows) return invalidRows();

  const supabase = await getSessionClient();
  if (!supabase) return noSession();

  const mapped = mapFeedTypeRows(rows, EMPTY_LOOKUPS);
  if (mapped.issues.length > 0) return issueResult(mapped.issues);

  const result = await runImportRpc(
    supabase,
    "import_feed_types",
    mapped.data,
  );
  if (!result.ok) return { ok: false, message: result.message };

  revalidatePath("/feed/types");
  revalidatePath("/feed/purchases");
  revalidatePath("/feed/inventory");

  return successResult(result.inserted, result.skipped);
}

export async function importProductCategories(
  input: unknown,
): Promise<ImportResult> {
  const rows = sanitizeRows(input);
  if (!rows) return invalidRows();

  const supabase = await getSessionClient();
  if (!supabase) return noSession();

  const mapped = mapProductCategoryRows(rows, EMPTY_LOOKUPS);
  if (mapped.issues.length > 0) return issueResult(mapped.issues);

  const result = await runImportRpc(
    supabase,
    "import_product_categories",
    mapped.data,
  );
  if (!result.ok) return { ok: false, message: result.message };

  revalidatePath("/products/categories");
  revalidatePath("/products");
  revalidatePath("/sales");

  return successResult(result.inserted, result.skipped);
}

export async function importProducts(input: unknown): Promise<ImportResult> {
  const rows = sanitizeRows(input);
  if (!rows) return invalidRows();

  const supabase = await getSessionClient();
  if (!supabase) return noSession();

  try {
    const productCategories = await getProductCategoryLookups(supabase);
    const lookups: ImportLookups = {
      ...EMPTY_LOOKUPS,
      productCategories,
    };
    const mapped = mapProductRows(rows, lookups);
    if (mapped.issues.length > 0) return issueResult(mapped.issues);

    const result = await runImportRpc(
      supabase,
      "import_products",
      mapped.data,
    );
    if (!result.ok) return { ok: false, message: result.message };

    revalidatePath("/products");
    revalidatePath("/sales");

    return successResult(result.inserted, result.skipped);
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Import gagal.",
    };
  }
}

export async function importPurchaseCategories(
  input: unknown,
): Promise<ImportResult> {
  const rows = sanitizeRows(input);
  if (!rows) return invalidRows();

  const supabase = await getSessionClient();
  if (!supabase) return noSession();

  const mapped = mapPurchaseCategoryRows(rows, EMPTY_LOOKUPS);
  if (mapped.issues.length > 0) return issueResult(mapped.issues);

  const result = await runImportRpc(
    supabase,
    "import_purchase_categories",
    mapped.data,
  );
  if (!result.ok) return { ok: false, message: result.message };

  revalidatePath("/purchases/categories");
  revalidatePath("/purchases");

  return successResult(result.inserted, result.skipped);
}

export async function importLivestock(input: unknown): Promise<ImportResult> {
  const rows = sanitizeRows(input);
  if (!rows) return invalidRows();

  const supabase = await getSessionClient();
  if (!supabase) return noSession();

  try {
    const [species, breeds, livestock] = await Promise.all([
      getSpeciesLookups(supabase),
      getBreedLookups(supabase),
      getLivestockLookups(supabase),
    ]);
    const lookups: ImportLookups = {
      ...EMPTY_LOOKUPS,
      species,
      breeds,
      livestock,
    };
    const mapped = mapLivestockRows(rows, lookups);
    if (mapped.issues.length > 0) return issueResult(mapped.issues);

    const result = await runImportRpc(
      supabase,
      "import_livestock",
      mapped.data,
    );
    if (!result.ok) return { ok: false, message: result.message };

    revalidatePath("/livestock");
    revalidatePath("/health");
    revalidatePath("/livestock/reproduction");
    revalidatePath("/livestock/births");
    revalidatePath("/sales");

    return successResult(result.inserted, result.skipped);
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Import gagal.",
    };
  }
}

export async function importLivestockBatches(
  input: unknown,
): Promise<ImportResult> {
  const rows = sanitizeRows(input);
  if (!rows) return invalidRows();

  const supabase = await getSessionClient();
  if (!supabase) return noSession();

  try {
    const [species, breeds, batches] = await Promise.all([
      getSpeciesLookups(supabase),
      getBreedLookups(supabase),
      getBatchLookups(supabase),
    ]);
    const lookups: ImportLookups = {
      ...EMPTY_LOOKUPS,
      species,
      breeds,
      batches,
    };
    const mapped = mapBatchRows(rows, lookups);
    if (mapped.issues.length > 0) return issueResult(mapped.issues);

    const result = await runImportRpc(
      supabase,
      "import_livestock_batches",
      mapped.data,
    );
    if (!result.ok) return { ok: false, message: result.message };

    revalidatePath("/livestock");
    revalidatePath("/reports/livestock-population");

    return successResult(result.inserted, result.skipped);
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Import gagal.",
    };
  }
}
