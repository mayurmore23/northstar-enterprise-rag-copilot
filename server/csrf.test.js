
import { describe, it, expect } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";

import {
  csrfProtection,
  issueCsrfToken,
} from "./src/middleware/csrf.js";

function createTestApp() {
  const app = express();

  app.use(cookieParser());

  app.get("/csrf", (req, res) => {
    const csrfToken = issueCsrfToken(req, res);
    res.json({ csrfToken });
  });

  app.use(csrfProtection);

  app.post("/write", (_req, res) => {
    res.json({ success: true });
  });

  return app;
}

describe("CSRF protection", () => {
  const origin = "http://localhost:5173";

  it("allows safe GET requests without a token", async () => {
    const app = createTestApp();

    const response = await request(app).get("/csrf");

    expect(response.status).toBe(200);
  });

  it("rejects POST requests without a CSRF token", async () => {
    const app = createTestApp();

    const response = await request(app)
      .post("/write")
      .set("Origin", origin);

    expect(response.status).toBe(403);
    expect(response.body.error).toBe("CSRF validation failed");
  });

  it("rejects an invalid CSRF token", async () => {
    const app = createTestApp();
    const agent = request.agent(app);

    await agent.get("/csrf");

    const response = await agent
      .post("/write")
      .set("Origin", origin)
      .set("X-CSRF-Token", "a".repeat(64));

    expect(response.status).toBe(403);
  });

  it("accepts a valid matching CSRF token", async () => {
    const app = createTestApp();
    const agent = request.agent(app);

    const csrfResponse = await agent.get("/csrf");
    const token = csrfResponse.body.csrfToken;

    const response = await agent
      .post("/write")
      .set("Origin", origin)
      .set("X-CSRF-Token", token);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  it("rejects requests from an untrusted origin", async () => {
    const app = createTestApp();
    const agent = request.agent(app);

    const csrfResponse = await agent.get("/csrf");
    const token = csrfResponse.body.csrfToken;

    const response = await agent
      .post("/write")
      .set("Origin", "https://untrusted.example")
      .set("X-CSRF-Token", token);

    expect(response.status).toBe(403);
    expect(response.body.error).toBe("Invalid request origin");
  });
});
