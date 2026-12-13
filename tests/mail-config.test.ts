import assert from "node:assert/strict";
import { test } from "node:test";
import { smtpConfiguration } from "../lib/mail-config";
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
