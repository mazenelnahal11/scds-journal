export function localMode(env: Record<string, string | undefined> = process.env) {
  if (env.JOURNAL_LOCAL_MODE !== "true") return false;
  const origin = new URL(env.NEXT_PUBLIC_APP_URL || "http://127.0.0.1:3000");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)) throw new Error("The local journal profile requires a loopback application URL.");
  return true;
}
