/**
 * Server-only livestock data access.
 *
 * Never import this module from a Client Component ("use client") — it pulls in
 * `next/headers` through the Supabase server client. Only Server Components and
 * Server Actions may use it, passing the results down as props.
 */

import { createClient } from "@/lib/supabase/server";
import type {
  HealthRecordRow,
  LivestockDeathRecordRow,
  Tables,
} from "@/lib/supabase/types";

import type {
  Livestock,
  LivestockBreed,
  LivestockSpecies,
} from "./livestock";

type BreedRow = Tables<"livestock_breeds">;
type LivestockRow = Tables<"livestock">;

function mapBreed(row: BreedRow): LivestockBreed {
  return { ...row, code: row.code ?? "" };
}

function mapLivestock(row: LivestockRow): Livestock {
  return {
    ...row,
    sex: row.sex as Livestock["sex"],
    acquisition_type: row.acquisition_type as Livestock["acquisition_type"],
    status: row.status as Livestock["status"],
  };
}

export async function getSpeciesList(): Promise<LivestockSpecies[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("livestock_species")
    .select("*")
    .order("name", { ascending: true });

  if (error) {
    throw new Error(`Gagal memuat jenis ternak: ${error.message}`);
  }

  return data ?? [];
}

export async function getBreedList(): Promise<LivestockBreed[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("livestock_breeds")
    .select("*")
    .order("name", { ascending: true });

  if (error) {
    throw new Error(`Gagal memuat ras ternak: ${error.message}`);
  }

  return (data ?? []).map(mapBreed);
}

export async function getBreedsBySpecies(
  speciesId: number,
): Promise<LivestockBreed[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("livestock_breeds")
    .select("*")
    .eq("species_id", speciesId)
    .order("name", { ascending: true });

  if (error) {
    throw new Error(`Gagal memuat ras ternak: ${error.message}`);
  }

  return (data ?? []).map(mapBreed);
}

export async function getLivestockList(): Promise<Livestock[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("livestock")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat data ternak: ${error.message}`);
  }

  return (data ?? []).map(mapLivestock);
}

export async function getLivestockById(id: number): Promise<Livestock | null> {
  if (!Number.isInteger(id) || id <= 0) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("livestock")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal memuat data ternak: ${error.message}`);
  }

  return data ? mapLivestock(data) : null;
}

export async function getHealthRecords(): Promise<HealthRecordRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("livestock_health_records")
    .select("*")
    .order("record_date", { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat riwayat kesehatan: ${error.message}`);
  }

  return data ?? [];
}

export async function getLivestockDeathRecords(): Promise<
  LivestockDeathRecordRow[]
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("livestock_death_records")
    .select("*")
    .order("death_date", { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat data kematian ternak: ${error.message}`);
  }

  return data ?? [];
}
