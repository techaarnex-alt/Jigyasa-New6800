// Full backup and restore for the shared server. It also accepts a backup made while the
// software was saving in a browser, so that data can be moved to the server.
const { mkdir, readFile, readdir, writeFile, copyFile, rm } = require("node:fs/promises");
const path = require("node:path");

const proofName = /^[a-f0-9]{32}\.(jpg|png|webp)$/;
const keepDays = 14;
const formats = ["jigyasa-server-backup", "jigyasa-browser-backup"];
const validUser = (user) =>
  user && /^[a-z0-9._-]{3,80}$/i.test(user.username || "") && typeof user.role === "string" &&
  /^[a-f0-9]{32}$/.test(user.salt || "") && /^([a-f0-9]{64}|[a-f0-9]{128})$/.test(user.passwordHash || "") &&
  (user.passwordHash.length === 128 || (Number.isInteger(user.passwordIterations) && user.passwordIterations >= 100000 && user.passwordIterations <= 1000000));

function checkBackup(backup) {
  const data = backup?.database;
  if (!formats.includes(backup?.format) || backup.version !== 1 || !Array.isArray(data?.users) || !Array.isArray(data.records) || !Array.isArray(data.activity))
    return "Choose a backup file downloaded from this software.";
  if (!data.users.every(validUser) || !data.users.some((user) => /admin/i.test(user.role)) ||
    new Set(data.users.map((user) => user.username.toLowerCase())).size !== data.users.length)
    return "The backup has invalid login accounts.";
  if (!data.records.every((record) => record && ["id", "module", "title"].every((name) => typeof record[name] === "string")) ||
    new Set(data.records.map((record) => record.id)).size !== data.records.length)
    return "The backup contains invalid or duplicate records.";
  if (data.salesCommission && !["agents", "assignments", "payments", "audit"].every((name) => Array.isArray(data.salesCommission[name])))
    return "The backup has invalid partner records.";
  return "";
}

const backupFolder = (databasePath) => path.join(path.dirname(databasePath), "backups");

// Copies the database once a day, before its first change, and keeps the last two weeks.
async function dailyCopy(databasePath) {
  const folder = backupFolder(databasePath);
  const name = `data-${new Date().toISOString().slice(0, 10)}.json`;
  try {
    await mkdir(folder, { recursive: true });
    const { COPYFILE_EXCL } = require("node:fs").constants;
    await copyFile(databasePath, path.join(folder, name), COPYFILE_EXCL);
  } catch (error) {
    if (!["EEXIST", "ENOENT"].includes(error.code)) console.error("The daily backup could not be saved:", error.message);
    return;
  }
  const old = (await readdir(folder)).filter((file) => /^data-\d{4}-\d\d-\d\d\.json$/.test(file)).sort().slice(0, -keepDays);
  for (const file of old) await rm(path.join(folder, file), { force: true });
}

async function handleBackup(request, response, pathname, session, services) {
  const { isAdmin, send, readBody, readDatabase, writeDatabase, serializeDatabaseMutation, databasePath, proofDirectory, signOutAll } = services;
  if (!isAdmin(session)) return send(response, 403, { error: "Administrator access required." });
  if (pathname === "/api/storage/export" && request.method === "GET") {
    const database = await readDatabase();
    const paymentProofs = {};
    for (const file of await readdir(proofDirectory).catch(() => []))
      if (proofName.test(file)) {
        const type = file.endsWith(".jpg") ? "image/jpeg" : `image/${file.split(".")[1]}`;
        paymentProofs[file] = { type, data: (await readFile(path.join(proofDirectory, file))).toString("base64") };
      }
    return send(response, 200, { format: formats[0], version: 1, exportedAt: new Date().toISOString(), database, paymentProofs });
  }
  if (pathname === "/api/storage/import" && request.method === "POST") {
    const backup = await readBody(request, 150_000_000);
    const problem = checkBackup(backup);
    if (problem) return send(response, 400, { error: problem });
    return serializeDatabaseMutation(async () => {
      const folder = backupFolder(databasePath);
      await mkdir(folder, { recursive: true });
      await copyFile(databasePath, path.join(folder, `before-restore-${new Date().toISOString().replace(/[:.]/g, "-")}.json`));
      const { paymentProofs: inside, localSessions, version, storageRevision, ...data } = backup.database;
      await mkdir(proofDirectory, { recursive: true });
      for (const [name, file] of Object.entries(backup.paymentProofs || inside || {}))
        if (proofName.test(name) && typeof file?.data === "string") await writeFile(path.join(proofDirectory, name), Buffer.from(file.data, "base64"));
      await writeDatabase(data);
      signOutAll();
      return send(response, 200, { restored: true, recordCount: data.records.length, accountCount: data.users.length });
    });
  }
  return send(response, 404, { error: "API route not found." });
}

module.exports = { handleBackup, dailyCopy };
