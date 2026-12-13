import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const backendRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const migrationUrl = process.env.MIGRATION_DATABASE_URL;

if (!migrationUrl) {
  throw new Error(
    "MIGRATION_DATABASE_URL is required. Set it to the managed PostgreSQL direct connection before applying migrations.",
  );
}

let parsedUrl;
try {
  parsedUrl = new URL(migrationUrl);
} catch {
  throw new Error("MIGRATION_DATABASE_URL must be a valid PostgreSQL connection URL.");
}

if (!["postgres:", "postgresql:"].includes(parsedUrl.protocol)) {
  throw new Error("MIGRATION_DATABASE_URL must use the PostgreSQL protocol.");
}

const prismaCli = resolve(backendRoot, "node_modules/prisma/build/index.js");
const result = spawnSync(
  process.execPath,
  [prismaCli, "migrate", "deploy"],
  {
    cwd: backendRoot,
    env: { ...process.env, DATABASE_URL: migrationUrl },
    stdio: "inherit",
  },
);

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
