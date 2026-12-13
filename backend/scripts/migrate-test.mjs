import "dotenv/config";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) throw new Error("TEST_DATABASE_URL is required to migrate the test database.");

if (process.env.DATABASE_URL) {
  const devDatabase = new URL(process.env.DATABASE_URL);
  const testDatabase = new URL(testUrl);
  if (
    devDatabase.hostname === testDatabase.hostname &&
    devDatabase.port === testDatabase.port &&
    devDatabase.pathname === testDatabase.pathname
  ) {
    throw new Error("Refusing to migrate: TEST_DATABASE_URL points to the development database.");
  }
}

const prismaExecutable = resolve("node_modules/.bin/prisma");
const result = spawnSync(prismaExecutable, ["migrate", "deploy"], {
  env: { ...process.env, DATABASE_URL: testUrl },
  stdio: "inherit",
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
