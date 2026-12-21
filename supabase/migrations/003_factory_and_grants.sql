-- Run AFTER 002. Adds: bat-factory tables, sawmill->factory link, admin "add user by mobile", plan upgrades.
alter table public.sell_bills add column if not exists buyer_id uuid references public.profiles(id);
alter table public.sell_bills add column if not exists seller_name text;
create index if not exists idx_sell_bills_buyer on public.sell_bills(buyer_id);

create or replace function public.is_buyer_of(bill uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.sell_bills where id = bill and buyer_id = auth.uid()) $$;
drop policy if exists sell_bills_buyer_sel on public.sell_bills;
create policy sell_bills_buyer_sel on public.sell_bills for select to authenticated using (buyer_id = auth.uid());
drop policy if exists sell_bill_items_buyer_sel on public.sell_bill_items;
create policy sell_bill_items_buyer_sel on public.sell_bill_items for select to authenticated using (public.is_buyer_of(bill_id));
drop policy if exists sell_payments_buyer_sel on public.sell_payments;
create policy sell_payments_buyer_sel on public.sell_payments for select to authenticated using (public.is_buyer_of(bill_id));

-- sawmill looks up a registered factory by mobile number
create or replace function public.find_factory(p_phone text) returns table(id uuid, factory_name text)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(p.factory_name, p.business_name, p.name) from public.profiles p
  where right(regexp_replace(coalesce(p.phone,''), '\D', '', 'g'), 10) = right(regexp_replace(p_phone, '\D', '', 'g'), 10)
    and length(regexp_replace(p_phone, '\D', '', 'g')) >= 10 and p.plan in ('factory','both') and p.plan_until >= current_date limit 1
$$;
grant execute on function public.find_factory(text) to authenticated;

-- bat-factory tables
create table if not exists public.f_bills (
  id uuid primary key, factory_id uuid not null references public.profiles(id), kind text not null check (kind in ('purchase','sale')),
  bill_no text not null, party_name text not null, party_phone text, bill_date date not null,
  subtotal numeric not null default 0, transport numeric not null default 0, total numeric not null default 0, notes text,
  source_bill_id uuid references public.sell_bills(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.f_bill_items (
  id uuid primary key, bill_id uuid not null references public.f_bills(id), factory_id uuid not null references public.profiles(id), seq int not null,
  item text not null, label text not null, unit text not null, qty numeric not null, rate numeric not null, amount numeric not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.f_payments (
  id uuid primary key, bill_id uuid not null references public.f_bills(id), factory_id uuid not null references public.profiles(id),
  paid_on date not null, amount numeric not null, mode text not null default 'cash', note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.f_production (
  id uuid primary key, factory_id uuid not null references public.profiles(id), prod_date date not null, model text not null,
  item text not null, clefts_used int not null default 0, bats_made int not null default 0, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

do $$ declare t text; begin
  foreach t in array array['f_bills','f_bill_items','f_payments','f_production'] loop
    execute format('create index if not exists idx_%s_fac on public.%I(factory_id)', t, t);
    execute format('create index if not exists idx_%s_upd on public.%I(updated_at)', t, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I_sel on public.%I', t, t);
    execute format('drop policy if exists %I_ins on public.%I', t, t);
    execute format('drop policy if exists %I_upd on public.%I', t, t);
    execute format('create policy %I_sel on public.%I for select to authenticated using (factory_id = auth.uid() or public.is_admin())', t, t);
    execute format($f$create policy %I_ins on public.%I for insert to authenticated with check (factory_id = auth.uid() and public.has_plan('factory'))$f$, t, t);
    execute format($f$create policy %I_upd on public.%I for update to authenticated using (factory_id = auth.uid()) with check (factory_id = auth.uid() and public.has_plan('factory'))$f$, t, t);
    execute format('drop trigger if exists trg_upd on public.%I', t);
    execute format('create trigger trg_upd before insert or update on public.%I for each row execute function public.set_updated_at()', t);
    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format('create trigger trg_audit after insert or update on public.%I for each row execute function public.audit_row()', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
  end loop; end $$;

-- plan upgrade: p_years = 0 keeps the current end date (e.g. brother pays the difference to get "both" mid-year)
create or replace function public.admin_activate(p_profile uuid, p_plan text, p_amount numeric, p_method text, p_note text, p_years int default 1)
returns void language plpgsql security definer set search_path = public as $$
declare s date; e date; cur date;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  if p_plan not in ('sawmill','factory','both') then raise exception 'bad plan'; end if;
  select plan_until into cur from profiles where id = p_profile;
  if p_years = 0 then s := current_date; e := greatest(current_date, coalesce(cur, current_date));
  else s := greatest(current_date, coalesce(cur, current_date)); e := s + make_interval(years => p_years); end if;
  insert into subscriptions(profile_id, plan, amount, method, note, starts_on, ends_on, granted_by) values (p_profile, p_plan, p_amount, p_method, p_note, s, e, auth.uid());
  update profiles set plan = p_plan, plan_until = e, approved = true, requested_plan = null,
    role = case when p_plan = 'sawmill' then 'sawmill'::user_role else 'factory'::user_role end where id = p_profile;
end $$;

-- admin adds ANY mobile number (cash / phone call). If already registered: activates now. If not: saved, activates the moment they register.
create table if not exists public.grants (phone10 text primary key, plan text not null check (plan in ('sawmill','factory','both')),
  amount numeric not null default 0, method text not null default 'cash', note text, years int not null default 1, created_at timestamptz not null default now());
alter table public.grants enable row level security;
drop policy if exists grants_admin on public.grants;
create policy grants_admin on public.grants for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.grants to authenticated;

create or replace function public.admin_add_user(p_phone text, p_plan text, p_amount numeric, p_method text, p_note text) returns text
language plpgsql security definer set search_path = public as $$
declare d text; pid uuid;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  d := right(regexp_replace(p_phone, '\D', '', 'g'), 10);
  if length(d) < 10 then raise exception 'enter a 10-digit mobile number'; end if;
  select id into pid from profiles where right(regexp_replace(coalesce(phone,''), '\D', '', 'g'), 10) = d limit 1;
  if pid is not null then perform public.admin_activate(pid, p_plan, p_amount, p_method, p_note, 1); return 'activated'; end if;
  insert into grants(phone10, plan, amount, method, note) values (d, p_plan, p_amount, p_method, p_note)
    on conflict (phone10) do update set plan = excluded.plan, amount = excluded.amount, method = excluded.method, note = excluded.note;
  return 'saved';
end $$;
grant execute on function public.admin_add_user(text,text,numeric,text,text) to authenticated;

create or replace function public.apply_grant() returns trigger language plpgsql security definer set search_path = public as $$
declare g grants; e date;
begin
  select * into g from grants where phone10 = right(regexp_replace(coalesce(new.phone,''), '\D', '', 'g'), 10);
  if not found then return new; end if;
  e := current_date + make_interval(years => g.years);
  insert into subscriptions(profile_id, plan, amount, method, note, starts_on, ends_on) values (new.id, g.plan, g.amount, g.method, g.note, current_date, e);
  perform set_config('wt.bypass', '1', true);
  update profiles set plan = g.plan, plan_until = e, approved = true, requested_plan = null,
    role = case when g.plan = 'sawmill' then 'sawmill'::user_role else 'factory'::user_role end where id = new.id;
  delete from grants where phone10 = g.phone10;
  return new;
end $$;
drop trigger if exists trg_apply_grant on public.profiles;
create trigger trg_apply_grant after insert on public.profiles for each row execute function public.apply_grant();

create or replace function public.protect_profile() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and not public.is_admin() and coalesce(current_setting('wt.bypass', true), '') <> '1' then
    new.role := old.role; new.approved := old.approved; new.plan := old.plan; new.plan_until := old.plan_until;
  end if; return new; end $$;

-- the original guard must also let apply_grant() through
create or replace function public.profile_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() or coalesce(current_setting('wt.bypass', true), '') = '1' then return new; end if;
  if tg_op = 'INSERT' then
    new.approved := false;
    if new.role = 'admin' then raise exception 'cannot self-assign admin'; end if;
  else new.role := old.role; new.approved := old.approved; end if;
  return new;
end $$;

notify pgrst, 'reload schema';
