-- Hubungkan catatan kelahiran dengan data perkawinan.
-- Satu data perkawinan hanya boleh memiliki satu catatan kelahiran.
-- Data kelahiran lama dibiarkan tanpa tautan (reproduction_id null).

alter table public.birth_records
  add column if not exists reproduction_id bigint
    references public.livestock_reproduction_records (id)
    on delete restrict;

create unique index if not exists birth_records_reproduction_id_key
  on public.birth_records (reproduction_id)
  where reproduction_id is not null;

notify pgrst, 'reload schema';
