import { performance } from "node:perf_hooks";
import { writeFile, mkdir } from "node:fs/promises";

const origin = new URL(
  process.env.JOURNAL_HTTP_ORIGIN || "http://127.0.0.1:3000",
);
if (!["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname))
  throw new Error(
    "Run performance checks against the local presentation server.",
  );
const results = [];
for (const route of ["/", "/about", "/browse", "/research", "/api/health"]) {
  const times = [];
  for (let sample = 0; sample < 12; sample++) {
    const started = performance.now();
    const response = await fetch(new URL(route, origin), {
      signal: AbortSignal.timeout(15000),
    });
    await response.arrayBuffer();
    if (!response.ok) throw new Error(`${route} returned ${response.status}`);
    if (sample >= 2) times.push(performance.now() - started);
  }
  times.sort((a, b) => a - b);
  const round = (value) => Math.round(value * 10) / 10;
  const result = {
    route,
    samples: times.length,
    medianMs: round(times[Math.floor(times.length / 2)]),
    p95Ms: round(times[Math.ceil(times.length * 0.95) - 1]),
    maximumMs: round(times[times.length - 1]),
  };
  results.push(result);
  console.log(JSON.stringify(result));
}
const report = {
  measuredAt: new Date().toISOString(),
  origin: origin.origin,
  node: process.version,
  measurement:
    "Warm local HTTP response including complete HTML/body transfer; 2 warmups and 10 measured requests per route. Browser paint and remote hosting are separate measurements.",
  results,
};
await mkdir("artifacts/readiness", { recursive: true });
await writeFile(
  "artifacts/readiness/performance.json",
  JSON.stringify(report, null, 2) + "\n",
);
