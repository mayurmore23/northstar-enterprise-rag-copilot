
import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "./src/app.js";

describe("Northstar API Health", () => {
  it("should return HTTP 200 when the API is healthy", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: "ok",
      service: "northstar-api",
    });
  });
});
