-- Sumber stok masuk non-pembelian: produksi sendiri / hibah / saldo awal.
-- Tabel tetap satu ledger; hanya nilai reference_type yang ditambah.

do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select conname
    from pg_constraint
    where conrelid = 'public.feed_inventory_transactions'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%reference_type%'
  loop
    execute format(
      'alter table public.feed_inventory_transactions drop constraint %I',
      constraint_name
    );
  end loop;
end $$;

alter table public.feed_inventory_transactions
  add constraint feed_inventory_transactions_reference_type_check
  check (reference_type in ('feed_purchase', 'feed_usage', 'feed_production'));

notify pgrst, 'reload schema';
