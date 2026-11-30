import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth/login-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Masuk",
};

function safeNextPath(value: string | undefined): string {
  if (!value) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  if (value === "/login" || value.startsWith("/login?")) return "/";
  return value;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/");
  }

  const { next } = await searchParams;

  return (
    <main className="relative min-h-dvh overflow-hidden bg-brand-900">
      {/* Background image */}
      <div
        aria-hidden
        className="absolute inset-0 bg-no-repeat opacity-15 bg-cover"
        style={{
          backgroundImage: "url('/images/ismaya-farm-inside.jpg')",
          backgroundSize: "100%",
          backgroundPosition: "center 10%",
        }}
      />

      {/* Brand overlay */}
      <div aria-hidden className="absolute inset-0 bg-brand-900/80" />

      <LoginForm nextPath={safeNextPath(next)} />
    </main>
  );
}
