
import {
  describe,
  it,
  expect,
  vi,
  afterEach,
} from "vitest";

import request from "supertest";
import jwt from "jsonwebtoken";
import app from "./src/app.js";

import {
  User,
  Incident,
  Audit,
  Notification,
} from "./src/models/index.js";

const SECRET = "northstar-test-secret-only";
process.env.JWT_ACCESS_SECRET = SECRET;

const CSRF_TOKEN = "a".repeat(64);
const CLIENT_ORIGIN =
  process.env.CLIENT_ORIGIN || "http://localhost:5173";

function addCsrf(requestBuilder) {
  return requestBuilder
    .set("Origin", CLIENT_ORIGIN)
    .set("X-CSRF-Token", CSRF_TOKEN)
    .set("Cookie", [
      `ns_access=${token()}`,
      `ns_csrf=${CSRF_TOKEN}`,
    ]);
}

const employee = {
  _id: "507f1f77bcf86cd799439011",
  name: "Test Employee",
  email: "employee@test.local",
  role: "employee",
  department: "IT",
  status: "active",
  emailVerified: true,
};

const anotherEmployeeId = "507f1f77bcf86cd799439013";

function token(user = employee) {
  return jwt.sign(
    { sub: user._id },
    SECRET,
    { expiresIn: "10m" }
  );
}

function authenticate(user = employee) {
  vi.spyOn(User, "findById").mockReturnValue({
    select: vi.fn().mockResolvedValue(user),
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Northstar Incident API", () => {
  it("should create an incident successfully", async () => {
    authenticate();

    const createdIncident = {
      _id: "507f1f77bcf86cd799439014",
      title: "VPN unavailable",
      description: "Employee cannot connect to VPN.",
      priority: "High",
      requester: employee._id,
    };

    vi.spyOn(Incident, "create").mockResolvedValue(createdIncident);
    vi.spyOn(Audit, "create").mockResolvedValue({});
    vi.spyOn(Notification, "create").mockResolvedValue({});

    const response = await addCsrf(
      request(app).post("/api/incidents")
    ).send({
      title: "VPN unavailable",
      description: "Employee cannot connect to VPN.",
      priority: "High",
      category: "Network",
    });

    expect(response.status).toBe(201);
    expect(response.body.incident.title).toBe("VPN unavailable");
    expect(Incident.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "VPN unavailable",
        requester: employee._id,
      })
    );
    expect(Audit.create).toHaveBeenCalled();
    expect(Notification.create).toHaveBeenCalled();
  });

  it("should reject incident creation when title is missing", async () => {
    authenticate();

    const response = await addCsrf(
      request(app).post("/api/incidents")
    ).send({
      title: "",
      description: "VPN is unavailable.",
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(
      "Title and description required"
    );
  });

  it("should return only the employee's own incidents", async () => {
    authenticate();

    const incidents = [
      {
        title: "My VPN issue",
        requester: employee._id,
      },
    ];

    const populateSecond = vi.fn().mockResolvedValue(incidents);
    const populateFirst = vi.fn().mockReturnValue({
      populate: populateSecond,
    });

    const sort = vi.fn().mockReturnValue({
      populate: populateFirst,
    });

    vi.spyOn(Incident, "find").mockReturnValue({ sort });

    const response = await request(app)
      .get("/api/incidents")
      .set("Cookie", `ns_access=${token()}`);

    expect(response.status).toBe(200);
    expect(Incident.find).toHaveBeenCalledWith({
      requester: employee._id,
    });
    expect(response.body.incidents).toHaveLength(1);
  });

  it("should prevent employees from viewing another employee's incident", async () => {
    authenticate();

    const privateIncident = {
      _id: "507f1f77bcf86cd799439015",
      title: "Private employee incident",
      requester: {
        _id: anotherEmployeeId,
      },
    };

    const secondPopulate = vi.fn().mockResolvedValue(privateIncident);
    const firstPopulate = vi.fn().mockReturnValue({
      populate: secondPopulate,
    });

    vi.spyOn(Incident, "findById").mockReturnValue({
      populate: firstPopulate,
    });

    const response = await request(app)
      .get("/api/incidents/507f1f77bcf86cd799439015")
      .set("Cookie", `ns_access=${token()}`);

    expect(response.status).toBe(403);
    expect(response.body.error).toBe("Forbidden");
  });

  it("should prevent employees from updating incidents", async () => {
    authenticate();

    const response = await addCsrf(
      request(app).patch("/api/incidents/507f1f77bcf86cd799439015")
    ).send({
      status: "Resolved",
    });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe("Insufficient permissions");
  });
});
