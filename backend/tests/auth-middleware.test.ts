import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { userFindUnique } = vi.hoisted(() => ({ userFindUnique: vi.fn() }));

vi.mock("../src/db/prisma.js", () => ({
  prisma: { user: { findUnique: userFindUnique } },
}));

import { authenticate, requireAdmin } from "../src/auth-middleware.js";

const secret = "jwt-middleware-secret-that-is-at-least-thirty-two-bytes";
const id = "01942f52-a7f3-7cc1-a287-cc06dd1df256";
const protectedApp = express();
protectedApp.use(cookieParser());
protectedApp.get("/protected", authenticate, requireAdmin, (request, response) => {
  response.json({ id: request.authUser?.id, role: request.authUser?.role });
});

describe("authentication and admin middleware", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = secret;
    userFindUnique.mockReset();
  });

  it("rejects missing and invalid cookies", async () => {
    await request(protectedApp).get("/protected").expect(401);
    await request(protectedApp)
      .get("/protected")
      .set("Cookie", "access_token=invalid")
      .expect(401);
    const expired = jwt.sign({ sub: id }, secret, { expiresIn: -1 });
    await request(protectedApp)
      .get("/protected")
      .set("Cookie", `access_token=${expired}`)
      .expect(401);
    expect(userFindUnique).not.toHaveBeenCalled();
  });

  it("loads the current user role from PostgreSQL before admin authorization", async () => {
    userFindUnique.mockResolvedValue({ id, name: "Asha", email: "asha@example.com", role: "USER" });
    const token = jwt.sign({ sub: id }, secret, { expiresIn: 900 });

    await request(protectedApp)
      .get("/protected")
      .set("Cookie", `access_token=${token}`)
      .expect(403);
    expect(userFindUnique).toHaveBeenCalledWith({
      where: { id },
      select: { id: true, name: true, email: true, role: true },
    });
  });

  it("allows an authenticated admin", async () => {
    userFindUnique.mockResolvedValue({ id, name: "Admin", email: "admin@example.com", role: "ADMIN" });
    const token = jwt.sign({ sub: id }, secret, { expiresIn: 900 });

    await request(protectedApp)
      .get("/protected")
      .set("Cookie", `access_token=${token}`)
      .expect(200)
      .expect({ id, role: "ADMIN" });
  });
});
