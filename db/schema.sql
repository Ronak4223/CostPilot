-- CostPilot database schema (Postgres / Neon).
-- The app also creates these tables automatically on first use (src/lib/server/db.ts), so running
-- this file by hand is optional. It is here so you can read exactly what is stored.

-- PUBLIC data: what a shared report page can show. Never contains an email, a company, or workload names.
create table if not exists reports (
  id text primary key,                 -- 16 random URL-safe characters (96 bits), e.g. /report/0kSRMqnhnNgs2b_A
  inputs jsonb not null,               -- workloads (labels replaced by "Workload 1", ...) and assumptions
  result jsonb not null,               -- the cost engine's output, calculated on the server
  price_as_of date not null,           -- the date whose prices were used
  created_at timestamptz not null default now()
);

-- PRIVATE data: leads. Only the server writes here; no page ever reads it.
create table if not exists leads (
  id bigserial primary key,
  email text not null,
  company text,
  role text,
  spend_band text,
  intent text not null default 'save', -- save | call | price_alerts
  wants_call boolean not null default false,
  price_alerts boolean not null default false,
  report_id text,                      -- links to reports.id; the report row does not link back
  email_status text,                   -- sent | not_configured | failed
  created_at timestamptz not null default now()
);

-- Abuse protection: per-IP counters (IPs are stored only as salted hashes).
create table if not exists rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);

-- Atomic per-address email throttle. A short reservation blocks concurrent sends; a successful send is held for 24 hours.
create table if not exists email_send_limits (
  email text primary key,
  claim_id text not null,
  reserved_until timestamptz not null
);

-- The hard daily LLM spending cap: one row per UTC day.
create table if not exists llm_spend (
  day date primary key,
  spent_usd numeric not null default 0,
  calls integer not null default 0
);
