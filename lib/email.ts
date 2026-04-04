import { Resend } from "resend";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  from?: string;
}

/**
 * Send a transactional email via Resend.
 * Falls back to console logging in development if no API key is configured.
 */
export async function sendEmail({ to, subject, html, from }: SendEmailOptions) {
  const sender = from || process.env.EMAIL_FROM || "SCDS Journal <noreply@scdsjournal.badyauni.edu.eg>";

  if (!resend) {
    // Development fallback — log email to console
    console.log("─── EMAIL (dev mode — no RESEND_API_KEY) ───");
    console.log(`To: ${Array.isArray(to) ? to.join(", ") : to}`);
    console.log(`From: ${sender}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body: ${html.substring(0, 200)}...`);
    console.log("──────────────────────────────────────────────");
    return { id: "dev-email-" + Date.now() };
  }

  try {
    const result = await resend.emails.send({
      from: sender,
      to: Array.isArray(to) ? to : [to],
      subject,
      html,
    });
    
    if (result.error) {
      console.error("─── RESEND API ERROR ───");
      console.error(`Code: ${result.error.name}`);
      console.error(`Message: ${result.error.message}`);
      console.error("────────────────────────");
    } else {
      console.log(`Email sent successfully to ${to}. ID: ${result.data?.id}`);
    }
    
    return result;
  } catch (error: any) {
    console.error("❌ CRITICAL EMAIL FAILURE:", error.message || error);
    throw error;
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
        .header { padding: 40px 0; text-align: center; border-bottom: 1px solid #f3f2ff; }
        .content { padding: 48px 40px; }
        .footer { padding: 32px 40px; text-align: center; background-color: #132454; color: #ffffff; }
        h1 { font-family: 'Noto Serif', serif; font-size: 26px; color: #132454; margin: 0; font-weight: 700; }
        h2 { font-family: 'Noto Serif', serif; font-size: 20px; color: #0F193C; margin: 0 0 20px; font-weight: 600; }
        p { font-size: 15px; line-height: 1.7; color: #4A5278; margin: 0 0 16px; }
        .button { display: inline-block; background-color: #885119; color: #ffffff !important; padding: 14px 34px; text-decoration: none; border-radius: 2px; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; transition: background 0.2s; }
        .footer-text { font-size: 12px; opacity: 0.7; margin: 0; line-height: 1.5; color: #D1D8FF; }
        .accent { color: #885119; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 0.2em; display: block; margin-top: 8px; }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <table class="main" width="100%">
          <tr>
            <td class="header">
              <a href="${process.env.NEXT_PUBLIC_APP_URL}" style="text-decoration: none;">
                <img src="https://upload.wikimedia.org/wikipedia/commons/d/da/Badya-University-Logo-Modified-Beige-PNG.png" alt="Badya University Logo" style="height: 50px; width: auto; display: block; margin: 0 auto 12px;" />
                <h1>SCDS Journal</h1>
                <span class="accent">School of Computing & Data Science — Badya University</span>
              </a>
            </td>
          </tr>
          <tr>
            <td class="content">
              <h2>${title}</h2>
              <div style="margin-bottom: 30px;">
                ${body}
              </div>
              ${ctaText && ctaUrl ? `
              <div style="text-align: center; margin-top: 40px;">
                <a href="${ctaUrl}" class="button">${ctaText}</a>
              </div>
              ` : ""}
              <div style="margin-top: 48px; padding-top: 24px; border-top: 1px solid #f3f2ff;">
                <p style="font-size: 13px; font-style: italic;">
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
                <img src="https://upload.wikimedia.org/wikipedia/commons/d/da/Badya-University-Logo-Modified-Beige-PNG.png" alt="Badya University" style="height: 35px; width: auto; margin-bottom: 12px; filter: brightness(0) invert(1);" />
              </a>
              <p class="footer-text">© ${new Date().getFullYear()} School of Computing and Data Science, Badya University</p>
              <p class="footer-text" style="margin-top: 8px;">Giza, Egypt | editor@scds.badyauni.edu.eg</p>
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
