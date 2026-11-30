-- ============================================================================
-- Auth-only RLS
--
-- Replaces the temporary permissive `anon` policies with policies that require
-- an authenticated Supabase session. The publishable (anon) key can no longer
-- read or write application data directly; the app uses the authenticated
-- session cookie after login.
--
-- IMPORTANT: create at least one user in Supabase (Authentication -> Users)
-- BEFORE applying this migration, otherwise nobody can log in to seed users.
-- ============================================================================

do $$
declare
  tbl text;
begin
  for tbl in
    select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', tbl);

    -- Remove the previous development-only policies.
    execute format('drop policy if exists %I on public.%I', 'dev_all_' || tbl, tbl);

    -- Recreate as authenticated-only (idempotent).
    execute format('drop policy if exists %I on public.%I', 'auth_all_' || tbl, tbl);
    execute format(
      'create policy %I on public.%I for all to authenticated using (true) with check (true)',
      'auth_all_' || tbl, tbl
    );
  end loop;
end $$;

notify pgrst, 'reload schema';
