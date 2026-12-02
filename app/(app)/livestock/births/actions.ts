"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type ActionResult = {
  success: boolean;
  message: string;
};

type SupabaseClientType = Awaited<ReturnType<typeof createClient>>;

interface BirthInput {
  reproductionId: number | null;
  motherId: number | null;
  fatherId: number | null;
  birthDate: string;
  offspringCount: number;
  notes: string | null;
}

interface ResolvedParents {
  motherId: number;
  fatherId: number | null;
  reproductionId: number | null;
}

function getFormString(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

function formatTagCode(prefix: string, number: number) {
  return `${prefix.toUpperCase()}-${String(number).padStart(3, "0")}`;
}

/**
 * Mengambil nomor terkecil yang belum digunakan.
 * Contoh: KMB-001, KMB-002, KMB-004 -> nomor berikutnya KMB-003.
 */
function nextTagNumber(prefix: string, existingTags: string[]) {
  const normalizedPrefix = prefix.toUpperCase();
  const usedNumbers = new Set<number>();

  for (const tag of existingTags) {
    const match = tag.match(new RegExp(`^${normalizedPrefix}-(\\d+)$`, "i"));

    if (match) {
      usedNumbers.add(Number(match[1]));
    }
  }

  let number = 1;

  while (usedNumbers.has(number)) {
    number++;
  }

  return number;
}

function parseBirthForm(formData: FormData): BirthInput {
  const reproductionValue = getFormString(formData, "reproduction_id");
  const reproductionId = reproductionValue ? Number(reproductionValue) : null;
  const motherValue = getFormString(formData, "mother_id");
  const motherId = motherValue ? Number(motherValue) : null;
  const fatherValue = getFormString(formData, "father_id");
  const fatherId = fatherValue ? Number(fatherValue) : null;
  const birthDate = getFormString(formData, "birth_date");
  const offspringCount = Number(getFormString(formData, "number_of_offspring"));
  const notes = getFormString(formData, "notes");

  if (
    reproductionId !== null &&
    (!Number.isInteger(reproductionId) || reproductionId <= 0)
  ) {
    throw new Error("Data perkawinan tidak valid.");
  }

  if (motherId !== null && (!Number.isInteger(motherId) || motherId <= 0)) {
    throw new Error("Data induk tidak valid.");
  }

  if (fatherId !== null && (!Number.isInteger(fatherId) || fatherId <= 0)) {
    throw new Error("Data pejantan tidak valid.");
  }

  if (!birthDate) {
    throw new Error("Tanggal kelahiran wajib diisi.");
  }

  if (!Number.isInteger(offspringCount) || offspringCount < 1) {
    throw new Error("Jumlah anak minimal 1.");
  }

  return {
    reproductionId,
    motherId,
    fatherId,
    birthDate,
    offspringCount,
    notes: notes || null,
  };
}

/**
 * Memastikan induk betina/jantan valid dan berasal dari species GIVE_BIRTH.
 */
async function validateParents(
  supabase: SupabaseClientType,
  motherId: number,
  fatherId: number | null,
) {
  const { data: mother, error: motherError } = await supabase
    .from("livestock")
    .select("id, sex, species_id, breed_id")
    .eq("id", motherId)
    .single();

  if (motherError || !mother) {
    throw new Error("Data induk tidak ditemukan.");
  }

  if (mother.sex.toLowerCase() !== "female") {
    throw new Error("Ternak yang dipilih sebagai induk harus betina.");
  }

  const { data: species, error: speciesError } = await supabase
    .from("livestock_species")
    .select("code, reproduction_types")
    .eq("id", mother.species_id)
    .single();

  if (
    speciesError ||
    !species?.code ||
    species.reproduction_types !== "GIVE_BIRTH"
  ) {
    throw new Error(
      "Kelahiran hanya untuk jenis ternak dengan cara reproduksi melahirkan.",
    );
  }

  if (fatherId !== null) {
    if (fatherId === motherId) {
      throw new Error("Induk betina dan jantan tidak boleh sama.");
    }

    const { data: father, error: fatherError } = await supabase
      .from("livestock")
      .select("id, sex, species_id")
      .eq("id", fatherId)
      .single();

    if (fatherError || !father) {
      throw new Error("Data pejantan tidak ditemukan.");
    }

    if (father.sex.toLowerCase() !== "male") {
      throw new Error("Ternak yang dipilih sebagai pejantan harus jantan.");
    }

    if (father.species_id !== mother.species_id) {
      throw new Error("Spesies pejantan harus sama dengan spesies induk.");
    }
  }

  return { mother, speciesCode: species.code };
}

/**
 * Menentukan induk berdasarkan sumber data kelahiran.
 */
async function resolveParents(
  supabase: SupabaseClientType,
  input: BirthInput,
): Promise<ResolvedParents> {
  if (input.reproductionId !== null) {
    const { data: reproduction, error: reproductionError } = await supabase
      .from("livestock_reproduction_records")
      .select("id, female_livestock_id, male_livestock_id")
      .eq("id", input.reproductionId)
      .single();

    if (reproductionError || !reproduction) {
      throw new Error("Data perkawinan tidak ditemukan.");
    }

    const { data: existingBirth, error: existingBirthError } = await supabase
      .from("birth_records")
      .select("id")
      .eq("reproduction_id", input.reproductionId)
      .maybeSingle();

    if (existingBirthError) {
      throw new Error(existingBirthError.message);
    }

    if (existingBirth) {
      throw new Error(
        "Data perkawinan ini sudah memiliki catatan kelahiran.",
      );
    }

    return {
      motherId: reproduction.female_livestock_id,
      fatherId: reproduction.male_livestock_id,
      reproductionId: input.reproductionId,
    };
  }

  if (input.motherId === null) {
    throw new Error("Induk wajib dipilih.");
  }

  return {
    motherId: input.motherId,
    fatherId: input.fatherId,
    reproductionId: null,
  };
}

async function syncReproductionBirth(
  supabase: SupabaseClientType,
  reproductionId: number,
  birthDate: string,
) {
  const { error } = await supabase
    .from("livestock_reproduction_records")
    .update({
      actual_birth_date: birthDate,
      status: "born",
    })
    .eq("id", reproductionId);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Membuat catatan kelahiran sekaligus membuat data anak di livestock.
 */
export async function createBirthRecord(
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await createClient();

  let birthRecordId: number | null = null;
  let createdLivestockIds: number[] = [];

  try {
    const input = parseBirthForm(formData);
    const parents = await resolveParents(supabase, input);
    const { mother, speciesCode } = await validateParents(
      supabase,
      parents.motherId,
      parents.fatherId,
    );

    const prefix = speciesCode.trim().toUpperCase();

    // 1. Buat catatan kelahiran.
    const { data: birthRecord, error: birthError } = await supabase
      .from("birth_records")
      .insert({
        mother_id: parents.motherId,
        father_id: parents.fatherId,
        reproduction_id: parents.reproductionId,
        birth_date: input.birthDate,
        number_of_offspring: input.offspringCount,
        notes: input.notes,
      })
      .select("id")
      .single();

    if (birthError || !birthRecord) {
      throw new Error(
        birthError?.message ?? "Gagal membuat catatan kelahiran.",
      );
    }

    birthRecordId = birthRecord.id;

    // 2. Ambil kode ternak yang sudah digunakan.
    const { data: existingLivestock, error: tagsError } = await supabase
      .from("livestock")
      .select("tag_code");

    if (tagsError) {
      throw new Error(tagsError.message);
    }

    const existingTags = (existingLivestock ?? []).map((item) => item.tag_code);

    // 3. Buat satu data livestock untuk setiap anak.
    const livestockToInsert = Array.from(
      { length: input.offspringCount },
      () => {
        const tagNumber = nextTagNumber(prefix, existingTags);
        const tagCode = formatTagCode(prefix, tagNumber);

        existingTags.push(tagCode);

        return {
          tag_code: tagCode,
          species_id: mother.species_id,
          breed_id: mother.breed_id,
          sex: "unknown",
          birth_date: input.birthDate,
          mother_id: parents.motherId,
          father_id: parents.fatherId,
          status: "born",
        };
      },
    );

    const { data: children, error: childrenError } = await supabase
      .from("livestock")
      .insert(livestockToInsert)
      .select("id");

    if (childrenError || !children) {
      throw new Error(
        childrenError?.message ?? "Gagal membuat data anak ternak.",
      );
    }

    createdLivestockIds = children.map((child) => child.id);

    // 4. Hubungkan setiap anak dengan catatan kelahiran.
    const offspringRelations = createdLivestockIds.map((livestockId) => ({
      birth_record_id: birthRecordId!,
      livestock_id: livestockId,
    }));

    const { error: offspringError } = await supabase
      .from("birth_offspring")
      .insert(offspringRelations);

    if (offspringError) {
      throw new Error(offspringError.message);
    }

    // 5. Sinkronkan tanggal lahir aktual ke data perkawinan.
    if (parents.reproductionId !== null) {
      await syncReproductionBirth(
        supabase,
        parents.reproductionId,
        input.birthDate,
      );
    }

    revalidatePath("/livestock/births");
    revalidatePath("/livestock");
    revalidatePath("/livestock/reproduction");

    return {
      success: true,
      message: `${input.offspringCount} anak ternak berhasil dibuat dan dicatat.`,
    };
  } catch (error) {
    // Kompensasi: bersihkan data yang sempat dibuat jika proses gagal.
    if (createdLivestockIds.length > 0) {
      await supabase
        .from("birth_offspring")
        .delete()
        .in("livestock_id", createdLivestockIds);

      await supabase.from("livestock").delete().in("id", createdLivestockIds);
    }

    if (birthRecordId !== null) {
      await supabase.from("birth_records").delete().eq("id", birthRecordId);
    }

    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat menyimpan kelahiran.",
    };
  }
}

/**
 * Mengubah informasi catatan kelahiran.
 * Data anak yang sudah dibuat tidak dihapus atau dibuat ulang.
 */
export async function updateBirthRecord(
  id: number,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await createClient();

  try {
    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("ID catatan kelahiran tidak valid.");
    }

    const input = parseBirthForm(formData);

    const { data: existingBirth, error: existingBirthError } = await supabase
      .from("birth_records")
      .select("reproduction_id")
      .eq("id", id)
      .single();

    if (existingBirthError || !existingBirth) {
      throw new Error("Data kelahiran tidak ditemukan.");
    }

    let motherId: number;
    let fatherId: number | null;
    const reproductionId = existingBirth.reproduction_id;

    if (reproductionId !== null) {
      const { data: reproduction, error: reproductionError } = await supabase
        .from("livestock_reproduction_records")
        .select("female_livestock_id, male_livestock_id")
        .eq("id", reproductionId)
        .single();

      if (reproductionError || !reproduction) {
        throw new Error("Data perkawinan tidak ditemukan.");
      }

      motherId = reproduction.female_livestock_id;
      fatherId = reproduction.male_livestock_id;
    } else {
      if (input.motherId === null) {
        throw new Error("Induk wajib dipilih.");
      }

      motherId = input.motherId;
      fatherId = input.fatherId;
    }

    await validateParents(supabase, motherId, fatherId);

    // Jumlah anak tidak boleh diubah jika tidak sesuai jumlah relasi anak.
    const { count, error: countError } = await supabase
      .from("birth_offspring")
      .select("id", { count: "exact", head: true })
      .eq("birth_record_id", id);

    if (countError) {
      throw new Error(countError.message);
    }

    if ((count ?? 0) !== input.offspringCount) {
      throw new Error(
        `Jumlah anak yang tercatat di sistem adalah ${count ?? 0}. Jumlah anak pada formulir tidak boleh diubah melalui edit catatan kelahiran.`,
      );
    }

    const { error } = await supabase
      .from("birth_records")
      .update({
        mother_id: motherId,
        father_id: fatherId,
        reproduction_id: reproductionId,
        birth_date: input.birthDate,
        number_of_offspring: input.offspringCount,
        notes: input.notes,
      })
      .eq("id", id);

    if (error) {
      throw new Error(error.message);
    }

    if (reproductionId !== null) {
      await syncReproductionBirth(supabase, reproductionId, input.birthDate);
    }

    revalidatePath("/livestock/births");
    revalidatePath("/livestock");
    revalidatePath("/livestock/reproduction");

    return {
      success: true,
      message: "Catatan kelahiran berhasil diperbarui.",
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal memperbarui catatan kelahiran.",
    };
  }
}

/**
 * Menghapus catatan kelahiran dan relasinya.
 * Data anak di livestock tetap dipertahankan.
 */
export async function deleteBirthRecord(id: number): Promise<ActionResult> {
  const supabase = await createClient();

  try {
    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("ID catatan kelahiran tidak valid.");
    }

    const { data: existingBirth, error: existingBirthError } = await supabase
      .from("birth_records")
      .select("reproduction_id")
      .eq("id", id)
      .single();

    if (existingBirthError || !existingBirth) {
      throw new Error("Data kelahiran tidak ditemukan.");
    }

    const { error: relationError } = await supabase
      .from("birth_offspring")
      .delete()
      .eq("birth_record_id", id);

    if (relationError) {
      throw new Error(relationError.message);
    }

    const { error } = await supabase
      .from("birth_records")
      .delete()
      .eq("id", id);

    if (error) {
      throw new Error(error.message);
    }

    if (existingBirth.reproduction_id !== null) {
      const { data: reproduction, error: reproductionError } = await supabase
        .from("livestock_reproduction_records")
        .select("pregnancy_date")
        .eq("id", existingBirth.reproduction_id)
        .maybeSingle();

      if (reproductionError) {
        throw new Error(reproductionError.message);
      }

      const { error: syncError } = await supabase
        .from("livestock_reproduction_records")
        .update({
          actual_birth_date: null,
          status: reproduction?.pregnancy_date ? "pregnant" : "ongoing",
        })
        .eq("id", existingBirth.reproduction_id);

      if (syncError) {
        throw new Error(syncError.message);
      }
    }

    revalidatePath("/livestock/births");
    revalidatePath("/livestock");
    revalidatePath("/livestock/reproduction");

    return {
      success: true,
      message:
        "Catatan kelahiran berhasil dihapus. Data anak ternak tetap tersimpan.",
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal menghapus catatan kelahiran.",
    };
  }
}
