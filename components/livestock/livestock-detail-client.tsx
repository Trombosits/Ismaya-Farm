"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, Pencil, Trash } from "lucide-react";

import { GenealogyTab } from "@/components/livestock/detail/genealogy-tab";
import { HealthTab } from "@/components/livestock/detail/health-tab";
import { InformasiTab } from "@/components/livestock/detail/informasi-tab";
import { ReproductionTab } from "@/components/livestock/detail/reproduction-tab";
import { LivestockFormDialog } from "@/components/livestock/livestock-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import {
  SEX_LABEL,
  STATUS_BADGE,
  STATUS_LABEL,
  type Livestock,
  type LivestockBreed,
  type LivestockHealthRecord,
  type LivestockSpecies,
} from "@/lib/livestock";
import type { ReproductionRecordRow } from "@/lib/supabase/types";

type DetailTab = "informasi" | "kesehatan" | "reproduksi" | "silsilah";

const TABS = [
  { value: "informasi", label: "Informasi" },
  { value: "kesehatan", label: "Kesehatan" },
  { value: "reproduksi", label: "Reproduksi" },
  { value: "silsilah", label: "Silsilah" },
];

interface Props {
  animal: Livestock;
  livestock: Livestock[];
  species: LivestockSpecies[];
  breeds: LivestockBreed[];
  healthRecords: LivestockHealthRecord[];
  reproductionRecords: ReproductionRecordRow[];
}

export function LivestockDetailClient({
  animal,
  livestock,
  species,
  breeds,
  healthRecords,
  reproductionRecords,
}: Props) {
  const [tab, setTab] = useState<DetailTab>("informasi");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const speciesById = new Map(species.map((entry) => [String(entry.id), entry]));
  const breedById = new Map(breeds.map((entry) => [String(entry.id), entry]));
  const speciesName =
    speciesById.get(String(animal.species_id))?.name ?? "-";
  const breedName =
    animal.breed_id === null
      ? "-"
      : (breedById.get(String(animal.breed_id))?.name ?? "-");

  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/livestock"
        className="inline-flex w-fit items-center gap-1 text-xs text-muted transition-colors hover:text-ink"
      >
        <ChevronLeft aria-hidden className="size-3.5" />
        Data Ternak
      </Link>

      <PageHeader
        title={animal.tag_code}
        description={`${speciesName} · ${breedName} · ${SEX_LABEL[animal.sex]}`}
        badge={
          <Badge variant={STATUS_BADGE[animal.status]}>
            {STATUS_LABEL[animal.status]}
          </Badge>
        }
        actions={
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Button
              variant="secondary"
              className="flex-1 sm:flex-none"
              onClick={() => setEditOpen(true)}
            >
              <Pencil aria-hidden className="size-4" />
              Edit
            </Button>
            <Button
              variant="danger"
              className="flex-1 sm:flex-none"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash aria-hidden className="size-4" />
              Hapus
            </Button>
          </div>
        }
      />

      <Tabs
        tabs={TABS}
        value={tab}
        onValueChange={(value) => setTab(value as DetailTab)}
        aria-label="Bagian ternak"
      />

      {tab === "informasi" ? (
        <InformasiTab
          animal={animal}
          livestock={livestock}
          species={species}
          breeds={breeds}
        />
      ) : null}
      {tab === "kesehatan" ? (
        <HealthTab animal={animal} records={healthRecords} />
      ) : null}
      {tab === "reproduksi" ? (
        <ReproductionTab
          animal={animal}
          records={reproductionRecords}
          livestock={livestock}
          species={species}
          breeds={breeds}
        />
      ) : null}
      {tab === "silsilah" ? (
        <GenealogyTab animal={animal} livestock={livestock} breeds={breeds} />
      ) : null}

      {editOpen ? (
        <LivestockFormDialog
          open
          mode="edit"
          livestock={animal}
          livestockList={livestock}
          speciesList={species}
          breedList={breeds}
          onClose={() => setEditOpen(false)}
        />
      ) : null}

      {deleteOpen ? (
        <ConfirmDialog
          open
          destructive
          title="Hapus Data Ternak?"
          description={`Apakah Anda yakin ingin menghapus data ternak "${animal.tag_code}"?`}
          confirmLabel="Hapus"
          onClose={() => setDeleteOpen(false)}
          onConfirm={() => setDeleteOpen(false)}
        />
      ) : null}
    </div>
  );
}
