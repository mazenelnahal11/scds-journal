import { PrismaClient } from "../generated/prisma-local";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { RESEARCH_CLUSTERS } from "../lib/journal";
async function main() {
if (process.env.JOURNAL_LOCAL_MODE !== "true") throw new Error("Use the isolated local profile.");
const folder = new URL("../.local-data/", import.meta.url); await mkdir(folder, { recursive: true });
const file = new URL("local-accounts.json", folder);
let accounts: { email: string; password: string; role: string; name: string }[];
try { accounts = JSON.parse(await readFile(file, "utf8")); }
catch { accounts = [
  { email: "editor@example.invalid", password: randomBytes(18).toString("base64url"), role: "EDITOR_IN_CHIEF", name: "Local Editor" },
  { email: "author@example.invalid", password: randomBytes(18).toString("base64url"), role: "AUTHOR", name: "Local Author" },
  { email: "reviewer@example.invalid", password: randomBytes(18).toString("base64url"), role: "REVIEWER", name: "Local Reviewer" },
]; }
const db = new PrismaClient();
try {
  for (const account of accounts) {
    const data = { name: account.name, role: account.role, passwordHash: await bcrypt.hash(account.password, 12), emailVerified: new Date(), isActive: true };
    await db.user.upsert({ where: { email: account.email }, update: data, create: { email: account.email, ...data } });
  }
  const legacy = await db.researchCluster.findUnique({ where: { slug: "artificial-intelligence" } });
  if (legacy && !await db.researchCluster.findUnique({ where: { slug: "ai-ml" } }))
    await db.researchCluster.update({ where: { id: legacy.id }, data: { ...RESEARCH_CLUSTERS[0] } });
  for (let sortOrder = 0; sortOrder < RESEARCH_CLUSTERS.length; sortOrder++) {
    const area = RESEARCH_CLUSTERS[sortOrder];
    await db.researchCluster.upsert({ where: { slug: area.slug }, update: {}, create: { ...area, sortOrder } });
  }
  await writeFile(file, JSON.stringify(accounts, null, 2));
  console.log("Local accounts and the journal's research areas are ready.");
} finally { await db.$disconnect(); }
}
main().catch(() => { console.error("Local account setup failed. Check the local database configuration."); process.exitCode = 1; });
