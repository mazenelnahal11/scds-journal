import assert from "node:assert/strict";
import { test } from "node:test";
import type { PrismaClient } from "@prisma/client";
import {
  encryptEmail,
  decryptEmail,
  processEmailQueue,
} from "../lib/email-outbox";

const message = {
  to: "author@example.com",
  subject: "Verify",
  html: "<p>private-token</p>",
};
function withKey(fn: () => Promise<void> | void) {
  const previous = process.env.EMAIL_OUTBOX_KEY;
  process.env.EMAIL_OUTBOX_KEY = "independent-test-encryption-key-1234567890";
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      if (previous) process.env.EMAIL_OUTBOX_KEY = previous;
      else delete process.env.EMAIL_OUTBOX_KEY;
    });
}
test("queued email payloads are encrypted and detect tampering", () =>
  withKey(() => {
    const payload = encryptEmail(message);
    assert.equal(payload.includes("private-token"), false);
    assert.deepEqual(decryptEmail(payload), message);
    assert.notEqual(encryptEmail(message), payload);
    const bytes = Buffer.from(payload, "base64");
    bytes[30] ^= 1;
    assert.throws(() => decryptEmail(bytes.toString("base64")));
  }));
test("successful delivery clears the stored sensitive payload", () =>
  withKey(async () => {
    const updates: object[] = [];
    const db = {
      emailDelivery: {
        findMany: async () => [
          { id: "job", attempts: 0, payload: encryptEmail(message) },
        ],
        updateMany: async () => ({ count: 1 }),
        update: async (args: object) => {
          updates.push(args);
        },
      },
    } as unknown as Pick<PrismaClient, "emailDelivery">;
    let delivered = 0;
    assert.deepEqual(
      await processEmailQueue(async (actual, id) => {
        assert.deepEqual(actual, message);
        assert.equal(id, "job");
        delivered++;
      }, db),
      { sent: 1, retried: 0 },
    );
    assert.equal(delivered, 1);
    assert.match(JSON.stringify(updates), /"payload":""/);
  }));
test("delivery failures are rescheduled instead of reported as sent", () =>
  withKey(async () => {
    const updates: {
      data: { nextAttemptAt: Date; sentAt?: Date; failedAt: Date | null };
    }[] = [];
    const db = {
      emailDelivery: {
        findMany: async () => [
          { id: "job", attempts: 0, payload: encryptEmail(message) },
        ],
        updateMany: async () => ({ count: 1 }),
        update: async (args: (typeof updates)[number]) => {
          updates.push(args);
        },
      },
    } as unknown as Pick<PrismaClient, "emailDelivery">;
    assert.deepEqual(
      await processEmailQueue(async () => {
        throw new Error("Provider offline");
      }, db),
      { sent: 0, retried: 1 },
    );
    assert.ok(updates[0].data.nextAttemptAt > new Date());
    assert.equal(updates[0].data.failedAt, null);
    assert.equal(updates[0].data.sentAt, undefined);
  }));
test("a job claimed by another worker is not delivered twice", () =>
  withKey(async () => {
    const db = {
      emailDelivery: {
        findMany: async () => [
          { id: "job", attempts: 0, payload: encryptEmail(message) },
        ],
        updateMany: async () => ({ count: 0 }),
      },
    } as unknown as Pick<PrismaClient, "emailDelivery">;
    let delivered = 0;
    await processEmailQueue(async () => {
      delivered++;
    }, db);
    assert.equal(delivered, 0);
  }));
