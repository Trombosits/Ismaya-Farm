"use client";

import { useSubmitLock } from "@/lib/use-submit-lock";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormPanel } from "@/components/ui/form-panel";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createSale, updateSale } from "@/lib/actions/sales";
import type { ActionState } from "@/lib/actions/types";
import { formatCurrency } from "@/lib/format";
import type { Product, Sale, SaleItemDetail } from "@/lib/products";

interface SaleItemRow {
  key: string;
  product_id: string;
  quantity: string;
  unit_price: string;
}

interface SaleFormDialogProps {
  open: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  sale?: Sale | null;
  saleItems?: SaleItemDetail[];
  products: Product[];
}

function buildInitialItems(saleItems?: SaleItemDetail[]): SaleItemRow[] {
  if (saleItems && saleItems.length > 0) {
    return saleItems.map((item, index) => ({
      key: `row-${index}`,
      product_id: item.product_id,
      quantity: String(item.quantity),
      unit_price: String(item.unit_price),
    }));
  }

  return [{ key: "row-0", product_id: "", quantity: "", unit_price: "" }];
}

export function SaleFormDialog({
  open,
  onClose,
  mode,
  sale,
  saleItems,
  products,
}: SaleFormDialogProps) {
  const router = useRouter();
  const isEdit = mode === "edit";
  const formId = "sale-form";
  const submitLock = useSubmitLock();
  const keyCounter = useRef(1000);
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<ActionState | null>(null);

  const [items, setItems] = useState<SaleItemRow[]>(() =>
    buildInitialItems(saleItems),
  );

  const total = items.reduce((sum, item) => {
    const value = Number(item.quantity) * Number(item.unit_price);
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0);

  function updateItem(key: string, patch: Partial<SaleItemRow>) {
    setItems((current) =>
      current.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }

  function addItem() {
    const key = `row-${keyCounter.current++}`;
    setItems((current) => [
      ...current,
      { key, product_id: "", quantity: "", unit_price: "" },
    ]);
  }

  function removeItem(key: string) {
    setItems((current) => current.filter((item) => item.key !== key));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (!submitLock.tryLock()) return;
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set(
      "items",
      JSON.stringify(
        items.map((item) => ({
          product_id: item.product_id === "" ? 0 : Number(item.product_id),
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price),
          livestock_ids: [],
        })),
      ),
    );
    setState(null);

    startTransition(async () => {
      const result =
        isEdit && sale
          ? await updateSale(Number(sale.id), formData)
          : await createSale(formData);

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

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit Penjualan" : "Tambah Penjualan"}
      description={
        isEdit
          ? "Perbarui transaksi penjualan dan itemnya."
          : "Catat transaksi penjualan beserta produk yang dijual."
      }
      className="max-[899px]:max-w-none min-[900px]:w-[75vw] min-[900px]:max-w-7xl"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={pending}
          >
            Batal
          </Button>
          <Button type="submit" form={formId} size="sm" loading={pending}>
            {isEdit ? "Simpan Perubahan" : "Simpan Penjualan"}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
        {generalError ? (
          <p
            role="alert"
            className="rounded-md border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger"
          >
            {generalError}
          </p>
        ) : null}

        <FormPanel
          title="Informasi Penjualan"
          description="Tanggal transaksi, customer, dan nomor invoice."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Tanggal"
              htmlFor="sl-date"
              required
              error={fieldErrors?.sale_date}
            >
              <Input
                id="sl-date"
                name="sale_date"
                type="date"
                defaultValue={sale?.sale_date ?? ""}
                disabled={pending}
              />
            </Field>

            <Field
              label="Nama Customer"
              htmlFor="sl-customer"
              required
              error={fieldErrors?.customer_name}
            >
              <Input
                id="sl-customer"
                name="customer_name"
                defaultValue={sale?.customer_name ?? ""}
                placeholder="Nama customer atau toko"
                autoComplete="off"
                disabled={pending}
              />
            </Field>

            <Field
              label="No. Telepon"
              htmlFor="sl-phone"
              error={fieldErrors?.customer_phone}
            >
              <Input
                id="sl-phone"
                name="customer_phone"
                defaultValue={sale?.customer_phone ?? ""}
                placeholder="08xxxxxxxxxx"
                autoComplete="off"
                inputMode="tel"
                disabled={pending}
              />
            </Field>

            <Field
              label="No. Invoice"
              htmlFor="sl-invoice"
              error={fieldErrors?.invoice_number}
              hint="Kosongkan untuk dibuat otomatis."
            >
              <Input
                id="sl-invoice"
                name="invoice_number"
                defaultValue={sale?.invoice_number ?? ""}
                placeholder="INV-S-2026-0001"
                autoComplete="off"
                className="font-mono placeholder:font-sans"
                disabled={pending}
              />
            </Field>
          </div>
        </FormPanel>

        <FormPanel
          title="Item Penjualan"
          description="Pilih produk, jumlah, dan harga jual per item."
        >
          <div className="overflow-hidden rounded-md border border-border">
            <div className="hidden grid-cols-[minmax(0,1fr)_4.5rem_7rem_7rem_2.25rem] gap-3 border-b border-border bg-panel px-3 py-2 text-[11px] font-semibold tracking-wider text-subtle uppercase sm:grid">
              <span>Produk</span>
              <span>Qty</span>
              <span>Harga Satuan</span>
              <span className="text-right">Subtotal</span>
              <span className="sr-only">Aksi</span>
            </div>

            <div className="divide-y divide-border">
              {items.map((item) => {
                const subtotal =
                  Number(item.quantity) * Number(item.unit_price) || 0;
                const rowProducts = products.filter(
                  (product) =>
                    product.is_active || product.id === item.product_id,
                );

                return (
                  <div
                    key={item.key}
                    className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_4.5rem_7rem_7rem_2.25rem] sm:items-center"
                  >
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-subtle sm:hidden">
                        Produk
                      </span>
                      <Select
                        aria-label="Produk"
                        value={item.product_id}
                        disabled={pending}
                        onChange={(event) =>
                          updateItem(item.key, {
                            product_id: event.target.value,
                          })
                        }
                      >
                        <option value="" disabled>
                          Pilih produk
                        </option>
                        {rowProducts.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-subtle sm:hidden">
                        Qty
                      </span>
                      <Input
                        aria-label="Quantity"
                        type="number"
                        min={0}
                        value={item.quantity}
                        disabled={pending}
                        onChange={(event) =>
                          updateItem(item.key, {
                            quantity: event.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-subtle sm:hidden">
                        Harga Satuan
                      </span>
                      <Input
                        aria-label="Harga satuan"
                        type="number"
                        min={0}
                        value={item.unit_price}
                        disabled={pending}
                        onChange={(event) =>
                          updateItem(item.key, {
                            unit_price: event.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 sm:justify-end">
                      <span className="text-[11px] font-medium text-subtle sm:hidden">
                        Subtotal
                      </span>
                      <span className="text-sm font-semibold text-ink">
                        {formatCurrency(subtotal)}
                      </span>
                    </div>

                    <button
                      type="button"
                      aria-label="Hapus item"
                      disabled={pending || items.length === 1}
                      onClick={() => removeItem(item.key)}
                      className="grid size-8 place-items-center justify-self-end rounded-md text-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:pointer-events-none disabled:opacity-40 sm:justify-self-center"
                    >
                      <Trash aria-hidden className="size-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={addItem}
              disabled={pending}
              className="w-full sm:w-auto"
            >
              <Plus aria-hidden className="size-3.5" />
              Tambah Item
            </Button>

            <div className="flex items-baseline justify-between gap-4 rounded-md bg-brand-50 px-3 py-2 sm:min-w-56 sm:justify-end">
              <span className="text-xs font-medium text-brand-800">
                Total Penjualan
              </span>
              <span className="text-base font-semibold text-brand-900">
                {formatCurrency(total)}
              </span>
            </div>
          </div>
        </FormPanel>

        <FormPanel
          title="Catatan"
          description="Opsional, untuk informasi tambahan transaksi."
        >
          <Textarea
            name="notes"
            aria-label="Catatan"
            rows={3}
            defaultValue={sale?.notes ?? ""}
            placeholder="Catatan tambahan untuk transaksi ini…"
            disabled={pending}
          />
        </FormPanel>
      </form>
    </Dialog>
  );
}
