import { Prisma } from "./generated/prisma/client.js";
import type { EventSearchQuery } from "./validation.js";
import { prisma } from "./db/prisma.js";
import { toUtcDateRange } from "./validation.js";

export interface EventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  totalSeats: number;
}

export interface EventUpdateInput {
  eventCode?: string | undefined;
  name?: string | undefined;
  venue?: string | undefined;
  category?: string | undefined;
  startsAt?: string | undefined;
  ticketPrice?: string | undefined;
  totalSeats?: number | undefined;
}

export class EventError extends Error {
  constructor(
    message: string,
    readonly status: 404 | 409 | 400,
    readonly code: string,
  ) {
    super(message);
    this.name = "EventError";
  }
}

function eventDto(event: {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  ticketPrice: Prisma.Decimal;
  totalSeats: number;
  availableSeats: number;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt.toISOString(),
    ticketPrice: event.ticketPrice.toFixed(2),
    totalSeats: event.totalSeats,
    availableSeats: event.availableSeats,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

export async function listUpcomingEvents(now = new Date()) {
  const events = await prisma.event.findMany({
    where: { deletedAt: null, startsAt: { gt: now } },
    orderBy: { startsAt: "asc" },
  });
  return events.map(eventDto);
}

export async function searchEvents(query: EventSearchQuery, now = new Date()) {
  const where: Prisma.EventWhereInput = {
    deletedAt: null,
    startsAt: { gt: now, ...toUtcDateRange(query) },
  };
  if (query.name !== undefined) where.name = { contains: query.name, mode: "insensitive" };
  if (query.venue !== undefined) where.venue = { contains: query.venue, mode: "insensitive" };
  if (query.category !== undefined) where.category = { contains: query.category, mode: "insensitive" };
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.ticketPrice = {
      ...(query.minPrice !== undefined ? { gte: new Prisma.Decimal(query.minPrice) } : {}),
      ...(query.maxPrice !== undefined ? { lte: new Prisma.Decimal(query.maxPrice) } : {}),
    };
  }

  const events = await prisma.event.findMany({ where, orderBy: { startsAt: "asc" } });
  return events.map(eventDto);
}

function eventData(input: EventInput) {
  return {
    eventCode: input.eventCode.trim().toUpperCase(),
    name: input.name.trim(),
    venue: input.venue.trim(),
    category: input.category.trim(),
    startsAt: new Date(input.startsAt),
    ticketPrice: new Prisma.Decimal(input.ticketPrice),
  };
}

export async function createEvent(input: EventInput) {
  const event = await prisma.event.create({
    data: {
      ...eventData(input),
      totalSeats: input.totalSeats,
      availableSeats: input.totalSeats,
    },
  });
  return eventDto(event);
}

export async function updateEvent(id: string, input: EventUpdateInput) {
  const event = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "events" WHERE "id" = ${id}::uuid FOR UPDATE
    `;
    if (locked.length === 0) throw new EventError("Event not found.", 404, "EVENT_NOT_FOUND");

    const existing = await tx.event.findUnique({ where: { id } });
    if (!existing || existing.deletedAt !== null) {
      throw new EventError("Event not found.", 404, "EVENT_NOT_FOUND");
    }

    const data: Prisma.EventUpdateInput = {};
    if (input.eventCode !== undefined) data.eventCode = input.eventCode.trim().toUpperCase();
    if (input.name !== undefined) data.name = input.name.trim();
    if (input.venue !== undefined) data.venue = input.venue.trim();
    if (input.category !== undefined) data.category = input.category.trim();
    if (input.startsAt !== undefined) data.startsAt = new Date(input.startsAt);
    if (input.ticketPrice !== undefined) data.ticketPrice = new Prisma.Decimal(input.ticketPrice);

    if (input.totalSeats !== undefined) {
      const confirmed = await tx.booking.aggregate({
        where: { eventId: id, status: "CONFIRMED" },
        _sum: { tickets: true },
      });
      const bookedTickets = confirmed._sum.tickets ?? 0;
      if (input.totalSeats < bookedTickets) {
        throw new EventError(
          "Total seats cannot be lower than confirmed bookings.",
          409,
          "CAPACITY_BELOW_BOOKED",
        );
      }
      data.totalSeats = input.totalSeats;
      data.availableSeats = input.totalSeats - bookedTickets;
    }

    return tx.event.update({ where: { id }, data });
  });
  return eventDto(event);
}

export async function deleteEvent(id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "events" WHERE "id" = ${id}::uuid FOR UPDATE
    `;
    if (locked.length === 0) throw new EventError("Event not found.", 404, "EVENT_NOT_FOUND");
    const event = await tx.event.findUnique({ where: { id } });
    if (!event || event.deletedAt !== null) {
      throw new EventError("Event not found.", 404, "EVENT_NOT_FOUND");
    }
    await tx.event.update({ where: { id }, data: { deletedAt: new Date() } });
  });
}

export async function addSeats(id: string, seats: number) {
  const event = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "events" WHERE "id" = ${id}::uuid FOR UPDATE
    `;
    if (locked.length === 0) throw new EventError("Event not found.", 404, "EVENT_NOT_FOUND");
    const existing = await tx.event.findUnique({ where: { id } });
    if (!existing || existing.deletedAt !== null) {
      throw new EventError("Event not found.", 404, "EVENT_NOT_FOUND");
    }
    return tx.event.update({
      where: { id },
      data: { totalSeats: { increment: seats }, availableSeats: { increment: seats } },
    });
  });
  return { totalSeats: event.totalSeats, availableSeats: event.availableSeats };
}
