import { Router } from "express";
import { z } from "zod";
import { authenticate, requireAdmin } from "../auth-middleware.js";
import { csrfProtection } from "../csrf-middleware.js";
import { addSeats, createEvent, deleteEvent, listUpcomingEvents, searchEvents, updateEvent } from "../event-service.js";
import {
  eventCreateSchema,
  eventSearchQuerySchema,
  eventUpdateSchema,
  seatAdditionSchema,
} from "../validation.js";

export const eventRoutes = Router();
const idSchema = z.uuid();

eventRoutes.get("/search", async (request, response) => {
  const parsed = eventSearchQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    response.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: "Search filters are invalid." },
    });
    return;
  }
  const events = await searchEvents(parsed.data);
  response.status(200).json({ success: true, data: events });
});

eventRoutes.get("/", async (_request, response) => {
  const events = await listUpcomingEvents();
  response.status(200).json({ success: true, data: events });
});

eventRoutes.post("/", csrfProtection, authenticate, requireAdmin, async (request, response) => {
  const parsed = eventCreateSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: "Event details are invalid." },
    });
    return;
  }
  const event = await createEvent(parsed.data);
  response.status(201).json({ success: true, data: event });
});

eventRoutes.put("/:id", csrfProtection, authenticate, requireAdmin, async (request, response) => {
  const id = idSchema.safeParse(request.params.id);
  const input = eventUpdateSchema.safeParse(request.body);
  if (!id.success || !input.success) {
    response.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: "Event update details are invalid." },
    });
    return;
  }
  const event = await updateEvent(id.data, input.data);
  response.status(200).json({ success: true, data: event });
});

eventRoutes.delete("/:id", csrfProtection, authenticate, requireAdmin, async (request, response) => {
  const id = idSchema.safeParse(request.params.id);
  if (!id.success) {
    response.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: "Event ID is invalid." },
    });
    return;
  }
  await deleteEvent(id.data);
  response.status(204).end();
});

eventRoutes.post(
  "/:id/add-seats",
  csrfProtection,
  authenticate,
  requireAdmin,
  async (request, response) => {
    const id = idSchema.safeParse(request.params.id);
    const input = seatAdditionSchema.safeParse(request.body);
    if (!id.success || !input.success) {
      response.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Seat addition details are invalid." },
      });
      return;
    }
    const result = await addSeats(id.data, input.data.seats);
    response.status(200).json({ success: true, data: result });
  },
);
