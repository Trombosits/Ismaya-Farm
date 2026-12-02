"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { nextTagNumber } from "@/lib/livestock";
import {
  BATCH_CODE_PREFIX,
  BATCH_REPRODUCTION_TYPE,
  formatBatchCode,
} from "@/lib/livestock-batches";

import { createClient } from "@/lib/supabase/server";

import type { ActionState } from "./types";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

type Supabase = Awaited<ReturnType<typeof createClient>>;

const requiredDate = (message: string) =>
  z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : ""),
    z.string().regex(dateRegex, message),
  );

const requiredId = (message: string) =>
  z.preprocess(
    (value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : 0;
    },
    z.number().int().positive(message),
  );

const optionalId = () =>
  z.preprocess(
    (value) => {
      if (value === null || value === undefined || value === "") return null;
      const parsed = Number(value);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    },
    z.number().int().positive().nullable(),
  );

const optionalBatchNumber = z.preprocess(
  (value) => {
    const text = String(value ?? "").trim();
    return text === "" ? null : Number(text);
  },
  z
    .number({ message: "Nomor batch hanya boleh angka." })
    .int("Nomor batch hanya boleh angka.")
    .min(1, "Nomor batch minimal 1.")
    .max(999999, "Nomor batch maksimal 999999.")
    .nullable(),
);

const batchSchema = z.object({
  batch_number: optionalBatchNumber,
  batch_manual: z.preprocess(
    (value) => value === "1" || value === "true" || value === true,
    z.boolean(),
  ),
  species_id: requiredId("Jenis ternak wajib dipilih."),
  breed_id: optionalId(),
  quantity: z.preprocess(
    (value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : -1;
    },
    z
      .number()
      .int("Jumlah hanya boleh angka.")
      .min(0, "Jumlah tidak boleh negatif.")
      .max(999999999, "Jumlah terlalu besar."),
  ),
  acquisition_date: requiredDate(
    "Tanggal perolehan wajib diisi (YYYY-MM-DD).",
  ),
  acquisition_type: z.enum(["born", "purchased", "gift"], {
    message: "Cara perolehan tidak valid.",
  }),
  status: z.enum(["active", "sold", "dead", "transferred"], {
    message: "Status tidak valid.",
  }),
  notes: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : null)),
});

function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !result[key]) {
      result[key] = issue.message;
    }
  }
  return result;
}

function mapWriteError(error: { code?: string; message: string }): ActionState {
  if (error.code === "23505") {
    return {
      ok: false,
      message: "Batch code sudah digunakan.",
      fieldErrors: { batch_number: "Nomor batch sudah digunakan." },
    };
  }
  if (error.code === "23503") {
    return {
      ok: false,
      message: "Data referensi (jenis/ras) tidak ditemukan.",
      fieldErrors: { species_id: "Jenis ternak tidak ditemukan." },
    };
  }
  return { ok: false, message: `Gagal menyimpan data: ${error.message}` };
}

async function isBatchCodeTaken(
  supabase: Supabase,
  batchCode: string,
  excludeId?: number,
): Promise<boolean> {
  let query = supabase
    .from("livestock_batches")
    .select("id")
    .ilike("batch_code", batchCode)
    .limit(1);

  if (excludeId !== undefined) {
    query = query.neq("id", excludeId);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Gagal memeriksa batch code: ${error.message}`);
  }

  return (data ?? []).length > 0;
}

function parse(formData: FormData) {
  return batchSchema.safeParse({
    batch_number: String(formData.get("batch_number") ?? ""),
    batch_manual: formData.get("batch_manual"),
    species_id: formData.get("species_id"),
    breed_id: formData.get("breed_id"),
    quantity: formData.get("quantity"),
    acquisition_date: String(formData.get("acquisition_date") ?? ""),
    acquisition_type: String(formData.get("acquisition_type") ?? ""),
    status: String(formData.get("status") ?? "active"),
    notes: String(formData.get("notes") ?? ""),
  });
}

/**
 * Memastikan jenis ternak boleh dipakai untuk batch (hanya LAY_EGG). Batch
 * tidak boleh dibuat untuk ternak yang melahirkan.
 */
async function isBatchEligibleSpecies(
  supabase: Supabase,
  speciesId: number,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("livestock_species")
    .select("reproduction_types")
    .eq("id", speciesId)
    .maybeSingle();

  return !error && data?.reproduction_types === BATCH_REPRODUCTION_TYPE;
}

/**
 * Membentuk Batch Code final. Prefix selalu `Batch` (terkunci), sehingga
 * pengguna hanya menentukan nomor urutnya. Bila nomor kosong, dipakai nomor
 * urut terkecil yang belum terpakai di database.
 */
async function resolveBatchCode(
  supabase: Supabase,
  batchNumber: number | null,
  excludeId?: number,
): Promise<string | null> {
  if (batchNumber !== null) {
    return formatBatchCode(batchNumber);
  }

  let query = supabase.from("livestock_batches").select("batch_code");
  if (excludeId !== undefined) query = query.neq("id", excludeId);

  const { data: rows, error } = await query;
  if (error) return null;

  const existing = (rows ?? [])
    .map((row) => row.batch_code)
    .filter((code): code is string => Boolean(code));

  return formatBatchCode(nextTagNumber(BATCH_CODE_PREFIX, existing));
}

export async function createLivestockBatch(
  formData: FormData,
): Promise<ActionState> {
  const parsed = parse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa kembali data batch ternak yang diisi.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const { batch_number, batch_manual, ...values } = parsed.data;
  const supabase = await createClient();
  const effectiveBatchNumber = batch_manual ? batch_number : null;

  if (!(await isBatchEligibleSpecies(supabase, values.species_id))) {
    return {
      ok: false,
      message: "Batch hanya untuk jenis ternak bertelur (LAY_EGG).",
      fieldErrors: {
        species_id: "Pilih jenis ternak bertelur (LAY_EGG).",
      },
    };
  }

  const isAutomatic = effectiveBatchNumber === null;

  for (let attempt = 0; attempt < (isAutomatic ? 5 : 1); attempt += 1) {
    const batchCode = await resolveBatchCode(supabase, effectiveBatchNumber);

    if (!batchCode) {
      return {
        ok: false,
        message: "Batch code gagal dibuat. Periksa kembali data yang diisi.",
        fieldErrors: { batch_number: "Batch code gagal dibuat." },
      };
    }

    if (!isAutomatic && (await isBatchCodeTaken(supabase, batchCode))) {
      return {
        ok: false,
        message: `Batch code ${batchCode} sudah digunakan.`,
        fieldErrors: { batch_number: `Batch code ${batchCode} sudah digunakan.` },
      };
    }

    const { error } = await supabase
      .from("livestock_batches")
      .insert({ ...values, batch_code: batchCode });

    if (!error) {
      revalidatePath("/livestock");
      return { ok: true };
    }

    if (error.code !== "23505" || !isAutomatic) {
      return mapWriteError(error);
    }
  }

  return {
    ok: false,
    message:
      "Batch code otomatis gagal dibuat karena konflik. Coba simpan kembali.",
    fieldErrors: { batch_number: "Batch code bentrok. Coba lagi." },
  };
}

export async function updateLivestockBatch(
  id: number,
  formData: FormData,
): Promise<ActionState> {
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "ID batch ternak tidak valid." };
  }

  const parsed = parse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa kembali data batch ternak yang diisi.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const { batch_number, batch_manual, ...values } = parsed.data;
  const supabase = await createClient();

  if (!(await isBatchEligibleSpecies(supabase, values.species_id))) {
    return {
      ok: false,
      message: "Batch hanya untuk jenis ternak bertelur (LAY_EGG).",
      fieldErrors: {
        species_id: "Pilih jenis ternak bertelur (LAY_EGG).",
      },
    };
  }

  let fixedBatchCode: string | null = null;
  if (!batch_manual) {
    const { data: current, error: currentError } = await supabase
      .from("livestock_batches")
      .select("batch_code")
      .eq("id", id)
      .maybeSingle();

    if (currentError || !current) {
      return { ok: false, message: "Data batch ternak tidak ditemukan." };
    }

    fixedBatchCode = current.batch_code;
  }

  const effectiveBatchNumber = batch_manual ? batch_number : null;
  const isAutomatic = effectiveBatchNumber === null;

  for (let attempt = 0; attempt < (isAutomatic ? 5 : 1); attempt += 1) {
    const batchCode =
      fixedBatchCode ??
      (await resolveBatchCode(supabase, effectiveBatchNumber, id));

    if (!batchCode) {
      return {
        ok: false,
        message: "Batch code gagal dibuat. Periksa kembali data yang diisi.",
        fieldErrors: { batch_number: "Batch code gagal dibuat." },
      };
    }

    if (
      fixedBatchCode === null &&
      !isAutomatic &&
      (await isBatchCodeTaken(supabase, batchCode, id))
    ) {
      return {
        ok: false,
        message: `Batch code ${batchCode} sudah digunakan.`,
        fieldErrors: { batch_number: `Batch code ${batchCode} sudah digunakan.` },
      };
    }

    const { error } = await supabase
      .from("livestock_batches")
      .update({
        ...values,
        batch_code: batchCode,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (!error) {
      revalidatePath("/livestock");
      revalidatePath(`/livestock/batches/${id}`);
      return { ok: true };
    }

    if (error.code !== "23505" || !isAutomatic) {
      return mapWriteError(error);
    }
  }

  return {
    ok: false,
    message:
      "Batch code otomatis gagal dibuat karena konflik. Coba simpan kembali.",
    fieldErrors: { batch_number: "Batch code bentrok. Coba lagi." },
  };
}

export async function deleteLivestockBatch(id: number): Promise<ActionState> {
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "ID batch ternak tidak valid." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("livestock_batches")
    .delete()
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Gagal menghapus data: ${error.message}` };
  }

  revalidatePath("/livestock");
  return { ok: true };
}
