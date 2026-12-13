import { Prisma } from "../src/generated/prisma/client.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryRaw, eventFindUnique, eventUpdate, bookingCreate, bookingFindUnique, bookingUpdate, transaction } =
  vi.hoisted(() => ({
    queryRaw: vi.fn(),
    eventFindUnique: vi.fn(),
    eventUpdate: vi.fn(),
    bookingCreate: vi.fn(),
    bookingFindUnique: vi.fn(),
    bookingUpdate: vi.fn(),
    transaction: vi.fn(),
  }));

vi.mock("../src/db/prisma.js", () => ({
  prisma: {
    $transaction: transaction,
    event: { findUnique: eventFindUnique, update: eventUpdate },
    booking: { create: bookingCreate, findUnique: bookingFindUnique, update: bookingUpdate },
  },
}));

import { BookingError, bookTickets, cancelBooking } from "../src/booking-service.js";

const eventId = "01942f52-a7f3-7cc1-a287-cc06dd1df256";
const userId = "01942f52-a7f3-7cc1-a287-cc06dd1df257";
const bookingId = "01942f52-a7f3-7cc1-a287-cc06dd1df258";
const upcomingEvent = {
  id: eventId,
  startsAt: new Date("2027-02-15T12:30:00.000Z"),
  deletedAt: null,
  availableSeats: 3,
  ticketPrice: new Prisma.Decimal("12.50"),
};

describe("booking transactions", () => {
  beforeEach(() => {
    queryRaw.mockReset().mockResolvedValue([{ id: eventId }]);
    eventFindUnique.mockReset().mockResolvedValue(upcomingEvent);
    eventUpdate.mockReset();
    bookingCreate.mockReset().mockResolvedValue({
      id: bookingId,
      eventId,
      tickets: 2,
      unitPrice: new Prisma.Decimal("12.50"),
      totalPrice: new Prisma.Decimal("25.00"),
      status: "CONFIRMED",
      bookedAt: new Date("2027-01-01T00:00:00.000Z"),
    });
    bookingFindUnique.mockReset();
    bookingUpdate.mockReset();
    transaction.mockReset().mockImplementation((work) =>
      work({
        $queryRaw: queryRaw,
        event: { findUnique: eventFindUnique, update: eventUpdate },
        booking: { create: bookingCreate, findUnique: bookingFindUnique, update: bookingUpdate },
      }),
    );
  });

  it("locks the event, decrements availability and snapshots Decimal prices", async () => {
    const result = await bookTickets(eventId, userId, 2, new Date("2027-01-01T00:00:00.000Z"));

    expect(queryRaw).toHaveBeenCalledOnce();
    expect(eventUpdate).toHaveBeenCalledWith({
      where: { id: eventId },
      data: { availableSeats: { decrement: 2 } },
    });
    expect(bookingCreate.mock.calls[0][0].data).toMatchObject({
      userId,
      eventId,
      tickets: 2,
      status: "CONFIRMED",
    });
    expect(bookingCreate.mock.calls[0][0].data.unitPrice.toString()).toBe("12.5");
    expect(bookingCreate.mock.calls[0][0].data.totalPrice.toString()).toBe("25");
    expect(result.totalPrice).toBe("25.00");
  });

  it("rejects a booking when availability is insufficient", async () => {
    eventFindUnique.mockResolvedValue({ ...upcomingEvent, availableSeats: 1 });

    await expect(bookTickets(eventId, userId, 2)).rejects.toMatchObject({
      status: 409,
      code: "INSUFFICIENT_SEATS",
    } satisfies Partial<BookingError>);
    expect(bookingCreate).not.toHaveBeenCalled();
    expect(eventUpdate).not.toHaveBeenCalled();
  });

  it("rejects booking after the event starts", async () => {
    await expect(
      bookTickets(eventId, userId, 1, new Date("2027-02-15T12:30:00.000Z")),
    ).rejects.toMatchObject({ code: "EVENT_STARTED" });
    expect(bookingCreate).not.toHaveBeenCalled();
  });
});

describe("booking cancellation", () => {
  beforeEach(() => {
    queryRaw.mockReset().mockResolvedValue([{ id: bookingId }]);
    bookingFindUnique.mockReset().mockResolvedValue({
      id: bookingId,
      userId,
      eventId,
      tickets: 2,
      status: "CONFIRMED",
    });
    eventFindUnique.mockReset().mockResolvedValue(upcomingEvent);
    eventUpdate.mockReset();
    bookingUpdate.mockReset();
    transaction.mockReset().mockImplementation((work) =>
      work({
        $queryRaw: queryRaw,
        event: { findUnique: eventFindUnique, update: eventUpdate },
        booking: { findUnique: bookingFindUnique, update: bookingUpdate },
      }),
    );
  });

  it("returns 404 for another user's booking without changing data", async () => {
    await expect(cancelBooking(bookingId, "another-user")).rejects.toMatchObject({
      status: 404,
      code: "BOOKING_NOT_FOUND",
    });
    expect(eventUpdate).not.toHaveBeenCalled();
    expect(bookingUpdate).not.toHaveBeenCalled();
  });

  it("locks the booking then event and restores seats exactly once", async () => {
    const result = await cancelBooking(bookingId, userId, new Date("2027-01-01T00:00:00.000Z"));

    expect(queryRaw).toHaveBeenCalledTimes(2);
    expect(queryRaw.mock.invocationCallOrder[0]).toBeLessThan(queryRaw.mock.invocationCallOrder[1]!);
    expect(bookingUpdate).toHaveBeenCalledWith({
      where: { id: bookingId },
      data: { status: "CANCELLED", cancelledAt: new Date("2027-01-01T00:00:00.000Z") },
    });
    expect(eventUpdate).toHaveBeenCalledWith({
      where: { id: eventId },
      data: { availableSeats: { increment: 2 } },
    });
    expect(result).toEqual({ bookingId, status: "CANCELLED", ticketsReturned: 2 });
  });

  it("rejects an already cancelled booking without restoring seats again", async () => {
    bookingFindUnique.mockResolvedValue({
      id: bookingId,
      userId,
      eventId,
      tickets: 2,
      status: "CANCELLED",
    });

    await expect(cancelBooking(bookingId, userId)).rejects.toMatchObject({
      code: "BOOKING_CANCELLED",
    });
    expect(queryRaw).toHaveBeenCalledOnce();
    expect(eventUpdate).not.toHaveBeenCalled();
  });

  it("rejects cancellation after the event has started", async () => {
    await expect(
      cancelBooking(bookingId, userId, new Date("2027-02-15T12:30:00.000Z")),
    ).rejects.toMatchObject({ code: "EVENT_STARTED" });
    expect(bookingUpdate).not.toHaveBeenCalled();
    expect(eventUpdate).not.toHaveBeenCalled();
  });
});
