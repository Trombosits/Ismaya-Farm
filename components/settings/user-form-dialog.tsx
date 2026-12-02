"use client";

import { useSubmitLock } from "@/lib/use-submit-lock";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FormSection } from "@/components/ui/form-section";
import { Input } from "@/components/ui/input";
import { createUser } from "@/lib/actions/users";
import type { ActionState } from "@/lib/actions/types";

export function UserFormDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const formId = "user-form";
  const submitLock = useSubmitLock();
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<ActionState | null>(null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (!submitLock.tryLock()) return;
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setState(null);

    startTransition(async () => {
      const result = await createUser(formData);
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
      title="Tambah Pengguna"
      description="Buat akun baru untuk mengakses sistem."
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

        <FormSection
          title="Akun Pengguna"
          description="Data identitas dan kredensial login pengguna baru."
        >
        <Field
          label="Nama"
          htmlFor="user-name"
          required
          error={fieldErrors?.name}
        >
          <Input
            id="user-name"
            name="name"
            defaultValue=""
            placeholder="Contoh: Budi Santoso"
            autoComplete="off"
            disabled={pending}
          />
        </Field>
        <Field
          label="Email"
          htmlFor="user-email"
          required
          error={fieldErrors?.email}
        >
          <Input
            id="user-email"
            name="email"
            type="email"
            defaultValue=""
            placeholder="nama@ismaya.farm"
            autoComplete="off"
            disabled={pending}
          />
        </Field>
        <Field
          label="Password"
          htmlFor="user-password"
          required
          error={fieldErrors?.password}
          hint="Minimal 8 karakter."
        >
          <Input
            id="user-password"
            name="password"
            type="password"
            defaultValue=""
            placeholder="••••••••"
            autoComplete="new-password"
            disabled={pending}
          />
        </Field>
        </FormSection>
      </form>
    </Dialog>
  );
}
