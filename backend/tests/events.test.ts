import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { eventFindMany, eventCreate, userFindUnique } = vi.hoisted(() => ({
  eventFindMany: vi.fn(),
  eventCreate: vi.fn(),
  userFindUnique: vi.fn(),
}));
vi.mock("../src/db/prisma.js", () => ({
  prisma: {
    event: { findMany: eventFindMany, create: eventCreate },
    user: { findUnique: userFindUnique },
  },
}));

import { app } from "../src/app.js";

describe("event discovery endpoints", () => {
  beforeEach(() => {
    eventFindMany.mockReset();
    eventCreate.mockReset();
    userFindUnique.mockReset();
    process.env.JWT_SECRET = "jwt-event-test-secret-that-is-at-least-thirty-two-bytes";
    process.env.CSRF_SECRET = "csrf-event-test-secret-that-is-at-least-thirty-two-bytes";
    process.env.NODE_ENV = "test";
  });

  it("returns upcoming events, including sold-out events", async () => {
    eventFindMany.mockResolvedValue([
      {
        id: "01942f52-a7f3-7cc1-a287-cc06dd1df256",
        eventCode: "FEST-1",
        name: "Festival",
        venue: "Central Park",
        category: "MUSIC",
        startsAt: new Date("2027-02-15T12:30:00.000Z"),
        ticketPrice: { toFixed: () => "999.00" },
        totalSeats: 100,
        availableSeats: 0,
        createdAt: new Date("2026-12-13T00:00:00.000Z"),
        updatedAt: new Date("2026-12-13T00:00:00.000Z"),
      },
    ]);

    const response = await request(app).get("/api/events").expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].availableSeats).toBe(0);
    expect(response.body.data[0].ticketPrice).toBe("999.00");
    expect(eventFindMany.mock.calls[0][0].where.deletedAt).toBeNull();
    expect(eventFindMany.mock.calls[0][0].where.startsAt.gt).toBeInstanceOf(Date);
  });

  it("validates search and supports a partial inclusive price range", async () => {
    eventFindMany.mockResolvedValue([]);

    await request(app).get("/api/events/search?minPrice=100.00").expect(200);
    const query = eventFindMany.mock.calls[0][0];
    expect(query.where.ticketPrice.gte.toString()).toBe("100");
    expect(query.where.ticketPrice.lte).toBeUndefined();

    await request(app).get("/api/events/search?startDate=2027-02-30").expect(400);
    expect(eventFindMany).toHaveBeenCalledTimes(1);
  });

  it("allows an admin to create an event with availability initialized to capacity", async () => {
    const id = "01942f52-a7f3-7cc1-a287-cc06dd1df256";
    const startsAt = new Date("2027-02-15T12:30:00.000Z");
    userFindUnique.mockResolvedValue({ id, role: "ADMIN" });
    eventCreate.mockResolvedValue({
      id,
      eventCode: "FEST-1",
      name: "Festival",
      venue: "Central Park",
      category: "MUSIC",
      startsAt,
      ticketPrice: { toFixed: () => "999.00" },
      totalSeats: 100,
      availableSeats: 100,
      createdAt: startsAt,
      updatedAt: startsAt,
    });
    const csrf = await request(app).get("/api/auth/csrf").expect(200);
    const csrfCookie = csrf.headers["set-cookie"][0].split(";")[0];
    const token = jwt.sign({ sub: id }, process.env.JWT_SECRET!, { expiresIn: 900 });

    await request(app)
      .post("/api/events")
      .set("Cookie", `${csrfCookie}; access_token=${token}`)
      .set("X-CSRF-Token", csrf.body.data.csrfToken)
      .send({
        eventCode: "fest-1",
        name: " Festival ",
        venue: "Central Park",
        category: "MUSIC",
        startsAt: "2027-02-15T18:00:00+05:30",
        ticketPrice: "999.00",
        totalSeats: 100,
      })
      .expect(201);

    expect(eventCreate.mock.calls[0][0].data).toMatchObject({
      eventCode: "FEST-1",
      name: "Festival",
      totalSeats: 100,
      availableSeats: 100,
    });
  });
});
