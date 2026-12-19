-- WillowTrace schema: tables, triggers, RLS, public verification function.
-- Run this whole file once in Supabase > SQL Editor.

create extension if not exists pgcrypto;

do $$ begin
  create type public.user_role as enum ('sawmill','factory','admin');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null,
  name text not null,
  phone text,
  business_name text,
  village text,
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.logs (
  id uuid primary key,
  sawmill_id uuid not null references public.profiles(id),
  source_village text not null,
  tree_owner text,
  girth_cm numeric not null check (girth_cm > 0),
  length_cm numeric not null check (length_cm > 0),
  volume_cm3 numeric not null,
  est_clefts integer not null default 0,
  logged_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.batches (
  id uuid primary key,
  code text not null unique,
  sawmill_id uuid not null references public.profiles(id),
  cleft_count integer not null check (cleft_count > 0),
  grade_a integer not null default 0,
  grade_b integer not null default 0,
  grade_c integer not null default 0,
  created_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.batch_logs (
  id uuid primary key,
  batch_id uuid not null references public.batches(id),
  log_id uuid not null references public.logs(id),
  sawmill_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (batch_id, log_id)
);

create table if not exists public.sales (
  id uuid primary key,
  batch_id uuid not null references public.batches(id),
  seller_id uuid not null references public.profiles(id),
  buyer_id uuid not null references public.profiles(id),
  quantity integer not null check (quantity > 0),
  price_per_cleft numeric not null check (price_per_cleft >= 0),
  total numeric not null,
  paid_amount numeric not null default 0 check (paid_amount >= 0),
  status text not null default 'pending' check (status in ('pending','confirmed','rejected')),
  flagged boolean not null default false,
  notes text,
  sold_on date not null default current_date,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.seasoning_readings (
  id uuid primary key,
  batch_id uuid not null references public.batches(id),
  factory_id uuid not null references public.profiles(id),
  moisture_pct numeric not null check (moisture_pct >= 0 and moisture_pct <= 100),
  target_pct numeric not null default 14,
  read_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bats (
  id uuid primary key,
  code text not null unique,
  batch_id uuid not null references public.batches(id),
  maker_id uuid not null references public.profiles(id),
  model text,
  weight_g numeric,
  made_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid,
  table_name text not null,
  row_id uuid,
  op text not null,
  data jsonb,
  at timestamptz not null default now()
);

create index if not exists idx_logs_sawmill on public.logs(sawmill_id);
create index if not exists idx_batches_sawmill on public.batches(sawmill_id);
create index if not exists idx_sales_batch on public.sales(batch_id);
create index if not exists idx_sales_seller on public.sales(seller_id);
create index if not exists idx_sales_buyer on public.sales(buyer_id);
create index if not exists idx_readings_batch on public.seasoning_readings(batch_id);
create index if not exists idx_bats_batch on public.bats(batch_id);
create index if not exists idx_updated_logs on public.logs(updated_at);
create index if not exists idx_updated_batches on public.batches(updated_at);
create index if not exists idx_updated_sales on public.sales(updated_at);

-- ---------- helper functions ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and approved)
$$;

create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and approved)
$$;

-- ---------- triggers ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','logs','batches','batch_logs','sales','seasoning_readings','bats'] loop
    execute format('drop trigger if exists trg_updated_at on public.%I', t);
    execute format('create trigger trg_updated_at before insert or update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

create or replace function public.profile_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.approved := false;
    if new.role = 'admin' then raise exception 'cannot self-assign admin'; end if;
  else
    new.role := old.role;
    new.approved := old.approved;
  end if;
  return new;
end $$;
drop trigger if exists trg_profile_guard on public.profiles;
create trigger trg_profile_guard before insert or update on public.profiles
  for each row execute function public.profile_guard();

create or replace function public.sales_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare already integer; cap integer;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.status := 'pending';
      new.confirmed_at := null;
    end if;
  elsif auth.uid() is not null and not public.is_admin() then
    if auth.uid() = old.buyer_id and auth.uid() <> old.seller_id then
      -- buyer may only confirm or reject
      new.batch_id := old.batch_id; new.seller_id := old.seller_id; new.buyer_id := old.buyer_id;
      new.quantity := old.quantity; new.price_per_cleft := old.price_per_cleft; new.total := old.total;
      new.paid_amount := old.paid_amount; new.notes := old.notes; new.sold_on := old.sold_on;
      if old.status = 'pending' and new.status in ('confirmed','rejected') then
        if new.status = 'confirmed' then new.confirmed_at := now(); end if;
      else
        new.status := old.status; new.confirmed_at := old.confirmed_at;
      end if;
    elsif auth.uid() = old.seller_id then
      -- seller cannot confirm own sale; confirmed deals are locked except for payments/notes
      new.status := old.status; new.confirmed_at := old.confirmed_at;
      new.buyer_id := old.buyer_id; new.batch_id := old.batch_id;
      if old.status = 'confirmed' then
        new.quantity := old.quantity; new.price_per_cleft := old.price_per_cleft; new.total := old.total;
      end if;
    end if;
  end if;
  new.total := new.quantity * new.price_per_cleft;
  select coalesce(sum(quantity),0) into already from public.sales
    where batch_id = new.batch_id and status <> 'rejected' and id <> new.id;
  select cleft_count into cap from public.batches where id = new.batch_id;
  new.flagged := (new.status <> 'rejected') and (already + new.quantity > coalesce(cap,0));
  return new;
end $$;
drop trigger if exists trg_sales_guard on public.sales;
create trigger trg_sales_guard before insert or update on public.sales
  for each row execute function public.sales_guard();

create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_events(actor_id, table_name, row_id, op, data)
  values (auth.uid(), tg_table_name, (to_jsonb(new)->>'id')::uuid, tg_op, to_jsonb(new));
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','logs','batches','batch_logs','sales','seasoning_readings','bats'] loop
    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format('create trigger trg_audit after insert or update on public.%I for each row execute function public.audit_row()', t);
  end loop;
end $$;

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.logs enable row level security;
alter table public.batches enable row level security;
alter table public.batch_logs enable row level security;
alter table public.sales enable row level security;
alter table public.seasoning_readings enable row level security;
alter table public.bats enable row level security;
alter table public.audit_events enable row level security;

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or (approved and public.is_approved()));
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid() and approved = false and role in ('sawmill','factory'));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- logs
create policy logs_select on public.logs for select to authenticated
  using (sawmill_id = auth.uid() or public.is_admin());
create policy logs_insert on public.logs for insert to authenticated
  with check (sawmill_id = auth.uid() and public.is_approved());
create policy logs_update on public.logs for update to authenticated
  using (sawmill_id = auth.uid()) with check (sawmill_id = auth.uid());

-- batches (owner sawmill, or a buyer who has a sale on it)
create policy batches_select on public.batches for select to authenticated
  using (sawmill_id = auth.uid() or public.is_admin()
         or exists (select 1 from public.sales s where s.batch_id = batches.id and s.buyer_id = auth.uid()));
create policy batches_insert on public.batches for insert to authenticated
  with check (sawmill_id = auth.uid() and public.is_approved());
create policy batches_update on public.batches for update to authenticated
  using (sawmill_id = auth.uid()) with check (sawmill_id = auth.uid());

-- batch_logs
create policy batch_logs_select on public.batch_logs for select to authenticated
  using (sawmill_id = auth.uid() or public.is_admin());
create policy batch_logs_insert on public.batch_logs for insert to authenticated
  with check (sawmill_id = auth.uid() and public.is_approved());

-- sales
create policy sales_select on public.sales for select to authenticated
  using (seller_id = auth.uid() or buyer_id = auth.uid() or public.is_admin());
create policy sales_insert on public.sales for insert to authenticated
  with check (seller_id = auth.uid() and public.is_approved()
              and exists (select 1 from public.batches b where b.id = batch_id and b.sawmill_id = auth.uid()));
create policy sales_update on public.sales for update to authenticated
  using (seller_id = auth.uid() or buyer_id = auth.uid() or public.is_admin())
  with check (seller_id = auth.uid() or buyer_id = auth.uid() or public.is_admin());

-- seasoning readings: only the factory that bought the batch
create policy readings_select on public.seasoning_readings for select to authenticated
  using (factory_id = auth.uid() or public.is_admin());
create policy readings_insert on public.seasoning_readings for insert to authenticated
  with check (factory_id = auth.uid() and public.is_approved()
              and exists (select 1 from public.sales s where s.batch_id = seasoning_readings.batch_id
                          and s.buyer_id = auth.uid() and s.status = 'confirmed'));
create policy readings_update on public.seasoning_readings for update to authenticated
  using (factory_id = auth.uid()) with check (factory_id = auth.uid());

-- bats: only a factory with a confirmed purchase of the batch
create policy bats_select on public.bats for select to authenticated
  using (maker_id = auth.uid() or public.is_admin());
create policy bats_insert on public.bats for insert to authenticated
  with check (maker_id = auth.uid() and public.is_approved()
              and exists (select 1 from public.sales s where s.batch_id = bats.batch_id
                          and s.buyer_id = auth.uid() and s.status = 'confirmed'));
create policy bats_update on public.bats for update to authenticated
  using (maker_id = auth.uid()) with check (maker_id = auth.uid());

-- audit trail: readable by actor or admin; no insert/update/delete from clients (append-only)
create policy audit_select on public.audit_events for select to authenticated
  using (actor_id = auth.uid() or public.is_admin());

-- No DELETE policies exist anywhere, so rows can never be deleted by clients.

-- ---------- Public verification (no login, no prices, no phone numbers) ----------
create or replace function public.verify_bat(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'bat_code', b.code,
    'model', b.model,
    'weight_g', b.weight_g,
    'made_on', b.made_on,
    'maker', jsonb_build_object('business', mp.business_name, 'village', mp.village),
    'wood', jsonb_build_object(
      'batch_code', ba.code,
      'sawmill', sp.business_name,
      'sawmill_village', sp.village,
      'cut_on', ba.created_on,
      'origin_villages', (
        select coalesce(jsonb_agg(distinct l.source_village), '[]'::jsonb)
        from public.batch_logs bl join public.logs l on l.id = bl.log_id
        where bl.batch_id = ba.id)
    ),
    'seasoning', jsonb_build_object(
      'readings', (select count(*) from public.seasoning_readings r where r.batch_id = ba.id and r.factory_id = b.maker_id),
      'first_reading', (select min(read_on) from public.seasoning_readings r where r.batch_id = ba.id and r.factory_id = b.maker_id),
      'last_reading', (select max(read_on) from public.seasoning_readings r where r.batch_id = ba.id and r.factory_id = b.maker_id),
      'last_moisture', (select moisture_pct from public.seasoning_readings r where r.batch_id = ba.id and r.factory_id = b.maker_id order by read_on desc, created_at desc limit 1)
    )
  )
  from public.bats b
  join public.batches ba on ba.id = b.batch_id
  join public.profiles mp on mp.id = b.maker_id
  join public.profiles sp on sp.id = ba.sawmill_id
  where b.code = upper(trim(p_code))
$$;
revoke all on function public.verify_bat(text) from public;
grant execute on function public.verify_bat(text) to anon, authenticated;

-- ---------- grants ----------
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.profiles, public.logs, public.batches, public.batch_logs,
  public.sales, public.seasoning_readings, public.bats to authenticated;
grant select on public.audit_events to authenticated;
