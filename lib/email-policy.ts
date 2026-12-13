type Environment = Record<string, string | undefined>;

export function emailDeliveryEnabled(env: Environment = process.env) {
  return env.JOURNAL_EMAIL_ENABLED !== "false";
}

export function emailVerificationRequired(env: Environment = process.env) {
  return emailDeliveryEnabled(env);
}
