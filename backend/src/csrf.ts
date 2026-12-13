import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

function signatureFor(nonce: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(Buffer.from(nonce, "base64url"))
    .digest("base64url");
}

function constantTimeEqual(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return (
    leftBytes.length === rightBytes.length &&
    timingSafeEqual(leftBytes, rightBytes)
  );
}

export function createCsrfToken(secret: string): string {
  if (Buffer.byteLength(secret) < 32) {
    throw new Error("CSRF_SECRET must contain at least 32 bytes.");
  }

  const nonce = randomBytes(32).toString("base64url");
  return `${nonce}.${signatureFor(nonce, secret)}`;
}

export function verifyCsrfToken(
  cookieToken: string | undefined,
  headerToken: string | undefined,
  secret: string,
): boolean {
  if (
    cookieToken === undefined ||
    headerToken === undefined ||
    cookieToken.length > 128 ||
    !constantTimeEqual(cookieToken, headerToken) ||
    Buffer.byteLength(secret) < 32
  ) {
    return false;
  }

  const parts = cookieToken.split(".");
  if (parts.length !== 2) return false;
  const [nonce, signature] = parts;
  if (
    nonce === undefined ||
    signature === undefined ||
    !/^[A-Za-z0-9_-]{43}$/.test(nonce) ||
    !/^[A-Za-z0-9_-]{43}$/.test(signature)
  ) {
    return false;
  }

  const nonceBytes = Buffer.from(nonce, "base64url");
  const signatureBytes = Buffer.from(signature, "base64url");
  const expectedBytes = Buffer.from(signatureFor(nonce, secret), "base64url");
  return (
    nonceBytes.length === 32 &&
    signatureBytes.length === expectedBytes.length &&
    timingSafeEqual(signatureBytes, expectedBytes)
  );
}
