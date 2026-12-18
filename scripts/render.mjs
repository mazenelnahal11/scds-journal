import { spawn, spawnSync } from "node:child_process";
import { cp } from "node:fs/promises";

const origin = process.env.NEXT_PUBLIC_APP_URL || process.env.RENDER_EXTERNAL_URL;
if (!origin || new URL(origin).protocol !== "https:") {
  throw new Error("Configure the HTTPS application URL before building for Render.");
}
if (process.env.JOURNAL_LOCAL_MODE === "true") {
  throw new Error("Render requires the durable database and S3 storage profile.");
}
process.env.NEXT_PUBLIC_APP_URL = origin;
process.env.NEXTAUTH_URL ||= origin;

function run(script, ...args) {
  const result = spawnSync(process.execPath, [script, ...args], { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (process.argv[2] === "build") {
  run("node_modules/prisma/build/index.js", "generate");
  run("node_modules/next/dist/bin/next", "build");
  await Promise.all([
    cp("public", ".next/standalone/public", { recursive: true }),
    cp(".next/static", ".next/standalone/.next/static", { recursive: true }),
  ]);
} else if (process.argv[2] === "start") {
  run("--import", "tsx", "scripts/validate-hosted-env.ts");
  run("node_modules/prisma/build/index.js", "migrate", "deploy");
  run("--import", "tsx", "prisma/seed.ts");
  const server = spawn(process.execPath, [".next/standalone/server.js"], {
    stdio: "inherit",
    env: { ...process.env, HOSTNAME: "0.0.0.0" },
  });
  const mail = process.env.JOURNAL_EMAIL_ENABLED === "false" ? null
    : spawn(process.execPath, ["--import", "tsx", "scripts/mail-worker.ts", "--hosted"], { stdio: "inherit" });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill(signal));
  server.on("exit", (code, signal) => {
    mail?.kill();
    process.exitCode = code ?? (signal === "SIGTERM" ? 0 : 1);
  });
} else {
  throw new Error("Use render.mjs build or render.mjs start.");
}
