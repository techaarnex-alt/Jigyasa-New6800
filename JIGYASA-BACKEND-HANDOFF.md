# Jigyasa backend implementation brief

Use this brief as the implementation prompt for the backend developer.

## Objective

Build a production backend for the existing Jigyasa Group public website and staff software in `techaarnex-alt/Jigyasa-New6800`. The audited baseline is commit `bf32d8b`. Preserve the existing React/Vite frontend, its appearance, navigation, role-specific screens, form and document workflows, business rules, and financial outputs. Keep `/` and `/software` working, along with the staff hash routes and same-origin `/api/*` calls. Use a backward-compatible API adapter if you change the internal models. Limit frontend changes to integration fixes or explicitly agreed behavior changes.

The repo already has a working Node backend in `software/server.cjs` and companion `.cjs` modules. Vite wires it into development and preview. `software/serve.cjs` serves the production build and APIs. Current persistence is JSON with a separate proof-file directory and in-memory sessions. Use this implementation and the frontend call sites as the baseline. Record current behavior and reconcile any UI/server discrepancies before changing it. If no stack has been agreed, propose Node.js and PostgreSQL with transactional writes and private storage for proof images.

## API contracts to preserve

Keep existing method/path combinations, request field names, response envelopes, status codes and error behavior. Staff requests use `Authorization: Bearer <token>`. The frontend reads JSON errors as `{ error }` and treats `401` as an expired session where applicable. Protected amount edits send `X-Amount-Edit-Token`. Payment proof downloads return image bytes. Use the route handlers and call sites to generate full OpenAPI schemas with examples for success, validation, conflict, role denial, locked edit and expiry.

| Method and path | Request and response understood by the current UI |
| --- | --- |
| `GET /api/setup-status` | Returns `{ setupRequired }`. Used at staff startup. |
| `POST /api/setup` | `{ name, username, password }` creates the first Administrator once. Returns `201 { token, user }`. Concurrent setup attempts must produce a single successful account. |
| `POST /api/login` | `{ username, password, accessType }`. Returns `{ token, user }`. Respect the selected access type, inactive sales accounts and case-insensitive login IDs. |
| `POST /api/logout` | Revokes the current session and returns `{ ok: true }`. |
| `POST /api/password` | `{ currentPassword, newPassword }` → `{ ok: true }`. Preserve the Sales Agent first-login password change and session revocation behavior. |
| `POST /api/enquiries` | Public callback form sends `{ name, phone, site, website }`. Returns `201 { ok: true }`. Normalize Indian mobile numbers, preserve project choices and default, enforce the honeypot and rate limit, and create a `follow-up` record with source owner `website`, status `Call pending`, and activity. |
| `GET /api/records` | Dashboard bootstrap and data source. Returns `{ records, activity, user }` with role/owner filtering. Admin receives activity. Sales Agent receives the password-change flag on `user` and no normal workspace records. |
| `POST /api/records` | Create/update with the existing record envelope. Accept module-specific fields including `charges` for Project Status and `registrationPlotId` / `salesAssociateId` for Registration. Returns `{ record }` or `{ record, plotRecord }` for linked booking save. |
| `POST /api/records/:id/keep` | Toggles the saved `kept` flag and returns `{ record }`. Preserve owner/role checks and activity. |
| `DELETE /api/records/:id` | Returns `{ deleted }`. Honor protected cheque notes, permanent buyer records and cancelled booking history. |
| `GET /api/users` | Admin-only `{ users }` with safe account metadata, including `employeeRecordId` when present. |
| `POST /api/users` | Admin creates Employee, Franchise, Partner or Account login from `{ name, username, password, role, employeeRecordId? }`. Returns `{ user }`. |
| `POST /api/employee-users` | Admin creates an Employee login linked to an HR record using `{ name, username, password, employeeRecordId }`. Returns `{ user }`. Handle the existing employee-save-then-login-create sequence so a failed second request can be retried without duplicating the employee. |
| `POST /api/partners` | Admin sends `{ record, username, password }` to create a legacy Partner profile and linked login together. Returns `201 { record, user }`. Profile edits use `POST /api/records`. |
| `POST /api/operations` | `{ module, id?, values }` → `{ record }`, with `201` on create and `200` on edit. Validate against `features/staff-operations/operations-schema.js`, including statuses, date formats, linked record IDs and attendance review rules. |
| `POST /api/operations/import` | `{ module, rows }` for `crm` or `visitor-management` → `{ records, skipped }`. Keep the 1–200 row limit, field mappings, indexed validation errors, atomic writes and duplicate skipping. Browser parses CSV/XLSX before submitting rows. |
| `POST /api/plot-inventory` | `{ entries }` with project, block or plot entities and optional IDs → `{ records }`. Keep batch support for up to 100 plots, parent checks, uniqueness by project/block/number, existing booking links and amount-edit enforcement. |
| `GET /api/registration-associates?booking=:id` | Booking query is optional. Returns `{ agents: [{ id, name }], assigned: { id, name } \| null }`. Active sales partners populate the picker, and an existing assignment stays identifiable during an edit. |
| `POST /api/payment-proofs` | `{ image }` as a JPEG, PNG or WebP data URL → `201 { id }`. Enforce the 2 MB decoded image limit and keep uploads private. |
| `GET /api/payment-proofs/:id` | Authenticated binary response with correct image content type, no-store response and record-level access appropriate to the booking. Keep stored proof IDs usable after migration. |
| `POST /api/bookings/:id/cancel` | Admin sends `{ date, reason, charge, application, months }`. `application` is the photo ID from `POST /api/payment-proofs`; `months` (1–24) is required when money is pending → `{ record, plotRecord? }`. |
| `POST /api/bookings/:id/settlement` | Admin sends `{ date, amount, mode, reference }` → `{ record }`. Records a refund or collection according to the outstanding cancellation balance. |
| `POST /api/bookings/:id/payment` | Registration staff send `{ date, amount, mode, reference, bank }` → `{ record, plotRecord, paymentId }`. Appends to `record.payments` with the next receipt number and adds the amount to the linked plot. |
| `POST /api/bookings/:id/remove-payment` | Admin sends `{ paymentId }` (latest payment only) → `{ record, plotRecord }`. |
| `POST /api/bookings/:id/booking-receipt` | Gives the booking amount its receipt number once → `{ record }`. |
| `POST /api/bookings/:id/application` | Admin sends `{ application }` (photo ID) → `{ record }`. Adds the application photo once to a cancellation saved without one. |
| `POST /api/bookings/:id/plan` | Admin sends `{ months }` → `{ record }`. Sets the instalments once for a booking cancelled without a plan. |
| `POST /api/amount-edit/unlock` | `{ id, kind, password }` → `{ token, expiresAt }`. Kinds are `record` and `sales-assignment`. Keep the five-minute, record/assignment- and session-scoped grant, consumed on successful save, and `423` for a locked amount. |
| `GET /api/sales-commission` | Returns `{ agents, tasks, motivation, assignments, payments }`. Admin also receives `settings`, `inventory` and `audit`. Sales Partner gets only their own scoped data. |
| `POST /api/sales-commission` | Existing JSON `action` dispatcher. Most mutations return `{}`, payment operations return `{ payment }`, and credential issuance returns `{ credential }`. The UI refetches GET after a successful mutation. |
| `GET /api/admin-center/status` | Admin only. Returns `{ unlocked, until }`. |
| `POST /api/admin-center/unlock` and `POST /api/admin-center/lock` | Unlock accepts `{ password }`. Lock accepts `{}`. Both return `{ unlocked, until }`. Preserve the ten-minute unlock window. |
| `POST /api/admin-center/record` | Unlocked Admin sends `{ id, ...summaryFields, details }` → `{ record }`. Preserve fixed identifiers/relationships and update linked plots for registration edits. |
| `POST /api/admin-center/user` | Unlocked Admin sends `{ username, name, password? }` → `{ ok: true }`. Preserve account restrictions and revoke sessions on reset as appropriate. |
| `POST /api/admin-center/create-user` | Unlocked Admin. Same user creation contract as `POST /api/users`. |
| `POST /api/admin-center/sales` | Unlocked Admin. Reuses the sales action contract for the Admin Center controls. |
| `GET /content.json` | Public frontend attempts to fetch this static resource and currently falls back to in-component content. Keep fallback behavior. Supply the agreed file if editable site content is in scope. |

The compatibility record envelope includes `id, module, title, contact, reference, amount, status, notes, owner, kept, locked, createdAt, updatedAt` and optional `charges` or `cancellation`. Keep `user` fields `name, role, username` and the optional `mustChangePassword`. The frontend parses module-specific JSON from `notes` and also has legacy fallbacks. Preserve exact prefixes, including single-colon forms such as `REGISTRATION_FORM:`, `PLOT_MANAGEMENT:`, `OPERATIONS:`, `BUYER_DETAILS:`, `DAYBOOK_ENTRY:`, `EXPENSE_ENTRY:`, `HR_EMPLOYEE:`, `INVESTOR_PROFILE:`, `KISAN_MANAGEMENT:` and `PARTNER_FORM:`, and double-colon forms `PARTNER_PROFILE::`, `PARTNER_PAYOUT::`, `PARTNER_TRANSACTION::`. Inventory all remaining legacy payload forms directly from the source and fixtures. If the database normalizes these fields, serialize the legacy shape at the API boundary.

## Screen and workflow coverage

| Screen or module | Behavior to carry over and verify |
| --- | --- |
| Public website | Navigation, project galleries, amenities, site details, map, phone links, callback modal/forms and success/error feedback. Galleries and public visuals come from the frontend assets or external image URLs. Successful callback requests appear in Follow-up and the Lead Enquiries view. |
| Staff dashboard and shared records | First-run setup, login/logout, password change, session restore, role-specific menu, activity, lists, search, edit, keep, delete and CSV. Preserve existing hash destinations and read-only screens. |
| Buyers and Buyer Ledger | Customer Management and legacy buyer data, customer grouping, booking and payment history, instalments, outstanding balances, cancellation/refund/collection, and print. Keep one existing `JIC-####` customer ID for the same normalized mobile/name combination and generate new IDs safely. |
| Project Status, Plot Management and Registry | Projects, blocks, standalone plots, batch entry, statuses, availability, plot pricing and charges, sold/booking references and registry links. Confirm linked displays update when the relevant source record changes. |
| Registration | Buyer and plot selection, optional active Sales Partner, booking amount, payment mode and UPI proof, discounts/charges, booking save/edit, EMI plan, printable registration form, receipt, allotment letter and NOC. Preserve client-side calculations and document outputs from saved records. |
| Accounts, Daybook and Reports | Income/expense entries, categories, payment modes/references, finance and cheque notes, account summary, opening/closing amounts as implemented, project/block income, pending balances, reports, filter/date behavior, print and exports. Reconcile linked registration, cancellation, commission, partner, HR, driver/vehicle, investor and Kisan entries with existing reports. |
| HR and Office Operations | Employee profiles and payment ledger, linked staff login, location-based attendance, attendance request/review, vehicles and vehicle ledger, drivers and driver ledger, office tasks, visitors, follow-ups and call records. |
| Leads | CRM lead CRUD and follow-ups, Website Enquiries sourced from the callback workflow, subscriber consent/status, and CRM and visitor imports with duplicate and invalid-row handling. |
| Land and Investors | Land management, Kisan profiles and payment/receipt ledger, Lekh Patr and its print workflow, investor profile/payments and investment fund ledger. Verify that linked ledger rows use the correct parent. |
| Franchise and legacy Partner | Buyer records, Franchise booking and plot hold, Project Status, pendency, dues, sales reports, partner profiles, payouts and brokerage transactions. Keep separate from the Sales Partner workspace, with current per-role access and ownership rules. |
| Sales Partner Management | Overview, partner directory and profile, create login, partner tasks and daily motivation, plot sales tracking and assignment, commission management/settings, payments/reversals, partner accounts and reports. Preserve associates' own dashboard/reports and own task completion. |
| Admin Center | Record inspection and edits, user creation and resets, sales partner profile/account controls and task controls, gated by the existing edit unlock. |

Use `POST /api/operations` for `driver-management`, `driver-ledger`, `vehicle-ledger`, `crm`, `lead-subscribers`, `customer-management`, `task-management`, `attendance-request` and `investor-fund-ledger`. Use shared records for the legacy modules and finance/HR/daybook/registry forms described above. Browser-generated reports, EMI schedules, charts, print windows and exports already have frontend implementations. Feed them compatible data and add backend routes only where a confirmed requirement needs one.

## Sales action payloads

All rows below include the `action` discriminator. Match the profile fields and conditional requirements in `software/sales-commission.cjs` and `components/software/SalesCommissionViews.jsx`.

| Action | Additional JSON fields |
| --- | --- |
| `settings` | `defaultRate, policy, projects: [{ project, rate }]` |
| `create-agent`, `edit-agent` | `name, mobile, email, address, joined, designation, rate, bankName, bankNumber, holder, ifsc, upi`. Create optionally accepts `username, password`. Edit requires agent `id`. |
| `agent-active` | Agent `id`, boolean `active`. |
| `reset-agent`, `reveal-password` | Agent `id`. Reset optionally takes `password`. See the production decision on password display below. |
| `add-task` | `agentId` (or `"all"`), `title, details, due`. |
| `edit-task`, `task-status`, `delete-task` | Task `id`. Edit takes `title, details, due, status`. Status action takes `status` (`Pending` or `Done`). Delete takes the ID. |
| `assignment` | `sourceKey, agentId, discount, override, adjustment`. Edits identify the assignment with `id`. Use the existing booking/plot source identifiers and assignment locking rules. |
| `refund`, `commission-state` | Assignment `id`, with `amount, reason` for refund or `decision, reason` for state changes. |
| `payment` | Assignment `id`, `amount, method, reference, date, notes, requestId`. |
| `reverse-payment` | Assignment `id`, original `paymentId`, `reason, requestId`. |

## Business invariants and access

- Make booking, linked plot, optional commission assignment, customer ID and activity changes atomic. A plot can have one active booking. Preserve plot availability transitions and existing booking links on edit. Verify that two staff sessions competing for the same plot cannot both succeed.
- Keep cancelled bookings and their money history. Snapshot plot value and receipts, release the plot, split the outstanding refund or charge into monthly instalments, and treat it as settled only when all are paid. A cancellation cannot be undone. Keep cancellation settlements and commission ledger refunds as distinct operations with their current effects on reports.
- Preserve commission calculation order from `software/sales-commission.cjs`. Rate priority is sale override → partner rate → project rate → global default. Policies are `booking`, `sale`, `full-payment` and `proportional`. Preserve approval snapshots, adjustments, refund bounds, eligibility and earned/paid/payable/pending/recovery results. Use integer paise or equivalent exact decimal storage and keep the frontend commission payload units intact.
- Preserve the sales decision reasons, valid transitions, payment and reversal request-ID idempotency, amount due validation, duplicate reference rules and audit records.
- Enforce the role, module, owner and action matrix on the server. Administrator has administrative access. Account has the accounting and operational modules defined in `state.js` and access to partner payee lookups. Employee uses Buyer Management, Project Status and attendance with the existing ownership/review rules. Franchise has booking and plot hold in addition to its scoped records. Partner has its own buyer, pendency and dues data and read-only Project Status/sale reports. Sales Agent, displayed as Sales Partner, is a distinct role restricted to its scoped sales data and its own task status mutation. Compare `navigation.js` and `state.js` against `canAccessModule`, `canAccessRecord` and the mutation rules in `server.cjs`. Test each role using the UI and API.
- Keep credential issuance and reset workflows. The current UI exposes an Admin “View password” action through `reveal-password`. Resolve this before production cutover. Propose a reset with a one-time temporary password and first-login change, and obtain approval before altering that visible workflow. Store login passwords as one-way password hashes in the production design. Keep secrets and sensitive data out of normal responses, activity, logs and reports.
- Keep approval and amount-edit boundaries, server-side validation, rate limits, auditable financial changes and private proof access. Handle retryable financial/booking writes and restart behavior explicitly. Use India time for business-date comparisons where implemented and preserve timestamps used by the UI.

## Baseline decisions to verify before cutover

- Project Status is editable for Employee according to current permissions, while a backend source comment describes staff as viewing availability. Confirm the intended write policy with the owner before tightening it. Confirm role rules on both the menu and server, including account payee lookups and legacy role visibility.
- Registration currently suggests `JIP-####` from the browser's booking count. Preserve existing saved form numbers and confirm a server-authoritative sequence for new registrations. Keep that sequence independent of customer IDs.
- Proof upload currently happens before booking save. Preserve that interaction, attach the proof on successful booking save, and handle abandoned uploads without deleting referenced proof files.

## Implementation and migration deliverables

1. A backend implementation and schema migrations for users/sessions, record types and linked data, projects/blocks/plots, customers/bookings/settlements, uploads, sales agents/tasks/assignments/settings/payments, and activity/audit. Apply indexing and constraints for uniqueness, relationships and common role-scoped lookups.
2. A dry-run and repeatable import from the existing JSON store (`JIGYASA_DATA_PATH` or the legacy location) and private proof directory. Preserve record IDs, customer IDs and sequence, owners, links, statuses, timestamps, stored proof IDs, audit history, sales data and password hashes where compatible. Reconcile row counts and balances, compare exports before/after, and document backups, rollback and credential migration.
3. OpenAPI with request/response examples, a screen → action → endpoint → role mapping, and integration tests runnable with synthetic data. Review `events.jsx`, `recordActions.js`, `Registration.jsx`, `PlotManagement.jsx`, `Cancellation.jsx`, `UpiProof.jsx`, `AdminCenter.jsx`, `SalesCommissionViews.jsx`, `LinkedData.jsx`, `AccountSummary.jsx` and the other modules mounted by `Records.jsx` to capture every caller and form field.
4. Setup and deployment instructions with environment variables, same-origin routing, HTTPS, migrations, session and proof storage, health checks, backups and restore. Include safe development fixtures for every role and avoid using genuine staff or buyer data in tests.
5. A parity report listing the tested flows, any existing discrepancies found during baseline comparison and any changes requiring owner approval.

## Acceptance checklist

- Run the frontend production build. Open the public website and staff software. Verify deployed images and same-origin requests, deep links, direct refreshes, working navigation and no unexpected browser errors.
- Test setup once, selected-role login, logout/expiry, password changes and forced Sales Partner password change. Verify forbidden module calls and access to another owner's records are rejected.
- Submit a callback and confirm it appears in the staff workflow. Exercise each module's create/edit/keep/delete or its read-only path. Check trial CRM/visitor imports against invalid rows and duplicates.
- Create a project, block and plots. Book and update a plot with and without a Sales Partner. Upload/download proof, validate unsupported files, race competing bookings and verify amount unlock expiry/single use. Check Buyer Ledger, EMI and printed documents against the saved booking.
- Cancel a booking, release the plot, record partial and final settlements, and confirm that no undo is offered. Compare totals across Buyer Ledger, plots and account reporting.
- Run commission assignment, rate precedence, all policies, approval decisions, payouts, duplicate retries, reversal, tasks, and account activation/reset. Compare admin totals, partner-scoped views and exports.
- Compare financial totals, report filters, print layouts and exported values against the baseline using identical fixtures. Verify persistence after restart and complete a migration/restore rehearsal before sign-off.

## Baseline verification for this handoff

The source audit covered frontend API callers and their existing server handlers. The production frontend build passed. An isolated backend smoke run passed first-admin setup, login, session authorization, public enquiry persistence, CRM creation and keep, commission read, Admin Center lock status and logout. The full browser and per-role acceptance suite above is part of the backend delivery.
