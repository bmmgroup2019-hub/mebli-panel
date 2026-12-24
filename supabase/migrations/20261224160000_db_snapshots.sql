-- Нічна копія даних усередині бази: знімок load_data() у закритій схемі, зберігаються останні 60 днів.
-- Рятує від випадкового видалення; від втрати всього проекту — копії на ноутбуці (scripts/backup.mjs).
-- Окремим файлом, а не в схемі: pg_cron немає в тимчасовій базі для перевірок (PGlite).

create schema backup;

create table backup.snapshots (
  id bigint generated always as identity primary key,
  taken_at timestamptz not null default now(),
  version bigint not null, -- версія даних (app_version) на час знімка
  data jsonb not null -- те саме, що віддає public.load_data()
);
create index on backup.snapshots (taken_at);
alter table backup.snapshots enable row level security;

-- Знімок, і лише після вдалого — прибрати старші за 60 днів. Порожню базу не знімає: інакше порожні копії
-- з часом витіснили б справжні.
create function backup.take() returns bigint
language plpgsql set search_path = '' as $$
declare
  snapshot jsonb := public.load_data();
  new_id bigint;
begin
  if jsonb_array_length(snapshot -> 'people') = 0 or jsonb_array_length(snapshot -> 'stages') = 0 then
    raise exception 'База порожня: немає людей або етапів, копію не зроблено';
  end if;
  insert into backup.snapshots (version, data) values ((snapshot ->> 'version')::bigint, snapshot) returning id into new_id;
  delete from backup.snapshots where taken_at < now() - interval '60 days';
  return new_id;
end;
$$;

-- Ні браузер, ні сервер сайту сюди не ходять: лише власник бази.
revoke all on schema backup from public, anon, authenticated, service_role;
revoke all on all tables in schema backup from public, anon, authenticated, service_role;
revoke all on function backup.take() from public, anon, authenticated, service_role;

-- Розклад: 00:30 UTC — 02:30 взимку й 03:30 влітку за Києвом.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('nightly-snapshot', '30 0 * * *', 'select backup.take()');
