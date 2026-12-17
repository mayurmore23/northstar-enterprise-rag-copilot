
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";

import { requireAuth } from "./middleware/auth.js";
import auth from "./routes/auth.js";
import incidents from "./routes/incidents.js";
import knowledge from "./routes/knowledge.js";
import { csrfProtection } from "./middleware/csrf.js";

import {
  conversations,
  copilot,
  notifications,
  analytics,
  admin,
} from "./routes/platform.js";

const app = express();

app.set("trust proxy", 1);

app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    credentials: true,
  }),
);

app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.use(csrfProtection);
app.use(
  "/api",
  rateLimit({
    windowMs: 900000,
    limit: 400,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "northstar-api",
  });
});

app.use("/api/auth", auth);
app.use("/api/incidents", requireAuth, incidents);
app.use("/api/knowledge", requireAuth, knowledge);
app.use("/api/conversations", requireAuth, conversations);
app.use("/api/copilot", requireAuth, copilot);
app.use("/api/notifications", requireAuth, notifications);
app.use("/api/analytics", requireAuth, analytics);
app.use("/api/admin", requireAuth, admin);

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({
    error: "Unexpected server error",
  });
});

export default app;
