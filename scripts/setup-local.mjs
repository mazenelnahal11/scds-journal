import { readFile, writeFile, mkdir } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const root = new URL("../", import.meta.url);
await mkdir(new URL(".local-data/", root), { recursive: true });
const temporary = fileURLToPath(new URL(".local-data/tmp/", root));
await mkdir(temporary, { recursive: true }); process.env.TEMP = process.env.TMP = temporary;
const envFile = new URL(".env.local", root);
let content = await readFile(envFile, "utf8").catch(() => "");
const values = {
  JOURNAL_LOCAL_MODE: "true", LOCAL_DATABASE_URL: "file:../.local-data/journal.db",
  NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000", NEXTAUTH_URL: "http://127.0.0.1:3000",
  AUTH_SECRET: randomBytes(32).toString("hex"), EMAIL_OUTBOX_KEY: randomBytes(32).toString("hex"),
  CRON_SECRET: randomBytes(32).toString("hex"), EMAIL_FROM: "Local Journal <journal@example.invalid>",
  CITATION_AI_MODE: "concept", JOURNAL_EMAIL_ENABLED: "false",
};
for (const [key, initial] of Object.entries(values)) {
  const existing = content.split(/\r?\n/).find((line) => line.startsWith(key + "="));
  const raw = existing?.slice(key.length + 1).trim();
  const value = raw ? (raw.startsWith('"') ? JSON.parse(raw) : raw.replace(/^'|'$/g, "")) : initial;
  process.env[key] = value;
  if (!existing) content += `\n${key}=${JSON.stringify(value)}`;
}
await writeFile(envFile, content.trim() + "\n");
if (process.env.LOCAL_DATABASE_URL === "file:../.local-data/journal.db") {
  await writeFile(new URL(".local-data/journal.db", root), "", { flag: "wx" }).catch((error) => { if (error.code !== "EEXIST") throw error; });
}
function run(args) {
  const result = spawnSync(process.execPath, args, { cwd: root, env: process.env, stdio: "inherit" });
  if (result.status) process.exit(result.status);
}
run(["scripts/generate-local-client.mjs"]);
run(["node_modules/prisma/build/index.js", "db", "push", "--schema", "prisma/schema.local.prisma", "--skip-generate"]);
run(["--import", "tsx", "scripts/seed-local.ts"]);
console.log("Local journal configured. Credentials: .local-data/local-accounts.json. Start with npm run dev:local.");
