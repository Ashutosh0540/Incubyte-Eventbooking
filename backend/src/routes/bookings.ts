import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../auth-middleware.js";
import { csrfProtection } from "../csrf-middleware.js";
import { bookTickets, cancelBooking, listMyBookings } from "../booking-service.js";
import { ticketQuantitySchema } from "../validation.js";

export const eventBookingRoutes = Router();
export const bookingRoutes = Router();
const idSchema = z.uuid();

eventBookingRoutes.post("/:id/book", csrfProtection, authenticate, async (request, response) => {
  const id = idSchema.safeParse(request.params.id);
  const body = ticketQuantitySchema.safeParse(request.body);
  if (!id.success || !body.success) {
    response.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: "Booking details are invalid." },
    });
    return;
  }
  const booking = await bookTickets(id.data, request.authUser!.id, body.data.tickets);
  response.status(201).json({ success: true, data: booking });
});

bookingRoutes.get("/me", authenticate, async (request, response) => {
  const bookings = await listMyBookings(request.authUser!.id);
  response.status(200).json({ success: true, data: bookings });
});

bookingRoutes.post("/:id/cancel", csrfProtection, authenticate, async (request, response) => {
  const id = idSchema.safeParse(request.params.id);
  if (!id.success) {
    response.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: "Booking ID is invalid." },
    });
    return;
  }
  const result = await cancelBooking(id.data, request.authUser!.id);
  response.status(200).json({ success: true, data: result });
});
