# AERION Command Center — Multi-Source Energy Harvesting Telemetry

Real-time Next.js 14 dashboard for monitoring the ESP32 DevKit V1 3-source energy harvesting system:

- **Solar Panel** — `INA219 #1` (`0x40`, Pre-TP4056)
- **TEC Generator** — `INA219 #2` (`0x41`, Post-MT3608 #1 -> `Rel BAT+`)
- **ION Bridge** — `INA219 #3` (`0x44`, Post-MT3608 #2 -> `Rel BAT+`)
- **Li-Ion 1S (`Rel BAT+`)** — Overvoltage threshold `4.22 V`, reverse current threshold `-0.8 mA`

## Setup

1. Copy `.env.example` to `.env.local` and set:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
2. Run `supabase-schema.sql` in the Supabase SQL Editor to create `public.telemetry` and enable Realtime.
3. Install dependencies and run:
   ```bash
   npm install
   npm run dev
   ```
