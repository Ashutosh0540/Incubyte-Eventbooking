import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryRaw, findUnique, aggregate, update, transaction } = vi.hoisted(() => ({
  queryRaw: vi.fn(),
  findUnique: vi.fn(),
  aggregate: vi.fn(),
  update: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("../src/db/prisma.js", () => ({
  prisma: {
    $transaction: transaction,
    event: { findUnique, update },
  },
}));

import { addSeats, deleteEvent, EventError, updateEvent } from "../src/event-service.js";

const event = {
  id: "01942f52-a7f3-7cc1-a287-cc06dd1df256",
  eventCode: "FEST-1",
  name: "Festival",
  venue: "Central Park",
  category: "MUSIC",
  startsAt: new Date("2027-02-15T12:30:00.000Z"),
  ticketPrice: { toFixed: () => "999.00" },
  totalSeats: 100,
  availableSeats: 85,
  deletedAt: null,
  createdAt: new Date("2026-12-13T00:00:00.000Z"),
  updatedAt: new Date("2026-12-13T00:00:00.000Z"),
};

describe("event capacity changes", () => {
  beforeEach(() => {
    queryRaw.mockReset().mockResolvedValue([{ id: event.id }]);
    findUnique.mockReset().mockResolvedValue(event);
    aggregate.mockReset().mockResolvedValue({ _sum: { tickets: 15 } });
    update.mockReset().mockResolvedValue({ ...event, totalSeats: 20, availableSeats: 5 });
    transaction.mockReset().mockImplementation((work) =>
      work({
        $queryRaw: queryRaw,
        event: { findUnique, update },
        booking: { aggregate },
      }),
    );
  });

  it("recalculates available seats from confirmed bookings under the event lock", async () => {
    const result = await updateEvent(event.id, { totalSeats: 20 });

    expect(queryRaw).toHaveBeenCalledOnce();
    expect(aggregate).toHaveBeenCalledWith({
      where: { eventId: event.id, status: "CONFIRMED" },
      _sum: { tickets: true },
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: event.id },
      data: { totalSeats: 20, availableSeats: 5 },
    });
    expect(result.availableSeats).toBe(5);
  });

  it("rejects capacity below confirmed bookings", async () => {
    await expect(updateEvent(event.id, { totalSeats: 14 })).rejects.toMatchObject({
      status: 409,
      code: "CAPACITY_BELOW_BOOKED",
    } satisfies Partial<EventError>);
    expect(update).not.toHaveBeenCalled();
  });

  it("adds seats to both total and available counts under the event lock", async () => {
    await addSeats(event.id, 5);

    expect(queryRaw).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledWith({
      where: { id: event.id },
      data: { totalSeats: { increment: 5 }, availableSeats: { increment: 5 } },
    });
  });

  it("soft-deletes the event without deleting booking history or freeing its code", async () => {
    await deleteEvent(event.id);

    expect(queryRaw).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledWith({
      where: { id: event.id },
      data: { deletedAt: expect.any(Date) },
    });
  });
});
