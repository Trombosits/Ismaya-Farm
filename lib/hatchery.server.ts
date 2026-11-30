/**
 * Server-only hatchery data access.
 *
 * Never import this module from a Client Component ("use client").
 * Only Server Components and Server Actions may use it.
 */

import "server-only";

import { createClient } from "@/lib/supabase/server";

import type {
  EggCollectionRecord,
  HatcheryBatch,
  HatcheryCandlingRecord,
  HatcheryResult,
} from "./hatchery";

type HatcheryBatchStatus = "incubating" | "hatched" | "failed";

function isHatcheryBatchStatus(
  status: string | null,
): status is HatcheryBatchStatus {
  return status === "incubating" || status === "hatched" || status === "failed";
}

export async function getEggCollectionRecords(): Promise<
  EggCollectionRecord[]
> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("egg_collection_records")
    .select("*")
    .order("collection_date", { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat data pengumpulan telur: ${error.message}`);
  }

  return data ?? [];
}

export async function getHatcheryBatches(): Promise<HatcheryBatch[]> {
  const supabase = await createClient();

  const [batchesResult, speciesResult] = await Promise.all([
    supabase
      .from("hatchery_batches")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase.from("livestock_species").select("id, name, code"),
  ]);

  if (batchesResult.error) {
    throw new Error(
      `Gagal memuat data batch penetasan: ${batchesResult.error.message}`,
    );
  }
  if (speciesResult.error) {
    throw new Error(
      `Gagal memuat jenis ternak: ${speciesResult.error.message}`,
    );
  }

  const speciesById = new Map(
    (speciesResult.data ?? []).map((species) => [species.id, species]),
  );

  return (batchesResult.data ?? []).map((batch) => {
    if (!isHatcheryBatchStatus(batch.status)) {
      throw new Error(
        `Status batch "${batch.batch_code ?? batch.id}" tidak valid: ${
          batch.status ?? "null"
        }`,
      );
    }

    const species = speciesById.get(batch.species_id);
    if (!species) {
      throw new Error("Jenis ternak untuk batch ini tidak ditemukan.");
    }

    const derivedCode = `${species.code}-${batch.start_date.slice(
      0,
      4,
    )}-${String(batch.id).padStart(3, "0")}`;

    return {
      ...batch,
      batch_code:
        batch.batch_code && batch.batch_code.trim().length > 0
          ? batch.batch_code
          : derivedCode,
      species_name: species.name,
      species_code: species.code,
      status: batch.status,
    };
  });
}

export async function getHatcheryBatch(
  id: number,
): Promise<HatcheryBatch | null> {
  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }

  const supabase = await createClient();

  const { data: batch, error } = await supabase
    .from("hatchery_batches")
    .select(
      `
      id,
      species_id,
      start_date,
      egg_quantity,
      expected_hatch_date,
      status,
      notes,
      created_at,
      updated_at
    `,
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal memuat batch penetasan: ${error.message}`);
  }

  if (!batch) {
    return null;
  }

  const { data: species, error: speciesError } = await supabase
    .from("livestock_species")
    .select("id, name, code")
    .eq("id", batch.species_id)
    .maybeSingle();

  if (speciesError) {
    throw new Error(`Gagal memuat jenis ternak: ${speciesError.message}`);
  }

  if (!species) {
    throw new Error("Jenis ternak untuk batch ini tidak ditemukan.");
  }

  if (!isHatcheryBatchStatus(batch.status)) {
    throw new Error("Status batch tidak valid.");
  }

  return {
    ...batch,
    batch_code: `${species.code}-${batch.start_date.slice(0, 4)}-${String(
      batch.id,
    ).padStart(3, "0")}`,
    species_name: species.name,
    species_code: species.code,
    status: batch.status,
  };
}

export async function getCandlingByBatch(
  batchId: number,
): Promise<HatcheryCandlingRecord[]> {
  if (!Number.isInteger(batchId) || batchId <= 0) {
    return [];
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("hatchery_candling_records")
    .select(
      `
    id,
    batch_id,
    candling_date,
    age_days,
    fertile_count,
    infertile_count,
    dead_embryo_count,
    notes,
    created_at
  `,
    )
    .eq("batch_id", batchId)
    .order("candling_date", { ascending: true });

  if (error) {
    throw new Error(`Gagal memuat data peneropongan telur: ${error.message}`);
  }

  return data ?? [];
}

export async function getResultsByBatch(
  batchId: number,
): Promise<HatcheryResult[]> {
  if (!Number.isInteger(batchId) || batchId <= 0) {
    return [];
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("hatchery_result")
    .select("*")
    .eq("batch_id", batchId);

  if (error) {
    throw new Error(`Gagal memuat hasil penetasan: ${error.message}`);
  }

  return data ?? [];
}

export async function getHatcheryResults(): Promise<HatcheryResult[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("hatchery_result")
    .select("*")
    .order("hatch_date", { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat hasil penetasan: ${error.message}`);
  }

  return data ?? [];
}
