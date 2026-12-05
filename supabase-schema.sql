-- ============================================================================
--  AERION Live Telemetry - Supabase Schema (3-Source ESP32 Harvesting)
--  Run this in your Supabase SQL Editor (Dashboard > SQL Editor > New Query)
-- ============================================================================

create table if not exists public.telemetry (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  device_id text not null,
  uptime_ms bigint not null default 0,
  bat_voltage_v real,
  solar_online boolean not null default false,
  solar_v real, solar_ma real, solar_mw real, solar_mwh real,
  tec_online boolean not null default false,
  tec_v real, tec_ma real, tec_mw real, tec_mwh real,
  ion_online boolean not null default false,
  ion_v real, ion_ma real, ion_mw real, ion_mwh real,
  total_power_mw real,
  total_energy_mwh real,
  status text not null default 'OK'
    check (status in ('OK','WARN_BAT_OVERVOLT','WARN_REV_CURR','PARTIAL_OFFLINE','ALL_OFFLINE')),
  alerts text[] not null default '{}'
);

-- Enable Realtime for this table
alter publication supabase_realtime add table public.telemetry;

-- Index for time-series queries (latest first)
create index if not exists idx_telemetry_created_at on public.telemetry (created_at desc);

-- Row Level Security (public dashboard - no auth required)
alter table public.telemetry enable row level security;
create policy "Allow public read" on public.telemetry for select using (true);
create policy "Allow public insert" on public.telemetry for insert with check (true);
