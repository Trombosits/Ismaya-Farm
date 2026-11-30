import { redirect } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import type { SessionUser } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

function initialsOf(name: string, email: string): string {
  const source = name.trim() || email.trim();
  if (!source) return "?";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const email = user.email ?? "";
  const metadata = user.user_metadata ?? {};
  const rawName =
    (typeof metadata.full_name === "string" && metadata.full_name.trim()) ||
    (typeof metadata.name === "string" && metadata.name.trim()) ||
    email.split("@")[0] ||
    "Pengguna";
  const name = String(rawName);
  const role =
    typeof user.app_metadata?.role === "string" && user.app_metadata.role
      ? String(user.app_metadata.role)
      : "Administrator";

  const sessionUser: SessionUser = {
    id: user.id,
    name,
    email,
    role,
    initials: initialsOf(name, email),
  };

  return <AppShell user={sessionUser}>{children}</AppShell>;
}
