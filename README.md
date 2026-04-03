# Agri Inventory Hub & Spoke

Modern hub‑and‑spoke agricultural inventory system for a main branch and multiple sub‑branches.  
Built with **Supabase (Postgres)** + **Next.js** + optional **Godot** client.

---

## Features

- Hub & Spoke branch model
- Inventory by branch + product
- Sales / Restock / Transfer transactions
- Unit pricing + totals
- Low‑stock planning
- Inventory audit printing (date range, branch, multi‑item)
- Analytics dashboard + printable audit
- Monthly inventory snapshots (optional)
- Canceled / Not Received transaction flow with reasons

---

## Repo Structure

- `web/` — Next.js dashboard
- `supabase/` — SQL schema + policies
- `godot/` — Godot client (optional)

---

## Quick Start (Web)

### 1) Install dependencies

```
cd web
npm install
```

### 2) Create `.env.local`

Copy the example and fill in your keys:

```
cp .env.example .env.local
```

Then edit `web/.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_PUBLIC_KEY
```

### 3) Run dev server

```
npm run dev
```

Open: `http://localhost:3000`

---

## Supabase Setup

### 1) Schema

Run the schema in `supabase/schema.sql` (SQL Editor → New Query).

### 2) RLS policies (dev mode)

```
alter table public.transactions enable row level security;

drop policy if exists transactions_read_public on public.transactions;
create policy transactions_read_public
on public.transactions for select to anon using (true);

drop policy if exists transactions_update_public on public.transactions;
create policy transactions_update_public
on public.transactions for update to anon using (true) with check (true);
```

### 3) Auto‑apply inventory on transactions

```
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

### 4) Cancel / Not Received reversal

```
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

### 5) Inventory snapshots (monthly)

```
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

---

## Usage Notes

- **Transactions tab** controls Sales / Restock / Transfer.
- **Active Branch** limits posted transactions.
- **Cancel** and **Not Received** require a reason and are tracked with status.
- **Inventory Audit** prints sales, restock, transfer in/out + remaining stock.
- **Low Stock** tab prints reorder list.

---

## Showcase Caption (Facebook / Demo Post)

**Short Caption**
> Built a Hub‑and‑Spoke Agri Inventory System! 🌾  
> Real‑time stock per branch, sales/restock/transfer tracking, low‑stock planning, and printable audits.  
> Powered by Supabase + Next.js (and optional Godot client).  
> Ask me if you want a demo or copy of the project!

**Long Caption**
> 🚜 Agri Inventory Hub & Spoke — a full system for managing multiple branches.  
> ✅ Real‑time inventory per branch  
> ✅ Sales / Restock / Transfer tracking  
> ✅ Cancel + Not Received flow with reasons  
> ✅ Low‑stock planning + printable audits  
> ✅ Analytics + monthly snapshots  
> Built with Supabase (Postgres) + Next.js, with optional Godot client.  
> If you want a demo, collaboration, or a version customized for your store, message me.

---

## License

Private / All rights reserved (update as needed).
