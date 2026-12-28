# Live server: one copy of the data for every device

Uploading only `dist` hosts the pages, but each browser then keeps its own data. Running this project
as a **Node.js web app** keeps all data on the server, so a change made on one device appears on every other.

## First time on Hostinger

1. On the live site, in the browser that has your real data, open the software as admin and open
   **Backup & Restore** (last in the menu) and choose **Download full backup**. Keep this file safe. If more than one browser has data, download it from each.
2. On your PC, in this folder, run `npm run live`. It makes `jigyasa-live.tar.gz` (no saved data or passwords inside).
3. In Hostinger: **Websites → Add website → Web app → Upload your files**, and choose that file.
   For a domain that is already in use, Hostinger asks you to remove the old website first. Try it on a temporary domain before that.
4. Build settings: framework **Other**, Node version **22** or newer, package manager **npm**,
   build command `npm run build`, entry file `software/serve.cjs`, output directory empty. Then **Deploy**.
5. Open `/software` at once and create the administrator. Until that is done, anybody who opens the page could do it.
6. Bring the data: on the same address and browser as before, open **Backup & Restore** and choose **Move it to the server**.
   On a new address, restore there the file from step 1. Then sign in with your old login.

The software on the PC can also give a backup: open it there as admin and use **Backup & Restore**.
Restoring replaces everything on the server; it does not join two sets of data.

## Later updates

Run `npm run live` again and use **Redeploy** with the new file. The data is not touched.

## Where the data is

`jigyasa-data` in the home folder of the hosting account, outside the app folder that each deploy replaces.
It holds `data.json`, `password.key`, payment photos, sign-ins, and `backups` (one copy a day for 14 days, and a copy
before every restore). Setting `JIGYASA_DATA_PATH` to a full file path chooses another place. Never delete this folder.
After the first redeploy, check that the records are still there before relying on it.
Also download a full backup regularly: the daily copies are on the same server.

## How it behaves

- Open screens check every 5 seconds. A form being filled in is not disturbed; it catches up after saving.
- If two people open the same record, the second one to save is told about the first change and can check and save again.
- Ten wrong passwords for a login block it from that address for 15 minutes.
- Partner passwords restored from another computer cannot be shown to the admin; reset them once to see them again.
- To try it on the PC: `npm run build`, then `npm run serve`, and open http://localhost:4173/software
