create table if not exists public.complaints (
  ticket text primary key
    check (ticket ~ '^PCD-[0-9]{8}-[A-F0-9]{16}$'),
  name varchar(80) not null,
  contact varchar(100) not null,
  type varchar(30) not null
    check (type in ('Pengaduan', 'Kritik', 'Saran', 'Apresiasi')),
  subject varchar(120) not null,
  message varchar(2000) not null,
  status varchar(30) not null default 'Menunggu Verifikasi'
    check (status in ('Menunggu Verifikasi', 'Diproses', 'Menunggu Informasi', 'Selesai')),
  created_at timestamptz not null default now()
);

create index if not exists complaints_created_at_idx
  on public.complaints (created_at desc);
create index if not exists complaints_status_idx
  on public.complaints (status);

create table if not exists public.complaint_history (
  id uuid primary key default gen_random_uuid(),
  ticket text not null references public.complaints(ticket) on delete cascade,
  status varchar(30) not null
    check (status in ('Menunggu Verifikasi', 'Diproses', 'Menunggu Informasi', 'Selesai')),
  note varchar(1000) not null,
  created_at timestamptz not null default now()
);

create index if not exists complaint_history_ticket_created_at_idx
  on public.complaint_history (ticket, created_at desc);

create or replace function public.log_new_complaint()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.complaint_history (ticket, status, note)
  values (new.ticket, new.status, 'Laporan diterima.');
  return new;
end;
$$;

create or replace function public.log_complaint_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    insert into public.complaint_history (ticket, status, note)
    values (new.ticket, new.status, 'Status laporan diperbarui.');
  end if;
  return new;
end;
$$;

drop trigger if exists complaints_log_new on public.complaints;
create trigger complaints_log_new
after insert on public.complaints
for each row execute function public.log_new_complaint();

drop trigger if exists complaints_log_status_change on public.complaints;
create trigger complaints_log_status_change
after update of status on public.complaints
for each row execute function public.log_complaint_status_change();

alter table public.complaints enable row level security;
alter table public.complaint_history enable row level security;

revoke all on public.complaints from anon, authenticated;
revoke all on public.complaint_history from anon, authenticated;

grant insert (ticket, name, contact, type, subject, message)
  on public.complaints to anon;
grant select, update (status) on public.complaints to authenticated;
grant select, insert on public.complaint_history to authenticated;

drop policy if exists "Public can submit complaints" on public.complaints;
create policy "Public can submit complaints"
  on public.complaints
  for insert
  to anon
  with check (status = 'Menunggu Verifikasi');

drop policy if exists "Admins can read complaints" on public.complaints;
create policy "Admins can read complaints"
  on public.complaints
  for select
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can update complaint status" on public.complaints;
create policy "Admins can update complaint status"
  on public.complaints
  for update
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can read complaint history" on public.complaint_history;
create policy "Admins can read complaint history"
  on public.complaint_history
  for select
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can add complaint notes" on public.complaint_history;
create policy "Admins can add complaint notes"
  on public.complaint_history
  for insert
  to authenticated
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create or replace function public.track_complaint(p_ticket text)
returns table (
  ticket text,
  type text,
  subject text,
  status text,
  created_at timestamptz,
  history jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.ticket,
    c.type::text,
    c.subject::text,
    c.status::text,
    c.created_at,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'status', h.status,
            'note', h.note,
            'at', h.created_at
          )
          order by h.created_at desc
        )
        from public.complaint_history as h
        where h.ticket = c.ticket
      ),
      '[]'::jsonb
    )
  from public.complaints as c
  where c.ticket = p_ticket
  limit 1;
$$;

revoke all on function public.track_complaint(text) from public;
grant execute on function public.track_complaint(text) to anon, authenticated;
