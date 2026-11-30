import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { UsersClient, type UserItem } from "@/components/settings/users-client";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Pengguna",
};

export default async function UsersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let users: UserItem[] = [];
  let loadError: string | null = null;

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 100,
    });

    if (error) {
      loadError = error.message;
    } else {
      users = (data?.users ?? []).map((entry) => ({
        id: entry.id,
        name:
          (typeof entry.user_metadata?.full_name === "string" &&
            entry.user_metadata.full_name.trim()) ||
          (typeof entry.user_metadata?.name === "string" &&
            entry.user_metadata.name.trim()) ||
          entry.email?.split("@")[0] ||
          "Pengguna",
        email: entry.email ?? "",
        createdAt: entry.created_at,
        lastSignInAt: entry.last_sign_in_at ?? null,
      }));
    }
  } catch (error) {
    loadError =
      error instanceof Error
        ? error.message
        : "Gagal memuat data pengguna.";
  }

  const primaryEmail =
    process.env.PRIMARY_USER_EMAIL?.trim().toLowerCase() || null;

  return (
    <UsersClient
      users={users}
      currentUserId={user.id}
      primaryEmail={primaryEmail}
      loadError={loadError}
    />
  );
}
