"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, TriangleAlert } from "lucide-react";

import { UserFormDialog } from "@/components/settings/user-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { RowActions } from "@/components/ui/row-actions";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { deleteUser } from "@/lib/actions/users";
import { formatDate } from "@/lib/livestock";

export interface UserItem {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  lastSignInAt: string | null;
}

interface Props {
  users: UserItem[];
  currentUserId: string;
  primaryEmail: string | null;
  loadError: string | null;
}

export function UsersClient({
  users,
  currentUserId,
  primaryEmail,
  loadError,
}: Props) {
  const router = useRouter();
  const [addOpen, setAddOpen] = useState(false);
  const [deleting, setDeleting] = useState<UserItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | undefined>(undefined);
  const [deletePending, startDelete] = useTransition();

  function isPrimary(user: UserItem) {
    return Boolean(
      primaryEmail && user.email.trim().toLowerCase() === primaryEmail,
    );
  }

  function canDelete(user: UserItem) {
    return user.id !== currentUserId && !isPrimary(user);
  }

  function handleDelete() {
    if (!deleting) return;
    setDeleteError(undefined);
    startDelete(async () => {
      const result = await deleteUser(deleting.id);
      if (result.ok) {
        setDeleting(null);
        router.refresh();
      } else {
        setDeleteError(result.message);
      }
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Pengguna"
        description="Kelola akun yang dapat mengakses sistem manajemen peternakan."
        actions={
          loadError ? undefined : (
            <Button
              onClick={() => setAddOpen(true)}
              className="w-full sm:w-auto"
            >
              <Plus aria-hidden className="size-4" />
              Tambah Pengguna
            </Button>
          )
        }
      />

      {loadError ? (
        <div className="flex items-start gap-2.5 rounded-md border border-danger/20 bg-danger-soft px-4 py-3">
          <TriangleAlert
            aria-hidden
            className="mt-0.5 size-4 shrink-0 text-danger"
          />
          <div className="min-w-0">
            <p className="text-sm font-medium text-danger">
              Data pengguna belum dapat dimuat
            </p>
            <p className="mt-0.5 text-xs text-danger/90">{loadError}</p>
            <p className="mt-1 text-xs text-muted">
              Pastikan service role key sudah diisi pada variabel{" "}
              <span className="font-mono">SUPABASE_SECRET_KEY</span> di
              `.env.local`.
            </p>
          </div>
        </div>
      ) : users.length === 0 ? (
        <EmptyState
          title="Belum ada pengguna"
          description="Tambahkan pengguna pertama untuk mengakses sistem."
          action={
            <Button onClick={() => setAddOpen(true)}>
              <Plus aria-hidden className="size-4" />
              Tambah Pengguna
            </Button>
          }
        />
      ) : (
        <Table className="min-w-[760px]">
          <THead>
            <tr>
              <TH>Nama</TH>
              <TH>Email</TH>
              <TH>Dibuat</TH>
              <TH>Terakhir Masuk</TH>
              <TH className="w-14 text-right">Aksi</TH>
            </tr>
          </THead>
          <TBody>
            {users.map((user) => (
              <TR key={user.id}>
                <TD>
                  <span className="inline-flex flex-wrap items-center gap-1.5 font-medium">
                    {user.name}
                    {user.id === currentUserId ? (
                      <Badge variant="brand">Anda</Badge>
                    ) : null}
                    {isPrimary(user) ? (
                      <Badge variant="warning">Utama</Badge>
                    ) : null}
                  </span>
                </TD>
                <TD className="text-muted">{user.email || "-"}</TD>
                <TD className="whitespace-nowrap text-xs text-muted">
                  {formatDate(user.createdAt)}
                </TD>
                <TD className="whitespace-nowrap text-xs text-muted">
                  {user.lastSignInAt ? formatDate(user.lastSignInAt) : "-"}
                </TD>
                <TD>
                  {canDelete(user) ? (
                    <RowActions
                      label={`Aksi untuk ${user.name}`}
                      onDelete={() => {
                        setDeleteError(undefined);
                        setDeleting(user);
                      }}
                    />
                  ) : (
                    <span className="block text-right text-xs text-subtle">
                      -
                    </span>
                  )}
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}

      {addOpen ? (
        <UserFormDialog open onClose={() => setAddOpen(false)} />
      ) : null}

      {deleting ? (
        <ConfirmDialog
          open
          destructive
          loading={deletePending}
          error={deleteError}
          title="Hapus Pengguna?"
          description={`Apakah Anda yakin ingin menghapus pengguna "${deleting.name}" (${deleting.email})?`}
          confirmLabel="Hapus"
          onClose={() => {
            if (deletePending) return;
            setDeleting(null);
            setDeleteError(undefined);
          }}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}
