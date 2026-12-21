/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/../shared/tests'],
  setupFiles: ['<rootDir>/src/test/env.ts'],
  testMatch: ['**/__tests__/**/*.test.ts', '**/shared/tests/**/*.test.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
};
