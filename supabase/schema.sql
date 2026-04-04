-- Hub & Spoke Agri-Inventory schema (Supabase/PostgreSQL)
-- Enable UUID generation
create extension if not exists "pgcrypto";

-- Branches (hub + spokes)
create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_hub boolean not null default false,
  barcode text,
  created_at timestamptz not null default now()
);

-- Products (bag, kilo, etc.)
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  brand text not null,
  category text not null check (category in ('Feed', 'Fertilizer')),
  base_weight_kg numeric not null default 50,
  price_per_unit numeric not null default 0,
  barcode text,
  created_at timestamptz not null default now()
);

-- Inventory per branch per product
create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  stock_level numeric not null default 0,
  updated_at timestamptz not null default now(),
  unique (branch_id, product_id)
);

-- Transactions (sale/transfer/restock)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  from_branch uuid references public.branches(id),
  to_branch uuid references public.branches(id),
  product_id uuid not null references public.products(id),
  quantity numeric not null check (quantity > 0),
  type text not null check (type in ('Sale', 'Transfer', 'Restock')),
  created_at timestamptz not null default now()
);

-- Helpful indexes
create index if not exists idx_inventory_branch on public.inventory (branch_id);
create index if not exists idx_inventory_product on public.inventory (product_id);
create index if not exists idx_transactions_from on public.transactions (from_branch);
create index if not exists idx_transactions_to on public.transactions (to_branch);
create index if not exists idx_transactions_product on public.transactions (product_id);

-- Row Level Security (RLS)
alter table public.branches enable row level security;
alter table public.products enable row level security;
alter table public.inventory enable row level security;
alter table public.transactions enable row level security;

-- Example RLS policies (adjust to your auth model)
-- If you store branch_id in JWT claims, you can scope access like:
-- create policy "branches_read" on public.branches
--   for select using (true);
--
-- create policy "inventory_read" on public.inventory
--   for select using (branch_id = (auth.jwt() ->> 'branch_id')::uuid);
--
-- create policy "transactions_insert" on public.transactions
--   for insert with check (
--     coalesce(from_branch, to_branch) = (auth.jwt() ->> 'branch_id')::uuid
--   );
