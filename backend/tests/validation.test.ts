import { describe, expect, it } from "vitest";
import {
  eventSearchQuerySchema,
  ticketQuantitySchema,
} from "../src/validation.js";

describe("request validation", () => {
  describe("ticket quantity", () => {
    it("accepts positive integer quantities", () => {
      expect(ticketQuantitySchema.parse({ quantity: 2 })).toEqual({
        quantity: 2,
      });
    });

    it.each([{ quantity: 0 }, { quantity: -1 }, { quantity: 1.5 }])(
      "rejects invalid quantity $quantity",
      (input) => {
        expect(ticketQuantitySchema.safeParse(input).success).toBe(false);
      },
    );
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
    });
  });
});
