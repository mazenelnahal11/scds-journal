import type { EmailMessage } from "./email-outbox";
import { JOURNAL_EMAIL } from "./journal";
import { graphMailConfiguration } from "./mail-config";

export async function createGraphDelivery() {
  const config = graphMailConfiguration(process.env);
  const tokenResponse = await fetch(`https://login.microsoftonline.com/${config.tenant}/oauth2/v2.0/token`, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: config.clientId,
      client_secret: config.secret,
      scope: "https://graph.microsoft.com/.default",
    }),
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
    redirect: "error",
  });
  if (!tokenResponse.ok) throw new Error("Microsoft Graph mail authentication failed.");
  const token: unknown = (await tokenResponse.json())?.access_token;
  if (typeof token !== "string" || !token) throw new Error("Microsoft Graph returned an invalid mail token.");

  return async (message: EmailMessage, id: string) => {
    const recipients = Array.isArray(message.to) ? message.to : [message.to];
    const response = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(config.mailbox)}/sendMail`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: {
          subject: message.subject,
          body: { contentType: "HTML", content: message.html },
          toRecipients: recipients.map((address) => ({ emailAddress: { address } })),
          replyTo: [{ emailAddress: { address: JOURNAL_EMAIL } }],
          internetMessageHeaders: [{ name: "x-scds-delivery", value: id }],
        },
      }),
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
      redirect: "error",
    });
    if (response.status !== 202) throw new Error("Microsoft Graph did not accept the journal email.");
  };
}
