export function citationMode(
  env: Record<string, string | undefined> = process.env,
) {
  return env.CITATION_AI_MODE === "live" ? "live" : "concept";
}
