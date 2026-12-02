-- Import functions for Phase 2a (master data + livestock).
-- Each function runs as a single transaction. Caller must be authenticated;
-- RLS policies apply because functions are SECURITY INVOKER.

-- ============================================================
-- Jenis ternak
-- ============================================================
create or replace function public.import_livestock_species(rows jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_total integer := coalesce(jsonb_array_length(rows), 0);
  v_inserted integer := 0;
begin
  if v_total = 0 then
    return jsonb_build_object('inserted', 0, 'skipped', 0);
  end if;

  if exists (
    select 1
    from (
      select upper(trim(r.code)) as code
      from jsonb_to_recordset(rows) as r(code text)
      group by 1
      having count(*) > 1
    ) d
  ) then
    raise exception 'Kode jenis ternak duplikat dalam file.';
  end if;

  insert into public.livestock_species (code, name, reproduction_types)
  select
    upper(trim(r.code)),
    trim(r.name),
    nullif(trim(r.reproduction_types), '')::public.reproduction_type_enum
  from jsonb_to_recordset(rows) as r(
    code text,
    name text,
    reproduction_types text
  )
  where not exists (
    select 1 from public.livestock_species s
    where s.code = upper(trim(r.code))
  );

  get diagnostics v_inserted = row_count;
  return jsonb_build_object(
    'inserted', v_inserted,
    'skipped', v_total - v_inserted
  );
end;
$$;

grant execute on function public.import_livestock_species(jsonb) to authenticated;

-- ============================================================
-- Ras ternak
-- ============================================================
create or replace function public.import_livestock_breeds(rows jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_total integer := coalesce(jsonb_array_length(rows), 0);
  v_inserted integer := 0;
begin
  if v_total = 0 then
    return jsonb_build_object('inserted', 0, 'skipped', 0);
  end if;

  if exists (
    select 1
    from (
      select
        upper(trim(r.species_code)) as species_code,
        case
          when nullif(upper(trim(r.code)), '') is not null
            then 'code:' || upper(trim(r.code))
          else 'name:' || lower(trim(r.name))
        end as key
      from jsonb_to_recordset(rows) as r(
        species_code text,
        code text,
        name text
      )
      group by 1, 2
      having count(*) > 1
    ) d
  ) then
    raise exception 'Ras duplikat dalam file.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(code text)
    where nullif(trim(r.code), '') is null
  ) then
    raise exception 'Kode ras wajib diisi pada salah satu baris.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(species_code text)
    where not exists (
      select 1 from public.livestock_species s
      where s.code = upper(trim(r.species_code))
    )
  ) then
    raise exception 'Kode jenis ternak tidak ditemukan pada salah satu baris.';
  end if;

  insert into public.livestock_breeds (species_id, code, name)
  select
    s.id,
    upper(trim(r.code)),
    trim(r.name)
  from jsonb_to_recordset(rows) as r(
    species_code text,
    code text,
    name text
  )
  join public.livestock_species s
    on s.code = upper(trim(r.species_code))
  where not exists (
    select 1
    from public.livestock_breeds b
    where b.species_id = s.id
      and (
        (
          nullif(upper(trim(r.code)), '') is not null
          and b.code = upper(trim(r.code))
        )
        or (
          nullif(upper(trim(r.code)), '') is null
          and b.code is null
          and lower(b.name) = lower(trim(r.name))
        )
      )
  );

  get diagnostics v_inserted = row_count;
  return jsonb_build_object(
    'inserted', v_inserted,
    'skipped', v_total - v_inserted
  );
end;
$$;

grant execute on function public.import_livestock_breeds(jsonb) to authenticated;

-- ============================================================
-- Jenis pakan
-- ============================================================
create or replace function public.import_feed_types(rows jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_total integer := coalesce(jsonb_array_length(rows), 0);
  v_inserted integer := 0;
begin
  if v_total = 0 then
    return jsonb_build_object('inserted', 0, 'skipped', 0);
  end if;

  if exists (
    select 1
    from (
      select lower(trim(r.name)) as name
      from jsonb_to_recordset(rows) as r(name text)
      group by 1
      having count(*) > 1
    ) d
  ) then
    raise exception 'Nama jenis pakan duplikat dalam file.';
  end if;

  insert into public.feed_types (name, unit, minimum_stock, is_active)
  select
    trim(r.name),
    trim(r.unit),
    coalesce(r.minimum_stock, 0),
    coalesce(r.is_active, true)
  from jsonb_to_recordset(rows) as r(
    name text,
    unit text,
    minimum_stock numeric,
    is_active boolean
  )
  where not exists (
    select 1 from public.feed_types f
    where lower(f.name) = lower(trim(r.name))
  );

  get diagnostics v_inserted = row_count;
  return jsonb_build_object(
    'inserted', v_inserted,
    'skipped', v_total - v_inserted
  );
end;
$$;

grant execute on function public.import_feed_types(jsonb) to authenticated;

-- ============================================================
-- Kategori produk
-- ============================================================
create or replace function public.import_product_categories(rows jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_total integer := coalesce(jsonb_array_length(rows), 0);
  v_inserted integer := 0;
begin
  if v_total = 0 then
    return jsonb_build_object('inserted', 0, 'skipped', 0);
  end if;

  if exists (
    select 1
    from (
      select lower(trim(r.name)) as name
      from jsonb_to_recordset(rows) as r(name text)
      group by 1
      having count(*) > 1
    ) d
  ) then
    raise exception 'Nama kategori produk duplikat dalam file.';
  end if;

  insert into public.product_categories (name, is_active)
  select trim(r.name), coalesce(r.is_active, true)
  from jsonb_to_recordset(rows) as r(name text, is_active boolean)
  where not exists (
    select 1 from public.product_categories c
    where lower(c.name) = lower(trim(r.name))
  );

  get diagnostics v_inserted = row_count;
  return jsonb_build_object(
    'inserted', v_inserted,
    'skipped', v_total - v_inserted
  );
end;
$$;

grant execute on function public.import_product_categories(jsonb) to authenticated;

-- ============================================================
-- Produk
-- ============================================================
create or replace function public.import_products(rows jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_total integer := coalesce(jsonb_array_length(rows), 0);
  v_inserted integer := 0;
begin
  if v_total = 0 then
    return jsonb_build_object('inserted', 0, 'skipped', 0);
  end if;

  if exists (
    select 1
    from (
      select
        case
          when nullif(upper(trim(r.sku)), '') is not null
            then 'sku:' || upper(trim(r.sku))
          else 'name:' || lower(trim(r.name))
        end as key
      from jsonb_to_recordset(rows) as r(sku text, name text)
      group by 1
      having count(*) > 1
    ) d
  ) then
    raise exception 'Produk duplikat dalam file.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(sku text)
    where nullif(trim(r.sku), '') is null
  ) then
    raise exception 'SKU wajib diisi pada salah satu baris.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(category text)
    where not exists (
      select 1 from public.product_categories c
      where lower(c.name) = lower(trim(r.category))
    )
  ) then
    raise exception 'Kategori produk tidak ditemukan pada salah satu baris.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(category text)
    join public.product_categories c
      on lower(c.name) = lower(trim(r.category))
    group by lower(trim(r.category))
    having count(*) > 1
  ) then
    raise exception 'Nama kategori produk ambigu; gunakan nama yang unik.';
  end if;

  insert into public.products (
    category_id,
    sku,
    name,
    unit,
    selling_price,
    is_active
  )
  select
    c.id,
    upper(trim(r.sku)),
    trim(r.name),
    trim(r.unit),
    coalesce(r.selling_price, 0),
    coalesce(r.is_active, true)
  from jsonb_to_recordset(rows) as r(
    category text,
    sku text,
    name text,
    unit text,
    selling_price numeric,
    is_active boolean
  )
  join public.product_categories c
    on lower(c.name) = lower(trim(r.category))
  where not exists (
    select 1
    from public.products p
    where p.sku = upper(trim(r.sku))
  );

  get diagnostics v_inserted = row_count;
  return jsonb_build_object(
    'inserted', v_inserted,
    'skipped', v_total - v_inserted
  );
end;
$$;

grant execute on function public.import_products(jsonb) to authenticated;

-- ============================================================
-- Kategori pembelian
-- ============================================================
create or replace function public.import_purchase_categories(rows jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_total integer := coalesce(jsonb_array_length(rows), 0);
  v_inserted integer := 0;
begin
  if v_total = 0 then
    return jsonb_build_object('inserted', 0, 'skipped', 0);
  end if;

  if exists (
    select 1
    from (
      select lower(trim(r.name)) as name
      from jsonb_to_recordset(rows) as r(name text)
      group by 1
      having count(*) > 1
    ) d
  ) then
    raise exception 'Nama kategori pembelian duplikat dalam file.';
  end if;

  insert into public.purchase_categories (name, is_active)
  select trim(r.name), coalesce(r.is_active, true)
  from jsonb_to_recordset(rows) as r(name text, is_active boolean)
  where not exists (
    select 1 from public.purchase_categories c
    where lower(c.name) = lower(trim(r.name))
  );

  get diagnostics v_inserted = row_count;
  return jsonb_build_object(
    'inserted', v_inserted,
    'skipped', v_total - v_inserted
  );
end;
$$;

grant execute on function public.import_purchase_categories(jsonb) to authenticated;

-- ============================================================
-- Ternak individu
-- ============================================================
create or replace function public.import_livestock(rows jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_total integer := coalesce(jsonb_array_length(rows), 0);
  v_inserted integer := 0;
  v_inserted_tags text[] := '{}';
begin
  if v_total = 0 then
    return jsonb_build_object('inserted', 0, 'skipped', 0);
  end if;

  if exists (
    select 1
    from (
      select upper(trim(r.tag_code)) as tag_code
      from jsonb_to_recordset(rows) as r(tag_code text)
      group by 1
      having count(*) > 1
    ) d
  ) then
    raise exception 'Tag code duplikat dalam file.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(species_code text)
    where not exists (
      select 1 from public.livestock_species s
      where s.code = upper(trim(r.species_code))
    )
  ) then
    raise exception 'Kode jenis ternak tidak ditemukan pada salah satu baris.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(
      species_code text,
      breed_code text
    )
    where nullif(upper(trim(r.breed_code)), '') is not null
      and not exists (
        select 1
        from public.livestock_breeds b
        join public.livestock_species s on s.id = b.species_id
        where s.code = upper(trim(r.species_code))
          and b.code = upper(trim(r.breed_code))
      )
  ) then
    raise exception 'Kode ras tidak ditemukan pada salah satu baris.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(
      tag_code text,
      species_code text,
      breed_code text,
      breed_name text
    )
    join public.livestock_species s
      on s.code = upper(trim(r.species_code))
    join public.livestock_breeds b
      on b.species_id = s.id
     and lower(b.name) = lower(trim(r.breed_name))
    where nullif(upper(trim(r.breed_code)), '') is null
      and nullif(trim(r.breed_name), '') is not null
    group by upper(trim(r.tag_code))
    having count(*) > 1
  ) then
    raise exception 'Nama ras ambigu pada salah satu baris; gunakan kode ras.';
  end if;

  with ins as (
    insert into public.livestock (
      tag_code,
      species_id,
      breed_id,
      sex,
      birth_date,
      acquisition_date,
      acquisition_type,
      status,
      notes
    )
    select
      trim(r.tag_code),
      s.id,
      b.id,
      lower(trim(r.sex)),
      nullif(trim(r.birth_date), '')::date,
      nullif(trim(r.acquisition_date), '')::date,
      nullif(lower(trim(r.acquisition_type)), ''),
      coalesce(nullif(lower(trim(r.status)), ''), 'active'),
      nullif(trim(r.notes), '')
    from jsonb_to_recordset(rows) as r(
      tag_code text,
      species_code text,
      breed_code text,
      breed_name text,
      sex text,
      birth_date text,
      acquisition_date text,
      acquisition_type text,
      status text,
      notes text
    )
    join public.livestock_species s
      on s.code = upper(trim(r.species_code))
    left join public.livestock_breeds b
      on b.species_id = s.id
     and (
       (
         nullif(upper(trim(r.breed_code)), '') is not null
         and b.code = upper(trim(r.breed_code))
       )
       or (
         nullif(upper(trim(r.breed_code)), '') is null
         and nullif(trim(r.breed_name), '') is not null
         and lower(b.name) = lower(trim(r.breed_name))
       )
     )
    where not exists (
      select 1 from public.livestock l
      where lower(l.tag_code) = lower(trim(r.tag_code))
    )
    returning tag_code
  )
  select coalesce(array_agg(tag_code), '{}')
  into v_inserted_tags
  from ins;

  v_inserted := coalesce(array_length(v_inserted_tags, 1), 0);

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(
      tag_code text,
      mother_tag text,
      father_tag text
    )
    where trim(r.tag_code) = any(v_inserted_tags)
      and (
        (
          nullif(trim(r.mother_tag), '') is not null
          and not exists (
            select 1 from public.livestock l
            where lower(l.tag_code) = lower(trim(r.mother_tag))
          )
        )
        or (
          nullif(trim(r.father_tag), '') is not null
          and not exists (
            select 1 from public.livestock l
            where lower(l.tag_code) = lower(trim(r.father_tag))
          )
        )
      )
  ) then
    raise exception 'Induk tidak ditemukan. Sertakan induk di file yang sama atau import terlebih dahulu.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(
      tag_code text,
      mother_tag text,
      father_tag text
    )
    where trim(r.tag_code) = any(v_inserted_tags)
      and (
        (
          nullif(trim(r.mother_tag), '') is not null
          and exists (
            select 1 from public.livestock l
            where lower(l.tag_code) = lower(trim(r.mother_tag))
              and l.sex <> 'female'
          )
        )
        or (
          nullif(trim(r.father_tag), '') is not null
          and exists (
            select 1 from public.livestock l
            where lower(l.tag_code) = lower(trim(r.father_tag))
              and l.sex <> 'male'
          )
        )
      )
  ) then
    raise exception 'Jenis kelamin induk tidak sesuai.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(
      tag_code text,
      mother_tag text,
      father_tag text
    )
    where trim(r.tag_code) = any(v_inserted_tags)
      and (
        lower(trim(r.mother_tag)) = lower(trim(r.tag_code))
        or lower(trim(r.father_tag)) = lower(trim(r.tag_code))
      )
  ) then
    raise exception 'Ternak tidak boleh menjadi induk dirinya sendiri.';
  end if;

  update public.livestock l
  set
    mother_id = m.id,
    father_id = f.id
  from jsonb_to_recordset(rows) as r(
    tag_code text,
    mother_tag text,
    father_tag text
  )
  left join public.livestock m
    on lower(m.tag_code) = lower(nullif(trim(r.mother_tag), ''))
  left join public.livestock f
    on lower(f.tag_code) = lower(nullif(trim(r.father_tag), ''))
  where l.tag_code = trim(r.tag_code)
    and l.tag_code = any(v_inserted_tags);

  return jsonb_build_object(
    'inserted', v_inserted,
    'skipped', v_total - v_inserted
  );
end;
$$;

grant execute on function public.import_livestock(jsonb) to authenticated;

-- ============================================================
-- Batch ternak
-- ============================================================
create or replace function public.import_livestock_batches(rows jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_total integer := coalesce(jsonb_array_length(rows), 0);
  v_inserted integer := 0;
begin
  if v_total = 0 then
    return jsonb_build_object('inserted', 0, 'skipped', 0);
  end if;

  if exists (
    select 1
    from (
      select upper(trim(r.batch_code)) as batch_code
      from jsonb_to_recordset(rows) as r(batch_code text)
      group by 1
      having count(*) > 1
    ) d
  ) then
    raise exception 'Kode batch duplikat dalam file.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(species_code text)
    where not exists (
      select 1 from public.livestock_species s
      where s.code = upper(trim(r.species_code))
    )
  ) then
    raise exception 'Kode jenis ternak tidak ditemukan pada salah satu baris.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(
      species_code text,
      breed_code text
    )
    where nullif(upper(trim(r.breed_code)), '') is not null
      and not exists (
        select 1
        from public.livestock_breeds b
        join public.livestock_species s on s.id = b.species_id
        where s.code = upper(trim(r.species_code))
          and b.code = upper(trim(r.breed_code))
      )
  ) then
    raise exception 'Kode ras tidak ditemukan pada salah satu baris.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(
      batch_code text,
      species_code text,
      breed_code text,
      breed_name text
    )
    join public.livestock_species s
      on s.code = upper(trim(r.species_code))
    join public.livestock_breeds b
      on b.species_id = s.id
     and lower(b.name) = lower(trim(r.breed_name))
    where nullif(upper(trim(r.breed_code)), '') is null
      and nullif(trim(r.breed_name), '') is not null
    group by upper(trim(r.batch_code))
    having count(*) > 1
  ) then
    raise exception 'Nama ras ambigu pada salah satu baris; gunakan kode ras.';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(rows) as r(
      acquisition_date text,
      acquisition_type text
    )
    where nullif(trim(r.acquisition_date), '') is null
       or nullif(trim(r.acquisition_type), '') is null
  ) then
    raise exception 'Tanggal perolehan dan cara perolehan wajib diisi.';
  end if;

  insert into public.livestock_batches (
    batch_code,
    species_id,
    breed_id,
    quantity,
    acquisition_date,
    acquisition_type,
    status,
    notes
  )
  select
    trim(r.batch_code),
    s.id,
    b.id,
    coalesce(r.quantity, 0),
    trim(r.acquisition_date)::date,
    lower(trim(r.acquisition_type)),
    coalesce(nullif(lower(trim(r.status)), ''), 'active'),
    nullif(trim(r.notes), '')
  from jsonb_to_recordset(rows) as r(
    batch_code text,
    species_code text,
    breed_code text,
    breed_name text,
    quantity integer,
    acquisition_date text,
    acquisition_type text,
    status text,
    notes text
  )
  join public.livestock_species s
    on s.code = upper(trim(r.species_code))
  left join public.livestock_breeds b
    on b.species_id = s.id
   and (
     (
       nullif(upper(trim(r.breed_code)), '') is not null
       and b.code = upper(trim(r.breed_code))
     )
     or (
       nullif(upper(trim(r.breed_code)), '') is null
       and nullif(trim(r.breed_name), '') is not null
       and lower(b.name) = lower(trim(r.breed_name))
     )
   )
  where not exists (
    select 1 from public.livestock_batches lb
    where lower(lb.batch_code) = lower(trim(r.batch_code))
  );

  get diagnostics v_inserted = row_count;
  return jsonb_build_object(
    'inserted', v_inserted,
    'skipped', v_total - v_inserted
  );
end;
$$;

grant execute on function public.import_livestock_batches(jsonb) to authenticated;

-- Batasi eksekusi ke pengguna terautentikasi (RLS tetap berlaku karena
-- fungsi bersifat SECURITY INVOKER).
revoke all on function public.import_livestock_species(jsonb) from public, anon;
revoke all on function public.import_livestock_breeds(jsonb) from public, anon;
revoke all on function public.import_feed_types(jsonb) from public, anon;
revoke all on function public.import_product_categories(jsonb) from public, anon;
revoke all on function public.import_products(jsonb) from public, anon;
revoke all on function public.import_purchase_categories(jsonb) from public, anon;
revoke all on function public.import_livestock(jsonb) from public, anon;
revoke all on function public.import_livestock_batches(jsonb) from public, anon;

notify pgrst, 'reload schema';
