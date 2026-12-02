"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  formatTagCode,
  MAX_BULK_COUNT,
  nextTagNumber,
} from "@/lib/livestock";
import { createClient } from "@/lib/supabase/server";

import type { ActionState } from "./types";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

type Supabase = Awaited<ReturnType<typeof createClient>>;

const optionalDate = (message: string) =>
  z.preprocess(
    (value) => {
      const text = typeof value === "string" ? value.trim() : "";
      return text === "" ? null : text;
    },
    z.string().regex(dateRegex, message).nullable(),
  );

const optionalAcquisitionType = z.preprocess(
  (value) => {
    const text = String(value ?? "").trim();
    return text === "" ? null : text;
  },
  z
    .enum(["born", "purchased", "gift"], {
      message: "Cara perolehan tidak valid.",
    })
    .nullable(),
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

const optionalTagNumber = z.preprocess(
  (value) => {
    const text = String(value ?? "").trim();
    return text === "" ? null : Number(text);
  },
  z
    .number({ message: "Nomor tag hanya boleh angka." })
    .int("Nomor tag hanya boleh angka.")
    .min(1, "Nomor tag minimal 1.")
    .max(999999, "Nomor tag maksimal 999999.")
    .nullable(),
);

const livestockSchema = z.object({
  tag_number: optionalTagNumber,
  tag_manual: z.preprocess(
    (value) => value === "1" || value === "true" || value === true,
    z.boolean(),
  ),
  species_id: requiredId("Jenis ternak wajib dipilih."),
  breed_id: optionalId(),
  sex: z.preprocess(
    (value) => {
      const text = String(value ?? "").trim().toLowerCase();
      return text === "" ? "unknown" : text;
    },
    z.enum(["male", "female", "unknown"], {
      message: "Jenis kelamin tidak valid.",
    }),
  ),
  birth_date: optionalDate("Format tanggal lahir tidak valid (YYYY-MM-DD)."),
  acquisition_date: optionalDate(
    "Format tanggal perolehan tidak valid (YYYY-MM-DD).",
  ),
  acquisition_type: optionalAcquisitionType,
  status: z.enum(["active", "sold", "dead", "transferred"], {
    message: "Status tidak valid.",
  }),
  mother_id: optionalId(),
  father_id: optionalId(),
  notes: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : null)),
});

const bulkSchema = z.object({
  species_id: requiredId("Jenis ternak wajib dipilih."),
  breed_id: optionalId(),
  sex: z.preprocess(
    (value) => {
      const text = String(value ?? "").trim().toLowerCase();
      return text === "" ? "unknown" : text;
    },
    z.enum(["male", "female", "unknown"], {
      message: "Jenis kelamin tidak valid.",
    }),
  ),
  count: z.preprocess(
    (value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : 0;
    },
    z
      .number()
      .int()
      .min(1, "Jumlah minimal 1.")
      .max(
        MAX_BULK_COUNT,
        `Jumlah maksimal ${MAX_BULK_COUNT} per proses massal.`,
      ),
  ),
  start_number: z.preprocess(
    (value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : 0;
    },
    z.number().int().min(1, "Nomor mulai minimal 1."),
  ),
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
      message: "Tag code sudah digunakan.",
      fieldErrors: { tag_number: "Nomor tag sudah digunakan." },
    };
  }
  if (error.code === "23503") {
    return {
      ok: false,
      message: "Data referensi (jenis/ras/induk) tidak ditemukan.",
      fieldErrors: { species_id: "Jenis ternak tidak ditemukan." },
    };
  }
  return { ok: false, message: `Gagal menyimpan data: ${error.message}` };
}

function parse(formData: FormData) {
  return livestockSchema.safeParse({
    tag_number: String(formData.get("tag_number") ?? ""),
    tag_manual: formData.get("tag_manual"),
    species_id: formData.get("species_id"),
    breed_id: formData.get("breed_id"),
    sex: String(formData.get("sex") ?? ""),
    birth_date: String(formData.get("birth_date") ?? ""),
    acquisition_date: String(formData.get("acquisition_date") ?? ""),
    acquisition_type: String(formData.get("acquisition_type") ?? ""),
    status: String(formData.get("status") ?? "active"),
    mother_id: formData.get("mother_id"),
    father_id: formData.get("father_id"),
    notes: String(formData.get("notes") ?? ""),
  });
}

/**
 * Membentuk Tag Code final. Prefix selalu diambil dari kode jenis ternak,
 * sehingga pengguna hanya menentukan nomor urutnya. Bila nomor kosong, dipakai
 * nomor urut terkecil yang belum terpakai di database.
 */
async function resolveTagCode(
  supabase: Supabase,
  tagNumber: number | null,
  speciesId: number,
  excludeId?: number,
): Promise<string | null> {
  const { data: species, error: speciesError } = await supabase
    .from("livestock_species")
    .select("code")
    .eq("id", speciesId)
    .maybeSingle();

  if (speciesError || !species?.code) return null;

  if (tagNumber !== null) {
    return formatTagCode(species.code, tagNumber);
  }

  let query = supabase.from("livestock").select("tag_code");
  if (excludeId !== undefined) query = query.neq("id", excludeId);

  const { data: rows, error } = await query;
  if (error) return null;

  const existing = (rows ?? [])
    .map((row) => row.tag_code)
    .filter((code): code is string => Boolean(code));

  return formatTagCode(species.code, nextTagNumber(species.code, existing));
}

function buildCode(prefix: string, value: number): string {
  return formatTagCode(prefix, value);
}

async function isTagCodeTaken(
  supabase: Supabase,
  tagCode: string,
  excludeId?: number,
): Promise<boolean> {
  let query = supabase
    .from("livestock")
    .select("id")
    .ilike("tag_code", tagCode)
    .limit(1);

  if (excludeId !== undefined) {
    query = query.neq("id", excludeId);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Gagal memeriksa tag code: ${error.message}`);
  }

  return (data ?? []).length > 0;
}

export async function createLivestock(
  formData: FormData,
): Promise<ActionState> {
  const parsed = parse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa kembali data ternak yang diisi.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const { tag_number, tag_manual, ...values } = parsed.data;
  const supabase = await createClient();
  const effectiveTagNumber = tag_manual ? tag_number : null;
  const isAutomatic = effectiveTagNumber === null;

  for (let attempt = 0; attempt < (isAutomatic ? 5 : 1); attempt += 1) {
    const tagCode = await resolveTagCode(
      supabase,
      effectiveTagNumber,
      values.species_id,
    );

    if (!tagCode) {
      return {
        ok: false,
        message: "Tag code gagal dibuat. Periksa jenis ternak yang dipilih.",
        fieldErrors: { tag_number: "Tag code gagal dibuat." },
      };
    }

    if (!isAutomatic && (await isTagCodeTaken(supabase, tagCode))) {
      return {
        ok: false,
        message: `Tag code ${tagCode} sudah digunakan.`,
        fieldErrors: { tag_number: `Tag code ${tagCode} sudah digunakan.` },
      };
    }

    const { error } = await supabase
      .from("livestock")
      .insert({ ...values, tag_code: tagCode });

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
      "Nomor tag otomatis gagal dibuat karena terjadi konflik. Coba simpan kembali.",
    fieldErrors: { tag_number: "Nomor tag bentrok. Coba lagi." },
  };
}

export async function updateLivestock(
  id: number,
  formData: FormData,
): Promise<ActionState> {
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "ID ternak tidak valid." };
  }

  const parsed = parse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa kembali data ternak yang diisi.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const { tag_number, tag_manual, ...values } = parsed.data;
  const supabase = await createClient();

  let fixedTagCode: string | null = null;
  if (!tag_manual) {
    const { data: current, error: currentError } = await supabase
      .from("livestock")
      .select("tag_code")
      .eq("id", id)
      .maybeSingle();

    if (currentError || !current) {
      return { ok: false, message: "Data ternak tidak ditemukan." };
    }

    fixedTagCode = current.tag_code;
  }

  const effectiveTagNumber = tag_manual ? tag_number : null;
  const isAutomatic = effectiveTagNumber === null;

  for (let attempt = 0; attempt < (isAutomatic ? 5 : 1); attempt += 1) {
    const tagCode =
      fixedTagCode ??
      (await resolveTagCode(
        supabase,
        effectiveTagNumber,
        values.species_id,
        id,
      ));

    if (!tagCode) {
      return {
        ok: false,
        message: "Tag code gagal dibuat. Periksa jenis ternak yang dipilih.",
        fieldErrors: { tag_number: "Tag code gagal dibuat." },
      };
    }

    if (
      fixedTagCode === null &&
      !isAutomatic &&
      (await isTagCodeTaken(supabase, tagCode, id))
    ) {
      return {
        ok: false,
        message: `Tag code ${tagCode} sudah digunakan.`,
        fieldErrors: { tag_number: `Tag code ${tagCode} sudah digunakan.` },
      };
    }

    const { error } = await supabase
      .from("livestock")
      .update({
        ...values,
        tag_code: tagCode,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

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
      "Nomor tag otomatis gagal dibuat karena terjadi konflik. Coba simpan kembali.",
    fieldErrors: { tag_number: "Nomor tag bentrok. Coba lagi." },
  };
}

/**
 * Menghapus ternak hanya jika belum dipakai data lain. Riwayat kesehatan dan
 * kematian ikut dibersihkan karena melekat langsung pada ternak.
 */
export async function deleteLivestock(id: number): Promise<ActionState> {
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "ID ternak tidak valid." };
  }

  const supabase = await createClient();

  const { data: animal, error: animalError } = await supabase
    .from("livestock")
    .select("id, tag_code")
    .eq("id", id)
    .maybeSingle();

  if (animalError) {
    return { ok: false, message: `Gagal memuat data ternak: ${animalError.message}` };
  }

  if (!animal) {
    return { ok: false, message: "Data ternak tidak ditemukan." };
  }

  const [
    offspring,
    asParentInBirth,
    asParentOfLivestock,
    reproduction,
    saleReference,
  ] = await Promise.all([
    supabase
      .from("birth_offspring")
      .select("id", { count: "exact", head: true })
      .eq("livestock_id", id),
    supabase
      .from("birth_records")
      .select("id", { count: "exact", head: true })
      .or(`mother_id.eq.${id},father_id.eq.${id}`),
    supabase
      .from("livestock")
      .select("id", { count: "exact", head: true })
      .or(`mother_id.eq.${id},father_id.eq.${id}`),
    supabase
      .from("livestock_reproduction_records")
      .select("id", { count: "exact", head: true })
      .or(`female_livestock_id.eq.${id},male_livestock_id.eq.${id}`),
    supabase
      .from("sale_item_livestock")
      .select("id", { count: "exact", head: true })
      .eq("livestock_id", id),
  ]);

  const errors = [
    offspring.error,
    asParentInBirth.error,
    asParentOfLivestock.error,
    reproduction.error,
    saleReference.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    return {
      ok: false,
      message: `Gagal memeriksa relasi ternak: ${errors[0]?.message}`,
    };
  }

  const blockers: string[] = [];
  if ((offspring.count ?? 0) > 0) blockers.push("data kelahiran");
  if ((asParentInBirth.count ?? 0) > 0) blockers.push("data kelahiran sebagai induk");
  if ((asParentOfLivestock.count ?? 0) > 0) blockers.push("ternak lain sebagai induk");
  if ((reproduction.count ?? 0) > 0) blockers.push("data perkawinan");
  if ((saleReference.count ?? 0) > 0) blockers.push("data penjualan");

  if (blockers.length > 0) {
    return {
      ok: false,
      message: `Ternak ${animal.tag_code} tidak dapat dihapus karena masih terhubung dengan ${blockers.join(", ")}. Ubah status ternak menjadi Dijual, Mati, atau Dipindahkan, atau hapus data terkait terlebih dahulu.`,
    };
  }

  const { error: deathError } = await supabase
    .from("livestock_death_records")
    .delete()
    .eq("livestock_id", id);

  if (deathError) {
    return {
      ok: false,
      message: `Gagal menghapus catatan kematian terkait: ${deathError.message}`,
    };
  }

  const { error: deleteError } = await supabase
    .from("livestock")
    .delete()
    .eq("id", id);

  if (deleteError) {
    if (deleteError.code === "23503") {
      return {
        ok: false,
        message:
          "Ternak tidak dapat dihapus karena masih terhubung dengan data lain. Hapus data terkait terlebih dahulu.",
      };
    }
    return {
      ok: false,
      message: `Gagal menghapus ternak: ${deleteError.message}`,
    };
  }

  revalidatePath("/livestock");
  revalidatePath("/health");
  revalidatePath("/livestock/reproduction");
  revalidatePath("/livestock/births");
  revalidatePath("/sales");
  revalidatePath("/");

  return { ok: true };
}

/**
 * Membuat banyak ternak sekaligus dengan kode berurutan.
 *
 * Form massal hanya mengisi identitas dasar, sehingga tanggal lahir, tanggal
 * perolehan, dan cara perolehan dikirim sebagai null. Status diisi "active".
 */
export async function createLivestockBulk(
  formData: FormData,
): Promise<ActionState> {
  const parsed = bulkSchema.safeParse({
    species_id: formData.get("species_id"),
    breed_id: formData.get("breed_id"),
    sex: String(formData.get("sex") ?? ""),
    count: formData.get("count"),
    start_number: formData.get("start_number"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa kembali data ternak massal yang diisi.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const { species_id, breed_id, sex, count, start_number } = parsed.data;

  const supabase = await createClient();
  const { data: species, error: speciesError } = await supabase
    .from("livestock_species")
    .select("code")
    .eq("id", species_id)
    .maybeSingle();

  if (speciesError || !species?.code) {
    return {
      ok: false,
      message: "Jenis ternak tidak ditemukan.",
      fieldErrors: { species_id: "Jenis ternak tidak ditemukan." },
    };
  }

  const rows = Array.from({ length: count }, (_, index) => ({
    tag_code: buildCode(species.code, start_number + index),
    species_id,
    breed_id,
    sex,
    birth_date: null,
    acquisition_date: null,
    acquisition_type: null,
    status: "active" as const,
    notes: null,
  }));

  const { data: existingRows, error: existingError } = await supabase
    .from("livestock")
    .select("tag_code");

  if (existingError) {
    return {
      ok: false,
      message: `Gagal memeriksa nomor tag: ${existingError.message}`,
    };
  }

  const existingTags = new Set(
    (existingRows ?? []).map((row) => row.tag_code.toUpperCase()),
  );
  const conflict = rows.find((row) =>
    existingTags.has(row.tag_code.toUpperCase()),
  );

  if (conflict) {
    return {
      ok: false,
      message: `Nomor tag ${conflict.tag_code} sudah digunakan. Pilih nomor mulai lain.`,
      fieldErrors: {
        start_number: `Nomor ${conflict.tag_code} sudah digunakan.`,
      },
    };
  }

  const { error } = await supabase.from("livestock").insert(rows);

  if (error) return mapWriteError(error);

  revalidatePath("/livestock");
  return { ok: true };
}
