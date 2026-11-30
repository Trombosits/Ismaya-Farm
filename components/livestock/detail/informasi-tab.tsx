"use client";

import Link from "next/link";

import {
  DescriptionItem,
  DescriptionList,
} from "@/components/ui/description-list";
import { Section, SectionHeader } from "@/components/ui/section";
import { Badge } from "@/components/ui/badge";
import {
  formatAcquisitionType,
  formatAge,
  formatDate,
  SEX_LABEL,
  STATUS_BADGE,
  STATUS_LABEL,
  type Livestock,
  type LivestockBreed,
  type LivestockSpecies,
} from "@/lib/livestock";

function ParentReference({
  id,
  livestock,
  breeds,
}: {
  id: string | number | null;
  livestock: Livestock[];
  breeds: LivestockBreed[];
}) {
  const parent =
    id === null
      ? undefined
      : livestock.find((animal) => String(animal.id) === String(id));

  if (!parent) {
    return <span className="text-muted">Tidak tercatat</span>;
  }

  const breed =
    parent.breed_id === null
      ? "-"
      : (breeds.find((entry) => String(entry.id) === String(parent.breed_id))
          ?.name ?? "-");

  return (
    <Link
      href={`/livestock/${parent.id}`}
      className="font-medium text-brand-700 hover:underline"
    >
      {parent.tag_code} - {breed}
    </Link>
  );
}

export function InformasiTab({
  animal,
  livestock,
  species,
  breeds,
}: {
  animal: Livestock;
  livestock: Livestock[];
  species: LivestockSpecies[];
  breeds: LivestockBreed[];
}) {
  const speciesName =
    species.find((entry) => String(entry.id) === String(animal.species_id))
      ?.name ?? "-";
  const breedName =
    animal.breed_id === null
      ? "-"
      : (breeds.find(
          (entry) => String(entry.id) === String(animal.breed_id),
        )?.name ?? "-");

  return (
    <div className="flex flex-col divide-y divide-border">
      <Section className="py-5 first:pt-0">
        <SectionHeader title="Informasi Dasar" />
        <DescriptionList columns={3}>
          <DescriptionItem label="Tag Code">
            <span className="font-mono font-semibold">{animal.tag_code}</span>
          </DescriptionItem>
          <DescriptionItem label="Jenis Ternak">{speciesName}</DescriptionItem>
          <DescriptionItem label="Ras">{breedName}</DescriptionItem>
          <DescriptionItem label="Jenis Kelamin">
            {SEX_LABEL[animal.sex]}
          </DescriptionItem>
          <DescriptionItem label="Tanggal Lahir">
            {formatDate(animal.birth_date)}
          </DescriptionItem>
          <DescriptionItem label="Umur">
            {formatAge(animal.birth_date)}
          </DescriptionItem>
          <DescriptionItem label="Status">
            <Badge variant={STATUS_BADGE[animal.status]}>
              {STATUS_LABEL[animal.status]}
            </Badge>
          </DescriptionItem>
        </DescriptionList>
      </Section>

      <Section className="py-5">
        <SectionHeader title="Perolehan" />
        <DescriptionList columns={2}>
          <DescriptionItem label="Tanggal Perolehan">
            {formatDate(animal.acquisition_date)}
          </DescriptionItem>
          <DescriptionItem label="Cara Perolehan">
            {formatAcquisitionType(animal.acquisition_type)}
          </DescriptionItem>
        </DescriptionList>
      </Section>

      <Section className="py-5">
        <SectionHeader title="Asal / Induk" />
        <DescriptionList columns={2}>
          <DescriptionItem label="Induk Betina">
            <ParentReference
              id={animal.mother_id}
              livestock={livestock}
              breeds={breeds}
            />
          </DescriptionItem>
          <DescriptionItem label="Induk Jantan">
            <ParentReference
              id={animal.father_id}
              livestock={livestock}
              breeds={breeds}
            />
          </DescriptionItem>
        </DescriptionList>
      </Section>

      <Section className="py-5 last:pb-0">
        <SectionHeader title="Catatan" />
        {animal.notes ? (
          <p className="text-sm leading-relaxed text-ink">{animal.notes}</p>
        ) : (
          <p className="text-sm text-muted">Tidak ada catatan.</p>
        )}
      </Section>
    </div>
  );
}
