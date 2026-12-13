import type { NextFunction, Request, Response } from "express";
import { verifyCsrfToken } from "./csrf.js";

export function csrfProtection(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const secret = process.env.CSRF_SECRET;
  const accepted =
    secret !== undefined &&
    verifyCsrfToken(
      request.cookies?.csrf_token as string | undefined,
      request.get("X-CSRF-Token"),
      secret,
    );
  if (!accepted) {
    response.status(403).json({
      success: false,
      error: { code: "CSRF_INVALID", message: "A valid CSRF token is required." },
    });
    return;
  }
  next();
}
