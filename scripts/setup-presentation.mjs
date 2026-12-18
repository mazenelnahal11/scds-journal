import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(fileURLToPath(new URL("../", import.meta.url)));
await mkdir(path.join(rootDir, ".local-data"), { recursive: true });
await mkdir(path.join(rootDir, ".citation-ai", "state"), { recursive: true });
await mkdir(path.join(rootDir, ".citation-ai", "model-cache"), { recursive: true });

// Configure local open-weights Citation AI service
const aiConfigPath = path.join(rootDir, ".citation-ai", "config.json");
let existingAi = {};
try {
  existingAi = JSON.parse(await readFile(aiConfigPath, "utf8"));
} catch {}
const token =
  typeof existingAi.CITATION_AI_TOKEN === "string" && existingAi.CITATION_AI_TOKEN.length >= 32
    ? existingAi.CITATION_AI_TOKEN
    : randomBytes(32).toString("hex");
const venvPython = path.join(rootDir, ".venv-ai", "Scripts", "python.exe");
const pythonExe = existsSync(venvPython)
  ? venvPython
  : (typeof existingAi.python === "string" && existsSync(existingAi.python) ? existingAi.python : "python");
const openManifestPath = path.join(rootDir, "services", "citation-ai", "open_manifest.json");

const aiConfig = {
  python: pythonExe,
  CITATION_AI_BACKEND: "open",
  CITATION_AI_DEVICE: "auto",
  CITATION_AI_MANIFEST_PATH: openManifestPath,
  CITATION_MODEL_CACHE: path.join(rootDir, ".citation-ai", "model-cache"),
  CITATION_AI_STATE_DIR: path.join(rootDir, ".citation-ai", "state"),
  CITATION_AI_TOKEN: token,
  port: 8083,
};
await writeFile(aiConfigPath, JSON.stringify(aiConfig, null, 2) + "\n", "utf8");

// Configure .env.local with live Citation AI enabled
const envFile = path.join(rootDir, ".env.local");
let content = await readFile(envFile, "utf8").catch(() => "");
for (const [key, value] of Object.entries({
  JOURNAL_LOCAL_MODE: "true",
  CITATION_AI_MODE: "live",
  CITATION_AI_SERVICE_URL: "http://127.0.0.1:8083",
  CITATION_AI_TOKEN: token,
  CITATION_AI_TIMEOUT_MS: "180000",
  CITATION_AI_MANIFEST_PATH: openManifestPath,
  JOURNAL_EMAIL_ENABLED: "false",
  NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000",
  NEXTAUTH_URL: "http://127.0.0.1:3000",
})) {
  const line = key + "=" + JSON.stringify(value);
  content = new RegExp("^" + key + "=", "m").test(content)
    ? content.replace(new RegExp("^" + key + "=.*$", "m"), line)
    : content + "\n" + line;
}
await writeFile(envFile, content.trim() + "\n", "utf8");

for (const args of [
  ["scripts/setup-local.mjs"],
  ["--env-file=.env.local", "--import", "tsx", "scripts/seed-presentation.ts"],
]) {
  const result = spawnSync(process.execPath, args, { cwd: rootDir, stdio: "inherit" });
  if (result.status) process.exit(result.status);
}
