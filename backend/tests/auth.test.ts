import request from "supertest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { userCreate, userFindUnique } = vi.hoisted(() => ({
  userCreate: vi.fn(),
  userFindUnique: vi.fn(),
}));

vi.mock("../src/db/prisma.js", () => ({
  prisma: { user: { create: userCreate, findUnique: userFindUnique } },
}));

import { app } from "../src/app.js";

describe("authentication routes", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "jwt-test-secret-that-is-at-least-thirty-two-bytes";
    process.env.CSRF_SECRET = "csrf-test-secret-that-is-at-least-thirty-two-bytes";
    process.env.NODE_ENV = "test";
    userCreate.mockReset();
    userFindUnique.mockReset();
  });

  it("sets an HttpOnly signed CSRF cookie and returns the token", async () => {
    const response = await request(app).get("/api/auth/csrf").expect(200);

    expect(response.body.data.csrfToken).toMatch(/^[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/);
    expect(response.headers["set-cookie"]).toEqual(
      expect.arrayContaining([expect.stringContaining("csrf_token=")]),
    );
    expect(response.headers["set-cookie"].join(";")).toContain("HttpOnly");
  });

  it("registers a user as USER without returning their password hash", async () => {
    userCreate.mockResolvedValue({
      id: "01942f52-a7f3-7cc1-a287-cc06dd1df256",
      name: "Asha Rao",
      email: "asha@example.com",
      role: "USER",
    });
    const csrf = await request(app).get("/api/auth/csrf").expect(200);
    const cookie = csrf.headers["set-cookie"][0].split(";")[0];

    const response = await request(app)
      .post("/api/auth/register")
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrf.body.data.csrfToken)
      .send({
        name: "Asha Rao",
        email: "ASHA@example.com",
        password: "SecurePass123",
        role: "ADMIN",
      })
      .expect(201);

    expect(userCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: "Asha Rao",
        email: "asha@example.com",
        role: "USER",
      }),
      select: { id: true, name: true, email: true, role: true },
    });
    expect(response.body.data).not.toHaveProperty("passwordHash");
    expect(response.body.data.role).toBe("USER");
  });

  it("rejects registration without a valid CSRF token", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Asha", email: "asha@example.com", password: "SecurePass123" })
      .expect(403);
    expect(userCreate).not.toHaveBeenCalled();
  });

  it("sets a short-lived HttpOnly JWT cookie on successful login", async () => {
    process.env.NODE_ENV = "production";
    const passwordHash = await bcrypt.hash("SecurePass123", 4);
    userFindUnique.mockResolvedValue({
      id: "01942f52-a7f3-7cc1-a287-cc06dd1df256",
      name: "Asha Rao",
      email: "asha@example.com",
      role: "USER",
      passwordHash,
    });
    const csrf = await request(app).get("/api/auth/csrf").expect(200);
    const cookie = csrf.headers["set-cookie"][0].split(";")[0];

    const response = await request(app)
      .post("/api/auth/login")
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrf.body.data.csrfToken)
      .send({ email: "ASHA@example.com", password: "SecurePass123" })
      .expect(200);

    const accessCookie = response.headers["set-cookie"].find((value: string) =>
      value.startsWith("access_token="),
    );
    expect(accessCookie).toContain("HttpOnly");
    expect(accessCookie).toContain("SameSite=Lax");
    expect(accessCookie).toContain("Path=/api");
    expect(accessCookie).toContain("Secure");
    const token = accessCookie.split(";")[0].split("=")[1];
    const claims = jwt.verify(token, process.env.JWT_SECRET!) as jwt.JwtPayload;
    expect(claims).toMatchObject({
      sub: "01942f52-a7f3-7cc1-a287-cc06dd1df256",
    });
    expect(claims.exp! - claims.iat!).toBe(15 * 60);
    expect(response.body.data).not.toHaveProperty("token");
  });

  it("clears the authentication cookie on CSRF-protected logout", async () => {
    const csrf = await request(app).get("/api/auth/csrf").expect(200);
    const cookie = csrf.headers["set-cookie"][0].split(";")[0];

    const response = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrf.body.data.csrfToken)
      .expect(204);

    const accessCookie = response.headers["set-cookie"].find((value: string) =>
      value.startsWith("access_token="),
    );
    expect(accessCookie).toContain("Path=/api");
    expect(accessCookie).toContain("HttpOnly");
    expect(accessCookie).toContain("Expires=Thu, 01 Jan 1970 00:00:00 GMT");
  });
});
