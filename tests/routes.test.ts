import assert from "node:assert/strict";
import { test } from "node:test";
import { GET as reminders } from "../app/api/cron/reminders/route";
import { configurationErrors } from "../lib/environment";
import type { PrismaClient } from "@prisma/client";
import { NextRequest } from "next/server";
import { createDownloadHandler } from "../lib/download-handler";

test("reminder endpoint rejects missing cron configuration", async () => {
  const previous = process.env.CRON_SECRET;
  delete process.env.CRON_SECRET;
  try {
    assert.equal(
      (await reminders(new Request("http://localhost/api/cron/reminders")))
        .status,
      401,
    );
  } finally {
    if (previous) process.env.CRON_SECRET = previous;
  }
});
test("reminder endpoint rejects an incorrect bearer token", async () => {
  const previous = process.env.CRON_SECRET;
  process.env.CRON_SECRET = "a-long-secret-only-for-testing";
  try {
    assert.equal(
      (
        await reminders(
          new Request("http://localhost/api/cron/reminders", {
            headers: { authorization: "Bearer wrong" },
          }),
        )
      ).status,
      401,
    );
  } finally {
    if (previous) process.env.CRON_SECRET = previous;
    else delete process.env.CRON_SECRET;
  }
});
test("download rejects malformed storage keys before signing or querying", async () => {
  let signed = false;
  const download = createDownloadHandler({
    db: {} as PrismaClient,
    getSession: async () => null,
    sign: async () => {
      signed = true;
      return "https://files.example.com";
    },
  });
  assert.equal(
    (
      await download(
        new NextRequest("http://localhost/api/download?key=../secret.pdf"),
      )
    ).status,
    400,
  );
  assert.equal(signed, false);
});
test("public PDFs are available anonymously only when linked to a published article", async () => {
  let where: unknown;
  const db = {
    article: {
      findFirst: async (args: object) => {
        where = args;
        return { id: "published" };
      },
    },
  } as unknown as PrismaClient;
  const download = createDownloadHandler({
    db,
    getSession: async () => null,
    sign: async () => "https://files.example.com/signed.pdf",
  });
  const response = await download(
    new NextRequest(
      "http://localhost/api/download?key=articles/published/paper.pdf",
    ),
  );
  assert.equal(response.status, 307);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.match(JSON.stringify(where), /PUBLISHED/);
});
test("private downloads reject anonymous and deactivated accounts", async () => {
  const db = {
    article: { findFirst: async () => null },
    user: { findUnique: async () => ({ isActive: false }) },
  } as unknown as PrismaClient;
  const sign = async () => {
    throw new Error("Must not sign");
  };
  const anonymous = createDownloadHandler({
    db,
    getSession: async () => null,
    sign,
  });
  assert.equal(
    (
      await anonymous(
        new NextRequest("http://localhost/api/download?key=private.pdf"),
      )
    ).status,
    401,
  );
  const inactive = createDownloadHandler({
    db,
    getSession: async () => ({ user: { id: "inactive" } }),
    sign,
  });
  assert.equal(
    (
      await inactive(
        new NextRequest("http://localhost/api/download?key=private.pdf"),
      )
    ).status,
    403,
  );
});
test("production configuration rejects incomplete and insecure settings", () => {
  assert.ok(configurationErrors({}).length >= 6);
  assert.ok(
    configurationErrors({
      DATABASE_URL: "postgresql://localhost/db",
      NEXTAUTH_SECRET: "short",
    }).some((error) => error.includes("SQL Server")),
  );
  assert.deepEqual(
    configurationErrors({
      DATABASE_URL: "sqlserver://localhost:1433;database=journal",
      NEXTAUTH_SECRET: "a".repeat(64),
      CRON_SECRET: "b".repeat(64),
      NEXT_PUBLIC_APP_URL: "https://journal.example.com",
      NEXTAUTH_URL: "https://journal.example.com",
      AWS_ACCESS_KEY_ID: "access",
      AWS_SECRET_ACCESS_KEY: "secret",
      AWS_S3_BUCKET_NAME: "files",
      SMTP_AUTH_MODE: "oauth2",
      SMTP_HOST: "smtp.office365.com",
      SMTP_PORT: "587",
      SMTP_USER: "editorialSCDS@badyauni.edu.eg",
      M365_TENANT_ID: "test-tenant",
      M365_CLIENT_ID: "test-client",
      M365_CLIENT_SECRET: "test-secret",
      EMAIL_FROM: "Journal <editorialSCDS@badyauni.edu.eg>",
      EMAIL_OUTBOX_KEY: "c".repeat(64),
    }),
    [],
  );
});
