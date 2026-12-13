import { beforeEach, describe, expect, it, vi } from "vitest";

const { eventFindMany } = vi.hoisted(() => ({ eventFindMany: vi.fn() }));
vi.mock("../src/db/prisma.js", () => ({ prisma: { event: { findMany: eventFindMany } } }));

import { listUpcomingEvents, searchEvents } from "../src/event-service.js";

describe("event discovery", () => {
  beforeEach(() => eventFindMany.mockReset());

  it("includes sold-out events while excluding past and deleted events", async () => {
    eventFindMany.mockResolvedValue([]);
    const now = new Date("2027-01-01T00:00:00.000Z");

    await listUpcomingEvents(now);

    expect(eventFindMany).toHaveBeenCalledWith({
      where: { deletedAt: null, startsAt: { gt: now } },
      orderBy: { startsAt: "asc" },
    });
  });

  it("uses partial inclusive price and Kolkata date bounds for search", async () => {
    eventFindMany.mockResolvedValue([]);
    const now = new Date("2027-01-01T00:00:00.000Z");

    await searchEvents(
      { startDate: "2027-01-15", minPrice: "100.00", name: "music" },
      now,
    );

    const query = eventFindMany.mock.calls[0][0];
    expect(query.where.deletedAt).toBeNull();
    expect(query.where.startsAt.gt).toEqual(now);
    expect(query.where.startsAt.gte).toEqual(new Date("2027-01-14T18:30:00.000Z"));
    expect(query.where.name).toEqual({ contains: "music", mode: "insensitive" });
    expect(query.where.ticketPrice.gte.toString()).toBe("100");
    expect(query.orderBy).toEqual({ startsAt: "asc" });
  });
});
