import { describe, expect, it } from "vitest";
import { readAdminSeedCredentials } from "../src/admin-seed.js";

describe("admin seed configuration", () => {
  it("requires a normalized email and a strong password from the environment", () => {
    expect(
      readAdminSeedCredentials({
        ADMIN_SEED_EMAIL: "  ADMIN@EXAMPLE.COM ",
        ADMIN_SEED_PASSWORD: "Long-enough-admin-password-123",
      }),
    ).toEqual({ email: "admin@example.com", password: "Long-enough-admin-password-123" });
  });

  it("rejects missing or weak credentials", () => {
    expect(() => readAdminSeedCredentials({})).toThrow(/ADMIN_SEED_EMAIL/);
    expect(() =>
      readAdminSeedCredentials({
        ADMIN_SEED_EMAIL: "admin@example.com",
        ADMIN_SEED_PASSWORD: "short",
      }),
    ).toThrow(/ADMIN_SEED_PASSWORD/);
  });
});
