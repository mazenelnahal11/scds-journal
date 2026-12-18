import { loadEnvConfig } from "@next/env";
import { citationMode } from "../lib/citation-mode";
async function main() {
  loadEnvConfig(process.cwd());
  if (citationMode() === "concept") {
    console.log(JSON.stringify({ mode: "concept", status: "Research concept presentation", journalIndependentOfInference: true }, null, 2));
    return;
  }
  const { citationModel: manifest } = await import("../lib/citation-ai");
  if (!process.env.CITATION_AI_SERVICE_URL) throw new Error("Configure the citation AI connection.");
  const response = await fetch(new URL("/health", process.env.CITATION_AI_SERVICE_URL), { signal: AbortSignal.timeout(10000) });
  const status = await response.json();
  const matching = status.artifact_id === manifest.artifact_id;
  console.log(JSON.stringify({ ready: status.ready && matching, state: matching ? status.state : "model_mismatch", model: manifest.model_id, artifact: status.artifact_id, runtime: status.runtime }, null, 2));
  if (!status.ready || !matching) process.exitCode = 1;
}
main().catch(() => { console.error("Citation AI is awaiting a connection. Check its service log and local configuration."); process.exitCode = 1; });
