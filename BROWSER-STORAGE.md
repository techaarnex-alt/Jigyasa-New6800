# Browser storage and static hosting

> For one shared copy of the data on every device, see [LIVE-SERVER.md](LIVE-SERVER.md). When the site runs with `software/serve.cjs`, every browser uses that server automatically.

The ERP now defaults to **automatic storage detection**. It preserves an existing saved browser workspace or existing file-based ERP account. Only a new installation without either uses browser storage and initial setup. Setup, login, partner accounts, records, documents, bookings, payments, commissions and portal workflows can run in browser storage without a backend server.

At startup, the app checks for populated browser storage, then checks the existing `/api/setup-status` endpoint for an established account. When it finds the original local-file administrator, it uses that data source and the existing login. It saves the selected source in `localStorage` (`jigyasa-erp-storage-source`). Once selected, an unavailable source does not silently switch to a new empty workspace. An existing session without accessible records also blocks initial setup.

Records and uploaded files are saved in **IndexedDB** (`jigyasa-erp`, workspace `main`). This is local browser storage with more capacity for documents than `localStorage`. The existing `localStorage` session token is retained. The existing server database is not copied, changed or deleted automatically.

## Local use

Run `npm.cmd run dev` and open `/software`. If the original local data file already contains an administrator, sign in with that existing account. Initial setup appears only for an installation without an existing account. Browser accounts remain available after refresh/restart. Sign out of admin and sign in as a created partner to use a browser-mode portal in the same browser.

Use the admin's **Partner Management → Partner Portal Controls** to assign projects and module permissions. All ERP actions use the same portable validation, booking, receipt, cancellation, commission and partner core as the existing Node implementation.

## Hostinger static hosting

Run `npm.cmd run build` and upload the **contents of `dist`** to your site's document root through your existing Hostinger file manager or deployment process. The build includes `software/index.html`, so `/software/` works on a static host without a Node server or API rewrite. Use HTTPS for browser password hashing.

This hosts the app files on Hostinger. The records still live in the visitor's browser. JavaScript on a static website cannot save shared ERP records to the Hostinger filesystem without a server-side endpoint. No Hostinger connection, shared database, upload or deployment has been performed.

## Backups and moving data

On any admin page, open **Saved in this browser → Backup & restore** and download a full JSON backup. It contains accounts (password hashes), ERP records and uploaded files, but no active sessions or readable password copies.

On a different browser/device or after changing domains, first create a local administrator so you can open the restore tools. Select the exported file, review its record/account counts, and choose **Replace browser data with this backup**. Restore replaces that browser's workspace and invalidates sessions. Sign in using an account from the restored backup. Invalid files and failed writes preserve the previous saved workspace.

Backups exported here are browser-format backups. A raw server `software/data.json` is intentionally not accepted because its scrypt credentials and separate photo files have a different format. No source data is silently migrated or overwritten.

## Limits of browser-only operation

- Storage is specific to the browser profile and website origin. Admin and partner devices do **not** synchronize. Incognito data and data cleared in browser settings can disappear. Keep backups.
- Role and ownership checks apply to normal app operations. Browser-only storage cannot provide a trusted security boundary against someone who controls that browser/device. Shared multi-user financial operations require server-side authentication and authorization.
- Passwords are hashed using the platform Web Crypto PBKDF2 implementation. Browser mode does not retain encrypted or readable password copies; reset issues temporary credentials. Use the currently signed-in account's password for Admin/amount-edit unlocks.
- Web Locks serialize operations between tabs when available. An IndexedDB revision check also rejects stale writes, allowing users to refresh/retry without losing existing records. This coordination is for tabs on one device, not remote users.
- Uploads and failed writes report storage errors. Browser storage capacity depends on the browser and available disk space. This implementation does not add a service worker for offline loading of the app itself.
- The public website callback form remains a server-based contact flow; browser-local submissions would not reach the company's device. No fake success response was added to that form.

## Optional future server storage

Copy `.env.example` to `.env.local` and build with `VITE_ERP_STORAGE=server` to use the existing Node endpoints. Set `VITE_ERP_API_BASE_URL` only if the API uses a separate origin with the required CORS configuration. Otherwise leave it blank for same-origin API hosting.

`VITE_ERP_STORAGE=auto` is the default. Explicit `local` or `server` values override detection. Forcing `local` starts a separate browser workspace and does not transfer the original server account. A failed request against a selected source never silently switches to a separate database.

## Checks

`node --test tests/*.test.mjs` covers both server and browser services, including reload persistence, both partner creation paths, document isolation, inventory, receipts, commissions, backup/restore, password changes, competing booking requests, cross-tab revision conflicts and storage failures. Browser-service tests use isolated storage adapters. Production builds include the static staff entry. A plain static-server HTTP check verifies `/software/` is available while `/api/setup-status` returns 404. Interactive browser verification could not be run because the browser access host was unavailable.
