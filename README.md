# RideYou — four-wheeler booking platform

RideYou connects customers with an Admin-managed four-wheeler fleet and verified Drivers through a booking workflow coordinated by the RideYou **Admin** team. This product supports four-wheelers only: hatchbacks, sedans, SUVs, MUVs, vans and luxury cars. Two-wheelers are not part of the service.

## Website

GitHub Pages: https://abhinavcse-er.github.io/RideYou/

The frontend is API-driven. Booking requests and vehicle listings are fetched from the RideYou server; the browser is not the source of truth.

## Architecture

- **Frontend:** React 18 + Vite, responsive mobile-first UI, deployed as a static GitHub Pages website.
- **API:** Node.js 22+ + Express, modular routes and services.
- **Database:** Supabase PostgreSQL; the service-role key stays on the server.
- **Customer and Driver authentication:** The API generates a six-character uppercase hexadecimal RideYou Key (0–9, A–F) at account creation/reset. Customers register with name and mobile; Admins create Drivers with name and mobile. Login uses mobile + RideYou Key. Only the SHA-256 key hash is stored in Supabase; session tokens are also stored as hashes.
- **Admin authentication:** The existing server-verified Admin password session is unchanged. Public Admin signup is disabled. Admins can view customer/driver profiles and reset a lost Key after checking the user's identity; old Keys are never shown again.
- **Roles:** customer, driver and admin. Admin manages the fleet directly; there is no public Owner or separate mediator workspace.
- **Admin security:** Admin operations require the existing signed Admin session and an active row in public.admins. Driver Google tokens cannot access Admin endpoints.
- **Booking controls:** server-side fare quotes, customer fare acceptance, vehicle/driver assignment, trip state transitions and booking audit events.
- **Fleet rule:** public inventory contains only active vehicles explicitly classified as four-wheelers. Vehicle class is verified by Admin before activation.

## Booking workflow

1. Customer selects a four-wheeler and submits pickup, destination, date, time and passenger details.
2. Admin reviews the request and sends a fare quote.
3. Customer checks the booking using reference + phone and accepts the quoted fare.
4. Admin assigns an active four-wheeler and a verified driver. Database overlap constraints reject conflicting vehicle/driver schedules.
5. Admin starts and completes the trip; customers can check assigned vehicle and driver name without exposing private phone numbers.

## Admin workspace

Admin signs in using the existing server-verified Admin password session. The dashboard provides booking queue, fare quoting, assignment, trip status, four-wheeler management and Driver registration. Admin creates a Driver account with name and mobile number. The API generates a one-time RideYou Key, which Admin gives to the Driver. Admin can reset a lost Customer or Driver Key; doing so invalidates existing sessions.

Only two existing Booking Team identities should be migrated/provisioned as Admin initially. Do not grant admin role from a public signup flow.

## Environment

Frontend (client/.env or GitHub Actions repository variables):
- VITE_API_URL: deployed API origin, for example your Render service URL.
- VITE_SUPABASE_URL: Supabase project URL.
- VITE_SUPABASE_ANON_KEY: Supabase publishable/anon key only.

Backend (server/.env or Render environment):
- PORT
- CLIENT_ORIGIN (comma-separated allowed frontend origins)
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY (server only; never expose in frontend or commit)

## Database migration

Run these SQL files in Supabase SQL Editor in this order, after the existing `supabase/schema.sql` and `20261126_production_core.sql` migrations have been applied:

1. `supabase/migrations/20261128_01_admin_role.sql`
2. `supabase/migrations/20261128_02_admin_operations.sql`
3. `supabase/migrations/20261128_03_atomic_booking_operations.sql`
4. `supabase/migrations/20261128_04_customer_password_accounts.sql`
5. `supabase/migrations/20261128_05_support_requests.sql`
6. `supabase/migrations/20261128_06_customer_booking_read_permissions.sql`
7. `supabase/migrations/20261130_02_admin_driver_ownership.sql`
8. `supabase/migrations/20261130_03_vehicle_photo_storage.sql` (legacy Owner upload setup)
9. `supabase/migrations/20261206_11_rideyou_access_keys.sql`
10. `supabase/migrations/20261206_12_vehicle_backend_write_permissions.sql`
11. `supabase/migrations/20261206_13_booking_backend_insert_permission.sql`
12. `supabase/migrations/20261206_14_admin_vehicle_photo_storage.sql`

The first migration renames the legacy mediator enum value to admin, renames mediators to admins, and renames the booking foreign key. The next two add four-wheeler classification, customer quote acceptance, and atomic booking operations. The fourth creates customer accounts/sessions, the fifth adds support requests, and the sixth grants the trusted API role the read access needed for customer booking history. The seventh assigns Drivers to the Admin who creates them and renames the two initial Admin display names to MD Kaif and Sujjet Kumar. The legacy eighth migration created Owner-scoped photo policies. The ninth adds RideYou Key hashes and Driver sessions, makes the old Customer password column nullable, and restricts credential tables to the server-side service role. The twelfth migration grants the trusted API role fleet write access; the thirteenth grants it booking INSERT access without opening browser-role INSERT; the fourteenth creates the public WebP photo bucket for Admin-managed vehicle uploads and retires Owner upload policies.

Legacy `20261206_08_driver_email_accounts.sql` and `20261206_10_firebase_driver_auth.sql` migrations are not required for the new Key-based login. If already applied, their old columns/functions can remain unused.
Before enabling Admin access, confirm the two intended profiles have the admin role and active rows in public.admins. The two initial Admin display names are MD Kaif and Sujjet Kumar. Their Supabase Auth email accounts must already exist and their profiles/admin rows must be provisioned by management; do not create Admin accounts through public signup.

## RideYou Key sign-in

1. Customer enters name and mobile number; the API generates a unique six-character hexadecimal Key and shows it once.
2. Admin creates Driver account with name and mobile number; the API generates a six-character hexadecimal Key for the Driver.
3. Login requires the registered mobile number and exactly six hexadecimal characters (0–9, A–F), with no prefix. No email, password, Google login or OTP is required for Customer/Driver.
4. If a Key is lost, the user contacts Admin. Admin verifies identity and resets the Key. The old Key and active sessions are invalidated.
5. Only a SHA-256 hash of each Key and each session token is stored in the database. The plaintext Key is returned only once to the creating/resetting Admin or Customer.

`supabase/migrations/20261206_11_rideyou_access_keys.sql` adds Key hashes and Driver sessions, makes the old Customer password column nullable, and restricts credential tables to the server-side service role. Apply this migration before deploying the new API. Firebase is no longer used by Customer or Driver sign-in.
 
## Local development and checks

Requires Node.js 22+.

- Install: npm install
- Run locally: npm run dev
- Run automated policy tests: npm test
- Build frontend: npm run build

GitHub Actions runs the server policy tests and frontend production build on pushes and pull requests.

## Production readiness checklist

- Apply and verify database migrations in Supabase.
- Confirm the two Admin profiles and active admin records.
- Configure Render environment variables and GitHub Actions repository variables for the deployed API and Supabase public client settings.
- Run end-to-end tests with real Customer, Driver and Admin test accounts, including Key reset and session invalidation.
- Verify vehicle/driver conflict rejection and audit events under concurrent requests.
- Verify Admin-issued signed photo uploads, public image rendering and cleanup after failed vehicle creation.
- Check monitoring, backups, restore procedure, rate limits and abuse controls.

Free-tier hosting may sleep, pause or impose quotas. Zero latency cannot be guaranteed; the application should show clear loading/error states and be measured under real traffic before being described as production-reliable.
