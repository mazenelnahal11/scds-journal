import { createEmailTransport } from "./smtp";
import { emailConfiguration } from "./mail-config";
import { createGraphDelivery } from "./graph-mail";
import { JOURNAL_EMAIL } from "./journal";
import type { PrismaClient } from "@prisma/client";
import { db } from "./db";
import { localMode } from "./local-mode";
import { emailDeliveryEnabled } from "./email-policy";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  queueEmail,
  processEmailQueue,
  type EmailMessage,
} from "./email-outbox";

export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ]!,
  );
}

export async function sendEmail(
  message: EmailMessage,
  client: Pick<PrismaClient, "emailDelivery"> = db,
) {
  if (!emailDeliveryEnabled()) return { id: null, queued: false, disabled: true };
  if (!localMode()) emailConfiguration(process.env);
  const job = await queueEmail(message, client);
  return { id: job.id, queued: true };
}

export async function processPendingEmails() {
  if (!emailDeliveryEnabled()) return { sent: 0, retried: 0, disabled: true };
  if (localMode()) {
    const directory = path.join(process.cwd(), ".local-data/mail"); await mkdir(directory, { recursive: true });
    return processEmailQueue(async (message, id) => {
      await writeFile(path.join(directory, id + ".json"), JSON.stringify({ ...message, transport: "local-file", createdAt: new Date().toISOString() }, null, 2));
    });
  }
  if (process.env.JOURNAL_EMAIL_TRANSPORT === "graph") {
    let deliver: Awaited<ReturnType<typeof createGraphDelivery>> | undefined;
    return processEmailQueue(async (message, id) => {
      deliver ??= await createGraphDelivery();
      await deliver(message, id);
    });
  }
  const transport = await createEmailTransport();
  try {
    return await processEmailQueue(async (message, id) => {
      const result = await transport.sendMail({
        ...message,
        from: process.env.EMAIL_FROM!,
        replyTo: JOURNAL_EMAIL,
        messageId: `<${id}@badyauni.edu.eg>`,
      });
      if (result.rejected.length)
        throw new Error("University SMTP rejected a recipient.");
      return result;
    });
  } finally {
    transport.close();
  }
}

/**
 * Email template IDs matching the spec Section 8.1
 */
export const EMAIL_TEMPLATES = {
  SUBMISSION_RECEIVED: "submission-received",
  DESK_REVIEW_PASS: "desk-review-pass",
  DESK_REVIEW_FAIL: "desk-review-fail",
  REVIEW_INVITATION: "review-invitation",
  REVIEW_ACCEPTED: "review-accepted",
  REVIEW_REMINDER: "review-reminder",
  REVIEW_SUBMITTED: "review-submitted",
  DECISION_ACCEPT: "decision-accept",
  DECISION_REVISION: "decision-revision",
  DECISION_REJECT: "decision-reject",
  REVISION_RECEIVED: "revision-received",
  ARTICLE_PUBLISHED: "article-published",
  EMAIL_VERIFICATION: "email-verification",
  PASSWORD_RESET: "password-reset",
} as const;

/**
 * Generate a premium HTML email with SCDS branding.
 * Professional academic journal aesthetic.
 */
export function generateEmailHtml({
  title,
  body,
  ctaText,
  ctaUrl,
}: {
  title: string;
  body: string;
  ctaText?: string;
  ctaUrl?: string;
}): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl)
    throw new Error(
      "Configure NEXT_PUBLIC_APP_URL before generating journal email.",
    );
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>${title}</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Noto+Serif:ital,wght@0,400;0,700;1,400&family=Public+Sans:wght@400;500;600&display=swap');
        body { margin: 0; padding: 0; background-color: #FAF8FF; -webkit-font-smoothing: antialiased; }
        .wrapper { width: 100%; table-layout: fixed; background-color: #FAF8FF; padding-bottom: 60px; }
        .main { background-color: #ffffff; margin: 0 auto; width: 100%; max-width: 600px; border-spacing: 0; font-family: 'Public Sans', sans-serif; color: #132454; border: 1px solid #D1D8FF; border-bottom: 4px solid #885119; }
        .header { padding: 48px 0; text-align: center; background-color: #132454; border-bottom: 4px solid #885119; }
        .content { padding: 48px 40px; }
        .footer { padding: 32px 40px; text-align: center; background-color: #0F193C; color: #ffffff; }
        h1 { font-family: 'Noto Serif', serif; font-size: 26px; color: #ffffff; margin: 0; font-weight: 700; }
        h2 { font-family: 'Noto Serif', serif; font-size: 20px; color: #0F193C; margin: 0 0 20px; font-weight: 600; }
        p { font-size: 15px; line-height: 1.7; color: #4A5278; margin: 0 0 16px; }
        .button { display: inline-block; background-color: #885119; color: #ffffff !important; padding: 14px 34px; text-decoration: none; border-radius: 2px; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; transition: background 0.2s; }
        .footer-text { font-size: 11px; opacity: 0.6; margin: 0; line-height: 1.5; color: #D1D8FF; }
        .accent { color: #D1D8FF; font-weight: 600; font-size: 10px; text-transform: uppercase; letter-spacing: 0.2em; display: block; margin-top: 8px; opacity: 0.8; }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <table class="main" width="100%">
          <tr>
            <td class="header">
              <a href="${escapeHtml(appUrl)}" style="text-decoration: none;">
                <img
                  src="${escapeHtml(appUrl)}/images/brand/badya-logo.png"
                  alt="Badya University Logo"
                  width="180"
                  style="display: block; margin: 0 auto 16px; border: 0;"
                />
                <h1>SCDS Journal</h1>
                <span class="accent">School of Computing & Data Science</span>
              </a>
            </td>
          </tr>
          <tr>
            <td class="content">
              <h2>${title}</h2>
              <div style="margin-bottom: 30px;">
                ${body}
              </div>
              ${
                ctaText && ctaUrl
                  ? `
              <div style="text-align: center; margin-top: 40px;">
                <a href="${ctaUrl}" class="button">${ctaText}</a>
              </div>
              `
                  : ""
              }
              <div style="margin-top: 48px; padding-top: 24px; border-top: 1px solid #f3f2ff;">
                <p style="font-size: 14px; font-style: italic; color: #132454;">
                  Best regards,<br>
                  <strong>Editorial Office</strong><br>
                  SCDS Journal | Badya University
                </p>
              </div>
            </td>
          </tr>
          <tr>
            <td class="footer">
              <a href="https://badyauni.edu.eg" target="_blank" style="text-decoration: none;">
                <img
                  src="${escapeHtml(appUrl)}/images/brand/badya-logo.png"
                  alt="Badya University"
                  width="120"
                  style="display: block; margin: 0 auto 16px; border: 0;"
                />
              </a>
              <p class="footer-text">© ${new Date().getFullYear()} School of Computing and Data Science, Badya University</p>
              <p class="footer-text" style="margin-top: 8px;">Giza, Egypt | ${JOURNAL_EMAIL}</p>
              <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid rgba(255,255,255,0.1);">
                <p class="footer-text" style="font-size: 10px; opacity: 0.5;">
                  You received this email because of your registration on SCDS Journal.
                  If you did not initiate this request, please disregard this email.
                </p>
              </div>
            </td>
          </tr>
        </table>
      </div>
    </body>
    </html>
  `;
}
