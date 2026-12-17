import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import { KnowledgeDoc, Audit } from "../models/index.js";
import { allowRoles } from "../middleware/auth.js";
const r = Router(),
  dir = path.resolve(process.env.UPLOAD_DIR || "uploads");
await fs.mkdir(dir, { recursive: true });
const storage = multer.diskStorage({
  destination: (_q, _f, cb) => cb(null, dir),
  filename: (_q, f, cb) =>
    cb(null, crypto.randomUUID() + path.extname(f.originalname).toLowerCase()),
});
const upload = multer({
  storage,
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (_q, f, cb) =>
    cb(
      null,
      [".pdf", ".docx", ".txt", ".md"].includes(
        path.extname(f.originalname).toLowerCase(),
      ),
    ),
});
r.get("/", async (q, s) => {
  const filter = q.user.role === "employee" ? { status: "approved" } : {};
  s.json({
    documents: await KnowledgeDoc.find(filter)
      .sort({ createdAt: -1 })
      .select("-storedPath"),
  });
});
r.post(
  "/upload",
  allowRoles("analyst", "admin"),
  upload.single("file"),
  async (q, s) => {
    try {
      if (!q.file)
        return s
          .status(400)
          .json({ error: "Choose a PDF, DOCX, TXT or Markdown file" });
      const hash = crypto
        .createHash("sha256")
        .update(await fs.readFile(q.file.path))
        .digest("hex");
      const doc = await KnowledgeDoc.create({
        title: path.parse(q.file.originalname).name,
        filename: q.file.originalname,
        mimeType: q.file.mimetype,
        storedPath: q.file.path,
        uploadedBy: q.user._id,
        contentHash: hash,
      });
      await Audit.create({
        actor: q.user._id,
        action: "knowledge.uploaded",
        entityType: "knowledge",
        entityId: doc._id,
      });
      s.status(201).json({
        document: { ...doc.toObject(), storedPath: undefined },
      });
    } catch {
      s.status(500).json({ error: "Upload failed" });
    }
  },
);
r.post("/:id/approve", allowRoles("admin"), async (q, s) => {
  try {
    const d = await KnowledgeDoc.findById(q.params.id);
    if (!d) return s.status(404).json({ error: "Document not found" });
    const prev = await KnowledgeDoc.findOne({
      title: d.title,
      status: "approved",
    }).sort({ version: -1 });
    d.version = prev ? prev.version + 1 : 1;
    d.previousVersion = prev ? prev._id : null;
    d.status = "approved";
    d.approvedBy = q.user._id;
    d.approvedAt = new Date();
    await d.save();
    const form = new FormData();
    form.append("document_id", String(d._id));
    form.append("title", d.title);
    form.append("filename", d.filename);
    form.append(
      "file",
      new Blob([await fs.readFile(d.storedPath)]),
      d.filename,
    );
    const resp = await fetch(`${process.env.AI_SERVICE_URL}/ingest`, {
      method: "POST",
      headers: { "x-internal-api-key": process.env.INTERNAL_API_KEY },
      body: form,
    });
    if (!resp.ok) {
      d.status = "pending";
      await d.save();
      return s
        .status(502)
        .json({
          error:
            "AI indexing failed; approval was rolled back. Check AI service.",
        });
    }
    await Audit.create({
      actor: q.user._id,
      action: "knowledge.approved_and_indexed",
      entityType: "knowledge",
      entityId: d._id,
    });
    s.json({
      document: { ...d.toObject(), storedPath: undefined },
      indexed: true,
    });
  } catch (e) {
    console.error(e);
    s.status(500).json({ error: "Could not approve/index document" });
  }
});
export default r;
