import { describe, expect, it } from "vitest";
import { createCsrfToken, verifyCsrfToken } from "../src/csrf.js";

const secret = "a-test-csrf-secret-that-is-long-enough-32-bytes";

describe("signed double-submit CSRF tokens", () => {
  it("creates a token accepted when cookie and header match", () => {
    const token = createCsrfToken(secret);

    expect(token.split(".")).toHaveLength(2);
    expect(verifyCsrfToken(token, token, secret)).toBe(true);
  });

  it("rejects a missing, mismatched or tampered token", () => {
    const token = createCsrfToken(secret);

    expect(verifyCsrfToken(undefined, token, secret)).toBe(false);
    expect(verifyCsrfToken(token, `${token}x`, secret)).toBe(false);
    expect(verifyCsrfToken(`${token}x`, `${token}x`, secret)).toBe(false);
  });
});
