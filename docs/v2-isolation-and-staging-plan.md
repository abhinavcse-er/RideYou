# RideYou V2 — Isolation and Staging Plan

Status: planning only. No production service, database, environment variable, or deployment is changed by this document.

## 1. Current V1 baseline

- Production branch: `main`.
- GitHub Pages workflow: `.github/workflows/deploy-pages.yml`; automatic deployment is triggered only by pushes to `main` (plus manual workflow dispatch).
- CI workflow: `.github/workflows/ci.yml`; runs on pushes to branches and pull requests. It installs workspaces, checks server JavaScript syntax, runs server policy tests, and builds the frontend.
- Frontend: React 18 + Vite in `client/`.
- Backend: Node.js + Express in `server/`.
- Database: Supabase PostgreSQL; service-role key is server-only.
- Existing roles and workflows already exist in the codebase: customer, driver and admin, including booking, fleet, driver and admin modules. V2 should evolve these rather than assume the system is a blank slate.

## 2. Branch policy

- `main` remains V1 production.
- `v2-development` is the V2 integration branch.
- Feature work uses branches created from `v2-development`, then merges into `v2-development` through reviewed pull requests.
- Do not merge V2 into `main` until all release gates pass and the product owner explicitly approves.
- Do not manually run the GitHub Pages deployment workflow against V2.

## 3. Required isolated environments

V2 preview must not use V1's production data or secrets.

| Component | V1 | V2 staging |
|---|---|---|
| Frontend | Existing GitHub Pages site | Separate preview host/site and URL |
| API | Existing Render service | Separate Render service |
| Database | Existing Supabase project | Separate Supabase project/database |
| Secrets | Existing production variables | New staging-only variables |
| Test accounts | Real V1 accounts | Synthetic Client, Driver and Admin accounts |

Do not point V2 staging to V1's Supabase URL, service-role key, or production API. Do not copy production personal data into staging. Use synthetic data only.

Creating a Render service or Supabase project may involve plan limits or charges. No infrastructure should be created until the account/project and cost implications are reviewed and approved.

## 4. Product decisions to implement

- One shared login entry point; role is resolved by the authenticated server-side identity.
- Public registration is available to Client and Driver.
- Admin is invite/provision-only; no public Admin registration or client-controlled role selection.
- English is the initial UI language.
- Driver registration remains pending until an Admin approves it.
- Client booking is a simple guided flow: pickup, destination, date/time, passengers, review and submit.
- Keep four-wheeler booking, route selection, fare quote/acceptance, Admin assignment, and existing trip OTP safeguards unless product requirements explicitly change them.

## 5. Demo account strategy

Create synthetic staging-only accounts:
- Client demo: can create and view only its own bookings.
- Driver demo: pending and approved test states; can see only rides assigned to that Driver and the minimum Client details needed for the trip.
- Admin demo: can approve/reject Drivers and manage staging bookings.

Demo credentials must be stored only in staging secrets or provisioned through a secure staging-only process. Never hard-code reusable credentials in source control, frontend bundles, documentation, or public demo pages. Do not expose Admin demo access publicly; share credentials privately with the product owner after staging is ready.

## 6. Security and privacy gates

- Enforce role checks on the server and database, not merely by hiding UI elements.
- Reject user-supplied role escalation during registration or profile updates.
- Client cannot read other Clients' profiles or bookings.
- Driver cannot read unrelated Drivers' or Clients' records; only necessary data for assigned trips is available.
- Admin routes require a server-verified Admin session and active Admin authorization.
- Driver approval state is checked server-side for driver-only actions.
- Test direct API calls and cross-account access, not just visible navigation.
- Keep service-role credentials on the server and separate between staging and production.

## 7. Release gates

1. Staging frontend and API are deployed from V2 branch with staging-only configuration.
2. CI syntax checks, server tests and frontend build pass.
3. Client journey passes: registration, login, booking, fare quote acceptance and booking status.
4. Driver journey passes: registration, pending state, Admin approval, assigned trip visibility and OTP flow.
5. Admin journey passes: login, Driver review, assignment and booking management.
6. Negative authorization tests pass for all cross-role and cross-account access attempts.
7. Mobile/desktop, slow-network, empty/loading/error states are reviewed.
8. No critical/high security issue remains open.
9. Product owner reviews staging and explicitly approves release.
10. Create a V1 rollback point before any production switch; deploy only after explicit approval and verify production health.

## 8. Immediate next steps

1. Inspect current auth, registration, role authorization, driver approval, booking and database policies in the V1 code and migrations.
2. Identify exactly which V2 changes are new versus already implemented.
3. Prepare staging deployment configuration without production secrets.
4. Review infrastructure/cost implications before provisioning isolated staging services.
5. Implement and test V2 incrementally on `v2-development`.
