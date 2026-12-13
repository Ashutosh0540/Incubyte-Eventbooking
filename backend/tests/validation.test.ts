import { describe, expect, it } from "vitest";
import {
  eventSearchQuerySchema,
  eventCreateSchema,
  eventUpdateSchema,
  seatAdditionSchema,
  ticketQuantitySchema,
  toUtcDateRange,
} from "../src/validation.js";

describe("request validation", () => {
  describe("ticket quantity", () => {
    it("accepts positive integer quantities", () => {
      expect(ticketQuantitySchema.parse({ tickets: 2 })).toEqual({
        tickets: 2,
      });
    });

    it.each([{ tickets: 0 }, { tickets: -1 }, { tickets: 1.5 }])(
      "rejects invalid ticket count $tickets",
      (input) => {
        expect(ticketQuantitySchema.safeParse(input).success).toBe(false);
      },
    );
    it.each([{}, { tickets: "2" }])("rejects missing or string ticket counts", (input) => {
      expect(ticketQuantitySchema.safeParse(input).success).toBe(false);
    });
  });

  describe("event management input", () => {
    const eventInput = {
      eventCode: "FEST-1",
      name: "Festival",
      venue: "Central Park",
      category: "MUSIC",
      startsAt: "2027-02-15T18:00:00+05:30",
      ticketPrice: "999.00",
      totalSeats: 100,
    };

    it("accepts valid event creation, updates and seat additions", () => {
      expect(eventCreateSchema.parse(eventInput).totalSeats).toBe(100);
      expect(eventUpdateSchema.parse({ name: "Changed" })).toEqual({ name: "Changed" });
      expect(seatAdditionSchema.parse({ seats: 5 })).toEqual({ seats: 5 });
    });

    it("rejects invalid price/capacity and direct availability edits", () => {
      expect(eventCreateSchema.safeParse({ ...eventInput, ticketPrice: "-1" }).success).toBe(false);
      expect(eventCreateSchema.safeParse({ ...eventInput, totalSeats: -1 }).success).toBe(false);
      expect(eventUpdateSchema.safeParse({ availableSeats: 50 }).success).toBe(false);
      expect(seatAdditionSchema.safeParse({ seats: 0 }).success).toBe(false);
    });
  });

  describe("event search query", () => {
    it("accepts partial date and price ranges", () => {
      expect(
        eventSearchQuerySchema.parse({ startDate: "2027-01-15", minPrice: "0" }),
      ).toEqual({ startDate: "2027-01-15", minPrice: "0" });
    });

    it("rejects malformed dates and negative prices", () => {
      expect(
        eventSearchQuerySchema.safeParse({ startDate: "15-01-2027" }).success,
      ).toBe(false);
      expect(
        eventSearchQuerySchema.safeParse({ maxPrice: "-1" }).success,
      ).toBe(false);
      expect(
        eventSearchQuerySchema.safeParse({
          startDate: "2027-01-16",
          endDate: "2027-01-15",
        }).success,
      ).toBe(false);
    });

    it("converts inclusive Kolkata date bounds to a half-open UTC interval", () => {
      const startOnly = toUtcDateRange({ startDate: "2027-01-15" });
      expect(startOnly.gte?.toISOString()).toBe("2027-01-14T18:30:00.000Z");
      expect(startOnly.lt).toBeUndefined();

      const endOnly = toUtcDateRange({ endDate: "2027-01-15" });
      expect(endOnly.lt?.toISOString()).toBe("2027-01-15T18:30:00.000Z");
      expect(endOnly.gte).toBeUndefined();
    });
  });
});
