-- Jalankan sekali di Supabase: SQL Editor
create table if not exists public.user_data (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.user_data enable row level security;
create policy "data sendiri" on public.user_data for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.user_data to authenticated;

-- Hapus akun dari dalam app: pengguna hanya bisa menghapus dirinya sendiri; datanya ikut terhapus (on delete cascade)
create or replace function public.hapus_akun() returns void
  language sql security definer set search_path = ''
  as $$ delete from auth.users where id = (select auth.uid()) $$;
revoke all on function public.hapus_akun() from public, anon;
grant execute on function public.hapus_akun() to authenticated;

-- Laporan error dari app: pengguna hanya bisa menambah, kamu membacanya di Table Editor
create table if not exists public.galat (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  waktu timestamptz not null default now(),
  pesan text not null check (char_length(pesan) <= 500),
  info text check (char_length(info) <= 200)
);
alter table public.galat enable row level security;
create policy "tambah sendiri" on public.galat for insert to authenticated
  with check ((select auth.uid()) = user_id);
revoke all on public.galat from anon, authenticated;
grant insert on public.galat to authenticated;
