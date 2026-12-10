-- PinPay billing foundation: subscriptions, transactions, usage, and credits.
-- Client users can read their own billing state but cannot modify it.
-- Trusted server-side functions using the service_role key perform writes.

create table if not exists public.pinpay_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro', 'vip')),
  monthly_operation_limit integer not null default 0 check (monthly_operation_limit >= 0),
  storage_limit_bytes bigint not null default 104857600 check (storage_limit_bytes >= 0),
  free_attempts_used integer not null default 0 check (free_attempts_used between 0 and 3),
  current_period_start timestamptz,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.pinpay_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  paddle_customer_id text,
  paddle_subscription_id text unique,
  paddle_price_id text,
  plan text not null check (plan in ('pro', 'vip')),
  status text not null default 'pending',
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists pinpay_subscriptions_user_idx
  on public.pinpay_subscriptions(user_id);

create table if not exists public.pinpay_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  paddle_transaction_id text not null unique,
  transaction_type text not null check (transaction_type in ('subscription', 'extra_operations')),
  status text not null default 'pending',
  paddle_price_id text,
  amount numeric(12,2),
  currency text,
  extra_operations integer not null default 0 check (extra_operations >= 0),
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create index if not exists pinpay_transactions_user_idx
  on public.pinpay_transactions(user_id);

create table if not exists public.pinpay_usage_cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period_start timestamptz not null,
  period_end timestamptz not null,
  operations_used integer not null default 0 check (operations_used >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, period_start, period_end),
  check (period_end > period_start)
);

create table if not exists public.pinpay_operation_credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_transaction_id uuid not null unique references public.pinpay_transactions(id),
  quantity_purchased integer not null check (quantity_purchased > 0),
  quantity_remaining integer not null check (quantity_remaining >= 0),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (quantity_remaining <= quantity_purchased)
);

create index if not exists pinpay_credits_user_expiry_idx
  on public.pinpay_operation_credits(user_id, expires_at);

create table if not exists public.pinpay_webhook_events (
  id uuid primary key default gen_random_uuid(),
  paddle_event_id text not null unique,
  event_type text not null,
  processing_status text not null default 'pending'
    check (processing_status in ('pending', 'processed', 'failed')),
  payload jsonb,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

alter table public.pinpay_entitlements enable row level security;
alter table public.pinpay_subscriptions enable row level security;
alter table public.pinpay_transactions enable row level security;
alter table public.pinpay_usage_cycles enable row level security;
alter table public.pinpay_operation_credits enable row level security;
alter table public.pinpay_webhook_events enable row level security;

drop policy if exists "Read own entitlements" on public.pinpay_entitlements;
create policy "Read own entitlements" on public.pinpay_entitlements
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Read own subscriptions" on public.pinpay_subscriptions;
create policy "Read own subscriptions" on public.pinpay_subscriptions
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Read own transactions" on public.pinpay_transactions;
create policy "Read own transactions" on public.pinpay_transactions
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Read own usage" on public.pinpay_usage_cycles;
create policy "Read own usage" on public.pinpay_usage_cycles
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Read own operation credits" on public.pinpay_operation_credits;
create policy "Read own operation credits" on public.pinpay_operation_credits
  for select to authenticated using (auth.uid() = user_id);

revoke all on public.pinpay_entitlements from anon, authenticated;
revoke all on public.pinpay_subscriptions from anon, authenticated;
revoke all on public.pinpay_transactions from anon, authenticated;
revoke all on public.pinpay_usage_cycles from anon, authenticated;
revoke all on public.pinpay_operation_credits from anon, authenticated;
revoke all on public.pinpay_webhook_events from anon, authenticated;

grant select on public.pinpay_entitlements to authenticated;
grant select on public.pinpay_subscriptions to authenticated;
grant select on public.pinpay_transactions to authenticated;
grant select on public.pinpay_usage_cycles to authenticated;
grant select on public.pinpay_operation_credits to authenticated;

grant all on public.pinpay_entitlements to service_role;
grant all on public.pinpay_subscriptions to service_role;
grant all on public.pinpay_transactions to service_role;
grant all on public.pinpay_usage_cycles to service_role;
grant all on public.pinpay_operation_credits to service_role;
grant all on public.pinpay_webhook_events to service_role;
