import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";

describe("backend setup", () => {
  it("serves the health check", async () => {
    await request(app)
      .get("/health")
      .expect(200)
      .expect({ status: "ok" });
  });
});
