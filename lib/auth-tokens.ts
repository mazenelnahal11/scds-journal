import { createHash, randomBytes } from "node:crypto";
export type TokenPurpose = "verify-email" | "reset-password";
export function newAuthToken() {
  return randomBytes(32).toString("hex");
}
export function hashAuthToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
export function tokenIdentifier(purpose: TokenPurpose, email: string) {
  return `${purpose}:${email.trim().toLowerCase()}`;
}
export function tokenEmail(identifier: string, purpose: TokenPurpose) {
  const prefix = `${purpose}:`;
  return identifier.startsWith(prefix) ? identifier.slice(prefix.length) : null;
}
