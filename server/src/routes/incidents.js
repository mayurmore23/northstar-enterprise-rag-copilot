import { Router } from "express";
import {
  Incident,
  Comment,
  Audit,
  Notification,
  User,
} from "../models/index.js";
import { allowRoles } from "../middleware/auth.js";
const r = Router();
r.get("/", async (q, s) => {
  const filter = ["analyst", "admin"].includes(q.user.role)
    ? {}
    : { requester: q.user._id };
  const incidents = await Incident.find(filter)
    .sort({ createdAt: -1 })
    .populate("requester", "name email")
    .populate("assignedTo", "name");
  s.json({ incidents });
});
r.post("/", async (q, s) => {
  try {
    const { title, description, category, priority } = q.body;
    if (!title?.trim() || !description?.trim())
      return s.status(400).json({ error: "Title and description required" });
    const incident = await Incident.create({
      title,
      description,
      category,
      priority,
      requester: q.user._id,
    });
    await Audit.create({
      actor: q.user._id,
      action: "incident.created",
      entityType: "incident",
      entityId: incident._id,
    });
    await Notification.create({
      user: q.user._id,
      title: "Incident created",
      message: `${incident.title} was submitted.`,
      link: `/incidents/${incident._id}`,
    });
    s.status(201).json({ incident });
  } catch {
    s.status(500).json({ error: "Create failed" });
  }
});
r.get("/:id", async (q, s) => {
  const i = await Incident.findById(q.params.id)
    .populate("requester", "name")
    .populate("assignedTo", "name");
  if (!i) return s.status(404).json({ error: "Not found" });
  if (
    !["analyst", "admin"].includes(q.user.role) &&
    String(i.requester._id) !== String(q.user._id)
  )
    return s.status(403).json({ error: "Forbidden" });
  const comments = await Comment.find({
    incident: i._id,
    internal: { $ne: true },
  })
    .populate("author", "name")
    .sort({ createdAt: 1 });
  const audit = await Audit.find({ entityId: i._id }).sort({ createdAt: -1 });
  s.json({ incident: i, comments, audit });
});
r.post("/:id/comments", async (q, s) => {
  const i = await Incident.findById(q.params.id);
  if (!i) return s.status(404).json({ error: "Not found" });
  if (
    !["analyst", "admin"].includes(q.user.role) &&
    String(i.requester) !== String(q.user._id)
  )
    return s.status(403).json({ error: "Forbidden" });
  const body = String(q.body.body || "").trim();
  if (!body || body.length > 4000)
    return s.status(400).json({ error: "Comment required (max 4000 chars)" });
  const c = await Comment.create({
    incident: i._id,
    author: q.user._id,
    body,
    internal:
      ["analyst", "admin"].includes(q.user.role) && q.body.internal === true,
  });
  await Audit.create({
    actor: q.user._id,
    action: "incident.comment_added",
    entityType: "incident",
    entityId: i._id,
  });
  s.status(201).json({ comment: c });
});
r.patch("/:id", allowRoles("analyst", "admin"), async (q, s) => {
  const i = await Incident.findById(q.params.id);
  if (!i) return s.status(404).json({ error: "Not found" });
  const before = {
    status: i.status,
    priority: i.priority,
    assignedTo: i.assignedTo,
  };
  for (const k of ["status", "priority", "assignedTo", "resolutionNotes"])
    if (q.body[k] !== undefined) i[k] = q.body[k];
  if (
    !["Open", "In Progress", "Resolved", "Closed"].includes(i.status) ||
    !["Low", "Medium", "High", "Critical"].includes(i.priority)
  )
    return s.status(400).json({ error: "Invalid status or priority" });
  if (["Resolved", "Closed"].includes(i.status)) i.resolvedAt = new Date();
  await i.save();
  await Audit.create({
    actor: q.user._id,
    action: "incident.updated",
    entityType: "incident",
    entityId: i._id,
    details: { before, after: q.body },
  });
  if (i.requester)
    await Notification.create({
      user: i.requester,
      title: "Incident updated",
      message: `${i.title}: status is ${i.status}.`,
      link: `/incidents/${i._id}`,
    });
  s.json({ incident: i });
});
export default r;
