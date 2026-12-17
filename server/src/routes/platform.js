import { Router } from "express";
import {
  Conversation,
  Notification,
  Incident,
  Audit,
  User,
  SlaPolicy,
} from "../models/index.js";
import { allowRoles } from "../middleware/auth.js";
export const conversations = Router();
conversations.get("/", async (q, s) =>
  s.json({
    conversations: await Conversation.find({ user: q.user._id })
      .select("title updatedAt")
      .sort({ updatedAt: -1 })
      .limit(100),
  }),
);
conversations.get("/:id", async (q, s) => {
  const c = await Conversation.findOne({ _id: q.params.id, user: q.user._id });
  if (!c) return s.status(404).json({ error: "Conversation not found" });
  s.json({ conversation: c });
});
export const copilot = Router();
copilot.post("/ask", async (q, s) => {
  try {
    const question = String(q.body.question || "").trim();
    if (question.length < 3 || question.length > 4000)
      return s
        .status(400)
        .json({ error: "Question must be 3–4000 characters" });
    let c = q.body.conversationId
      ? await Conversation.findOne({
          _id: q.body.conversationId,
          user: q.user._id,
        })
      : null;
    if (!c)
      c = await Conversation.create({
        user: q.user._id,
        title: question.slice(0, 70),
        messages: [],
      });
    c.messages.push({ role: "user", content: question });
    await c.save();
    const response = await fetch(`${process.env.AI_SERVICE_URL}/ask`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-internal-api-key": process.env.INTERNAL_API_KEY,
      },
      body: JSON.stringify({
        question,
        user_id: String(q.user._id),
        conversation_id: String(c._id),
      }),
    });
    const data = await response.json();
    if (!response.ok)
      return s.status(502).json({ error: data.detail || "AI service failed" });
    c.messages.push({
      role: "assistant",
      content: data.answer,
      sources: data.sources || [],
    });
    await c.save();
    s.json({
      conversationId: c._id,
      answer: data.answer,
      sources: data.sources || [],
      route: data.route,
    });
  } catch (e) {
    console.error(e);
    s.status(503).json({ error: "AI service unavailable" });
  }
});
export const notifications = Router();
notifications.get("/", async (q, s) =>
  s.json({
    notifications: await (
      await import("../models/index.js")
    ).Notification.find({ user: q.user._id })
      .sort({ createdAt: -1 })
      .limit(100),
  }),
);
notifications.patch("/:id/read", async (q, s) => {
  const N = (await import("../models/index.js")).Notification;
  await N.updateOne(
    { _id: q.params.id, user: q.user._id },
    { $set: { readAt: new Date() } },
  );
  s.json({ ok: true });
});
export const analytics = Router();
analytics.get("/overview", allowRoles("analyst", "admin"), async (q, s) => {
  const match = q.user.role === "admin" ? {} : {};
  const [total, open, resolved, byStatus] = await Promise.all([
    Incident.countDocuments(match),
    Incident.countDocuments({
      ...match,
      status: { $in: ["Open", "In Progress"] },
    }),
    Incident.countDocuments({
      ...match,
      status: { $in: ["Resolved", "Closed"] },
    }),
    Incident.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);
  s.json({ total, open, resolved, byStatus });
});
export const admin = Router();
admin.get("/users", allowRoles("admin"), async (q, s) =>
  s.json({
    users: await User.find()
      .select("name email role department status emailVerified createdAt")
      .sort({ createdAt: -1 })
      .limit(500),
  }),
);
admin.get("/audit", allowRoles("admin"), async (q, s) =>
  s.json({
    events: await Audit.find()
      .populate("actor", "name")
      .sort({ createdAt: -1 })
      .limit(300),
  }),
);
admin.get("/sla", allowRoles("admin"), async (q, s) =>
  s.json({ policies: await SlaPolicy.find() }),
);
admin.put("/sla", allowRoles("admin"), async (q, s) => {
  const { priority, responseMinutes, resolutionMinutes } = q.body;
  if (
    !["Low", "Medium", "High", "Critical"].includes(priority) ||
    !Number.isFinite(responseMinutes) ||
    !Number.isFinite(resolutionMinutes)
  )
    return s.status(400).json({ error: "Invalid SLA policy" });
  const p = await SlaPolicy.findOneAndUpdate(
    { priority },
    { responseMinutes, resolutionMinutes, active: true },
    { upsert: true, new: true },
  );
  s.json({ policy: p });
});
