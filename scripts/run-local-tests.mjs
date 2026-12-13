import nextEnv from "@next/env";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

nextEnv.loadEnvConfig(process.cwd());
const parent = path.resolve(".local-data/test-runs");
await mkdir(parent, { recursive: true });
const directory = await mkdtemp(path.join(parent, "journal-"));
await writeFile(path.join(directory, "journal_test.db"), "", { flag: "wx" });
const env = {
  ...process.env,
  TEMP: directory,
  TMP: directory,
  JOURNAL_LOCAL_MODE: "true",
  JOURNAL_EMAIL_ENABLED: "true",
  NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000",
  NEXTAUTH_URL: "http://127.0.0.1:3000",
  AUTH_SECRET: randomBytes(32).toString("hex"),
  CRON_SECRET: randomBytes(32).toString("hex"),
  EMAIL_FROM: "SCDS Integration <integration@example.invalid>",
  CITATION_AI_MODE: "concept",
  LOCAL_DATABASE_URL: `file:${path.join(directory, "journal_test.db").replaceAll("\\", "/")}`,
  EMAIL_OUTBOX_KEY: randomBytes(32).toString("hex"),
};
let status = 1;
try {
  const prepare = spawnSync(
    process.execPath,
    [
      "node_modules/prisma/build/index.js",
      "db",
      "push",
      "--schema",
      "prisma/schema.local.prisma",
      "--skip-generate",
    ],
    { env, stdio: "inherit" },
  );
  if (prepare.status === 0) {
    status =
      spawnSync(
        process.execPath,
        [
          "--import",
          "tsx",
          "--test",
          "--test-concurrency=1",
          "tests/local-journal.integration.test.ts",
          "tests/local-auth.integration.test.ts",
          "tests/local-storage.integration.test.ts",
        ],
        { env, stdio: "inherit" },
      ).status ?? 1;
  }
} finally {
  if (path.dirname(directory) !== parent)
    throw new Error("Unexpected test directory.");
  await rm(directory, { recursive: true, force: true });
}
process.exitCode = status;
