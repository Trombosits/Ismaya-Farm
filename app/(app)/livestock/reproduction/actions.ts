"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type ActionResult = {
  success: boolean;
  message: string;
};

function parseReproductionForm(formData: FormData) {
  const femaleId = Number(formData.get("female_livestock_id"));
  const maleValue = String(formData.get("male_livestock_id") ?? "").trim();

  const maleId = maleValue ? Number(maleValue) : null;

  const matingDate = String(formData.get("mating_date") ?? "").trim() || null;

  const pregnancyDate =
    String(formData.get("pregnancy_date") ?? "").trim() || null;

  const expectedBirthDate =
    String(formData.get("expected_birth_date") ?? "").trim() || null;

  const status = String(formData.get("status") ?? "").trim() || "ongoing";

  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!Number.isInteger(femaleId) || femaleId <= 0) {
    throw new Error("Ternak betina wajib dipilih.");
  }

  if (maleId !== null && (!Number.isInteger(maleId) || maleId <= 0)) {
    throw new Error("Data pejantan tidak valid.");
  }

  return {
    female_livestock_id: femaleId,
    male_livestock_id: maleId,
    mating_date: matingDate,
    pregnancy_date: pregnancyDate,
    expected_birth_date: expectedBirthDate,
    status,
    notes,
  };
}

async function validateReproductionLivestock(
  femaleId: number,
  maleId: number | null,
) {
  const supabase = await createClient();

  const { data: female, error: femaleError } = await supabase
    .from("livestock")
    .select("id, sex, species_id")
    .eq("id", femaleId)
    .single();

  if (femaleError || !female || female.sex.toLowerCase() !== "female") {
    throw new Error("Ternak betina yang dipilih tidak valid.");
  }

  const { data: species, error: speciesError } = await supabase
    .from("livestock_species")
    .select("id, reproduction_types")
    .eq("id", female.species_id)
    .single();

  if (
    speciesError ||
    !species ||
    species.reproduction_types !== "GIVE_BIRTH"
  ) {
    throw new Error(
      "Perkawinan hanya untuk jenis ternak dengan cara reproduksi melahirkan.",
    );
  }

  if (maleId !== null) {
    if (maleId === femaleId) {
      throw new Error("Ternak betina dan jantan tidak boleh sama.");
    }

    const { data: male, error: maleError } = await supabase
      .from("livestock")
      .select("id, sex, species_id")
      .eq("id", maleId)
      .single();

    if (maleError || !male || male.sex.toLowerCase() !== "male") {
      throw new Error("Ternak jantan yang dipilih tidak valid.");
    }

    if (male.species_id !== female.species_id) {
      throw new Error("Jenis ternak betina dan jantan harus sama.");
    }
  }
}

export async function createReproductionRecord(
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await createClient();

  try {
    const input = parseReproductionForm(formData);

    await validateReproductionLivestock(
      input.female_livestock_id,
      input.male_livestock_id,
    );

    const { error } = await supabase
      .from("livestock_reproduction_records")
      .insert(input);

    if (error) {
      throw new Error(error.message);
    }

    revalidatePath("/livestock/reproduction");

    return {
      success: true,
      message: "Data reproduksi berhasil ditambahkan.",
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal menambahkan data reproduksi.",
    };
  }
}

export async function updateReproductionRecord(
  id: number,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await createClient();

  try {
    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("ID data reproduksi tidak valid.");
    }

    const input = parseReproductionForm(formData);

    await validateReproductionLivestock(
      input.female_livestock_id,
      input.male_livestock_id,
    );

    const { data: linkedBirth, error: linkedBirthError } = await supabase
      .from("birth_records")
      .select("id")
      .eq("reproduction_id", id)
      .maybeSingle();

    if (linkedBirthError) {
      throw new Error(linkedBirthError.message);
    }

    if (linkedBirth) {
      const { data: current, error: currentError } = await supabase
        .from("livestock_reproduction_records")
        .select("female_livestock_id, male_livestock_id")
        .eq("id", id)
        .single();

      if (currentError || !current) {
        throw new Error("Data perkawinan tidak ditemukan.");
      }

      if (
        current.female_livestock_id !== input.female_livestock_id ||
        current.male_livestock_id !== input.male_livestock_id
      ) {
        throw new Error(
          "Data perkawinan sudah memiliki kelahiran. Induk betina dan jantan tidak dapat diubah.",
        );
      }
    }

    const { error } = await supabase
      .from("livestock_reproduction_records")
      .update(input)
      .eq("id", id);

    if (error) {
      throw new Error(error.message);
    }

    revalidatePath("/livestock/reproduction");

    return {
      success: true,
      message: "Data reproduksi berhasil diperbarui.",
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal memperbarui data reproduksi.",
    };
  }
}

export async function deleteReproductionRecord(
  id: number,
): Promise<ActionResult> {
  const supabase = await createClient();

  try {
    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("ID data reproduksi tidak valid.");
    }

    const { data: linkedBirth, error: linkedBirthError } = await supabase
      .from("birth_records")
      .select("id")
      .eq("reproduction_id", id)
      .maybeSingle();

    if (linkedBirthError) {
      throw new Error(linkedBirthError.message);
    }

    if (linkedBirth) {
      throw new Error(
        "Data perkawinan sudah memiliki kelahiran. Hapus data kelahiran terlebih dahulu.",
      );
    }

    const { error } = await supabase
      .from("livestock_reproduction_records")
      .delete()
      .eq("id", id);

    if (error) {
      throw new Error(error.message);
    }

    revalidatePath("/livestock/reproduction");

    return {
      success: true,
      message: "Data reproduksi berhasil dihapus.",
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal menghapus data reproduksi.",
    };
  }
}
