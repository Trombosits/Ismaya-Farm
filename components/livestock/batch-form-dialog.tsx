"use client";

import { useSubmitLock } from "@/lib/use-submit-lock";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormSection } from "@/components/ui/form-section";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  createLivestockBatch,
  updateLivestockBatch,
} from "@/lib/actions/livestock-batches";
import type { ActionState } from "@/lib/actions/types";
import {
  BATCH_CODE_PREFIX,
  isBatchSpecies,
  type LivestockBatch,
} from "@/lib/livestock-batches";
import {
  ACQUISITION_LABEL,
  nextTagNumber,
  parseTagNumber,
  STATUS_LABEL,
  type AcquisitionType,
  type LivestockBreed,
  type LivestockSpecies,
  type LivestockStatus,
} from "@/lib/livestock";

interface BatchFormDialogProps {
  open: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  batch?: LivestockBatch | null;
  // Data master dari parent (Supabase)
  batchList?: LivestockBatch[];
  speciesList: LivestockSpecies[];
  breedList: LivestockBreed[];
}

export function BatchFormDialog({
  open,
  onClose,
  mode,
  batch,
  batchList = [],
  speciesList,
  breedList,
}: BatchFormDialogProps) {
  const router = useRouter();
  const isEdit = mode === "edit";
  const formId = "batch-form";
  const submitLock = useSubmitLock();

  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<ActionState | null>(null);

  const [speciesId, setSpeciesId] = useState(
    batch?.species_id !== undefined && batch?.species_id !== null
      ? String(batch.species_id)
      : "",
  );
  const [breedId, setBreedId] = useState(
    batch?.breed_id !== undefined && batch?.breed_id !== null
      ? String(batch.breed_id)
      : "",
  );
  // Kode batch yang sudah terpakai, kecuali milik batch yang sedang diedit.
  const usedCodes = batchList
    .filter((item) => String(item.id) !== String(batch?.id ?? ""))
    .map((item) => item.batch_code);

  // Prefix Batch Code terkunci: selalu `Batch`, tidak mengikuti jenis ternak.
  const batchPrefix = BATCH_CODE_PREFIX;

  const [batchNumber, setBatchNumber] = useState(() =>
    batch?.batch_code
      ? String(parseTagNumber(batch.batch_code) ?? "")
      : String(nextTagNumber(batchPrefix, usedCodes)),
  );
  const [batchEdited, setBatchEdited] = useState(false);

  // Batch hanya untuk jenis ternak bertelur (LAY_EGG).
  const batchSpeciesList = speciesList.filter(isBatchSpecies);

  const breedOptions = speciesId
    ? breedList.filter(
        (breed) => String(breed.species_id) === String(speciesId),
      )
    : breedList;

  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;
  const generalError = state && !state.ok ? state.message : undefined;

  function handleSpeciesChange(value: string) {
    setSpeciesId(value);
    setBreedId(""); // Reset ras jika spesies diubah
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (!submitLock.tryLock()) return;
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setState(null);

    startTransition(async () => {
      const result =
        isEdit && batch
          ? await updateLivestockBatch(Number(batch.id), formData)
          : await createLivestockBatch(formData);

      if (result.ok) {
        router.refresh();
        onClose();
      } else {
        setState(result);
      }
    });
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit Batch Ternak" : "Tambah Batch Ternak"}
      description={
        isEdit
          ? "Perbarui informasi batch ternak."
          : "Lengkapi data untuk menambahkan batch ternak baru."
      }
      className="max-w-2xl"
      footer={
        <>
          <Button
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={pending}
          >
            Batal
          </Button>
          <Button type="submit" form={formId} size="sm" loading={pending}>
            Simpan
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={handleSubmit}
        className="flex flex-col gap-6"
      >
        {generalError ? (
          <p
            role="alert"
            className="rounded-md border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger"
          >
            {generalError}
          </p>
        ) : null}

        <FormSection title="Informasi Batch">
          <Field
            label="Jenis Ternak"
            htmlFor="batch-species"
            required
            error={fieldErrors?.species_id}
          >
            <Select
              id="batch-species"
              name="species_id"
              value={speciesId}
              disabled={pending}
              onChange={(event) => handleSpeciesChange(event.target.value)}
            >
              <option value="" disabled>
                Pilih jenis ternak
              </option>
              {batchSpeciesList.map((species) => (
                <option key={species.id} value={String(species.id)}>
                  {species.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Batch Code"
            htmlFor="batch-number"
            error={fieldErrors?.batch_number}
            hint="Opsional. Kosongkan untuk nomor otomatis; prefix BATCH terkunci."
          >
            <input
              type="hidden"
              name="batch_manual"
              value={batchEdited ? "1" : "0"}
            />
            <div className="flex items-stretch">
              <span
                aria-hidden
                className="flex h-9 items-center rounded-l-md border border-r-0 border-border-strong bg-panel px-2.5 font-mono text-sm text-muted"
              >
                {batchPrefix}-
              </span>
              <Input
                id="batch-number"
                name="batch_number"
                inputMode="numeric"
                value={batchNumber}
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g, "");
                  setBatchNumber(digits);
                  setBatchEdited(true);
                }}
                placeholder="001"
                autoComplete="off"
                maxLength={6}
                className="rounded-l-none font-mono"
                disabled={pending}
              />
            </div>
          </Field>
          <Field
            label="Ras"
            htmlFor="batch-breed"
            error={fieldErrors?.breed_id}
            hint={
              speciesId
                ? "Opsional. Boleh dikosongkan."
                : "Pilih jenis ternak terlebih dahulu."
            }
          >
            <Select
              id="batch-breed"
              name="breed_id"
              value={breedId}
              disabled={!speciesId || pending}
              onChange={(event) => setBreedId(event.target.value)}
            >
              <option value="">Tidak diketahui</option>
              {breedOptions.map((breed) => (
                <option key={breed.id} value={String(breed.id)}>
                  {breed.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Jumlah"
            htmlFor="batch-quantity"
            required
            error={fieldErrors?.quantity}
          >
            <Input
              id="batch-quantity"
              name="quantity"
              type="number"
              min={0}
              defaultValue={batch?.quantity ?? ""}
              placeholder="Contoh: 500"
              disabled={pending}
            />
          </Field>
        </FormSection>

        <FormSection title="Perolehan">
          <Field
            label="Tanggal Perolehan"
            htmlFor="batch-date"
            required
            error={fieldErrors?.acquisition_date}
          >
            <Input
              id="batch-date"
              name="acquisition_date"
              type="date"
              defaultValue={batch?.acquisition_date ?? ""}
              disabled={pending}
            />
          </Field>
          <Field
            label="Cara Perolehan"
            htmlFor="batch-acq-type"
            error={fieldErrors?.acquisition_type}
          >
            <Select
              id="batch-acq-type"
              name="acquisition_type"
              defaultValue={batch?.acquisition_type ?? "purchased"}
              disabled={pending}
            >
              {(Object.keys(ACQUISITION_LABEL) as AcquisitionType[]).map(
                (type) => (
                  <option key={type} value={type}>
                    {ACQUISITION_LABEL[type]}
                  </option>
                ),
              )}
            </Select>
          </Field>
          <Field
            label="Status"
            htmlFor="batch-status"
            error={fieldErrors?.status}
          >
            <Select
              id="batch-status"
              name="status"
              defaultValue={batch?.status ?? "active"}
              disabled={pending}
            >
              {(Object.keys(STATUS_LABEL) as LivestockStatus[]).map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABEL[status]}
                </option>
              ))}
            </Select>
          </Field>
        </FormSection>

        <FormSection title="Catatan" contentClassName="sm:grid-cols-1">
          <Textarea
            id="batch-notes"
            name="notes"
            aria-label="Catatan"
            rows={3}
            defaultValue={batch?.notes ?? ""}
            placeholder="Catatan tambahan mengenai batch ini…"
            disabled={pending}
          />
          {fieldErrors?.notes ? (
            <p className="text-xs text-danger" role="alert">
              {fieldErrors.notes}
            </p>
          ) : null}
        </FormSection>
      </form>
    </Dialog>
  );
}
