# Supabase Database Setup

This document contains the SQL schema, Row Level Security (RLS) policies, and triggers for the "Agri Inventory Hub & Spoke" project.

## 1. Schema Definition

```sql
-- Run the following in the Supabase SQL Editor
-- (Found in supabase/schema.sql)
```

## 2. Row Level Security (RLS) policies (dev mode)

```sql
alter table public.transactions enable row level security;

drop policy if exists transactions_read_public on public.transactions;
create policy transactions_read_public
on public.transactions for select to anon using (true);

drop policy if exists transactions_update_public on public.transactions;
create policy transactions_update_public
on public.transactions for update to anon using (true) with check (true);
```

## 3. Auto‑apply inventory on transactions

```sql
create or replace function public.apply_transaction_inventory()
returns trigger
language plpgsql
as $$
declare
  current_qty numeric;
begin
  if new.type = 'Sale' then
    select stock_level into current_qty
    from public.inventory
    where branch_id = new.from_branch and product_id = new.product_id;

    if current_qty is null then current_qty := 0; end if;
    if current_qty - new.quantity < 0 then
      raise exception 'Insufficient stock for sale';
    end if;

    insert into public.inventory (branch_id, product_id, stock_level)
    values (new.from_branch, new.product_id, -new.quantity)
    on conflict (branch_id, product_id)
    do update set stock_level = public.inventory.stock_level + excluded.stock_level;

  elsif new.type = 'Restock' then
    insert into public.inventory (branch_id, product_id, stock_level)
    values (new.to_branch, new.product_id, new.quantity)
    on conflict (branch_id, product_id)
    do update set stock_level = public.inventory.stock_level + excluded.stock_level;

  elsif new.type = 'Transfer' then
    select stock_level into current_qty
    from public.inventory
    where branch_id = new.from_branch and product_id = new.product_id;

    if current_qty is null then current_qty := 0; end if;
    if current_qty - new.quantity < 0 then
      raise exception 'Insufficient stock for transfer';
    end if;

    update public.inventory
    set stock_level = stock_level - new.quantity
    where branch_id = new.from_branch and product_id = new.product_id;

    insert into public.inventory (branch_id, product_id, stock_level)
    values (new.to_branch, new.product_id, new.quantity)
    on conflict (branch_id, product_id)
    do update set stock_level = public.inventory.stock_level + excluded.stock_level;
  end if;

  return new;
end;
$$;

drop trigger if exists apply_transaction_inventory on public.transactions;

create trigger apply_transaction_inventory
before insert on public.transactions
for each row
execute function public.apply_transaction_inventory();
```

## 4. Cancel / Not Received reversal

```sql
alter table public.transactions
add column if not exists status text default 'Posted',
add column if not exists status_reason text,
add column if not exists status_at timestamptz;

create or replace function public.reverse_on_status()
returns trigger
language plpgsql
as $$
begin
  if old.status is distinct from new.status then
    if new.status = 'Canceled' then
      if new.type = 'Sale' then
        update public.inventory set stock_level = stock_level + new.quantity
        where branch_id = new.from_branch and product_id = new.product_id;
      elsif new.type = 'Restock' then
        update public.inventory set stock_level = stock_level - new.quantity
        where branch_id = new.to_branch and product_id = new.product_id;
      elsif new.type = 'Transfer' then
        update public.inventory set stock_level = stock_level + new.quantity
        where branch_id = new.from_branch and product_id = new.product_id;

        update public.inventory set stock_level = stock_level - new.quantity
        where branch_id = new.to_branch and product_id = new.product_id;
      end if;
    end if;

    if new.status = 'NotReceived' then
      update public.inventory set stock_level = stock_level + new.quantity
      where branch_id = new.from_branch and product_id = new.product_id;

      update public.inventory set stock_level = stock_level - new.quantity
      where branch_id = new.to_branch and product_id = new.product_id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists reverse_on_status on public.transactions;

create trigger reverse_on_status
before update on public.transactions
for each row
execute function public.reverse_on_status();
```

## 5. Inventory snapshots (monthly)

```sql
create table if not exists public.inventory_snapshots (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  stock_level numeric not null,
  snapshot_month date not null,
  snapshot_at timestamptz not null default now(),
  unique (branch_id, product_id, snapshot_month)
);

create or replace function public.take_inventory_snapshot(p_month date)
returns void
language plpgsql
as $$
begin
  insert into public.inventory_snapshots (branch_id, product_id, stock_level, snapshot_month)
  select branch_id, product_id, stock_level, date_trunc('month', p_month)::date
  from public.inventory
  on conflict (branch_id, product_id, snapshot_month)
  do update set stock_level = excluded.stock_level, snapshot_at = now();
end;
$$;

-- Run for current and previous month:
select public.take_inventory_snapshot(now());
select public.take_inventory_snapshot((date_trunc('month', now()) - interval '1 month')::date);
```
