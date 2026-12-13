import "dotenv/config";
import bcrypt from "bcrypt";
import { PrismaClient } from "./generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const seedCredentialsSchema = z.object({
  ADMIN_SEED_EMAIL: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  ADMIN_SEED_PASSWORD: z
    .string()
    .min(12)
    .max(72)
    .refine((value) => Buffer.byteLength(value, "utf8") <= 72),
});

export function readAdminSeedCredentials(
  environment: Record<string, string | undefined>,
): { email: string; password: string } {
  const result = seedCredentialsSchema.safeParse(environment);
  if (!result.success) {
    const missing = result.error.issues[0]?.path[0] ?? "ADMIN_SEED_PASSWORD";
    throw new Error(`A valid ${String(missing)} is required to seed the admin user.`);
  }
  return {
    email: result.data.ADMIN_SEED_EMAIL,
    password: result.data.ADMIN_SEED_PASSWORD,
  };
}

async function seedAdmin(): Promise<void> {
  const { email, password } = readAdminSeedCredentials(process.env);
  const connectionString = process.env.ADMIN_SEED_DATABASE_URL;
  if (!connectionString) {
    throw new Error("ADMIN_SEED_DATABASE_URL must be set to run the admin seed.");
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.upsert({
      where: { email },
      create: { name: "Administrator", email, passwordHash, role: "ADMIN" },
      update: { passwordHash, role: "ADMIN" },
    });
  } finally {
    await prisma.$disconnect();
  }
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  seedAdmin().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Admin seed failed.");
    process.exitCode = 1;
  });
}
