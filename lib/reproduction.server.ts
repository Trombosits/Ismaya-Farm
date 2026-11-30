/**
 * Server-only reproduction & birth data access.
 *
 * Never import this module from a Client Component ("use client") - it pulls in
 * `next/headers` through the Supabase server client. Only Server Components and
 * Server Actions may use it, passing the results down as props.
 */

import { createClient } from "@/lib/supabase/server";
import type {
  BirthRecordRow,
  ReproductionRecordRow,
} from "@/lib/supabase/types";

export async function getReproductionRecords(): Promise<
  ReproductionRecordRow[]
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("livestock_reproduction_records")
    .select("*")
    .order("mating_date", { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat data perkawinan: ${error.message}`);
  }

  return data ?? [];
}

export async function getBirthRecords(): Promise<BirthRecordRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("birth_records")
    .select("*")
    .order("birth_date", { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat data kelahiran: ${error.message}`);
  }

  return data ?? [];
}
