
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "./src/app.js";
import { User } from "./src/models/index.js";

const TEST_SECRET = "northstar-test-secret-only";

process.env.JWT_ACCESS_SECRET = TEST_SECRET;

const employee = {
  _id: "507f1f77bcf86cd799439011",
  name: "Test Employee",
  email: "employee@test.local",
  role: "employee",
  department: "IT",
  status: "active",
  emailVerified: true,
};

const admin = {
  _id: "507f1f77bcf86cd799439012",
  name: "Test Admin",
  email: "admin@test.local",
  role: "admin",
  department: "IT",
  status: "active",
  emailVerified: true,
};

function createToken(user) {
  return jwt.sign(
    { sub: user._id },
    TEST_SECRET,
    { expiresIn: "10m" }
  );
}

function mockAuthenticatedUser(user) {
  vi.spyOn(User, "findById").mockReturnValue({
    select: vi.fn().mockResolvedValue(user),
  });
}

describe("Northstar Role-Based Access Control", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should reject unauthenticated users with HTTP 401", async () => {
    const response = await request(app)
      .get("/api/admin/users");

    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Authentication required");
  });

  it("should reject employees accessing admin endpoints with HTTP 403", async () => {
    mockAuthenticatedUser(employee);

    const response = await request(app)
      .get("/api/admin/users")
      .set("Cookie", `ns_access=${createToken(employee)}`);

    expect(response.status).toBe(403);
    expect(response.body.error).toBe("Insufficient permissions");
  });

  it("should allow admins to access admin endpoints with HTTP 200", async () => {
    mockAuthenticatedUser(admin);

    const mockUsers = [
      {
        name: "Test Admin",
        email: "admin@test.local",
        role: "admin",
      },
    ];

    const limit = vi.fn().mockResolvedValue(mockUsers);
    const sort = vi.fn().mockReturnValue({ limit });
    const select = vi.fn().mockReturnValue({ sort });

    vi.spyOn(User, "find").mockReturnValue({ select });

    const response = await request(app)
      .get("/api/admin/users")
      .set("Cookie", `ns_access=${createToken(admin)}`);

    expect(response.status).toBe(200);
    expect(response.body.users).toEqual(mockUsers);
  });
});
