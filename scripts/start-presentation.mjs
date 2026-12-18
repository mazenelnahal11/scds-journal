import nextEnv from "@next/env";
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

nextEnv.loadEnvConfig(process.cwd());
if (process.env.JOURNAL_LOCAL_MODE !== "true" || !process.env.LOCAL_DATABASE_URL?.startsWith("file:")) {
  throw new Error("Run npm run demo:setup first.");
}
if (!existsSync(".next/BUILD_ID")) {
  throw new Error("Run npm run build first.");
}

const aiMode = process.env.CITATION_AI_MODE || "live";
if (aiMode === "live" && existsSync(path.join(process.cwd(), ".citation-ai", "config.json"))) {
  spawnSync(
    "powershell",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "scripts/start-citation-ai.ps1"],
    { stdio: "inherit" },
  );
}

const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3000"],
  {
    stdio: "inherit",
    env: { ...process.env, CITATION_AI_MODE: aiMode, JOURNAL_EMAIL_ENABLED: "false" },
  },
);
child.on("exit", (code) => {
  process.exitCode = code ?? 0;
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
