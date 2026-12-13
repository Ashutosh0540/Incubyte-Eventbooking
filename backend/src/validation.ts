import { z } from "zod";

const dateOnlySchema = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month! - 1 &&
    date.getUTCDate() === day
  );
}, "Expected a valid YYYY-MM-DD date");

const priceFilterSchema = z
  .string()
  .regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/, "Expected a non-negative price");

const eventCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9_-]{0,79}$/);
const eventNameSchema = z.string().trim().min(1).max(120);
const eventVenueSchema = z.string().trim().min(1).max(160);
const eventCategorySchema = z.string().trim().min(1).max(80);
const startsAtSchema = z.iso.datetime({ offset: true });
const totalSeatsSchema = z.number().int().min(0).max(2_147_483_647);

export const eventCreateSchema = z.object({
  eventCode: eventCodeSchema,
  name: eventNameSchema,
  venue: eventVenueSchema,
  category: eventCategorySchema,
  startsAt: startsAtSchema,
  ticketPrice: priceFilterSchema,
  totalSeats: totalSeatsSchema,
});

export const eventUpdateSchema = z
  .object({
    eventCode: eventCodeSchema.optional(),
    name: eventNameSchema.optional(),
    venue: eventVenueSchema.optional(),
    category: eventCategorySchema.optional(),
    startsAt: startsAtSchema.optional(),
    ticketPrice: priceFilterSchema.optional(),
    totalSeats: totalSeatsSchema.optional(),
  })
  .strict()
  .refine((input) => Object.keys(input).length > 0, "At least one editable field is required");

export const seatAdditionSchema = z.object({
  seats: z.number().int().positive().max(2_147_483_647),
});

export const ticketQuantitySchema = z.object({
  tickets: z.number().int().positive(),
});

export const eventSearchQuerySchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    venue: z.string().trim().min(1).max(160).optional(),
    category: z.string().trim().min(1).max(80).optional(),
    startDate: dateOnlySchema.optional(),
    endDate: dateOnlySchema.optional(),
    minPrice: priceFilterSchema.optional(),
    maxPrice: priceFilterSchema.optional(),
  })
  .superRefine((query, context) => {
    if (
      query.startDate !== undefined &&
      query.endDate !== undefined &&
      query.startDate > query.endDate
    ) {
      context.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date must be on or after start date",
      });
    }
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      Number(query.minPrice) > Number(query.maxPrice)
    ) {
      context.addIssue({
        code: "custom",
        path: ["maxPrice"],
        message: "Maximum price must be greater than or equal to minimum price",
      });
    }
  });

export type EventSearchQuery = z.infer<typeof eventSearchQuerySchema>;

export function toUtcDateRange(range: Pick<EventSearchQuery, "startDate" | "endDate">): {
  gte?: Date;
  lt?: Date;
} {
  const result: { gte?: Date; lt?: Date } = {};

  if (range.startDate !== undefined) {
    result.gte = new Date(`${range.startDate}T00:00:00+05:30`);
  }

  if (range.endDate !== undefined) {
    const [year, month, day] = range.endDate.split("-").map(Number);
    const nextDay = new Date(Date.UTC(year!, month! - 1, day! + 1));
    const nextDate = [
      nextDay.getUTCFullYear().toString().padStart(4, "0"),
      (nextDay.getUTCMonth() + 1).toString().padStart(2, "0"),
      nextDay.getUTCDate().toString().padStart(2, "0"),
    ].join("-");
    result.lt = new Date(`${nextDate}T00:00:00+05:30`);
  }

  return result;
}
