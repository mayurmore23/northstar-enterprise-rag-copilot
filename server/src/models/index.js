import mongoose from "mongoose";
const opts = { timestamps: true };
export const User = mongoose.model(
  "User",
  new mongoose.Schema(
    {
      name: { type: String, required: true, trim: true },
      email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        index: true,
      },
      passwordHash: { type: String, required: true, select: false },
      department: { type: String, default: "General" },
      role: {
        type: String,
        enum: ["employee", "analyst", "admin"],
        default: "employee",
      },
      emailVerified: { type: Boolean, default: false },
      status: { type: String, enum: ["active", "disabled"], default: "active" },
      lastLoginAt: Date,
    },
    opts,
  ),
);
export const Otp = mongoose.model(
  "OtpChallenge",
  new mongoose.Schema(
    {
      email: String,
      purpose: String,
      otpHash: String,
      attempts: { type: Number, default: 0 },
      expiresAt: Date,
      consumedAt: Date,
      lastSentAt: Date,
    },
    opts,
  ),
);
export const Session = mongoose.model(
  "Session",
  new mongoose.Schema(
    {
      user: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
      refreshTokenHash: String,
      expiresAt: Date,
      revokedAt: Date,
      userAgent: String,
      ip: String,
    },
    opts,
  ),
);
export const Incident = mongoose.model(
  "Incident",
  new mongoose.Schema(
    {
      title: { type: String, required: true, maxlength: 160 },
      description: { type: String, required: true, maxlength: 5000 },
      category: { type: String, default: "General" },
      priority: {
        type: String,
        enum: ["Low", "Medium", "High", "Critical"],
        default: "Medium",
      },
      status: {
        type: String,
        enum: ["Open", "In Progress", "Resolved", "Closed"],
        default: "Open",
      },
      requester: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        index: true,
      },
      assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
      resolutionNotes: String,
      dueAt: Date,
      slaBreachedAt: Date,
      resolvedAt: Date,
    },
    opts,
  ),
);
export const Comment = mongoose.model(
  "IncidentComment",
  new mongoose.Schema(
    {
      incident: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Incident",
        index: true,
      },
      author: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      body: { type: String, required: true, maxlength: 4000 },
      internal: { type: Boolean, default: false },
    },
    opts,
  ),
);
export const Audit = mongoose.model(
  "AuditEvent",
  new mongoose.Schema(
    {
      actor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      action: String,
      entityType: String,
      entityId: mongoose.Schema.Types.ObjectId,
      details: mongoose.Schema.Types.Mixed,
    },
    opts,
  ),
);
export const KnowledgeDoc = mongoose.model(
  "KnowledgeDocument",
  new mongoose.Schema(
    {
      title: String,
      filename: String,
      mimeType: String,
      storedPath: String,
      uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      status: {
        type: String,
        enum: ["pending", "approved", "rejected", "archived"],
        default: "pending",
      },
      version: { type: Number, default: 1 },
      previousVersion: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "KnowledgeDocument",
      },
      contentHash: String,
      aiDocumentId: String,
      approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      approvedAt: Date,
    },
    opts,
  ),
);
export const Conversation = mongoose.model(
  "Conversation",
  new mongoose.Schema(
    {
      user: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
      title: String,
      messages: [
        {
          role: String,
          content: String,
          sources: [mongoose.Schema.Types.Mixed],
          createdAt: { type: Date, default: Date.now },
        },
      ],
    },
    opts,
  ),
);
export const Notification = mongoose.model(
  "Notification",
  new mongoose.Schema(
    {
      user: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
      title: String,
      message: String,
      type: { type: String, default: "info" },
      readAt: Date,
      link: String,
    },
    opts,
  ),
);
export const SlaPolicy = mongoose.model(
  "SlaPolicy",
  new mongoose.Schema(
    {
      priority: { type: String, unique: true },
      responseMinutes: Number,
      resolutionMinutes: Number,
      active: { type: Boolean, default: true },
    },
    opts,
  ),
);
