import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { prisma } from "./db/prisma.js";

export const AUTH_TOKEN_TTL_SECONDS = 15 * 60;

export class AuthError extends Error {
  constructor(
    message: string,
    readonly status: 401 | 409,
    readonly code: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export interface RegistrationInput {
  name: string;
  email: string;
  password: string;
}

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("JWT_SECRET must contain at least 32 bytes.");
  }
  return secret;
}

function isPrismaUniqueError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export async function registerUser(input: RegistrationInput) {
  const passwordHash = await bcrypt.hash(input.password, 12);
  try {
    return await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        role: "USER",
      },
      select: { id: true, name: true, email: true, role: true },
    });
  } catch (error) {
    if (isPrismaUniqueError(error)) {
      throw new AuthError("An account with this email already exists.", 409, "EMAIL_IN_USE");
    }
    throw error;
  }
}

export async function loginUser(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, role: true, passwordHash: true },
  });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AuthError("Email or password is incorrect.", 401, "INVALID_CREDENTIALS");
  }

  const token = jwt.sign({ sub: user.id }, jwtSecret(), {
    algorithm: "HS256",
    expiresIn: AUTH_TOKEN_TTL_SECONDS,
  });
  return {
    token,
    user: { id: user.id, name: user.name, role: user.role },
  };
}
