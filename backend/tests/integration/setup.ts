import "dotenv/config";

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) {
  throw new Error("TEST_DATABASE_URL is required for integration tests.");
}
if (process.env.DATABASE_URL) {
  const configuredDatabase = new URL(process.env.DATABASE_URL);
  const testDatabase = new URL(testUrl);
  if (
    configuredDatabase.hostname === testDatabase.hostname &&
    configuredDatabase.port === testDatabase.port &&
    configuredDatabase.pathname === testDatabase.pathname
  ) {
    throw new Error("TEST_DATABASE_URL must name a separate database from DATABASE_URL.");
  }
}

process.env.DATABASE_URL = testUrl;
