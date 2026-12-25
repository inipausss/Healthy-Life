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
