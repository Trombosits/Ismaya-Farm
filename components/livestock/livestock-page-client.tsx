"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { BatchFormDialog } from "@/components/livestock/batch-form-dialog";
import { BatchList } from "@/components/livestock/batch-list";
import { BulkAddDialog } from "@/components/livestock/bulk-add-dialog";
import { IndividualList } from "@/components/livestock/individual-list";
import { LivestockFormDialog } from "@/components/livestock/livestock-form-dialog";
import { Button } from "@/components/ui/button";
import { ExportButton } from "@/components/ui/export-button";
import { type CsvColumn } from "@/lib/export/csv";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import {
  formatAcquisitionType,
  SEX_LABEL,
  STATUS_LABEL,
  type Livestock,
  type LivestockBreed,
  type LivestockSpecies,
} from "@/lib/livestock";
import type { LivestockBatch } from "@/lib/livestock-batches";

type DataTab = "individu" | "batch";

const TABS = [
  { value: "individu", label: "Individu" },
  { value: "batch", label: "Batch" },
];

interface LivestockPageClientProps {
  livestockList: Livestock[];
  speciesList: LivestockSpecies[];
  breedList: LivestockBreed[];
  batchList: LivestockBatch[];
}

export function LivestockPageClient({
  livestockList,
  speciesList,
  breedList,
  batchList,
}: LivestockPageClientProps) {
  const [tab, setTab] = useState<DataTab>("individu");

  const [addOpen, setAddOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [editing, setEditing] = useState<Livestock | null>(null);
  const [deleting, setDeleting] = useState<Livestock | null>(null);

  const [batchAddOpen, setBatchAddOpen] = useState(false);
  const [batchEditing, setBatchEditing] = useState<LivestockBatch | null>(
    null,
  );
  const [batchDeleting, setBatchDeleting] = useState<LivestockBatch | null>(
    null,
  );

  const speciesNameById = new Map(
    speciesList.map((entry) => [String(entry.id), entry.name]),
  );
  const breedNameById = new Map(
    breedList.map((entry) => [String(entry.id), entry.name]),
  );
  const animalById = new Map(
    livestockList.map((animal) => [String(animal.id), animal]),
  );

  const individualColumns: CsvColumn<(typeof livestockList)[number]>[] = [
    { header: "Tag Code", value: (animal) => animal.tag_code },
    {
      header: "Jenis Ternak",
      value: (animal) => speciesNameById.get(String(animal.species_id)) ?? "",
    },
    {
      header: "Ras",
      value: (animal) =>
        animal.breed_id === null
          ? ""
          : (breedNameById.get(String(animal.breed_id)) ?? ""),
    },
    { header: "Jenis Kelamin", value: (animal) => SEX_LABEL[animal.sex] },
    { header: "Tanggal Lahir", value: (animal) => animal.birth_date ?? "" },
    {
      header: "Tanggal Perolehan",
      value: (animal) => animal.acquisition_date ?? "",
    },
    {
      header: "Cara Perolehan",
      value: (animal) => formatAcquisitionType(animal.acquisition_type),
    },
    { header: "Status", value: (animal) => STATUS_LABEL[animal.status] },
    {
      header: "Induk Betina",
      value: (animal) =>
        animal.mother_id === null
          ? ""
          : (animalById.get(String(animal.mother_id))?.tag_code ?? ""),
    },
    {
      header: "Induk Jantan",
      value: (animal) =>
        animal.father_id === null
          ? ""
          : (animalById.get(String(animal.father_id))?.tag_code ?? ""),
    },
    { header: "Catatan", value: (animal) => animal.notes ?? "" },
  ];

  const batchColumns: CsvColumn<(typeof batchList)[number]>[] = [
    { header: "Kode Batch", value: (batch) => batch.batch_code },
    {
      header: "Jenis Ternak",
      value: (batch) => speciesNameById.get(String(batch.species_id)) ?? "",
    },
    {
      header: "Ras",
      value: (batch) =>
        batch.breed_id === null
          ? ""
          : (breedNameById.get(String(batch.breed_id)) ?? ""),
    },
    { header: "Jumlah", value: (batch) => batch.quantity },
    { header: "Tanggal Perolehan", value: (batch) => batch.acquisition_date },
    {
      header: "Cara Perolehan",
      value: (batch) => formatAcquisitionType(batch.acquisition_type),
    },
    { header: "Status", value: (batch) => STATUS_LABEL[batch.status] },
    { header: "Catatan", value: (batch) => batch.notes ?? "" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Data Ternak"
        description="Registri pusat ternak, terpisah antara ternak individual dan ternak batch."
        actions={
          tab === "individu" ? (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <ExportButton
                filename="data-ternak.csv"
                columns={individualColumns}
                rows={livestockList}
                className="w-full sm:w-auto"
              />
              <Button
                variant="secondary"
                className="w-full sm:w-auto"
                onClick={() => setBulkOpen(true)}
              >
                <Plus aria-hidden className="size-4" />
                Tambah Massal
              </Button>
              <Button
                className="w-full sm:w-auto"
                onClick={() => setAddOpen(true)}
              >
                <Plus aria-hidden className="size-4" />
                Tambah Ternak
              </Button>
            </div>
          ) : (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <ExportButton
                filename="batch-ternak.csv"
                columns={batchColumns}
                rows={batchList}
                className="w-full sm:w-auto"
              />
              <Button
                className="w-full sm:w-auto"
                onClick={() => setBatchAddOpen(true)}
              >
                <Plus aria-hidden className="size-4" />
                Tambah Batch
              </Button>
            </div>
          )
        }
      />

      <Tabs
        tabs={TABS}
        value={tab}
        onValueChange={(value) => setTab(value as DataTab)}
        aria-label="Jenis data ternak"
      />

      {tab === "individu" ? (
        <IndividualList
          livestockList={livestockList}
          speciesList={speciesList}
          breedList={breedList}
          onCreate={() => setAddOpen(true)}
          onEdit={(animal) => setEditing(animal)}
          onDelete={(animal) => setDeleting(animal)}
        />
      ) : (
        <BatchList
          batches={batchList}
          speciesList={speciesList}
          breedList={breedList}
          onCreate={() => setBatchAddOpen(true)}
          onEdit={(batch) => setBatchEditing(batch)}
          onDelete={(batch) => setBatchDeleting(batch)}
        />
      )}

      {addOpen ? (
        <LivestockFormDialog
          open
          mode="create"
          livestockList={livestockList}
          speciesList={speciesList}
          breedList={breedList}
          onClose={() => setAddOpen(false)}
        />
      ) : null}

      {bulkOpen ? (
        <BulkAddDialog
          open
          speciesList={speciesList}
          breedList={breedList}
          livestockList={livestockList}
          onClose={() => setBulkOpen(false)}
        />
      ) : null}

      {editing ? (
        <LivestockFormDialog
          open
          mode="edit"
          livestock={editing}
          livestockList={livestockList}
          speciesList={speciesList}
          breedList={breedList}
          onClose={() => setEditing(null)}
        />
      ) : null}

      {deleting ? (
        <ConfirmDialog
          open
          destructive
          title="Hapus Data Ternak?"
          description={`Apakah Anda yakin ingin menghapus data ternak "${deleting.tag_code}"?`}
          confirmLabel="Hapus"
          onClose={() => setDeleting(null)}
          onConfirm={() => setDeleting(null)}
        />
      ) : null}

      {batchAddOpen ? (
        <BatchFormDialog
          open
          mode="create"
          speciesList={speciesList}
          breedList={breedList}
          onClose={() => setBatchAddOpen(false)}
        />
      ) : null}

      {batchEditing ? (
        <BatchFormDialog
          open
          mode="edit"
          batch={batchEditing}
          speciesList={speciesList}
          breedList={breedList}
          onClose={() => setBatchEditing(null)}
        />
      ) : null}

      {batchDeleting ? (
        <ConfirmDialog
          open
          destructive
          title="Hapus Batch Ternak?"
          description={`Apakah Anda yakin ingin menghapus batch "${batchDeleting.batch_code}"?`}
          confirmLabel="Hapus"
          onClose={() => setBatchDeleting(null)}
          onConfirm={() => setBatchDeleting(null)}
        />
      ) : null}
    </div>
  );
}
