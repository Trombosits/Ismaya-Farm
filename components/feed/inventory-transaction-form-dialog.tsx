"use client";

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
  createInventoryTransaction,
  updateInventoryTransaction,
} from "@/lib/actions/feed";
import type { ActionState } from "@/lib/actions/types";
import type {
  FeedInventoryTransaction,
  FeedType,
} from "@/lib/feed";
import { formatNumber } from "@/lib/format";

export type InventoryTransactionIntent = "usage" | "receipt";

interface InventoryTransactionFormDialogProps {
  open: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  intent?: InventoryTransactionIntent;
  transaction?: FeedInventoryTransaction | null;
  defaultFeedTypeId?: string;
  feedTypes: FeedType[];
  stockByFeedType: Record<string, number>;
}

export function InventoryTransactionFormDialog({
  open,
  onClose,
  mode,
  intent = "usage",
  transaction,
  defaultFeedTypeId,
  feedTypes,
  stockByFeedType,
}: InventoryTransactionFormDialogProps) {
  const router = useRouter();
  const isEdit = mode === "edit";
  const formId = "inventory-transaction-form";

  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<ActionState | null>(null);
  const [feedTypeId, setFeedTypeId] = useState(
    transaction?.feed_type_id ?? defaultFeedTypeId ?? "",
  );

  const resolvedIntent: InventoryTransactionIntent = transaction
    ? transaction.reference_type === "feed_production"
      ? "receipt"
      : "usage"
    : intent;

  const isReceipt = resolvedIntent === "receipt";

  const feedOptions = feedTypes.filter(
    (feed) => feed.is_active || feed.id === feedTypeId,
  );

  const selectedFeed = feedTypes.find((feed) => feed.id === feedTypeId);
  const selectedStock = selectedFeed
    ? (stockByFeedType[selectedFeed.id] ?? 0)
    : 0;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setState(null);

    startTransition(async () => {
      const result =
        isEdit && transaction
          ? await updateInventoryTransaction(Number(transaction.id), formData)
          : await createInventoryTransaction(formData);

      if (result.ok) {
        router.refresh();
        onClose();
      } else {
        setState(result);
      }
    });
  }

  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;
  const generalError = state && !state.ok ? state.message : undefined;

  const title = isEdit
    ? isReceipt
      ? "Edit Penerimaan Stok"
      : "Edit Pemakaian Pakan"
    : isReceipt
      ? "Catat Penerimaan Stok"
      : "Catat Pemakaian Pakan";

  const description = isReceipt
    ? "Catat stok masuk dari produksi sendiri, hibah, atau saldo awal."
    : "Catat pemakaian harian pakan untuk mengurangi stok.";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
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
        className="scrollbar-thin flex max-h-[70vh] flex-col gap-6 overflow-y-auto"
      >
        <input
          type="hidden"
          name="transaction_type"
          value={isReceipt ? "in" : "out"}
        />
        <input
          type="hidden"
          name="reference_type"
          value={isReceipt ? "feed_production" : "feed_usage"}
        />

        {generalError ? (
          <p
            role="alert"
            className="rounded-md border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger"
          >
            {generalError}
          </p>
        ) : null}

        <FormSection title="Informasi Transaksi">
          <Field
            label="Jenis Pakan"
            htmlFor="it-feed"
            required
            error={fieldErrors?.feed_type_id}
          >
            <Select
              id="it-feed"
              name="feed_type_id"
              value={feedTypeId}
              onChange={(event) => setFeedTypeId(event.target.value)}
              disabled={pending}
            >
              <option value="" disabled>
                Pilih pakan
              </option>
              {feedOptions.map((feed) => (
                <option key={feed.id} value={feed.id}>
                  {feed.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="rounded-md border border-border bg-panel px-3 py-2 text-xs text-ink sm:col-span-2">
            {selectedFeed ? (
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  <span className="text-muted">Satuan:</span>{" "}
                  <span className="font-medium">{selectedFeed.unit}</span>
                </span>
                <span aria-hidden className="text-border">
                  ·
                </span>
                <span>
                  <span className="text-muted">Sisa stok saat ini:</span>{" "}
                  <span className="font-medium">
                    {formatNumber(selectedStock)} {selectedFeed.unit}
                  </span>
                </span>
              </p>
            ) : (
              <p className="text-muted">
                Pilih jenis pakan untuk melihat satuan dan sisa stok.
              </p>
            )}
          </div>
          <Field
            label="Tanggal"
            htmlFor="it-date"
            required
            error={fieldErrors?.transaction_date}
          >
            <Input
              id="it-date"
              name="transaction_date"
              type="date"
              defaultValue={transaction?.transaction_date ?? ""}
              disabled={pending}
            />
          </Field>
          <Field
            label="Quantity"
            htmlFor="it-qty"
            required
            error={fieldErrors?.quantity}
          >
            <Input
              id="it-qty"
              name="quantity"
              type="number"
              min={0}
              step="any"
              defaultValue={transaction?.quantity ?? ""}
              disabled={pending}
            />
          </Field>
          {isReceipt ? (
            <Field
              label="Harga Satuan"
              htmlFor="it-price"
              hint="Opsional, untuk valuasi stok."
              error={fieldErrors?.unit_price}
            >
              <Input
                id="it-price"
                name="unit_price"
                type="number"
                min={0}
                step="any"
                defaultValue={transaction?.unit_price ?? ""}
                disabled={pending}
              />
            </Field>
          ) : null}
        </FormSection>

        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="text-[11px] font-semibold tracking-wider text-subtle uppercase">
            Catatan
          </legend>
          <Textarea
            name="notes"
            aria-label="Catatan"
            rows={3}
            defaultValue={transaction?.notes ?? ""}
            placeholder={
              isReceipt
                ? "Contoh: hasil panen hijauan, hibah, atau saldo awal…"
                : "Contoh: pemberian pakan kandang A…"
            }
            disabled={pending}
          />
        </fieldset>
      </form>
    </Dialog>
  );
}
