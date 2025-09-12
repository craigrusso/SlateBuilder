module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.spec.ts'],
  collectCoverageFrom: [
    'uxp/src/**/*.ts',
    '!uxp/src/**/*.d.ts'
  ]
};