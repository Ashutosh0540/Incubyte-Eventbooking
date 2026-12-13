import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL must be set to connect to PostgreSQL.");
}

// Each warm serverless instance reuses this module-level client. Keep the
// instance-local pool small; DATABASE_URL must use the managed provider's
// pooled application connection string in Vercel.
const adapter = new PrismaPg({
  connectionString,
  max: 3,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 10_000,
});

export const prisma = new PrismaClient({ adapter });
