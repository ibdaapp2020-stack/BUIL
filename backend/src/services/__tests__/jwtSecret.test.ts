import { resolveJwtSecret } from '../../config/jwtSecret';

describe('JWT secret', () => {
  test('production refuses a missing or placeholder secret', () => {
    expect(() => resolveJwtSecret('production', undefined)).toThrow(/JWT_SECRET/);
    expect(() => resolveJwtSecret('production', 'dev-secret-change-me')).toThrow(/JWT_SECRET/);
    expect(() => resolveJwtSecret('production', 'changeme-use-long-random-string')).toThrow(/JWT_SECRET/);
  });

  test('a long random secret is accepted and is not hardcoded', () => {
    const secret = 'a'.repeat(32);
    expect(resolveJwtSecret('production', secret)).toBe(secret);
    expect(resolveJwtSecret('development', secret)).toBe(secret);
  });
});
