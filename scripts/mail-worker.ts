import { loadEnvConfig } from "@next/env";
import { localMode } from "../lib/local-mode";
async function main() {
  loadEnvConfig(process.cwd());
  const hosted = process.argv.includes("--hosted");
  if (!hosted && !localMode()) throw new Error("Use the configured loopback journal profile.");
  const port = Number(process.env.PORT || 3000);
  if (hosted && (!Number.isInteger(port) || port < 1 || port > 65535)) throw new Error("Set a valid journal port.");
  const origin = hosted ? `http://127.0.0.1:${port}` : process.env.NEXT_PUBLIC_APP_URL!;
  const headers = { Authorization: `Bearer ${process.env.CRON_SECRET}` };
  let nextReminderCheck = 0;
  while (true) {
    try {
      if (Date.now() >= nextReminderCheck) {
        const result = await fetch(new URL("/api/cron/reminders", origin), { headers, signal: AbortSignal.timeout(10000) });
        if (result.ok) nextReminderCheck = Date.now() + 60 * 60 * 1000;
        await result.body?.cancel();
      }
      const result = await fetch(new URL("/api/cron/email", origin), { headers, signal: AbortSignal.timeout(10000) });
      await result.body?.cancel();
    } catch { /* Retry while the web process starts or restarts. */ }
    await new Promise((resolve) => setTimeout(resolve, 10000));
  }
}
main().catch(() => { console.error("Mail worker startup failed. Check the journal configuration."); process.exitCode = 1; });
