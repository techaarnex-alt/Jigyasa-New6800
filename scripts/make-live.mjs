// Packs the project for Hostinger: npm run live  ->  jigyasa-live.tar.gz
// Saved data, passwords, node_modules and old builds are never put in the file.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const archive = "jigyasa-live.tar.gz";
const skipAtRoot = new Set(["node_modules", "dist", "tests", "Claude outputs", archive]);
const isPrivate = (name) =>
  name.startsWith(".") || /^(data\.json.*|password\.key|sessions\.json.*|payment-proofs|backups|node_modules|jigyasa-backup-.*)$/i.test(name) || /\.(pem|key|log|tmp|zip|gz)$/i.test(name);

export function filesToPack(folder = root, inside = "") {
  return readdirSync(path.join(folder, inside), { withFileTypes: true }).flatMap((entry) => {
    const name = inside ? `${inside}/${entry.name}` : entry.name;
    if (isPrivate(entry.name) || (!inside && skipAtRoot.has(entry.name))) return [];
    return entry.isDirectory() ? filesToPack(folder, name) : entry.isFile() ? [name] : [];
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = filesToPack();
  const folder = mkdtempSync(path.join(tmpdir(), "jigyasa-live-"));
  const list = path.join(folder, "files.txt");
  writeFileSync(list, files.join("\n") + "\n");
  const result = spawnSync("tar", ["-czf", archive, "-T", list], { cwd: root, stdio: "inherit" });
  rmSync(folder, { recursive: true, force: true });
  if (result.status !== 0) {
    console.error("The file could not be made.", result.error?.message || "");
    process.exit(1);
  }
  console.log(`${archive} is ready (${files.length} files). Upload it in Hostinger. See LIVE-SERVER.md.`);
}
