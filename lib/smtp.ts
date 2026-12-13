import nodemailer from "nodemailer";
import { smtpConfiguration } from "./mail-config";

export async function createEmailTransport() {
  const config = smtpConfiguration(process.env);
  let accessToken: string | undefined;
  if (config.mode === "oauth2") {
    const response = await fetch(
      `https://login.microsoftonline.com/${process.env.M365_TENANT_ID}/oauth2/v2.0/token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: process.env.M365_CLIENT_ID!,
          client_secret: process.env.M365_CLIENT_SECRET!,
          grant_type: "client_credentials",
          scope: "https://outlook.office365.com/.default",
        }),
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
      },
    );
    if (!response.ok)
      throw new Error(
        "Microsoft 365 rejected SMTP application authentication. Check the IT-approved application permissions.",
      );
    const token = await response.json();
    if (typeof token.access_token !== "string" || !token.access_token)
      throw new Error("Microsoft 365 did not return an access token.");
    accessToken = token.access_token;
  }
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    requireTLS: config.port !== 465,
    tls: { minVersion: "TLSv1.2", rejectUnauthorized: true },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
    auth:
      config.mode === "oauth2"
        ? { type: "OAuth2", user: config.user, accessToken }
        : { user: config.user, pass: process.env.SMTP_PASSWORD },
  });
}
