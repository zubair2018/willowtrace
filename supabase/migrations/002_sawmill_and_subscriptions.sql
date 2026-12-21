-- Run AFTER 001_schema.sql. Adds: sawmill tables (lots, stock, bills), yearly subscriptions (manual, cash), plan-based access.
alter table public.profiles add column if not exists requested_plan text;
alter table public.profiles add column if not exists plan text not null default 'none' check (plan in ('none','sawmill','factory','both'));
alter table public.profiles add column if not exists plan_until date;
alter table public.profiles add column if not exists factory_name text;

create or replace function public.has_plan(kind text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and (role = 'admin' or
    (plan_until >= current_date and (plan = 'both' or plan = kind))))
$$;
-- approval now also requires an unexpired plan (admins exempt)
create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and approved and (role = 'admin' or plan_until >= current_date))
$$;

-- users can never change their own role / approval / plan
create or replace function public.protect_profile() returns trigger language plpgsql as $$
begin
  -- auth.uid() is null in the SQL Editor / server scripts: allowed. Normal users are blocked unless admin.
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role; new.approved := old.approved; new.plan := old.plan; new.plan_until := old.plan_until;
  end if; return new; end $$;
drop trigger if exists trg_protect_profile on public.profiles;
create trigger trg_protect_profile before update on public.profiles for each row execute function public.protect_profile();
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid() and approved = false and plan = 'none' and role in ('sawmill','factory'));

-- manual subscription ledger (cash / UPI / bank, recorded by admin)
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id),
  plan text not null check (plan in ('sawmill','factory','both')),
  amount numeric not null default 0, method text not null default 'cash', note text,
  starts_on date not null, ends_on date not null,
  granted_by uuid references public.profiles(id), created_at timestamptz not null default now());
create index if not exists idx_subs_profile on public.subscriptions(profile_id);
alter table public.subscriptions enable row level security;
drop policy if exists subs_select on public.subscriptions;
create policy subs_select on public.subscriptions for select to authenticated using (profile_id = auth.uid() or public.is_admin());
grant select on public.subscriptions to authenticated;

-- Admin-only: record a payment and activate/renew. Renewal extends from the current end date if still active.
create or replace function public.admin_activate(p_profile uuid, p_plan text, p_amount numeric, p_method text, p_note text, p_years int default 1)
returns void language plpgsql security definer set search_path = public as $$
declare s date; e date;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  if p_plan not in ('sawmill','factory','both') then raise exception 'bad plan'; end if;
  select greatest(current_date, coalesce(plan_until, current_date)) into s from profiles where id = p_profile;
  e := s + make_interval(years => p_years);
  insert into subscriptions(profile_id, plan, amount, method, note, starts_on, ends_on, granted_by) values (p_profile, p_plan, p_amount, p_method, p_note, s, e, auth.uid());
  update profiles set plan = p_plan, plan_until = e, approved = true, requested_plan = null,
    role = case when p_plan = 'sawmill' then 'sawmill'::user_role else 'factory'::user_role end where id = p_profile;
end $$;
revoke all on function public.admin_activate(uuid,text,numeric,text,text,int) from public;
grant execute on function public.admin_activate(uuid,text,numeric,text,text,int) to authenticated;

-- sawmill tables
create table if not exists public.lots (
  id uuid primary key, sawmill_id uuid not null references public.profiles(id), lot_no text not null, supplier_name text not null, truck_no text,
  lot_date date not null, rate_willow numeric not null default 0, rate_poplar numeric not null default 0, clefts_per_cft numeric,
  clefts_a_per_cft numeric not null default 2.5, clefts_b_per_cft numeric not null default 3, est_clefts_a int not null default 0, est_clefts_b int not null default 0,
  willow_logs int not null default 0, poplar_logs int not null default 0, willow_cft numeric not null default 0, poplar_cft numeric not null default 0,
  total_cft numeric not null default 0, total_amount numeric not null default 0, est_clefts int not null default 0, paid_amount numeric not null default 0,
  notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.lot_logs (
  id uuid primary key, lot_id uuid not null references public.lots(id), sawmill_id uuid not null references public.profiles(id), seq int not null,
  wood_type text not null check (wood_type in ('willow','poplar')), girth_in numeric not null, length_in numeric not null, cft numeric not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.stock_entries (
  id uuid primary key, sawmill_id uuid not null references public.profiles(id), entry_date date not null, item text not null, qty numeric not null,
  kind text not null default 'production', lot_id uuid references public.lots(id), note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.sell_bills (
  id uuid primary key, sawmill_id uuid not null references public.profiles(id), bill_no text not null, customer_name text not null, customer_phone text,
  bill_date date not null, vehicle_no text, subtotal numeric not null default 0, discount numeric not null default 0, transport numeric not null default 0,
  total numeric not null default 0, notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.sell_bill_items (
  id uuid primary key, bill_id uuid not null references public.sell_bills(id), sawmill_id uuid not null references public.profiles(id), seq int not null,
  item text not null, label text not null, unit text not null, qty numeric not null, rate numeric not null, amount numeric not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.sell_payments (
  id uuid primary key, bill_id uuid not null references public.sell_bills(id), sawmill_id uuid not null references public.profiles(id), paid_on date not null,
  amount numeric not null, mode text not null default 'cash', note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

do $$ declare t text; begin
  foreach t in array array['lots','lot_logs','stock_entries','sell_bills','sell_bill_items','sell_payments'] loop
    execute format('create index if not exists idx_%s_saw on public.%I(sawmill_id)', t, t);
    execute format('create index if not exists idx_%s_upd on public.%I(updated_at)', t, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I_sel on public.%I', t, t);
    execute format('drop policy if exists %I_ins on public.%I', t, t);
    execute format('drop policy if exists %I_upd on public.%I', t, t);
    execute format('create policy %I_sel on public.%I for select to authenticated using (sawmill_id = auth.uid() or public.is_admin())', t, t);
    execute format($f$create policy %I_ins on public.%I for insert to authenticated with check (sawmill_id = auth.uid() and public.has_plan('sawmill'))$f$, t, t);
    execute format($f$create policy %I_upd on public.%I for update to authenticated using (sawmill_id = auth.uid()) with check (sawmill_id = auth.uid() and public.has_plan('sawmill'))$f$, t, t);
    execute format('drop trigger if exists trg_upd on public.%I', t);
    execute format('create trigger trg_upd before insert or update on public.%I for each row execute function public.set_updated_at()', t);
    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format('create trigger trg_audit after insert or update on public.%I for each row execute function public.audit_row()', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
  end loop; end $$;

-- make the API see the new columns/functions immediately
notify pgrst, 'reload schema';
