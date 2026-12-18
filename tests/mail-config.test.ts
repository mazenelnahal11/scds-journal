import assert from "node:assert/strict";
import { test } from "node:test";
import { graphMailConfiguration, smtpConfiguration } from "../lib/mail-config";
import { createGraphDelivery } from "../lib/graph-mail";
import { registerSchema } from "../lib/validations/auth";
import { configurationErrors } from "../lib/environment";

const smtp = {
  SMTP_AUTH_MODE: "oauth2",
  SMTP_HOST: "smtp.office365.com",
  SMTP_PORT: "587",
  SMTP_USER: "editorialSCDS@badyauni.edu.eg",
  EMAIL_FROM: "SCDS <editorialSCDS@badyauni.edu.eg>",
  M365_TENANT_ID: "test-tenant",
  M365_CLIENT_ID: "test-client",
  M365_CLIENT_SECRET: "test-secret",
};
test("public registration accepts university and external email domains", () => {
  for (const email of [
    "author@badyauni.edu.eg",
    "author@gmail.com",
    "author@another-university.edu",
  ])
    assert.equal(
      registerSchema.parse({
        email,
        password: "StrongPass!123",
        name: "Test Author",
        affiliation: "Test University",
      }).email,
      email,
    );
});
test("Microsoft 365 SMTP requires OAuth credentials and STARTTLS endpoint", () => {
  assert.equal(smtpConfiguration(smtp).mode, "oauth2");
  assert.throws(
    () => smtpConfiguration({ ...smtp, M365_CLIENT_SECRET: "" }),
    /M365_CLIENT_SECRET/,
  );
  assert.throws(() => smtpConfiguration({ ...smtp, SMTP_PORT: "25" }), /587/);
  assert.throws(
    () => smtpConfiguration({ ...smtp, M365_TENANT_ID: "../untrusted" }),
    /invalid/,
  );
});
test("unconfigured local SMTP fails explicitly without a fake success", () => {
  assert.throws(() => smtpConfiguration({}), /SMTP_AUTH_MODE/);
  assert.ok(
    configurationErrors({ NODE_ENV: "development" }).some((message) =>
      message.includes("SMTP"),
    ),
  );
});
test("university SMTP password mode requires credentials and institutional sender", () => {
  const relay = {
    ...smtp,
    SMTP_AUTH_MODE: "password",
    SMTP_HOST: "smtp.badyauni.edu.eg",
    SMTP_PASSWORD: "test-only",
  };
  assert.equal(smtpConfiguration(relay).mode, "password");
  assert.throws(
    () => smtpConfiguration({ ...relay, SMTP_PASSWORD: "" }),
    /SMTP_PASSWORD/,
  );
  assert.throws(
    () => smtpConfiguration({ ...relay, EMAIL_FROM: "sender@gmail.com" }),
    /university mailbox/,
  );
});

test("Graph transport acquires a Graph token and delivers through the authorized mailbox", async (t) => {
  const values = Object.fromEntries(["EMAIL_FROM", "M365_TENANT_ID", "M365_CLIENT_ID", "M365_CLIENT_SECRET"].map((key) => [key, process.env[key]]));
  for (const key of Object.keys(values)) process.env[key] = smtp[key as keyof typeof smtp];
  t.after(() => {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  assert.throws(() => graphMailConfiguration({ ...smtp, EMAIL_FROM: "sender@example.invalid" }), /university mailbox/);
  const calls = t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    if (url.includes("/oauth2/")) {
      assert.equal((options.body as URLSearchParams).get("scope"), "https://graph.microsoft.com/.default");
      return Response.json({ access_token: "fixture-token" });
    }
    assert.match(url, /graph\.microsoft\.com\/v1\.0\/users\/editorialSCDS%40badyauni\.edu\.eg\/sendMail$/);
    assert.equal(new Headers(options.headers).get("authorization"), "Bearer fixture-token");
    const { message } = JSON.parse(options.body as string);
    assert.equal(message.subject, "Synthetic journal message");
    assert.deepEqual(message.toRecipients, [{ emailAddress: { address: "fixture@example.invalid" } }]);
    assert.deepEqual(message.internetMessageHeaders, [{ name: "x-scds-delivery", value: "test-id" }]);
    return new Response(null, { status: 202 });
  });
  const deliver = await createGraphDelivery();
  await deliver({ to: "fixture@example.invalid", subject: "Synthetic journal message", html: "<p>Fixture</p>" }, "test-id");
  assert.equal(calls.mock.callCount(), 2);
});
