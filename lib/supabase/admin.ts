import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";

/**
 * Server-only Supabase admin client (secret/service-role key).
 *
 * Used exclusively for Auth Admin operations (list/create/delete users) from
 * the Pengguna module. It bypasses RLS, so callers MUST be authenticated and
 * authorized by the server action before using it. Never import this module
 * from a Client Component.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error(
      "SUPABASE_SECRET_KEY belum dikonfigurasi. Tambahkan service role key ke .env.local untuk mengelola pengguna.",
    );
  }

  return createClient<Database>(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
