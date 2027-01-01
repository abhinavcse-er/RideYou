# RideYou V2 — V1 Authentication, Roles and Data-Isolation Audit

**Audit branch:** `v2-development`  
**Audit basis:** source code and committed Supabase migrations in this repository, inspected on 2027-01-01.  
**Scope:** registration/login, role resolution, Admin and Driver approval, booking ownership, database access controls.  
**Important limitation:** this is a static repository audit. It does not prove which migrations are applied to the live Supabase project, what production RLS policies currently exist, or whether deployed Render environment variables match the source. No production database or service was accessed or changed.

## Executive summary

V1 already has meaningful server-side separation for three account types, but it does **not** implement the V2 product decision of one common login with automatic role detection:

- Client accounts use custom phone + 6-character RideYou Key sessions in `customer_accounts/customer_sessions`.
- Driver accounts use a separate phone + RideYou Key login and `driver_sessions`; login is allowed only when `active=true` and `verification_status='verified'`.
- Admin accounts use a separate named Admin + password flow, with signed 12-hour tokens and server-side active-admin lookup.
- The generic Supabase Auth middleware resolves a `profiles.role`, but the current customer and driver flows do not use it as their shared login path.

**The largest product gap:** public Driver self-registration and pending Admin approval are not implemented in the inspected routes. The Admin route `POST /api/admin/drivers` creates a driver as `verified` and `active` immediately. This conflicts with the agreed V2 rule that a registering Driver must remain pending until Admin approval.

**The main data-isolation concern:** `GET /api/admin/dashboard` scopes bookings and vehicles to the logged-in Admin, but its customer query reads up to 1,000 customer accounts without an Admin/booking ownership filter. The Admin dashboard therefore receives customer records beyond that Admin's own booking set. Whether all Admins are intended to have global customer visibility must be explicitly decided; for least privilege, V2 should return only the minimum customer information needed for that Admin's bookings.

## Findings

### 1. Authentication and role resolution

**Observed**
- `server/src/middleware/auth.js`: validates a Supabase access token with `supabase.auth.getUser(token)`, loads the matching `profiles` row, and provides `requireRole(...)`.
- `server/src/modules/auth/auth.routes.js`: exposes `GET /api/auth/me` through that middleware.
- `server/src/modules/customers/customer.routes.js` and `customer.service.js`: implement a separate custom Client login/session system.
- `server/src/modules/driver/driver.routes.js` and `driver.auth.js`: implement a separate Driver login/session system.
- `server/src/modules/admin/admin.auth.js`: implements a separate Admin password login and signed token.

**V2 implication**
Build one frontend login entry point, but do not force all identities into one token system without a deliberate migration. The backend can accept the common login request, resolve the account type safely, and return a role-tagged session. Avoid ambiguous identity collisions (for example, the same phone registered in multiple roles); define deterministic account lookup and safe error behavior first. Keep Admin provisioning restricted.

### 2. Client registration and ownership

**Observed**
- `POST /api/customers/register` accepts name and phone, generates a random access key, stores only its hash, and issues a 30-day session.
- `POST /api/customers/login` checks phone + key; the raw key is not stored.
- `GET /api/customers/bookings` uses the authenticated customer ID and `listCustomerBookings(customerId)` filters by `customer_account_id`.
- Booking creation requires `requireCustomer`; the server passes the authenticated customer ID to `createPublicBooking`.
- Client booking reads include active trip OTP values for the authenticated customer's own booking IDs.

**Assessment**
The application service layer enforces Client booking ownership by the session-derived customer ID. This is a good reuse candidate for V2. The database migrations enable RLS and revoke browser access to sensitive account tables; server-side service-role access remains powerful, so API ownership checks remain essential.

### 3. Driver registration and approval

**Observed**
- No public Driver registration route was found in `server/src/modules/driver/driver.routes.js`.
- `POST /api/admin/drivers` creates a Driver with `verification_status='verified'` and `active=true`, and issues a RideYou Key immediately.
- Driver login rejects any account that is not both active and verified (`driver.policy.js`).
- Driver session lookup rechecks active/verified status, so disabling or un-verifying a Driver blocks subsequent session use.
- Driver booking reads are filtered by `driver_id=req.driver.id`.
- Driver OTP request/verify endpoints first fetch the booking using both booking ID and the authenticated Driver ID.

**Assessment**
The current model supports Admin-created, immediately verified Drivers; it does not match V2's public Driver registration → pending → Admin approve/reject workflow. V2 needs explicit pending/rejected/verified states, a public registration endpoint that cannot set its own role/status/admin owner, and Admin-only approval endpoints. Existing trip ownership checks should be retained and tested.

### 4. Admin authentication and scope

**Observed**
- Admin login uses a fixed allowlist of two Admin keys and environment-provided scrypt password hashes.
- Admin tokens are HMAC-signed and expire after 12 hours; every protected request rechecks the Admin record and its active flag.
- Admin dashboard bookings and vehicles are filtered by the authenticated Admin ID.
- Driver list is filtered to unowned drivers whose `admin_id` is null or equals the logged-in Admin.
- Customer list is currently queried globally (up to 1,000 rows) without a booking/admin ownership filter.
- Admin driver creation assigns the new Driver to the current Admin; assignment RPC checks that the selected Driver belongs to the Admin and is active/verified.

**Assessment**
Admin booking/vehicle ownership is generally explicit in route queries and database RPC inputs. The customer-list query is broader than the other dashboard resources and should be narrowed or explicitly justified. Admin provisioning must remain invite/owner-controlled; never add public Admin registration.

### 5. Database permissions and RPCs

**Observed in committed migrations**
- `20261206_02_security_hardening.sql` revokes table privileges from `anon` and `authenticated`, while granting backend access to `service_role`; it also revokes public/browser execution on key Admin/customer RPCs.
- `20261206_11_rideyou_access_keys.sql` revokes browser access to customer accounts and drivers, and restricts session tables to `service_role`.
- `20261206_17_trip_otp_workflow.sql` enables RLS and revokes browser access to OTP rows; OTP consumption is an RPC restricted to `service_role`.
- `20261206_03_driver_trip_authorization.sql` contains a profile-based Driver transition RPC; the later access-key migration adds a separate access-key Driver transition RPC.
- Admin booking operations use Admin IDs in RPC arguments and route-level ownership checks.

**Limitations / risks**
- These migrations show intended privileges, not live database state. Confirm migration history and live RLS/policies in a separate staging project before relying on them.
- Service-role API calls bypass normal RLS enforcement. Therefore every API query must be independently scoped to the authenticated Client, Driver, or Admin.
- OTP codes are stored as plaintext in the server-only table. Browser grants are revoked in the migration, but staging should verify no accidental API response/log exposure and test the five-attempt/expiry/one-time rules.
- The older profile-based Driver RPC and newer access-key Driver RPC coexist. V2 should identify the active path and remove or retire unused paths only after call-site and migration review.

## V2 implementation requirements

1. **Single login screen:** one entry point; server determines account role. Do not rely on a client-supplied `role` to grant access.
2. **Client registration:** keep public registration; create Client-only accounts; never allow role/status/admin fields from request payload.
3. **Driver registration:** add public registration with status `pending`; issue no trip-capable session until Admin approval (or allow a limited pending-status session that cannot access trips).
4. **Admin approval:** Admin-only approve/reject endpoints; approval must bind the Driver to the approving Admin; reject self-approval and cross-Admin modification.
5. **Admin access:** no public Admin registration; retain secure provisioning and active-account checks.
6. **Data isolation:** Client sees own bookings only; Driver sees assigned active trips only; Admin sees own bookings/fleet/drivers and only the customer details required for those bookings unless global access is explicitly approved.
7. **Negative authorization tests:** attempt cross-customer booking reads, cross-driver trip reads/OTP requests, cross-Admin booking/driver/vehicle access, role escalation at registration, and access with inactive/pending/rejected Driver sessions.
8. **Staging-only validation:** use a separate Supabase project and Render service. Verify actual RLS/grants and migrations there. Do not point V2 at production credentials or production data.

## Test coverage observed

The repository contains policy tests such as `server/test/admin.policy.test.js` and `server/test/driver.policy.test.js`, plus access-key and customer-password tests. The inspected tests do not, by themselves, establish full HTTP-level cross-account isolation or live database RLS behavior. Add integration tests against an isolated staging database before release.

## Recommended next implementation sequence

1. Add HTTP integration tests for existing Client/Driver/Admin boundaries (including negative cross-account cases).
2. Implement a role-resolving common login endpoint and shared frontend entry point on `v2-development`, preserving existing session verification paths behind a compatibility adapter where practical.
3. Add Driver self-registration and pending approval lifecycle.
4. Narrow Admin customer data returned by the dashboard.
5. Deploy only after staging services and secrets are confirmed separate; then create synthetic demo accounts and test all three workspaces.

**Production safety:** this audit is documentation only. It does not change V1 code, production configuration, production data, Render services, or Supabase resources.
