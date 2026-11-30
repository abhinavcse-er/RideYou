# Neon PostgreSQL + Google Maps rollout

## Current state
RideYou currently uses Supabase for both Auth/Storage and database access. Neon is **not connected yet**. Do not remove the existing Supabase project or run a database cutover until the Neon schema, data, API and rollback have been tested.

## Recommended target architecture
- Neon PostgreSQL: application data (profiles, owners, vehicles, drivers, bookings, quotes, assignments, support and audit events).
- Supabase Auth: continue email OTP and identity verification initially.
- Supabase Storage: keep vehicle photo storage initially; this avoids breaking existing image uploads.
- Render API: connect to Neon using a server-only `DATABASE_URL` and a PostgreSQL driver. Never expose it as a VITE_ variable.
- GitHub Pages: static React frontend.
- Google Maps Platform: Places autocomplete, map display and route/distance APIs only after a restricted API key is configured.

## What the owner must do
1. Create a Neon project in the desired region and copy its pooled connection string (keep it private).
2. Enable Neon SQL Editor access and share the connection string only through Render's Environment UI; never paste it into GitHub or chat.
3. Create a Google Cloud project, enable billing, and enable Maps JavaScript API and Places API (New). Enable Routes API only if route distance/ETA is required.
4. Create two Google Maps keys: browser key restricted by HTTP referrers to `https://abhinavcse-er.github.io/*` (and localhost for development), and server key restricted by API + server IP if Routes API is called from Render. Do not use an unrestricted key.
5. Set a budget alert and API quotas in Google Cloud Billing. A budget alert is not a hard spending cap.
6. Send only the Neon connection string and Google key values through Render/GitHub secret settings, never commit them.

## Migration sequence (developer work before cutover)
1. Inventory every Supabase table, enum, view, function, trigger, RLS policy and Storage dependency.
2. Build a versioned PostgreSQL schema for Neon, including constraints, indexes, functions and transaction-safe booking operations.
3. Add a backend repository/data-access layer using a PostgreSQL driver and parameterized SQL. Preserve Supabase Auth JWT verification; map the verified Auth subject to Neon profile IDs.
4. Export Supabase data, transform UUID/enums/timestamps and import into Neon; compare row counts and critical booking/ownership relationships.
5. Run shadow/read-only comparison and automated tests; verify booking conflict constraints and audit writes inside transactions.
6. Deploy with maintenance/rollback plan. Keep Supabase database read-only until reconciliation is complete. Do not delete or disconnect it until backup restore is tested.

## Maps rollout
- Browser geolocation requires HTTPS and explicit permission. Never silently track a customer or driver.
- Store coordinates only when needed for a booking or an explicitly enabled driver-sharing session; define retention and access rules.
- Restrict customer/driver map visibility to the active booking and authorized parties.
- Provide manual address entry as a fallback if permission, GPS or Maps APIs fail.
- Do not expose server-side Maps keys in frontend code.

## Environment variable names (placeholders only)
Render API:
- `DATABASE_URL` — Neon pooled connection string (secret)
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` — retain while Supabase Auth/Storage are used
- `GOOGLE_MAPS_SERVER_KEY` — only if server-side Routes/Geocoding is implemented

GitHub Pages build:
- `VITE_GOOGLE_MAPS_API_KEY` — browser-restricted key (public by nature; secure it with referrer/API restrictions)
- Existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` remain until auth is deliberately migrated.

**No migration SQL should be run yet.** First finish the Neon schema/data migration implementation and test it against a copy of production data.
