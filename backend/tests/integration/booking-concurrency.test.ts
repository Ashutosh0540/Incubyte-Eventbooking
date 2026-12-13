import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "../../src/db/prisma.js";
import { bookTickets, BookingError, cancelBooking } from "../../src/booking-service.js";
import { updateEvent } from "../../src/event-service.js";

const now = new Date("2027-01-01T00:00:00.000Z");
const eventStart = new Date("2027-02-15T12:30:00.000Z");

async function createUser(email: string) {
  return prisma.user.create({
    data: { name: "Test User", email, passwordHash: "test-hash" },
  });
}

async function createEvent(totalSeats: number) {
  return prisma.event.create({
    data: {
      eventCode: `TEST-${randomUUID()}`,
      name: "Concurrency Test",
      venue: "Test Venue",
      category: "TEST",
      startsAt: eventStart,
      ticketPrice: "12.50",
      totalSeats,
      availableSeats: totalSeats,
    },
  });
}

describe("PostgreSQL booking and cancellation concurrency", () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => prisma.$disconnect());

  it("allows exactly one concurrent request to book the final seat", async () => {
    const [userA, userB] = await Promise.all([
      createUser("concurrent-a@example.test"),
      createUser("concurrent-b@example.test"),
    ]);
    const event = await createEvent(1);

    const results = await Promise.allSettled([
      bookTickets(event.id, userA.id, 1, now),
      bookTickets(event.id, userB.id, 1, now),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
    expect(await prisma.booking.count({ where: { eventId: event.id, status: "CONFIRMED" } })).toBe(1);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(0);
  });

  it("books tickets successfully and persists the price snapshot", async () => {
    const user = await createUser("booking-success@example.test");
    const event = await createEvent(3);

    const result = await bookTickets(event.id, user.id, 2, now);
    const persistedEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    const persistedBooking = await prisma.booking.findUniqueOrThrow({ where: { id: result.bookingId } });

    expect(result).toMatchObject({
      eventId: event.id,
      tickets: 2,
      unitPrice: "12.50",
      totalPrice: "25.00",
      status: "CONFIRMED",
    });
    expect(persistedEvent.availableSeats).toBe(1);
    expect(persistedEvent.availableSeats).toBeLessThanOrEqual(persistedEvent.totalSeats);
    expect(persistedBooking.unitPrice.toFixed(2)).toBe("12.50");
    expect(persistedBooking.totalPrice.toFixed(2)).toBe("25.00");
  });

  it("rejects insufficient seats without changing either table", async () => {
    const user = await createUser("booking-insufficient@example.test");
    const event = await createEvent(1);

    await expect(bookTickets(event.id, user.id, 2, now)).rejects.toMatchObject({
      code: "INSUFFICIENT_SEATS",
    });
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(1);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
  });

  it("rolls back a seat decrement when booking insertion violates a foreign key", async () => {
    const event = await createEvent(1);

    await expect(
      bookTickets(event.id, "01942f52-a7f3-7cc1-a287-cc06dd1df256", 1, now),
    ).rejects.toBeDefined();

    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(1);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
  });

  it("restores capacity once for concurrent cancellation attempts", async () => {
    const user = await createUser("concurrent-cancel@example.test");
    const event = await createEvent(1);
    const booking = await bookTickets(event.id, user.id, 1, now);

    const results = await Promise.allSettled([
      cancelBooking(booking.bookingId, user.id, now),
      cancelBooking(booking.bookingId, user.id, now),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected");
    expect(rejected?.status).toBe("rejected");
    if (rejected?.status === "rejected") {
      expect(rejected.reason).toBeInstanceOf(BookingError);
      expect(rejected.reason.code).toBe("BOOKING_CANCELLED");
    }
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(1);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: booking.bookingId } })).status).toBe("CANCELLED");
  });

  it("keeps an event code unique after soft deletion", async () => {
    const event = await createEvent(5);
    await prisma.event.update({ where: { id: event.id }, data: { deletedAt: now } });

    await expect(
      prisma.event.create({
        data: {
          eventCode: event.eventCode,
          name: "Replacement",
          venue: "Another Venue",
          category: "TEST",
          startsAt: eventStart,
          ticketPrice: "12.50",
          totalSeats: 5,
          availableSeats: 5,
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("enforces the available-seat capacity check in PostgreSQL", async () => {
    await expect(
      prisma.event.create({
        data: {
          eventCode: `TEST-${randomUUID()}`,
          name: "Invalid Capacity",
          venue: "Test Venue",
          category: "TEST",
          startsAt: eventStart,
          ticketPrice: "12.50",
          totalSeats: 1,
          availableSeats: 2,
        },
      }),
    ).rejects.toBeDefined();
  });

  it("prevents capacity changes below confirmed tickets and preserves availability", async () => {
    const user = await createUser("capacity@example.test");
    const event = await createEvent(3);
    await bookTickets(event.id, user.id, 2, now);

    await expect(updateEvent(event.id, { totalSeats: 1 })).rejects.toMatchObject({
      code: "CAPACITY_BELOW_BOOKED",
    });
    const unchanged = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(unchanged.totalSeats).toBe(3);
    expect(unchanged.availableSeats).toBe(1);
  });

  it("keeps the booking's price snapshot after an event price update", async () => {
    const user = await createUser("price-snapshot@example.test");
    const event = await createEvent(2);
    const booking = await bookTickets(event.id, user.id, 2, now);
    await prisma.event.update({ where: { id: event.id }, data: { ticketPrice: "99.00" } });

    const saved = await prisma.booking.findUniqueOrThrow({ where: { id: booking.bookingId } });
    expect(saved.unitPrice.toFixed(2)).toBe("12.50");
    expect(saved.totalPrice.toFixed(2)).toBe("25.00");
  });
});
