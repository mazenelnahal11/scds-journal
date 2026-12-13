import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { db } from "./db";

export type EmailMessage = {
  to: string | string[];
  subject: string;
  html: string;
  from?: string;
};
type MailDatabase = Pick<PrismaClient, "emailDelivery">;
function encryptionKey() {
  const secret = process.env.EMAIL_OUTBOX_KEY;
  if (!secret || secret.length < 32)
    throw new Error("Configure EMAIL_OUTBOX_KEY before queuing email.");
  return createHash("sha256").update(secret).digest();
}
export function encryptEmail(message: EmailMessage) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const content = Buffer.concat([
    cipher.update(JSON.stringify(message), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), content]).toString("base64");
}
export function decryptEmail(payload: string): EmailMessage {
  const bytes = Buffer.from(payload, "base64");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    bytes.subarray(0, 12),
  );
  decipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([
      decipher.update(bytes.subarray(28)),
      decipher.final(),
    ]).toString("utf8"),
  ) as EmailMessage;
}
export async function queueEmail(
  message: EmailMessage,
  client: MailDatabase = db,
) {
  return client.emailDelivery.create({
    data: { payload: encryptEmail(message) },
  });
}
export async function processEmailQueue(
  deliver: (message: EmailMessage, id: string) => Promise<unknown>,
  client: MailDatabase = db,
) {
  const now = new Date();
  const eligible = {
    sentAt: null,
    failedAt: null,
    nextAttemptAt: { lte: now },
    OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }],
  };
  const jobs = await client.emailDelivery.findMany({
    where: eligible,
    orderBy: { createdAt: "asc" },
    take: 25,
  });
  let sent = 0;
  let retried = 0;
  for (const job of jobs) {
    const claim = await client.emailDelivery.updateMany({
      where: { id: job.id, ...eligible },
      data: {
        lockedUntil: new Date(Date.now() + 300000),
        attempts: { increment: 1 },
      },
    });
    if (!claim.count) continue;
    try {
      await deliver(decryptEmail(job.payload), job.id);
      // Clear sensitive message content after delivery.
      await client.emailDelivery.update({
        where: { id: job.id },
        data: { sentAt: new Date(), lockedUntil: null, payload: "" },
      });
      sent++;
    } catch {
      const attempts = job.attempts + 1;
      await client.emailDelivery.update({
        where: { id: job.id },
        data: {
          lockedUntil: null,
          nextAttemptAt: new Date(
            Date.now() + Math.min(3600000, 60000 * 2 ** attempts),
          ),
          failedAt: attempts >= 10 ? new Date() : null,
        },
      });
      retried++;
    }
  }
  return { sent, retried };
}
