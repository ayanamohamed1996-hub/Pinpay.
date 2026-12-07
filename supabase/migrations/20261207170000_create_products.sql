-- PinPay product catalog: each authenticated user can manage only their own products.
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text not null default '',
  price numeric(12, 2) not null check (price >= 0),
  currency text not null default 'EGP'
    check (currency in ('EGP', 'USD', 'SAR', 'KWD')),
  status text not null default 'draft'
    check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_owner_created_at_idx
  on public.products (owner_id, created_at desc);

alter table public.products enable row level security;

drop policy if exists "Users can view their own products" on public.products;
create policy "Users can view their own products"
  on public.products for select
  to authenticated
  using (auth.uid() = owner_id);

drop policy if exists "Users can insert their own products" on public.products;
create policy "Users can insert their own products"
  on public.products for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Users can update their own products" on public.products;
create policy "Users can update their own products"
  on public.products for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Users can delete their own products" on public.products;
create policy "Users can delete their own products"
  on public.products for delete
  to authenticated
  using (auth.uid() = owner_id);

grant select, insert, update, delete on public.products to authenticated;
