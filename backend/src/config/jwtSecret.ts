const PLACEHOLDER_SECRETS = new Set([
  'changeme',
  'changeme-use-long-random-string',
  'dev-secret-change-me',
  'secret',
  'jwt_secret',
  'jwt-secret',
]);

/** Reject missing, short, or well-known placeholder secrets. No secret is embedded here. */
export function resolveJwtSecret(nodeEnv: string, raw: string | undefined): string {
  const value = raw?.trim() ?? '';
  const placeholder = PLACEHOLDER_SECRETS.has(value.toLowerCase());
  const strong = value.length >= 32 && !placeholder;
  if (nodeEnv === 'production' && !strong) {
    throw new Error('JWT_SECRET is missing or invalid. Refusing to start in production.');
  }
  if (!strong) {
    throw new Error('JWT_SECRET must be a random string of at least 32 characters.');
  }
  return value;
}
