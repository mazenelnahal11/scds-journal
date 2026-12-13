import { loadEnvConfig } from "@next/env";
import { localMode } from "../lib/local-mode";
async function main() {
  loadEnvConfig(process.cwd());
  if (!localMode()) throw new Error("The local mail worker requires the loopback journal profile.");
  const origin = process.env.NEXT_PUBLIC_APP_URL!;
  while (true) {
    try {
      await fetch(new URL("/api/cron/email", origin), { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` }, signal: AbortSignal.timeout(10000) });
    } catch { /* Retry while the web process starts or restarts. */ }
    await new Promise((resolve) => setTimeout(resolve, 10000));
  }
}
main().catch(() => { console.error("The local mail worker could not start. Check the local journal profile."); process.exitCode = 1; });
