import { Prisma } from "./generated/prisma/client.js";
import { prisma } from "./db/prisma.js";

export class BookingError extends Error {
  constructor(
    message: string,
    readonly status: 404 | 409,
    readonly code: string,
  ) {
    super(message);
    this.name = "BookingError";
  }
}

export async function bookTickets(
  eventId: string,
  userId: string,
  tickets: number,
  now = new Date(),
) {
  const booking = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "events" WHERE "id" = ${eventId}::uuid FOR UPDATE
    `;
    if (locked.length === 0) {
      throw new BookingError("Event not found.", 404, "EVENT_NOT_FOUND");
    }

    const event = await tx.event.findUnique({
      where: { id: eventId },
      select: { id: true, startsAt: true, deletedAt: true, availableSeats: true, ticketPrice: true },
    });
    if (!event || event.deletedAt !== null) {
      throw new BookingError("Event not found.", 404, "EVENT_NOT_FOUND");
    }
    if (event.startsAt <= now) {
      throw new BookingError("The event has already started.", 409, "EVENT_STARTED");
    }
    if (event.availableSeats < tickets) {
      throw new BookingError("There are not enough seats available.", 409, "INSUFFICIENT_SEATS");
    }

    const totalPrice = event.ticketPrice.mul(tickets);
    if (totalPrice.greaterThan(new Prisma.Decimal("999999999999.99"))) {
      throw new BookingError("The booking total exceeds the supported limit.", 409, "TOTAL_PRICE_LIMIT");
    }

    await tx.event.update({
      where: { id: eventId },
      data: { availableSeats: { decrement: tickets } },
    });
    return tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        unitPrice: event.ticketPrice,
        totalPrice,
        status: "CONFIRMED",
      },
    });
  });

  return {
    bookingId: booking.id,
    eventId: booking.eventId,
    tickets: booking.tickets,
    unitPrice: booking.unitPrice.toFixed(2),
    totalPrice: booking.totalPrice.toFixed(2),
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
  };
}

export async function listMyBookings(userId: string) {
  const bookings = await prisma.booking.findMany({
    where: { userId },
    include: {
      event: {
        select: {
          id: true,
          eventCode: true,
          name: true,
          venue: true,
          startsAt: true,
          deletedAt: true,
        },
      },
    },
    orderBy: { bookedAt: "desc" },
  });
  return bookings.map((booking) => ({
    bookingId: booking.id,
    event: {
      id: booking.event.id,
      eventCode: booking.event.eventCode,
      name: booking.event.name,
      venue: booking.event.venue,
      startsAt: booking.event.startsAt.toISOString(),
      deleted: booking.event.deletedAt !== null,
    },
    tickets: booking.tickets,
    unitPrice: booking.unitPrice.toFixed(2),
    totalPrice: booking.totalPrice.toFixed(2),
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
    cancelledAt: booking.cancelledAt?.toISOString() ?? null,
  }));
}

export async function cancelBooking(bookingId: string, userId: string, now = new Date()) {
  const cancelled = await prisma.$transaction(async (tx) => {
    const bookingLock = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "bookings" WHERE "id" = ${bookingId}::uuid FOR UPDATE
    `;
    if (bookingLock.length === 0) {
      throw new BookingError("Booking not found.", 404, "BOOKING_NOT_FOUND");
    }

    const booking = await tx.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.userId !== userId) {
      throw new BookingError("Booking not found.", 404, "BOOKING_NOT_FOUND");
    }
    if (booking.status !== "CONFIRMED") {
      throw new BookingError("The booking is already cancelled.", 409, "BOOKING_CANCELLED");
    }

    const eventLock = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "events" WHERE "id" = ${booking.eventId}::uuid FOR UPDATE
    `;
    if (eventLock.length === 0) {
      throw new BookingError("Event not found.", 404, "EVENT_NOT_FOUND");
    }
    const event = await tx.event.findUnique({
      where: { id: booking.eventId },
      select: { id: true, startsAt: true },
    });
    if (!event) throw new BookingError("Event not found.", 404, "EVENT_NOT_FOUND");
    if (event.startsAt <= now) {
      throw new BookingError("The event has already started.", 409, "EVENT_STARTED");
    }

    await tx.booking.update({
      where: { id: bookingId },
      data: { status: "CANCELLED", cancelledAt: now },
    });
    await tx.event.update({
      where: { id: booking.eventId },
      data: { availableSeats: { increment: booking.tickets } },
    });
    return booking;
  });

  return { bookingId: cancelled.id, status: "CANCELLED", ticketsReturned: cancelled.tickets };
}
