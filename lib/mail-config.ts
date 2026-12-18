type Environment = Record<string, string | undefined>;

function universityMailbox(value: string | undefined) {
  const address = value?.match(/^(?:[^<>\r\n]*<)?([a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@badyauni\.edu\.eg)>?$/i)?.[1];
  if (!address) throw new Error("EMAIL_FROM must be the authorized university mailbox at @badyauni.edu.eg.");
  return address;
}

function microsoftApplication(env: Environment) {
  if (!env.M365_TENANT_ID || !env.M365_CLIENT_ID || !env.M365_CLIENT_SECRET)
    throw new Error("Configure M365_TENANT_ID, M365_CLIENT_ID, and M365_CLIENT_SECRET.");
  if (!/^[a-zA-Z0-9.-]+$/.test(env.M365_TENANT_ID)) throw new Error("M365_TENANT_ID is invalid.");
  return { tenant: env.M365_TENANT_ID, clientId: env.M365_CLIENT_ID, secret: env.M365_CLIENT_SECRET };
}

export function graphMailConfiguration(env: Environment) {
  return { mailbox: universityMailbox(env.EMAIL_FROM), ...microsoftApplication(env) };
}

export function emailConfiguration(env: Environment) {
  switch (env.JOURNAL_EMAIL_TRANSPORT || "smtp") {
    case "smtp": return smtpConfiguration(env);
    case "graph": return graphMailConfiguration(env);
    default: throw new Error("Set JOURNAL_EMAIL_TRANSPORT to smtp or graph.");
  }
}

export function smtpConfiguration(env: Environment) {
  const mode = env.SMTP_AUTH_MODE;
  if (mode !== "oauth2" && mode !== "password")
    throw new Error(
      "Set SMTP_AUTH_MODE to oauth2 (Microsoft 365) or password (university SMTP).",
    );
  const host = env.SMTP_HOST;
  const port = Number(env.SMTP_PORT);
  const user = env.SMTP_USER;
  if (
    !host ||
    /[\s/]/.test(host) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !user ||
    /[\r\n]/.test(user)
  )
    throw new Error("Configure SMTP_HOST, SMTP_PORT, and SMTP_USER.");
  universityMailbox(env.EMAIL_FROM);
  if (mode === "password" && !env.SMTP_PASSWORD)
    throw new Error(
      "SMTP_PASSWORD is required for university SMTP authentication.",
    );
  if (mode === "oauth2") {
    if (host.toLowerCase() !== "smtp.office365.com" || port !== 587)
      throw new Error(
        "Microsoft 365 SMTP requires smtp.office365.com on port 587 with STARTTLS.",
      );
    microsoftApplication(env);
  }
  return { host, port, user, mode };
}
