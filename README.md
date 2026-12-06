# RideYou — four-wheeler booking platform

RideYou connects customers with verified local vehicle owners through a booking workflow coordinated by the RideYou **Admin** team. This product supports four-wheelers only: hatchbacks, sedans, SUVs, MUVs, vans and luxury cars. Two-wheelers are not part of the service.

## Website

GitHub Pages: https://abhinavcse-er.github.io/RideYou/

The frontend is API-driven. Booking requests and vehicle listings are fetched from the RideYou server; the browser is not the source of truth.

## Architecture

- **Frontend:** React 18 + Vite, responsive mobile-first UI, deployed as a static GitHub Pages website.
- **API:** Node.js 22+ + Express, modular routes and services.
- **Database:** Supabase PostgreSQL; the service-role key stays on the server.
- **Driver authentication:** Firebase Authentication with Google Sign-In. An Admin must register the Driver's exact Gmail before the account can access Driver APIs; the backend verifies Firebase ID tokens with the Firebase Admin SDK and links the Firebase UID to the Driver row.
- **Other identity flows:** The existing Admin password session is unchanged. Existing customer/legacy owner auth flows remain on their current implementation.
- **Roles:** customer, vehicle owner, driver and admin. The legacy mediator role is migrated to admin; there is no separate mediator workspace.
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

Admin signs in using the existing server-verified Admin password session. The dashboard provides booking queue, fare quoting, assignment, trip status, four-wheeler management and Driver registration. Admin registers a Driver with name, mobile number and exact Google/Gmail email; only that email can enter the Driver portal.

Only two existing Booking Team identities should be migrated/provisioned as Admin initially. Do not grant admin role from a public signup flow.

## Environment

Frontend (client/.env or GitHub Actions repository variables):
- VITE_API_URL: deployed API origin, for example your Render service URL.
- VITE_SUPABASE_URL: Supabase project URL.
- VITE_SUPABASE_ANON_KEY: Supabase publishable/anon key only.
- VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID: Firebase Web app config values (public client config, used by the Google sign-in UI).

Backend (server/.env or Render environment):
- PORT
- CLIENT_ORIGIN (comma-separated allowed frontend origins)
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY (server only; never expose in frontend or commit)
- FIREBASE_PROJECT_ID
- FIREBASE_SERVICE_ACCOUNT_JSON (full Firebase Admin service-account JSON; server-side only, never commit or add to Vite/GitHub Pages variables)

## Database migration

Run these SQL files in Supabase SQL Editor in this exact order, after the existing supabase/schema.sql and 20261126_production_core.sql migrations have been applied:

1. supabase/migrations/20261128_01_admin_role.sql
2. supabase/migrations/20261128_02_admin_operations.sql
3. supabase/migrations/20261128_03_atomic_booking_operations.sql
4. supabase/migrations/20261128_04_customer_password_accounts.sql
5. supabase/migrations/20261128_05_support_requests.sql
6. supabase/migrations/20261128_06_customer_booking_read_permissions.sql
7. supabase/migrations/20261130_01_customer_email_otp.sql
8. supabase/migrations/20261130_02_admin_driver_ownership.sql
9. supabase/migrations/20261130_03_vehicle_photo_storage.sql

The first migration renames the legacy mediator enum value to admin, renames mediators to admins, and renames the booking foreign key. The second adds four-wheeler classification and customer quote acceptance fields. The third installs atomic database operations so each quote, customer acceptance, assignment and trip status update is committed together with its audit event. The fourth creates legacy customer account/session tables, the fifth adds support requests, and the sixth grants the trusted API role the read access needed for customer booking history. The seventh enables password-free customer email OTP login and links verified Supabase Auth identities to customer accounts. Existing phone/password-only customer accounts are not automatically linked by phone alone; this avoids account takeover. Those older accounts need support-assisted email linking. The eighth assigns each new driver to the Admin who registers them, restricts trip assignment to that Admin's drivers, and renames the two initial Admin display names to MD Kaif and Sujjet Kumar. Existing unassigned drivers can be claimed by an Admin in the dashboard. Existing active vehicles without an explicit four-wheeler class are made inactive until Admin verifies them. The ninth creates a public-read vehicle photo bucket with a 180 KB WebP limit and upload/delete policies restricted to verified owners.

Before enabling Admin access, confirm the two intended profiles have the admin role and active rows in public.admins. The two initial Admin display names are MD Kaif and Sujjet Kumar. Their Supabase Auth email accounts must already exist and their profiles/admin rows must be provisioned by management; do not create Admin accounts through public signup.

## Firebase Driver sign-in setup

1. Create a Firebase project on the no-cost Spark plan and add a Web app.
2. In Firebase Console, open Authentication → Sign-in method and enable Google.
3. In Authentication → Settings → Authorized domains, add `abhinavcse-er.github.io` and `localhost` for local development.
4. Add the four `VITE_FIREBASE_*` values above as GitHub Actions repository variables so the static Pages build can initialise Firebase.
5. In Firebase Project Settings → Service Accounts, generate a private key. Store the full JSON as the Render environment variable `FIREBASE_SERVICE_ACCOUNT_JSON` and set `FIREBASE_PROJECT_ID` to the same project ID. Never place the service-account JSON in GitHub or frontend variables.
6. After the site and API are configured, Admin adds each Driver's exact Google email in the Admin → Drivers form. The Driver signs in with that same Google account. The backend checks the email allowlist, active/verified status, and links the first Firebase UID; a different Google identity cannot take over an already linked Driver account.

The current Android APK is a WebView wrapper. Because Google blocks OAuth inside embedded WebViews, its Driver login button hands off to the system browser, where the same website Google sign-in works. A fully native in-app Google button using Android Credential Manager is a separate native integration and requires Android OAuth app setup/signing fingerprints.\n\nGoogle Sign-In does not require SMS OTP. Firebase user authentication with Google is available on the Spark plan within Firebase's no-cost usage terms; avoid enabling paid Identity Platform features for this basic flow.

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
- Configure Render environment variables (including Firebase service-account JSON) and GitHub Actions repository variables for the Firebase web config.
- Verify Firebase Google provider and Authorized domains; keep the Firebase Admin service-account private key server-side.
- Run end-to-end tests with real customer, owner, driver and Admin test accounts.
- Verify vehicle/driver conflict rejection and audit events under concurrent requests.
- Verify Storage uploads and privacy policies before enabling photo uploads.
- Check monitoring, backups, restore procedure, rate limits and abuse controls.

Free-tier hosting may sleep, pause or impose quotas. Zero latency cannot be guaranteed; the application should show clear loading/error states and be measured under real traffic before being described as production-reliable.
