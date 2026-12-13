import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { ZodError, z } from "zod";
import { createCsrfToken } from "./csrf.js";
import { csrfProtection } from "./csrf-middleware.js";
import { registerUser, loginUser, AUTH_TOKEN_TTL_SECONDS, AuthError } from "./auth-service.js";
import { eventRoutes } from "./routes/events.js";
import { EventError } from "./event-service.js";
import { eventBookingRoutes, bookingRoutes } from "./routes/bookings.js";
import { BookingError } from "./booking-service.js";
import { authenticate } from "./auth-middleware.js";

const ACCESS_COOKIE = "access_token";
const CSRF_COOKIE = "csrf_token";
const JWT_LIFETIME_SECONDS = AUTH_TOKEN_TTL_SECONDS;

function requiredSecret(name: "JWT_SECRET" | "CSRF_SECRET"): string {
  const value = process.env[name];
  if (!value || Buffer.byteLength(value) < 32) {
    throw new Error(`${name} must contain at least 32 bytes.`);
  }
  return value;
}

function isProduction(): boolean {
  return process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax" as const,
    path: "/api",
    maxAge: JWT_LIFETIME_SECONDS * 1000,
  };
}

function csrfCookieOptions() {
  return { ...cookieOptions() };
}

const registrationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z
    .string()
    .min(12)
    .max(72)
    .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password must be at most 72 bytes"),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(1).max(72),
});

function errorResponse(code: string, message: string) {
  return { success: false, error: { code, message } };
}

export const app = express();

function configuredOrigins(): string[] {
  const configured = process.env.FRONTEND_ORIGIN;
  if (process.env.VERCEL_ENV && !configured) {
    throw new Error("FRONTEND_ORIGIN must be set to an exact frontend origin on Vercel.");
  }

  const origins = (configured ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  for (const deploymentHost of [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    if (deploymentHost) origins.push(`https://${deploymentHost}`);
  }
  for (const origin of origins) {
    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      throw new Error("FRONTEND_ORIGIN must contain valid exact origins.");
    }
    if (parsedOrigin.origin !== origin) {
      throw new Error("FRONTEND_ORIGIN values must not include a path or trailing slash.");
    }
  }
  return origins;
}

const allowedOrigins = configuredOrigins();

app.disable("x-powered-by");
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (origin === undefined || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("Origin is not allowed by CORS."));
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: "32kb" }));
app.use(cookieParser());

app.get("/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});

app.get("/api/auth/csrf", (_request, response) => {
  const token = createCsrfToken(requiredSecret("CSRF_SECRET"));
  response.cookie(CSRF_COOKIE, token, csrfCookieOptions());
  response.status(200).json({ success: true, data: { csrfToken: token } });
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

app.post("/api/auth/register", authLimiter, csrfProtection, async (request, response) => {
  const parsed = registrationSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json(errorResponse("VALIDATION_ERROR", "Registration details are invalid."));
    return;
  }

  const user = await registerUser(parsed.data);
  response.status(201).json({ success: true, data: user });
});

app.post("/api/auth/login", authLimiter, csrfProtection, async (request, response) => {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json(errorResponse("VALIDATION_ERROR", "Email or password is invalid."));
    return;
  }

  const session = await loginUser(parsed.data.email, parsed.data.password);
  response.cookie(ACCESS_COOKIE, session.token, cookieOptions());
  response.status(200).json({
    success: true,
    data: { user: session.user },
  });
});

app.post("/api/auth/logout", csrfProtection, (_request, response) => {
  response.clearCookie(ACCESS_COOKIE, cookieOptions());
  response.status(204).end();
});

app.get("/api/auth/me", authenticate, (request, response) => {
  const { id, name, email, role } = request.authUser!;
  response.status(200).json({ success: true, data: { user: { id, name, email, role } } });
});

app.use("/api/events", eventRoutes);
app.use("/api/events", eventBookingRoutes);
app.use("/api/bookings", bookingRoutes);

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof EventError) {
    response.status(error.status).json({
      success: false,
      error: { code: error.code, message: error.message },
    });
    return;
  }
  if (error instanceof BookingError) {
    response.status(error.status).json({
      success: false,
      error: { code: error.code, message: error.message },
    });
    return;
  }
  if (error instanceof AuthError) {
    response.status(error.status).json(errorResponse(error.code, error.message));
    return;
  }
  if (error instanceof ZodError) {
    response.status(400).json(errorResponse("VALIDATION_ERROR", "Request details are invalid."));
    return;
  }
  if (isPrismaCode(error, "P2002")) {
    response.status(409).json(errorResponse("CONFLICT", "The requested value already exists."));
    return;
  }
  response.status(500).json(errorResponse("INTERNAL_ERROR", "An unexpected error occurred."));
};

app.use(errorHandler);

// Vercel detects this Express app as the backend's single Node.js Function.
// Keep the named export for tests and the local server entry point.
export default app;

function isPrismaCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}
