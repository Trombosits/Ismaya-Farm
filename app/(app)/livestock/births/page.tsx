import { createClient } from "@/lib/supabase/server";

import BirthClient, {
  type BirthPageRecord,
} from "@/components/reproduction/birth-client";

import type { BirthRecord } from "@/lib/reproduction";
import type {
  BirthLivestockOption,
  BirthReproductionOption,
} from "@/components/reproduction/birth-form-dialog";
import type {
  BirthLivestockSummary,
  BirthOffspringDetail,
} from "@/components/reproduction/birth-detail-dialog";
import { formatDate } from "@/lib/livestock";

export default async function BirthsPage() {
  const supabase = await createClient();

  const [
    { data: birthData, error: birthError },
    { data: livestockData, error: livestockError },
    { data: breedData, error: breedError },
    { data: speciesData, error: speciesError },
    { data: reproductionData, error: reproductionError },
    { data: offspringData, error: offspringError },
  ] = await Promise.all([
    supabase
      .from("birth_records")
      .select("*")
      .order("birth_date", { ascending: false }),

    supabase
      .from("livestock")
      .select("id, tag_code, sex, species_id, breed_id"),

    supabase.from("livestock_breeds").select("id, name"),

    supabase
      .from("livestock_species")
      .select("id, name, reproduction_types"),

    supabase
      .from("livestock_reproduction_records")
      .select(
        "id, female_livestock_id, male_livestock_id, mating_date, expected_birth_date, status",
      ),

    supabase
      .from("birth_offspring")
      .select("id, birth_record_id, livestock_id"),
  ]);

  if (birthError) {
    throw new Error(`Gagal memuat data kelahiran: ${birthError.message}`);
  }

  if (livestockError) {
    throw new Error(`Gagal memuat data ternak: ${livestockError.message}`);
  }

  if (breedError) {
    throw new Error(`Gagal memuat data ras: ${breedError.message}`);
  }

  if (speciesError) {
    throw new Error(`Gagal memuat data jenis ternak: ${speciesError.message}`);
  }

  if (reproductionError) {
    throw new Error(
      `Gagal memuat data perkawinan: ${reproductionError.message}`,
    );
  }

  if (offspringError) {
    throw new Error(`Gagal memuat data anak ternak: ${offspringError.message}`);
  }

  // Membuat lookup ternak berdasarkan ID.
  const livestockById = new Map(
    (livestockData ?? []).map((animal) => [animal.id, animal]),
  );

  // Membuat lookup nama ras berdasarkan ID.
  const breedNameById = new Map(
    (breedData ?? []).map((breed) => [breed.id, breed.name]),
  );

  const speciesById = new Map(
    (speciesData ?? []).map((species) => [species.id, species]),
  );

  function getBreedName(breedId: number | null): string {
    return breedId
      ? (breedNameById.get(breedId) ?? "Ras tidak diketahui")
      : "Ras tidak diketahui";
  }

  // Mengubah data ternak menjadi format ringkasan.
  function toSummary(livestockId: number | null): BirthLivestockSummary | null {
    if (livestockId === null) return null;

    const animal = livestockById.get(livestockId);

    if (!animal) return null;

    return {
      id: animal.id,
      tag_code: animal.tag_code,
      breed_name: getBreedName(animal.breed_id),
    };
  }

  // Mengelompokkan anak ternak berdasarkan catatan kelahiran.
  const offspringByBirthId = new Map<number, BirthOffspringDetail[]>();

  for (const item of offspringData ?? []) {
    const current = offspringByBirthId.get(item.birth_record_id) ?? [];

    current.push({
      id: item.id,
      livestock: toSummary(item.livestock_id),
    });

    offspringByBirthId.set(item.birth_record_id, current);
  }

  // Menyiapkan data catatan kelahiran.
  const records: BirthPageRecord[] = (birthData ?? []).map((row) => {
    const record: BirthRecord = {
      id: String(row.id),
      mother_id: String(row.mother_id),
      father_id: row.father_id === null ? null : String(row.father_id),
      reproduction_id:
        row.reproduction_id === null ? null : String(row.reproduction_id),
      birth_date: row.birth_date,
      number_of_offspring: row.number_of_offspring,
      notes: row.notes ?? "",
      created_at: row.created_at,
    };

    return {
      record,
      mother: toSummary(row.mother_id),
      father: toSummary(row.father_id),
      offspring: offspringByBirthId.get(row.id) ?? [],
    };
  });

  // Menyiapkan pilihan ternak untuk form kelahiran (hanya GIVE_BIRTH).
  const livestockOptions: BirthLivestockOption[] = (livestockData ?? [])
    .map((animal) => {
      const species = speciesById.get(animal.species_id);

      return {
        id: animal.id,
        tag_code: animal.tag_code,
        sex: animal.sex,
        breed_name: getBreedName(animal.breed_id),
        species_id: animal.species_id,
        species_name: species?.name ?? "Jenis ternak tidak diketahui",
        reproduction_type: species?.reproduction_types ?? null,
      };
    })
    .filter((animal) => animal.reproduction_type === "GIVE_BIRTH");

  // Perkawinan yang belum memiliki catatan kelahiran.
  const linkedReproductionIds = (birthData ?? [])
    .map((row) => row.reproduction_id)
    .filter((id): id is number => id !== null);

  const linkedReproductionIdSet = new Set(linkedReproductionIds);

  const reproductionOptions: BirthReproductionOption[] = (
    reproductionData ?? []
  ).flatMap((row) => {
    const female = livestockById.get(row.female_livestock_id);

    if (!female) return [];

    const species = speciesById.get(female.species_id);

    if (species?.reproduction_types !== "GIVE_BIRTH") return [];

    const male =
      row.male_livestock_id === null
        ? null
        : (livestockById.get(row.male_livestock_id) ?? null);

    const femaleBreed = getBreedName(female.breed_id);
    const maleBreed = getBreedName(male?.breed_id ?? null);
    const matingLabel = row.mating_date
      ? ` — ${formatDate(row.mating_date)}`
      : "";

    return [
      {
        id: row.id,
        female_tag: female.tag_code,
        female_breed: femaleBreed,
        male_tag: male?.tag_code ?? null,
        male_breed: male ? maleBreed : null,
        species_name: species.name,
        mating_date: row.mating_date,
        expected_birth_date: row.expected_birth_date,
        label: `${female.tag_code} × ${male?.tag_code ?? "—"}${matingLabel}`,
        keywords: [female.tag_code, male?.tag_code, species.name]
          .filter(Boolean)
          .join(" "),
      },
    ];
  });

  return (
    <BirthClient
      records={records}
      livestockOptions={livestockOptions}
      reproductionOptions={reproductionOptions}
      linkedReproductionIds={Array.from(linkedReproductionIdSet)}
    />
  );
}
