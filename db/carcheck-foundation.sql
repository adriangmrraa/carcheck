-- Run only in a new, dedicated Car Check project or reviewed deployment branch.
-- No credential, lead, contact detail or personal data is seeded here.
begin;
create schema if not exists carcheck_catalog;
create schema if not exists carcheck_private;
revoke all on schema carcheck_catalog, carcheck_private from public;
create table if not exists carcheck_catalog.products (
  slug text primary key,
  name text not null,
  brand text,
  category text not null,
  description text,
  active boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists carcheck_catalog.price_observations (
  id bigint generated always as identity primary key,
  slug text not null references carcheck_catalog.products(slug),
  source_url text not null,
  currency char(3) not null,
  reference_minor bigint not null check (reference_minor > 0),
  proposed_minor bigint generated always as (round(reference_minor::numeric * 0.70)::bigint) stored,
  observed_at timestamptz not null default now(),
  unique (slug, source_url, observed_at)
);
create table if not exists carcheck_catalog.published_prices (
  slug text not null references carcheck_catalog.products(slug),
  currency char(3) not null,
  amount_minor bigint not null check (amount_minor > 0),
  reviewed_at timestamptz not null default now(),
  primary key (slug, currency)
);
create table if not exists carcheck_private.contacts (
  id bigint generated always as identity primary key,
  company_name text not null,
  contact_name text,
  normalized_email text,
  normalized_phone text,
  data_source text not null,
  do_not_contact boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists contacts_email_ci on carcheck_private.contacts(lower(normalized_email)) where normalized_email is not null;
create unique index if not exists contacts_phone_unique on carcheck_private.contacts(normalized_phone) where normalized_phone is not null;
create table if not exists carcheck_private.leads (
  id bigint generated always as identity primary key,
  contact_id bigint not null references carcheck_private.contacts(id),
  status text not null check (status in ('nuevo','verificado','contactado','interesado','cliente','descartado')),
  next_action text,
  next_action_at timestamptz,
  updated_at timestamptz not null default now()
);
create table if not exists carcheck_private.outreach_events (
  id bigint generated always as identity primary key,
  lead_id bigint not null references carcheck_private.leads(id),
  channel text not null,
  event_type text not null,
  source_ref text,
  summary text,
  occurred_at timestamptz not null default now()
);
alter table carcheck_private.contacts enable row level security;
alter table carcheck_private.leads enable row level security;
alter table carcheck_private.outreach_events enable row level security;
revoke all on all tables in schema carcheck_private from public;
revoke all on all sequences in schema carcheck_private from public;
-- RLS defaults to deny for non-owners. Grant dedicated service roles in deployment
-- only; build the public storefront from a reviewed export, never from CRM tables.
commit;
