import { emailConfiguration } from "./mail-config";
import { localMode } from "./local-mode";
import { emailDeliveryEnabled } from "./email-policy";

export function configurationErrors(env: Record<string, string | undefined>) {
  const errors: string[] = [];
  const localProfile = localMode(env);
  if (localProfile && !env.LOCAL_DATABASE_URL?.startsWith("file:")) errors.push("Configure LOCAL_DATABASE_URL for the local journal profile.");
  if (!localProfile && !env.DATABASE_URL?.startsWith("sqlserver://"))
    errors.push("DATABASE_URL must use SQL Server.");
  const secret = env.AUTH_SECRET || env.NEXTAUTH_SECRET;
  if (
    !secret ||
    secret.length < 32 ||
    /your.secret|replace|generate|example/i.test(secret)
  )
    errors.push(
      "Configure a random authentication secret of at least 32 characters.",
    );
  if (!env.CRON_SECRET || env.CRON_SECRET.length < 32)
    errors.push("Configure a random CRON_SECRET of at least 32 characters.");
  if (!env.EMAIL_OUTBOX_KEY || env.EMAIL_OUTBOX_KEY.length < 32)
    errors.push(
      "Configure a random EMAIL_OUTBOX_KEY of at least 32 characters.",
    );
  for (const name of ["NEXT_PUBLIC_APP_URL", "NEXTAUTH_URL"]) {
    try {
      const url = new URL(env[name] || "");
      const local =
        (localProfile || env.NODE_ENV !== "production") &&
        ["localhost", "127.0.0.1"].includes(url.hostname);
      if (url.protocol !== "https:" && !(local && url.protocol === "http:"))
        errors.push(`${name} must use HTTPS in production.`);
    } catch {
      errors.push(`${name} must be a valid absolute URL.`);
    }
  }
  for (const name of (localProfile ? ["EMAIL_FROM", "EMAIL_OUTBOX_KEY"] : [
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
    "AWS_S3_BUCKET_NAME",
    "EMAIL_FROM",
    "EMAIL_OUTBOX_KEY",
  ]))
    if (!env[name]) errors.push(`${name} is required.`);
  try {
    if (!localProfile && emailDeliveryEnabled(env))
      emailConfiguration(env);
  } catch (error) {
    errors.push(
      error instanceof Error ? error.message : "Configure university email.",
    );
  }
  return errors;
}
