# Partner business portal

Associate means partner. The existing `Sales Agent` role remains the internal role for this portal; the interface calls it Sales Partner.

**Storage update:** the app now defaults to browser storage and runs without a backend. See [BROWSER-STORAGE.md](BROWSER-STORAGE.md) for local use, static Hostinger hosting, backup/restore, and browser-only security/synchronization limits. The Node/JSON implementation described below remains an optional server mode. Both modes reuse `features/erp-core` for business logic.

## Account setup

- New accounts created in **Partner Management → Create Partner Account**, the older Partner profile form, or the generic admin form with Partner access now open the same business portal.
- The Partner login access type accepts these accounts.
- In **Partner Management → Partner Portal Controls**, choose the account, assign projects, choose allowed sections, set KYC/level, and assign its sponsor. Activation, suspension, bank/profile edits, password resets and commission settings remain in the existing admin partner screens.
- Existing legacy `Partner` accounts are preserved. An admin can enable an individual account using **Existing partner accounts → Enable partner portal**. It keeps its username, password hash and source profile record, creates its sales profile, and revokes sessions. The partner must sign in again. No existing accounts are migrated automatically.
- All business sections are enabled by default. Every project is open to a partner until the administrator unticks some; while all are ticked, new projects are added automatically. Explicit empty permissions disables all business sections except the dashboard and password/logout screens.

## Opening a partner's account as admin

**Open account** appears beside each partner in the Sales team list, Login accounts and Partner Portal Controls. One click shows the partner's own dashboard and sections, without their password. The admin stays signed in as admin; **Back to admin** returns to the page they left. The view is read-only and also works for deactivated partners. It uses `GET /api/sales-commission?viewAs=<partner ID>`, which only administrators can call.

## Implemented behavior

The green/gold responsive portal includes all 17 requested business sections plus Dashboard, Change Password and Logout. Summaries use saved records, date ranges, searchable/paginated tables, charts, and a 15-second refresh (and on returning to the page). The backend filters each response by partner identity and configured permissions.

Leads support the requested stages, duplicate mobile detection across portal leads, editable history, budgets, requirements and follow-up scheduling. Site visits support scheduling, rescheduling, feedback, statuses and calendar/list views. Administrators can transfer lead ownership by editing the lead and choosing its partner in Portal Controls.

Project and plot availability/prices are read from existing Plot Management records. Inventory responses exclude buyer and banking fields. Booking requests use the saved price and serialize availability/duplicate checks through the existing database mutation queue. A request does not itself reserve or sell an inventory plot. Administrators finalize the transaction in the existing Registration workflow, assign it to the requesting Sales Partner, and link the registration ID when marking the request Registered. This preserves existing receipts and commission eligibility rules.

Customers, sales and payment history come from existing registration/sales assignments. For commission, a partner sees only payments already made to them: calculated, approved, pending or payable amounts and the commission rate are never sent to the partner's account. EMI schedules reuse the existing interest-free EMI calculation and allocate verified collections in due-date order. Financial screens are read-only for partners. My Commissions totals the payments received for each plot sale and Wallet lists each payment, with PDF/XLSX exports. The existing admin approval/payment workflows remain authoritative.

Team trees contain direct/indirect descendants, status and joining dates. Team business is aggregated from actual descendant sales without exposing customer files or team banking/contact details. Sponsor changes reject cycles. Targets show real sales against assigned monthly amounts and admin-controlled incentive statuses.

Documents and resources accept PDF/JPG/PNG content up to 2 MB with type/signature checks. Document bytes are returned only by an authorized download action, not workspace responses. KYC documents remain private to their owner/admin; approved project resources are shared according to assignments. Photographs are stored as uploaded image content. The profile masks bank account numbers.

Notifications combine admin announcements with due follow-up/site visit/task reminders and commission payments made to the partner. Read state is saved per account. Support tickets have admin review/status/response workflows. Mutations and reviews are recorded in the existing sales audit trail.

## API

The portal uses `GET/POST /api/sales-commission` contracts. In default browser mode, the transport resolves these locally against IndexedDB; no HTTP API is needed. Optional server mode continues to use the existing opaque bearer-session authentication and JSON database.

OpenAPI 3 specification: [software/partner-portal.openapi.json](software/partner-portal.openapi.json), also available to authenticated admins at `GET /api/partner-portal/openapi`. Form fields/statuses are defined in [features/sales-commission/partner-portal.json](features/sales-commission/partner-portal.json).

## Validation

Run `node --test tests/*.test.mjs` and `npm.cmd run build` on Windows. Tests use in-memory fixtures or temporary databases, not the working ERP database. Coverage includes both account-creation paths, every business destination, permission changes, private data isolation, lead deduplication/history, document authorization, sponsor cycles, immutable prices, competing booking requests, and inherited partner login/password behavior.

No production data was seeded or modified, and no changes were pushed or deployed.

## Remaining requirements and limits

This implements the partner account/workspace expansion, not every enterprise capability in the original specification.

- Automated multi-level referral commission generation, configurable level rates, referral payout approval/reversal rules, payout requests, incentive accounting entries and referral links/QR codes are not implemented. The team hierarchy and actual team business are available; the existing direct commission system is reused.
- Automated booking approval/receipt generation from a request is not implemented: registration stays an explicit admin action in the existing ERP. Generated allotment/agreement/registration documents are not automatically mirrored into the new private document section.
- Existing CRM/visitor records are not automatically reassigned or imported. Portal leads use scoped records within `salesCommission.portalRows`; duplicate detection currently covers those leads, not the separate older staff CRM. Existing lead ownership requires explicit reconciliation if both are in use.
- Project photo/video galleries, master-plan media, approved payment-plan variants, comprehensive project metadata editing, quarterly/annual target assignments, achievement ranks, partner recruitment approval and FAQ/training publishing remain outside this implementation.
- The repository uses a JSON file and in-process serialized mutations, not MongoDB. It does not provide MongoDB indexes, database transactions, server-side workspace pagination or locking across multiple server processes. Concurrent-request tests verify this single-process architecture only.
- Server mode retains the existing opaque session system, mobile-number initial passwords and admin password-reveal mechanism. Browser mode hashes passwords with Web Crypto and does not store readable password copies. Neither browser storage nor the current optional server implementation constitutes the full original JWT/security specification.
- Uploaded documents are stored in IndexedDB in browser mode or the JSON database in server mode. Shared production document storage still needs private server/object storage, scanning, retention rules and streamed downloads. Refresh uses polling, not push notifications.
- Automated API and server-rendered navigation tests pass. Interactive browser/mobile flows, real bank transfers, production deployment and large-data behavior have not been verified.
