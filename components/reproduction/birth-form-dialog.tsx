"use client";

import { useSubmitLock } from "@/lib/use-submit-lock";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import {
  createBirthRecord,
  updateBirthRecord,
} from "@/app/(app)/livestock/births/actions";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormSection } from "@/components/ui/form-section";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/livestock";
import type {
  BirthRecord,
  ReproductionLivestockOption,
} from "@/lib/reproduction";

export type BirthLivestockOption = ReproductionLivestockOption;

export interface BirthReproductionOption {
  id: number;
  female_tag: string;
  female_breed: string;
  male_tag: string | null;
  male_breed: string | null;
  species_name: string;
  mating_date: string | null;
  expected_birth_date: string | null;
  label: string;
  keywords: string;
}

type BirthSource = "matched" | "manual";

interface BirthFormDialogProps {
  open: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  record?: BirthRecord | null;
  livestockOptions: BirthLivestockOption[];
  reproductionOptions: BirthReproductionOption[];
  linkedReproductionIds: number[];
}

export function BirthFormDialog({
  open,
  onClose,
  mode,
  record,
  livestockOptions,
  reproductionOptions,
  linkedReproductionIds,
}: BirthFormDialogProps) {
  const router = useRouter();

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const isEdit = mode === "edit";
  const formId = "birth-form";
  const submitLock = useSubmitLock();

  const [source, setSource] = useState<BirthSource>(
    record?.reproduction_id ? "matched" : isEdit ? "manual" : "matched",
  );
  const [reproductionId, setReproductionId] = useState(
    record?.reproduction_id ?? "",
  );
  const [motherId, setMotherId] = useState(record?.mother_id ?? "");
  const [fatherId, setFatherId] = useState(record?.father_id ?? "");

  const linked = new Set(linkedReproductionIds);
  const availableReproductions = reproductionOptions.filter(
    (option) =>
      !linked.has(option.id) || String(option.id) === reproductionId,
  );

  const selectedReproduction =
    availableReproductions.find(
      (option) => String(option.id) === reproductionId,
    ) ?? null;

  const toLivestockOption = (animal: BirthLivestockOption) => ({
    value: String(animal.id),
    label: `${animal.tag_code} — ${animal.breed_name}`,
    keywords: `${animal.tag_code} ${animal.breed_name} ${animal.species_name}`,
  });

  const reproductive = livestockOptions.filter(
    (animal) => animal.reproduction_type === "GIVE_BIRTH",
  );

  const femaleOptions = reproductive
    .filter((animal) => animal.sex.toLowerCase() === "female")
    .map(toLivestockOption);

  const maleOptions = reproductive
    .filter((animal) => animal.sex.toLowerCase() === "male")
    .map(toLivestockOption);

  function handleSourceChange(next: BirthSource) {
    if (isEdit) return;
    setSource(next);
    setErrorMessage("");
    setReproductionId("");
    setMotherId("");
    setFatherId("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (!submitLock.tryLock()) return;
    event.preventDefault();

    if (saving) return;

    setSaving(true);
    setErrorMessage("");

    try {
      const formData = new FormData(event.currentTarget);

      const result =
        isEdit && record
          ? await updateBirthRecord(Number(record.id), formData)
          : await createBirthRecord(formData);

      if (!result.success) {
        setErrorMessage(result.message);
        return;
      }

      onClose();
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat menyimpan data kelahiran.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit Kelahiran" : "Tambah Kelahiran"}
      description={
        isEdit
          ? "Perbarui data kelahiran ternak."
          : "Catat kelahiran beserta jumlah anak yang lahir."
      }
      className="max-w-xl"
      footer={
        <>
          <Button
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={saving}
          >
            Batal
          </Button>

          <Button type="submit" form={formId} size="sm" disabled={saving}>
            {saving ? "Menyimpan..." : "Simpan"}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
        <FormSection
          title="Sumber Data"
          description="Tentukan apakah kelahiran mengikuti data perkawinan atau dicatat manual."
          contentClassName="sm:grid-cols-1"
        >
          <div className="flex flex-col gap-2">
            <label
              className={cn(
                "flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 transition-colors",
                source === "matched"
                  ? "border-brand-600 bg-panel"
                  : "border-border-strong bg-surface",
                isEdit ? "cursor-default opacity-80" : "",
              )}
            >
              <input
                type="radio"
                name="birth_source"
                value="matched"
                checked={source === "matched"}
                onChange={() => handleSourceChange("matched")}
                disabled={isEdit || saving}
                className="mt-0.5 accent-[#3C6046]"
              />
              <span className="text-sm text-ink">Dari Data Perkawinan</span>
            </label>

            <label
              className={cn(
                "flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 transition-colors",
                source === "manual"
                  ? "border-brand-600 bg-panel"
                  : "border-border-strong bg-surface",
                isEdit ? "cursor-default opacity-80" : "",
              )}
            >
              <input
                type="radio"
                name="birth_source"
                value="manual"
                checked={source === "manual"}
                onChange={() => handleSourceChange("manual")}
                disabled={isEdit || saving}
                className="mt-0.5 accent-[#3C6046]"
              />
              <span className="text-sm text-ink">Tanpa Data Perkawinan</span>
            </label>
          </div>

          {isEdit ? (
            <p className="text-xs text-muted">
              Sumber data kelahiran tidak dapat diubah saat edit.
            </p>
          ) : null}
        </FormSection>

        {source === "matched" ? (
          <FormSection
            title="Data Perkawinan"
            description="Pilih perkawinan yang belum memiliki catatan kelahiran."
            contentClassName="sm:grid-cols-1"
          >
            <Field label="Data Perkawinan" htmlFor="bt-reproduction" required>
              <SearchableSelect
                id="bt-reproduction"
                name="reproduction_id"
                value={reproductionId}
                onValueChange={setReproductionId}
                options={availableReproductions.map((option) => ({
                  value: String(option.id),
                  label: option.label,
                  keywords: option.keywords,
                }))}
                placeholder="Pilih data perkawinan"
                searchPlaceholder="Cari tag atau jenis ternak…"
                aria-label="Data perkawinan"
                disabled={saving || isEdit}
              />
            </Field>

            {selectedReproduction ? (
              <div className="grid gap-2 rounded-md border border-border bg-panel px-3 py-2 text-xs text-ink sm:grid-cols-2">
                <p>
                  <span className="text-muted">Induk Betina:</span>{" "}
                  {selectedReproduction.female_tag} —{" "}
                  {selectedReproduction.female_breed}
                </p>
                <p>
                  <span className="text-muted">Induk Jantan:</span>{" "}
                  {selectedReproduction.male_tag
                    ? `${selectedReproduction.male_tag} — ${selectedReproduction.male_breed}`
                    : "Tidak tercatat"}
                </p>
                <p>
                  <span className="text-muted">Tanggal Kawin:</span>{" "}
                  {formatDate(selectedReproduction.mating_date)}
                </p>
                <p>
                  <span className="text-muted">Perkiraan Lahir:</span>{" "}
                  {formatDate(selectedReproduction.expected_birth_date)}
                </p>
              </div>
            ) : null}

            {availableReproductions.length === 0 ? (
              <p className="text-xs text-amber-700">
                Belum ada data perkawinan yang tersedia. Gunakan mode tanpa
                data perkawinan.
              </p>
            ) : null}
          </FormSection>
        ) : (
          <FormSection
            title="Data Induk"
            description="Pilih induk betina dan pejantan jika tercatat."
          >
            <Field label="Induk Betina" htmlFor="bt-mother" required>
              <SearchableSelect
                id="bt-mother"
                name="mother_id"
                value={motherId}
                onValueChange={setMotherId}
                options={femaleOptions}
                placeholder="Pilih induk betina"
                searchPlaceholder="Cari nama atau tag code…"
                aria-label="Induk betina"
                disabled={saving}
              />
            </Field>

            <Field label="Induk Jantan" htmlFor="bt-father">
              <SearchableSelect
                id="bt-father"
                name="father_id"
                value={fatherId}
                onValueChange={setFatherId}
                options={maleOptions}
                placeholder="Tidak tercatat"
                emptyOptionLabel="Tidak tercatat"
                searchPlaceholder="Cari nama atau tag code…"
                aria-label="Induk jantan"
                disabled={saving}
              />
            </Field>
          </FormSection>
        )}

        <FormSection
          title="Detail Kelahiran"
          description="Tanggal lahir dan jumlah anak yang dihasilkan."
        >
        <Field label="Tanggal Lahir" htmlFor="bt-date" required>
          <Input
            id="bt-date"
            name="birth_date"
            type="date"
            defaultValue={record?.birth_date ?? ""}
            required
          />
        </Field>

        <Field label="Jumlah Anak" htmlFor="bt-count" required>
          <Input
            id="bt-count"
            name="number_of_offspring"
            type="number"
            min={1}
            step={1}
            defaultValue={record?.number_of_offspring ?? 1}
            required
          />
          {isEdit ? (
            <p className="text-xs text-muted">
              Menambah jumlah akan membuat data ternak baru. Mengurangi jumlah
              akan menghapus anak terbaru yang belum memiliki data turunan.
            </p>
          ) : (
            <p className="text-xs text-muted">
              Sistem akan otomatis membuat data ternak untuk setiap anak.
            </p>
          )}
        </Field>
        </FormSection>

        <FormSection title="Catatan" contentClassName="sm:grid-cols-1">
        <Field label="Catatan" htmlFor="bt-notes">
          <Textarea
            id="bt-notes"
            name="notes"
            rows={3}
            defaultValue={record?.notes ?? ""}
            placeholder="Catatan tambahan mengenai kelahiran ini…"
          />
        </Field>
        </FormSection>

        {errorMessage ? (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}
