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
 * Mengumpulkan alasan mengapa anak ternak tidak boleh dihapus.
 */
async function findOffspringBlockers(
  supabase: SupabaseClientType,
  ids: number[],
): Promise<Map<number, string[]> & { tagById: Map<number, string> }> {
  const reasons = new Map<number, string[]>() as Map<number, string[]> & {
    tagById: Map<number, string>;
  };
  const tagById = new Map<number, string>();
  reasons.tagById = tagById;

  if (ids.length === 0) return reasons;

  const parentConditions = ids
    .flatMap((id) => [
      `mother_id.eq.${id}`,
      `father_id.eq.${id}`,
    ])
    .join(",");

  const [
    tags,
    health,
    deaths,
    reproduction,
    sales,
    childParents,
    birthParents,
  ] = await Promise.all([
    supabase.from("livestock").select("id, tag_code").in("id", ids),
    supabase
      .from("livestock_health_records")
      .select("livestock_id")
      .in("livestock_id", ids),
    supabase
      .from("livestock_death_records")
      .select("livestock_id")
      .in("livestock_id", ids),
    supabase
      .from("livestock_reproduction_records")
      .select("female_livestock_id, male_livestock_id")
      .or(
        ids
          .flatMap((id) => [
            `female_livestock_id.eq.${id}`,
            `male_livestock_id.eq.${id}`,
          ])
          .join(","),
      ),
    supabase
      .from("sale_item_livestock")
      .select("livestock_id")
      .in("livestock_id", ids),
    supabase
      .from("livestock")
      .select("id, mother_id, father_id")
      .or(parentConditions),
    supabase
      .from("birth_records")
      .select("id, mother_id, father_id")
      .or(parentConditions),
  ]);

  const error = [
    tags.error,
    health.error,
    deaths.error,
    reproduction.error,
    sales.error,
    childParents.error,
    birthParents.error,
  ].find(Boolean);

  if (error) {
    throw new Error(error.message);
  }

  for (const row of tags.data ?? []) {
    tagById.set(row.id, row.tag_code);
  }

  const add = (id: number | null, reason: string) => {
    if (id === null) return;
    const current = reasons.get(id) ?? [];
    if (!current.includes(reason)) current.push(reason);
    reasons.set(id, current);
  };

  for (const row of health.data ?? []) add(row.livestock_id, "riwayat kesehatan");
  for (const row of deaths.data ?? []) add(row.livestock_id, "catatan kematian");
  for (const row of reproduction.data ?? []) {
    add(row.female_livestock_id, "data perkawinan");
    add(row.male_livestock_id, "data perkawinan");
  }
  for (const row of sales.data ?? []) add(row.livestock_id, "data penjualan");
  for (const row of childParents.data ?? []) {
    add(row.mother_id, "menjadi induk ternak lain");
    add(row.father_id, "menjadi induk ternak lain");
  }
  for (const row of birthParents.data ?? []) {
    add(row.mother_id, "menjadi induk pada catatan kelahiran");
    add(row.father_id, "menjadi induk pada catatan kelahiran");
  }

  return reasons;
}

function blockerMessage(reasons: Map<number, string[]> & { tagById: Map<number, string> }) {
  const [id] = [...reasons.keys()];
  if (id === undefined) return null;
  const tag = reasons.tagById.get(id) ?? `ID ${id}`;
  return `Anak ${tag} tidak dapat dihapus karena sudah memiliki ${reasons
    .get(id)
    ?.join(", ")}. Hapus data tersebut terlebih dahulu.`;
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

    // 2. Buat data livestock anak. Ulangi bila tag bentrok karena request paralel.
    let children: { id: number }[] | null = null;
    let childrenError: { code?: string; message: string } | null = null;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const { data: existingLivestock, error: tagsError } = await supabase
        .from("livestock")
        .select("tag_code");

      if (tagsError) {
        throw new Error(tagsError.message);
      }

      const existingTags = (existingLivestock ?? []).map(
        (item) => item.tag_code,
      );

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

      const result = await supabase
        .from("livestock")
        .insert(livestockToInsert)
        .select("id");

      children = result.data;
      childrenError = result.error;

      if (!childrenError) break;
      if (childrenError.code !== "23505") break;
    }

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
 * Mengubah informasi catatan kelahiran dan menyinkronkan data anak.
 *
 * - Menambah jumlah anak akan membuat data ternak baru.
 * - Mengurangi jumlah anak akan menghapus anak terbaru yang belum memiliki
 *   data turunan.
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

    const { mother, speciesCode } = await validateParents(
      supabase,
      motherId,
      fatherId,
    );

    const { data: offspringRows, error: offspringError } = await supabase
      .from("birth_offspring")
      .select("id, livestock_id")
      .eq("birth_record_id", id)
      .order("id", { ascending: true });

    if (offspringError) {
      throw new Error(offspringError.message);
    }

    const currentRows = offspringRows ?? [];
    const currentCount = currentRows.length;
    const targetCount = input.offspringCount;

    if (targetCount < currentCount) {
      const removeCount = currentCount - targetCount;
      const toRemove = currentRows.slice(currentCount - removeCount);
      const blockers = await findOffspringBlockers(
        supabase,
        toRemove.map((row) => row.livestock_id),
      );
      const message = blockerMessage(blockers);
      if (message) throw new Error(message);

      const { error: relationDeleteError } = await supabase
        .from("birth_offspring")
        .delete()
        .in(
          "id",
          toRemove.map((row) => row.id),
        );

      if (relationDeleteError) throw new Error(relationDeleteError.message);

      const { error: childDeleteError } = await supabase
        .from("livestock")
        .delete()
        .in(
          "id",
          toRemove.map((row) => row.livestock_id),
        );

      if (childDeleteError) throw new Error(childDeleteError.message);
    }

    if (targetCount > currentCount) {
      const addCount = targetCount - currentCount;
      const prefix = speciesCode.trim().toUpperCase();

      const { data: existingLivestock, error: tagsError } = await supabase
        .from("livestock")
        .select("tag_code");

      if (tagsError) throw new Error(tagsError.message);

      const existingTags = (existingLivestock ?? []).map((row) => row.tag_code);
      const childrenToInsert = Array.from({ length: addCount }, () => {
        const tagCode = formatTagCode(
          prefix,
          nextTagNumber(prefix, existingTags),
        );
        existingTags.push(tagCode);
        return {
          tag_code: tagCode,
          species_id: mother.species_id,
          breed_id: mother.breed_id,
          sex: "unknown",
          birth_date: input.birthDate,
          mother_id: motherId,
          father_id: fatherId,
          status: "born",
        };
      });

      const { data: createdChildren, error: childInsertError } = await supabase
        .from("livestock")
        .insert(childrenToInsert)
        .select("id");

      if (childInsertError || !createdChildren) {
        throw new Error(
          childInsertError?.message ?? "Gagal membuat data anak ternak.",
        );
      }

      const { error: relationInsertError } = await supabase
        .from("birth_offspring")
        .insert(
          createdChildren.map((child) => ({
            birth_record_id: id,
            livestock_id: child.id,
          })),
        );

      if (relationInsertError) {
        await supabase
          .from("livestock")
          .delete()
          .in(
            "id",
            createdChildren.map((child) => child.id),
          );
        throw new Error(relationInsertError.message);
      }
    }

    const { data: finalRows, error: finalRowsError } = await supabase
      .from("birth_offspring")
      .select("livestock_id")
      .eq("birth_record_id", id);

    if (finalRowsError) throw new Error(finalRowsError.message);

    const finalIds = (finalRows ?? []).map((row) => row.livestock_id);

    if (finalIds.length > 0) {
      const { error: syncChildrenError } = await supabase
        .from("livestock")
        .update({
          birth_date: input.birthDate,
          mother_id: motherId,
          father_id: fatherId,
          updated_at: new Date().toISOString(),
        })
        .in("id", finalIds);

      if (syncChildrenError) throw new Error(syncChildrenError.message);
    }

    const { error } = await supabase
      .from("birth_records")
      .update({
        mother_id: motherId,
        father_id: fatherId,
        reproduction_id: reproductionId,
        birth_date: input.birthDate,
        number_of_offspring: finalIds.length,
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
      message: "Catatan kelahiran dan data anak berhasil diperbarui.",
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
 * Menghapus catatan kelahiran beserta anak-anaknya.
 * Anak hanya dihapus jika belum memiliki data turunan.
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

    const { data: offspringRows, error: offspringError } = await supabase
      .from("birth_offspring")
      .select("id, livestock_id")
      .eq("birth_record_id", id);

    if (offspringError) throw new Error(offspringError.message);

    const rows = offspringRows ?? [];
    const blockers = await findOffspringBlockers(
      supabase,
      rows.map((row) => row.livestock_id),
    );
    const message = blockerMessage(blockers);
    if (message) throw new Error(message);

    const { error: relationError } = await supabase
      .from("birth_offspring")
      .delete()
      .eq("birth_record_id", id);

    if (relationError) {
      throw new Error(relationError.message);
    }

    if (rows.length > 0) {
      const { error: childError } = await supabase
        .from("livestock")
        .delete()
        .in(
          "id",
          rows.map((row) => row.livestock_id),
        );

      if (childError) throw new Error(childError.message);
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
      message: `Catatan kelahiran berhasil dihapus${
        rows.length > 0 ? ` beserta ${rows.length} data anak` : ""
      }.`,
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
