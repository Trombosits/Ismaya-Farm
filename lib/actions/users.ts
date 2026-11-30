"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

import type { ActionState } from "./types";

const createUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama wajib diisi.")
    .max(100, "Nama maksimal 100 karakter."),
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi.")
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Format email tidak valid."),
  password: z.string().min(8, "Password minimal 8 karakter."),
});

function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !result[key]) {
      result[key] = issue.message;
    }
  }
  return result;
}

async function getCurrentUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function createUser(formData: FormData): Promise<ActionState> {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return { ok: false, message: "Sesi tidak valid. Silakan masuk kembali." };
  }

  const parsed = createUserSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa kembali data yang diisi.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  try {
    const admin = createAdminClient();
    const { error } = await admin.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: { full_name: parsed.data.name },
    });

    if (error) {
      const normalized = error.message.toLowerCase();
      if (
        normalized.includes("already") ||
        normalized.includes("registered") ||
        normalized.includes("exists")
      ) {
        return {
          ok: false,
          message: "Email sudah terdaftar.",
          fieldErrors: { email: "Email sudah terdaftar." },
        };
      }
      if (normalized.includes("password")) {
        return {
          ok: false,
          message: "Password tidak memenuhi syarat.",
          fieldErrors: { password: "Password tidak memenuhi syarat." },
        };
      }
      return { ok: false, message: `Gagal menambah pengguna: ${error.message}` };
    }

    revalidatePath("/settings/users");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal menambah pengguna. Periksa konfigurasi server.",
    };
  }
}

export async function deleteUser(userId: string): Promise<ActionState> {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return { ok: false, message: "Sesi tidak valid. Silakan masuk kembali." };
  }

  if (userId === currentUser.id) {
    return {
      ok: false,
      message: "Anda tidak dapat menghapus akun Anda sendiri.",
    };
  }

  try {
    const admin = createAdminClient();

    const { data, error: readError } = await admin.auth.admin.getUserById(userId);
    if (readError || !data.user) {
      return { ok: false, message: "Pengguna tidak ditemukan." };
    }

    const primaryEmail = process.env.PRIMARY_USER_EMAIL?.trim().toLowerCase();
    if (
      primaryEmail &&
      data.user.email &&
      data.user.email.trim().toLowerCase() === primaryEmail
    ) {
      return { ok: false, message: "Akun utama tidak dapat dihapus." };
    }

    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) {
      return { ok: false, message: `Gagal menghapus pengguna: ${error.message}` };
    }

    revalidatePath("/settings/users");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal menghapus pengguna. Periksa konfigurasi server.",
    };
  }
}
