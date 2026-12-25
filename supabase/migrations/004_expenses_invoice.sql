-- Run AFTER 003. Other expenses + labour (both sides), invoice header details, own-vs-bought clefts in factory production.
alter table public.profiles add column if not exists address text;
alter table public.profiles add column if not exists gstin text;
alter table public.f_production add column if not exists source text not null default 'bought' check (source in ('own','bought'));

create table if not exists public.workers (
  id uuid primary key, owner_id uuid not null references public.profiles(id), side text not null check (side in ('sawmill','factory')),
  name text not null, phone text, role text, daily_wage numeric not null default 0, active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.expenses (
  id uuid primary key, owner_id uuid not null references public.profiles(id), side text not null check (side in ('sawmill','factory')),
  exp_date date not null, category text not null, description text, worker_id uuid references public.workers(id),
  days numeric, qty numeric, amount numeric not null default 0, note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

do $$ declare t text; begin
  foreach t in array array['workers','expenses'] loop
    execute format('create index if not exists idx_%s_own on public.%I(owner_id)', t, t);
    execute format('create index if not exists idx_%s_upd on public.%I(updated_at)', t, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I_sel on public.%I', t, t);
    execute format('drop policy if exists %I_ins on public.%I', t, t);
    execute format('drop policy if exists %I_upd on public.%I', t, t);
    execute format('create policy %I_sel on public.%I for select to authenticated using (owner_id = auth.uid() or public.is_admin())', t, t);
    execute format($f$create policy %I_ins on public.%I for insert to authenticated with check (owner_id = auth.uid() and public.has_plan(side))$f$, t, t);
    execute format($f$create policy %I_upd on public.%I for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid() and public.has_plan(side))$f$, t, t);
    execute format('drop trigger if exists trg_upd on public.%I', t);
    execute format('create trigger trg_upd before insert or update on public.%I for each row execute function public.set_updated_at()', t);
    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format('create trigger trg_audit after insert or update on public.%I for each row execute function public.audit_row()', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
  end loop; end $$;
notify pgrst, 'reload schema';