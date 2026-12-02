-- Unique constraints + breed FKs for data integrity.
-- Preflight failures abort the migration so duplicates/orphans can be cleaned
-- manually before constraints are installed.

do $$
declare
  v_detail text;
begin
  select string_agg(format('%s (%sx)', value, jumlah), ', ')
  into v_detail
  from (
    select lower(tag_code) as value, count(*) as jumlah
    from public.livestock
    group by 1
    having count(*) > 1
  ) d;

  if v_detail is not null then
    raise exception 'Duplikat tag_code: %', v_detail;
  end if;

  select string_agg(format('%s (%sx)', value, jumlah), ', ')
  into v_detail
  from (
    select lower(batch_code) as value, count(*) as jumlah
    from public.livestock_batches
    group by 1
    having count(*) > 1
  ) d;

  if v_detail is not null then
    raise exception 'Duplikat batch_code: %', v_detail;
  end if;

  select string_agg(format('%s (%sx)', value, jumlah), ', ')
  into v_detail
  from (
    select upper(code) as value, count(*) as jumlah
    from public.livestock_species
    group by 1
    having count(*) > 1
  ) d;

  if v_detail is not null then
    raise exception 'Duplikat kode jenis ternak: %', v_detail;
  end if;

  select string_agg(format('%s/%s (%sx)', species_id, value, jumlah), ', ')
  into v_detail
  from (
    select species_id, upper(coalesce(code, '')) as value, count(*) as jumlah
    from public.livestock_breeds
    group by 1, 2
    having count(*) > 1
  ) d;

  if v_detail is not null then
    raise exception 'Duplikat kode ras: %', v_detail;
  end if;

  select string_agg(format('%s (%sx)', value, jumlah), ', ')
  into v_detail
  from (
    select upper(coalesce(sku, '')) as value, count(*) as jumlah
    from public.products
    group by 1
    having count(*) > 1
  ) d;

  if v_detail is not null then
    raise exception 'Duplikat SKU produk: %', v_detail;
  end if;

  select string_agg(format('%s (%sx)', value, jumlah), ', ')
  into v_detail
  from (
    select lower(coalesce(invoice_number, '')) as value, count(*) as jumlah
    from public.sales
    group by 1
    having count(*) > 1
  ) d;

  if v_detail is not null then
    raise exception 'Duplikat nomor invoice: %', v_detail;
  end if;

  select string_agg(format('livestock#%s -> breed_id %s', id, breed_id), ', ')
  into v_detail
  from public.livestock l
  where l.breed_id is not null
    and not exists (
      select 1 from public.livestock_breeds b where b.id = l.breed_id
    );

  if v_detail is not null then
    raise exception 'Referensi breed_id tidak valid: %', v_detail;
  end if;

  select string_agg(format('batch#%s -> breed_id %s', id, breed_id), ', ')
  into v_detail
  from public.livestock_batches lb
  where lb.breed_id is not null
    and not exists (
      select 1 from public.livestock_breeds b where b.id = lb.breed_id
    );

  if v_detail is not null then
    raise exception 'Referensi breed_id batch tidak valid: %', v_detail;
  end if;
end $$;

-- Plain unique indexes (required by ON CONFLICT in import functions).
create unique index if not exists livestock_tag_code_key
  on public.livestock (tag_code);
create unique index if not exists livestock_batches_batch_code_key
  on public.livestock_batches (batch_code);
create unique index if not exists livestock_species_code_key
  on public.livestock_species (code);
create unique index if not exists livestock_breeds_species_id_code_key
  on public.livestock_breeds (species_id, code);
create unique index if not exists products_sku_key
  on public.products (sku)
  where sku is not null;
create unique index if not exists sales_invoice_number_key
  on public.sales (invoice_number)
  where invoice_number is not null;

-- Case-insensitive guards.
create unique index if not exists livestock_tag_code_upper_key
  on public.livestock (upper(tag_code));
create unique index if not exists livestock_batches_batch_code_upper_key
  on public.livestock_batches (upper(batch_code));
create unique index if not exists livestock_species_code_upper_key
  on public.livestock_species (upper(code));
create unique index if not exists livestock_breeds_species_code_upper_key
  on public.livestock_breeds (species_id, upper(code))
  where code is not null;
create unique index if not exists products_sku_upper_key
  on public.products (upper(sku))
  where sku is not null;
create unique index if not exists sales_invoice_number_upper_key
  on public.sales (upper(invoice_number))
  where invoice_number is not null;

-- Breed FKs: prevent deleting a breed that is still used.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'fk_livestock_breed'
  ) then
    alter table public.livestock
      add constraint fk_livestock_breed
      foreign key (breed_id) references public.livestock_breeds (id)
      on update cascade on delete restrict;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'fk_livestock_batches_breed'
  ) then
    alter table public.livestock_batches
      add constraint fk_livestock_batches_breed
      foreign key (breed_id) references public.livestock_breeds (id)
      on update cascade on delete restrict;
  end if;
end $$;

notify pgrst, 'reload schema';
