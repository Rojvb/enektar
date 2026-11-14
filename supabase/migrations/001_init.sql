-- Énektár – adatbázis séma
--
-- Futtasd a Supabase SQL Editorban: nyisd meg a projektet a supabase.com-on,
-- bal oldalt "SQL Editor" → "New query", másold be ennek a fájlnak a teljes
-- tartalmát, majd kattints a "Run" gombra.
--
-- A szkript többször is lefuttatható: a már létező táblákat, indexeket,
-- szabályokat nem hozza létre újra, és adatot nem töröl.
--
-- Mit hoz létre:
--   * táblák: songs (énekek), tags (címkék), song_tags, setlists (próbalisták),
--     setlist_items
--   * jogosultságok (RLS): olvasni bárki tud a linkkel, írni csak a
--     bejelentkezett szerkesztő
--   * "pdfs" tárhely a PDF fájloknak (nyilvánosan olvasható)

-- ---------------------------------------------------------------------------
-- Tables

create table if not exists public.songs (
  id              uuid primary key default gen_random_uuid(),
  title           text not null,
  tempo           text not null check (tempo in ('gyors', 'lassu')),
  key             text,
  notes           text,
  link            text,
  lyrics_pdf_path text,
  chords_pdf_path text,
  chordpro        text,
  search_text     text not null default '',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.tags (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  created_at timestamptz not null default now()
);

create unique index if not exists tags_name_lower_idx on public.tags (lower(name));

create table if not exists public.song_tags (
  song_id uuid not null references public.songs (id) on delete cascade,
  tag_id  uuid not null references public.tags (id) on delete cascade,
  primary key (song_id, tag_id)
);

create index if not exists song_tags_tag_id_idx on public.song_tags (tag_id);

create table if not exists public.setlists (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  date       date,
  created_at timestamptz not null default now()
);

create table if not exists public.setlist_items (
  id         uuid primary key default gen_random_uuid(),
  setlist_id uuid not null references public.setlists (id) on delete cascade,
  song_id    uuid not null references public.songs (id) on delete cascade,
  position   int not null,
  transpose  smallint not null default 0 check (transpose between -11 and 11)
);

create index if not exists setlist_items_setlist_position_idx
  on public.setlist_items (setlist_id, position);
create index if not exists setlist_items_song_id_idx on public.setlist_items (song_id);

-- ---------------------------------------------------------------------------
-- updated_at trigger on songs

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists songs_set_updated_at on public.songs;
create trigger songs_set_updated_at
  before update on public.songs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row level security: everyone can read, only signed-in editor can write.

alter table public.songs         enable row level security;
alter table public.tags          enable row level security;
alter table public.song_tags     enable row level security;
alter table public.setlists      enable row level security;
alter table public.setlist_items enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['songs', 'tags', 'song_tags', 'setlists', 'setlist_items'] loop
    execute format('drop policy if exists "%1$s_select" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_insert" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_update" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_delete" on public.%1$I', t);

    execute format(
      'create policy "%1$s_select" on public.%1$I for select to anon, authenticated using (true)', t);
    execute format(
      'create policy "%1$s_insert" on public.%1$I for insert to authenticated with check (true)', t);
    execute format(
      'create policy "%1$s_update" on public.%1$I for update to authenticated using (true) with check (true)', t);
    execute format(
      'create policy "%1$s_delete" on public.%1$I for delete to authenticated using (true)', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage: public bucket "pdfs"

insert into storage.buckets (id, name, public)
values ('pdfs', 'pdfs', true)
on conflict (id) do nothing;

drop policy if exists "pdfs_public_read" on storage.objects;
create policy "pdfs_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'pdfs');

drop policy if exists "pdfs_insert" on storage.objects;
create policy "pdfs_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'pdfs');

drop policy if exists "pdfs_update" on storage.objects;
create policy "pdfs_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'pdfs')
  with check (bucket_id = 'pdfs');

drop policy if exists "pdfs_delete" on storage.objects;
create policy "pdfs_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'pdfs');
