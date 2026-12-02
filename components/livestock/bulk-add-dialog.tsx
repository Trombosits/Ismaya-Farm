"use client";

import { useSubmitLock } from "@/lib/use-submit-lock";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormSection } from "@/components/ui/form-section";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import {
  formatTagCode,
  MAX_BULK_COUNT,
  nextTagNumber,
  SEX_LABEL,
  type Livestock,
  type LivestockBreed,
  type LivestockSex,
  type LivestockSpecies,
} from "@/lib/livestock";
import { createLivestockBulk } from "@/lib/actions/livestock";
import type { ActionState } from "@/lib/actions/types";

const PREVIEW_LIMIT = 100;

interface BulkAddDialogProps {
  open: boolean;
  onClose: () => void;
  speciesList: LivestockSpecies[];
  breedList: LivestockBreed[];
  livestockList: Livestock[];
}

interface BulkFields {
  speciesId: string;
  breedId: string;
  sex: string;
  count: string;
  startNumber: string;
}

const INITIAL: BulkFields = {
  speciesId: "",
  breedId: "",
  sex: "unknown",
  count: "",
  startNumber: "1",
};

export function BulkAddDialog({
  open,
  onClose,
  speciesList,
  breedList,
  livestockList,
}: BulkAddDialogProps) {
  const [step, setStep] = useState<"form" | "preview">("form");
  const [submitted, setSubmitted] = useState(false);
  const [fields, setFields] = useState<BulkFields>(INITIAL);
  const [startEdited, setStartEdited] = useState(false);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<ActionState | null>(null);
  const submitLock = useSubmitLock();

  const breedOptions = fields.speciesId
    ? breedList.filter(
        (breed) => String(breed.species_id) === String(fields.speciesId),
      )
    : breedList;

  const speciesName =
    speciesList.find((species) => String(species.id) === String(fields.speciesId))
      ?.name ?? "—";
  const breedName =
    breedList.find((breed) => String(breed.id) === String(fields.breedId))
      ?.name ?? "—";

  // Prefix kode selalu mengikuti jenis ternak yang dipilih.
  const prefix = (
    speciesList.find((species) => String(species.id) === String(fields.speciesId))
      ?.code ?? ""
  )
    .trim()
    .toUpperCase();

  const count = Number(fields.count);
  const start = Number(fields.startNumber);

  const errors: Partial<Record<keyof BulkFields, string>> = {};
  if (!fields.speciesId) errors.speciesId = "Jenis ternak wajib dipilih.";
  if (!Number.isFinite(count) || count <= 0)
    errors.count = "Jumlah harus lebih dari 0.";
  else if (count > MAX_BULK_COUNT)
    errors.count = `Jumlah maksimal ${MAX_BULK_COUNT} per proses massal.`;
  if (!Number.isInteger(start) || start < 1)
    errors.startNumber = "Nomor mulai minimal 1.";

  const hasErrors = Object.keys(errors).length > 0;

  const codes =
    !hasErrors && prefix && Number.isFinite(count)
      ? Array.from({ length: count }, (_, index) =>
          buildCode(prefix, start + index),
        )
      : [];

  const existingTags = new Set(
    livestockList.map((animal) => animal.tag_code.toUpperCase()),
  );
  const conflicts = codes.filter((code) =>
    existingTags.has(code.toUpperCase()),
  );

  function update(patch: Partial<BulkFields>) {
    setFields((current) => ({ ...current, ...patch }));
  }

  // Nomor mulai mengikuti nomor terkecil yang belum terpakai, selama pengguna
  // belum mengubahnya sendiri.
  function handleSpeciesChange(speciesId: string) {
    const species = speciesList.find(
      (item) => String(item.id) === speciesId,
    );
    const nextPrefix = (species?.code ?? "").trim().toUpperCase();
    const patch: Partial<BulkFields> = { speciesId, breedId: "" };

    if (!startEdited && nextPrefix) {
      patch.startNumber = String(nextTagNumber(nextPrefix, existingTags));
    }

    update(patch);
  }

  function handleNext() {
    setSubmitted(true);
    if (hasErrors) return;
    setStep("preview");
  }

  function handleBack() {
    setStep("form");
  }

  function handleSubmit() {
    if (!submitLock.tryLock()) return;
    const formData = new FormData();
    formData.set("species_id", fields.speciesId);
    formData.set("breed_id", fields.breedId);
    formData.set("sex", fields.sex);
    formData.set("count", fields.count);
    formData.set("start_number", fields.startNumber);

    setState(null);
    startTransition(async () => {
      const result = await createLivestockBulk(formData);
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
      title="Tambah Ternak Massal"
      description={
        step === "form"
          ? "Buat banyak data ternak individual dengan kode berurutan."
          : "Periksa daftar ternak yang akan dibuat sebelum konfirmasi."
      }
      className="max-w-2xl"
      footer={
        step === "form" ? (
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={pending}
            >
              Batal
            </Button>
            <Button size="sm" onClick={handleNext}>
              Lanjut ke Preview
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleBack}
              disabled={pending}
            >
              Kembali / Ubah Input
            </Button>
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={conflicts.length > 0}
              loading={pending}
            >
              Buat Ternak
            </Button>
          </>
        )
      }
    >
      {step === "form" ? (
        <div className="flex flex-col gap-6">
          <FormSection title="Data Massal">
            <Field
              label="Jenis Ternak"
              htmlFor="bulk-species"
              required
              error={submitted ? errors.speciesId : undefined}
            >
              <Select
                id="bulk-species"
                value={fields.speciesId}
                onChange={(event) => handleSpeciesChange(event.target.value)}
              >
                <option value="" disabled>
                  Pilih jenis ternak
                </option>
                {speciesList.map((species) => (
                  <option key={species.id} value={species.id}>
                    {species.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Ras"
              htmlFor="bulk-breed"
              error={submitted ? errors.breedId : undefined}
              hint={
                fields.speciesId
                  ? "Opsional. Boleh dikosongkan."
                  : "Pilih jenis ternak terlebih dahulu."
              }
            >
              <Select
                id="bulk-breed"
                value={fields.breedId}
                disabled={!fields.speciesId}
                onChange={(event) => update({ breedId: event.target.value })}
              >
                <option value="">Tidak diketahui</option>
                {breedOptions.map((breed) => (
                  <option key={breed.id} value={breed.id}>
                    {breed.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Jenis Kelamin"
              htmlFor="bulk-sex"
              error={submitted ? errors.sex : undefined}
              hint="Opsional. Boleh dikosongkan."
            >
              <Select
                id="bulk-sex"
                value={fields.sex}
                onChange={(event) => update({ sex: event.target.value })}
              >
                {(Object.keys(SEX_LABEL) as LivestockSex[]).map((sex) => (
                  <option key={sex} value={sex}>
                    {SEX_LABEL[sex]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Jumlah Ternak"
              htmlFor="bulk-count"
              required
              error={submitted ? errors.count : undefined}
              hint={`Maksimal ${MAX_BULK_COUNT} per proses.`}
            >
              <Input
                id="bulk-count"
                type="number"
                min={1}
                max={MAX_BULK_COUNT}
                value={fields.count}
                onChange={(event) => update({ count: event.target.value })}
                placeholder="Contoh: 50"
              />
            </Field>
            <Field
              label="Nomor Tag"
              htmlFor="bulk-start"
              required
              error={submitted ? errors.startNumber : undefined}
              hint={
                prefix
                  ? "Kode jenis ternak terkunci; hanya nomor awal yang dapat diubah."
                  : "Pilih jenis ternak untuk mengunci kode awal."
              }
            >
              <div className="flex items-stretch">
                <span
                  aria-hidden
                  className="flex h-9 items-center rounded-l-md border border-r-0 border-border-strong bg-panel px-2.5 font-mono text-sm text-muted"
                >
                  {prefix || "—"}-
                </span>
                <Input
                  id="bulk-start"
                  inputMode="numeric"
                  value={fields.startNumber}
                  onChange={(event) => {
                    update({
                      startNumber: event.target.value.replace(/\D/g, ""),
                    });
                    setStartEdited(true);
                  }}
                  placeholder="001"
                  autoComplete="off"
                  maxLength={6}
                  className="rounded-l-none font-mono"
                  disabled={!prefix}
                />
              </div>
            </Field>
          </FormSection>

          <p className="rounded-md border border-border bg-panel px-3 py-2.5 text-xs text-muted">
            Status seluruh ternak baru akan diatur otomatis ke{" "}
            <span className="font-medium text-ink">Aktif</span>. Tanggal lahir,
            tanggal perolehan, cara perolehan, induk, dan catatan dikosongkan
            dan dapat dilengkapi kemudian.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {state && !state.ok ? (
            <p
              role="alert"
              className="rounded-md border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger"
            >
              {state.message}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="text-muted">
              Jenis:{" "}
              <span className="font-medium text-ink">
                {speciesName}
              </span>
            </span>
            <span className="text-muted">
              Ras:{" "}
              <span className="font-medium text-ink">
                {breedName}
              </span>
            </span>
            <span className="text-muted">
              Kelamin:{" "}
              <span className="font-medium text-ink">
                {SEX_LABEL[fields.sex as LivestockSex]}
              </span>
            </span>
          </div>

          {conflicts.length > 0 ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-danger/20 bg-danger-soft px-3 py-2.5"
            >
              <TriangleAlert
                aria-hidden
                className="mt-0.5 size-4 shrink-0 text-danger"
              />
              <p className="text-xs leading-relaxed text-danger">
                Ditemukan {conflicts.length} kode yang sudah digunakan (
                {conflicts.slice(0, 5).join(", ")}
                {conflicts.length > 5 ? ", …" : ""}). Sesuaikan nomor awal agar
                tidak duplikat.
              </p>
            </div>
          ) : (
            <p className="text-xs text-muted">
              <span className="font-medium text-ink">{codes.length}</span> ternak
              akan dibuat dengan kode berurutan{" "}
              <span className="font-mono text-ink">{codes[0]}</span> –{" "}
              <span className="font-mono text-ink">
                {codes[codes.length - 1]}
              </span>
              .
            </p>
          )}

          <Table>
            <THead>
              <tr>
                <TH className="w-14 text-right">No.</TH>
                <TH>Tag Code</TH>
                <TH>Jenis</TH>
                <TH>Ras</TH>
                <TH>Jenis Kelamin</TH>
              </tr>
            </THead>
            <TBody>
              {codes.slice(0, PREVIEW_LIMIT).map((code, index) => (
                <TR key={code}>
                  <TD className="text-right text-xs text-muted">{index + 1}</TD>
                  <TD className="font-mono text-xs font-semibold">
                    {code}
                  </TD>
                  <TD>{speciesName}</TD>
                  <TD className="text-muted">
                    {breedName}
                  </TD>
                  <TD>{SEX_LABEL[fields.sex as LivestockSex]}</TD>
                </TR>
              ))}
            </TBody>
          </Table>

          {codes.length > PREVIEW_LIMIT ? (
            <p className="text-xs text-subtle">
              Menampilkan {PREVIEW_LIMIT} baris pertama dari {codes.length}{" "}
              data. Seluruh data tetap akan dibuat sesuai jumlah.
            </p>
          ) : null}
        </div>
      )}
    </Dialog>
  );
}

function buildCode(prefix: string, value: number): string {
  return formatTagCode(prefix, value);
}
