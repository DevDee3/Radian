-- Radian schema v1. Plain Postgres: runs unchanged on Supabase.
-- Access model: all reads/writes go through the Radian server (service connection).
-- RLS is enabled on every table with NO policies, so Supabase anon/authenticated
-- roles (PostgREST) can read nothing. Only the server role bypasses RLS.

create extension if not exists pgcrypto;

create type user_role          as enum ('issuer', 'developer');
create type asset_kind         as enum ('classic', 'soroban');
create type distribution_state as enum ('draft', 'active', 'paused');
create type key_kind           as enum ('publishable', 'secret');
create type key_state          as enum ('active', 'revoked');
create type sub_status         as enum ('prepared', 'submitted', 'pending', 'confirmed', 'failed', 'expired');
create type delivery_state     as enum ('not_started', 'delivered', 'failed');
create type redemption_status  as enum ('requested', 'approved', 'rejected');

create table users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique check (email = lower(email)),
  password_hash text not null,
  role          user_role not null,
  display_name  text not null,
  created_at    timestamptz not null default now()
);

create table sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users(id) on delete cascade,
  token_hash  text not null unique,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);
create index sessions_user_idx on sessions(user_id);

create table issuers (
  id               uuid primary key default gen_random_uuid(),
  owner_user_id    uuid not null references users(id) on delete cascade,
  name             text not null,
  website          text,
  description      text,
  stellar_account  text check (stellar_account ~ '^G[A-Z2-7]{55}$'),
  status           text not null default 'active',
  onchain_tx_hash  text,           -- set only after a verified registry-contract write
  created_at       timestamptz not null default now()
);
create unique index issuers_owner_uq on issuers(owner_user_id); -- one organisation per issuer account

create table assets (
  id                  uuid primary key default gen_random_uuid(),
  issuer_id           uuid not null references issuers(id) on delete cascade,
  name                text not null,
  symbol              text not null check (symbol ~ '^[A-Za-z0-9]{1,12}$'),
  category            text not null,
  description         text not null default '',
  kind                asset_kind not null,
  stellar_asset_code  text,        -- classic
  stellar_asset_issuer text check (stellar_asset_issuer is null or stellar_asset_issuer ~ '^G[A-Z2-7]{55}$'),
  contract_address    text check (contract_address is null or contract_address ~ '^C[A-Z2-7]{55}$'),
  network             text not null default 'testnet' check (network in ('testnet')),
  reference_url       text,
  min_subscription    numeric(20,7) not null check (min_subscription > 0),
  price_per_unit      numeric(20,7) not null default 1 check (price_per_unit > 0),
  payment_asset       text not null default 'native',      -- 'native' or 'CODE:ISSUER'
  treasury_account    text not null check (treasury_account ~ '^G[A-Z2-7]{55}$'),
  distribution_status distribution_state not null default 'draft',
  eligibility         jsonb not null default '{"requireDemoKyc": true, "minAmount": null, "allowedRegions": []}',
  is_demo             boolean not null default false,
  metadata_hash       text,        -- sha256 of canonical metadata, mirrored on-chain
  onchain_tx_hash     text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint asset_ref_present check (
    (kind = 'classic' and stellar_asset_code is not null and stellar_asset_issuer is not null) or
    (kind = 'soroban' and contract_address is not null)
  ),
  unique (issuer_id, symbol)
);
create index assets_issuer_idx on assets(issuer_id);
create index assets_status_idx on assets(distribution_status);

create table applications (
  id               uuid primary key default gen_random_uuid(),
  owner_user_id    uuid not null references users(id) on delete cascade,
  name             text not null,
  description      text not null default '',
  allowed_origins  text[] not null default '{}',
  network          text not null default 'testnet',
  status           text not null default 'active' check (status in ('active', 'disabled')),
  created_at       timestamptz not null default now()
);
create index applications_owner_idx on applications(owner_user_id);

-- Only a keyed hash of the secret part is stored. Plaintext is shown once at creation.
create table api_keys (
  id            uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id) on delete cascade,
  kind          key_kind not null,
  prefix        text not null unique,        -- e.g. rdn_pk_ab12cd34 (public identifier)
  key_hash      text not null,               -- HMAC-SHA256(pepper, full key)
  label         text not null default '',
  status        key_state not null default 'active',
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz,
  revoked_at    timestamptz,
  rotated_from  uuid references api_keys(id)
);
create index api_keys_app_idx on api_keys(application_id);

create table investors (
  id              uuid primary key default gen_random_uuid(),
  wallet_address  text not null unique check (wallet_address ~ '^G[A-Z2-7]{55}$'),
  created_at      timestamptz not null default now()
);

-- SIMULATED eligibility. Never real identity verification.
create table eligibility_checks (
  id           uuid primary key default gen_random_uuid(),
  investor_id  uuid not null references investors(id) on delete cascade,
  asset_id     uuid not null references assets(id) on delete cascade,
  application_id uuid not null references applications(id) on delete cascade,
  passed       boolean not null,
  simulated    boolean not null default true check (simulated),
  details      jsonb not null default '{}',
  created_at   timestamptz not null default now()
);
create index elig_lookup_idx on eligibility_checks(investor_id, asset_id, created_at desc);

create table subscriptions (
  id                  uuid primary key default gen_random_uuid(),
  asset_id            uuid not null references assets(id),
  application_id      uuid not null references applications(id),
  investor_id         uuid not null references investors(id),
  amount              numeric(20,7) not null check (amount > 0),   -- in payment asset
  units               numeric(20,7) not null check (units > 0),    -- asset units owed
  status              sub_status not null default 'prepared',
  memo                text not null,                               -- short ref placed in the tx memo
  unsigned_xdr        text,
  tx_hash             text unique,
  ledger              bigint,
  failure_reason      text,
  idempotency_key     text,
  expires_at          timestamptz not null,
  verified_at         timestamptz,
  delivery_status     delivery_state not null default 'not_started',
  delivery_tx_hash    text,
  onchain_record_tx   text,           -- Soroban distribution-contract record, if written
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (application_id, idempotency_key)
);
create index subs_asset_idx    on subscriptions(asset_id);
create index subs_investor_idx on subscriptions(investor_id);
create index subs_app_idx      on subscriptions(application_id);
create index subs_status_idx   on subscriptions(status);

create table redemptions (
  id              uuid primary key default gen_random_uuid(),
  asset_id        uuid not null references assets(id),
  investor_id     uuid not null references investors(id),
  application_id  uuid not null references applications(id),
  units           numeric(20,7) not null check (units > 0),
  status          redemption_status not null default 'requested',
  note            text,
  reviewed_by     uuid references users(id),
  reviewed_at     timestamptz,
  created_at      timestamptz not null default now()
);
create index redemptions_asset_idx on redemptions(asset_id);
create index redemptions_investor_idx on redemptions(investor_id);

create table redemption_events (
  id             uuid primary key default gen_random_uuid(),
  redemption_id  uuid not null references redemptions(id) on delete cascade,
  from_status    redemption_status,
  to_status      redemption_status not null,
  actor_user_id  uuid references users(id),
  created_at     timestamptz not null default now()
);

create table api_logs (
  id              bigserial primary key,
  application_id  uuid references applications(id) on delete cascade,
  key_id          uuid references api_keys(id) on delete set null,
  method          text not null,
  path            text not null,
  status          int  not null,
  duration_ms     int  not null,
  created_at      timestamptz not null default now()
);
create index api_logs_app_idx on api_logs(application_id, created_at desc);

create table audit_events (
  id          bigserial primary key,
  actor_user_id uuid references users(id) on delete set null,
  application_id uuid references applications(id) on delete cascade,
  type        text not null,
  detail      jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index audit_app_idx on audit_events(application_id, created_at desc);

do $$
declare t text;
begin
  for t in select unnest(array['users','sessions','issuers','assets','applications','api_keys',
    'investors','eligibility_checks','subscriptions','redemptions','redemption_events','api_logs','audit_events'])
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;
