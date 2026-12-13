import jwt, { type JwtPayload } from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import { prisma } from "./db/prisma.js";

const ACCESS_COOKIE = "access_token";

function unauthorized(response: Response): void {
  response.status(401).json({
    success: false,
    error: { code: "UNAUTHENTICATED", message: "Authentication is required." },
  });
}

export async function authenticate(
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> {
  const token = request.cookies?.[ACCESS_COOKIE] as string | undefined;
  const secret = process.env.JWT_SECRET;
  if (!token || !secret || Buffer.byteLength(secret) < 32) {
    unauthorized(response);
    return;
  }

  let claims: string | JwtPayload;
  try {
    claims = jwt.verify(token, secret, { algorithms: ["HS256"] });
  } catch {
    unauthorized(response);
    return;
  }

  if (typeof claims === "string" || typeof claims.sub !== "string") {
    unauthorized(response);
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: claims.sub },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!user) {
    unauthorized(response);
    return;
  }

  request.authUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  next();
}

export function requireAdmin(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (!request.authUser) {
    unauthorized(response);
    return;
  }
  if (request.authUser.role !== "ADMIN") {
    response.status(403).json({
      success: false,
      error: { code: "FORBIDDEN", message: "Administrator access is required." },
    });
    return;
  }
  next();
}
