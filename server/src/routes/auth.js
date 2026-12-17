import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { User, Otp, Session } from "../models/index.js";
import { sendOtp } from "../services/mailer.js";
import { issueCsrfToken } from "../middleware/csrf.js";
const r = Router();

// Get CSRF token before authentication
r.get("/csrf", (req, res) => {
  const csrfToken = issueCsrfToken(req, res);

  res.json({
    message: "CSRF token issued",
    csrfToken,
  });
});

const lim = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many requests. Please wait 15 minutes and try again.",
  },
});

const resendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many OTP resend attempts. Please try again later.",
  },
});
const norm = (x) =>
    String(x || "")
      .trim()
      .toLowerCase(),
  h = (x) =>
    crypto.createHmac("sha256", process.env.OTP_PEPPER).update(x).digest("hex"),
  ht = (x) => crypto.createHash("sha256").update(x).digest("hex"),
  code = () => String(crypto.randomInt(0, 1e6)).padStart(6, "0");
async function issue(email, purpose) {
  const now = new Date(),
    prev = await Otp.findOne({ email, purpose, consumedAt: null }).sort({
      createdAt: -1,
    });
  if (
    prev &&
    now - prev.lastSentAt < Number(process.env.OTP_RESEND_SECONDS || 60) * 1000
  )
    throw Error("Please wait before requesting another code");
  const c = code();
  await Otp.updateMany(
    { email, purpose, consumedAt: null },
    { $set: { consumedAt: now } },
  );
  await Otp.create({
    email,
    purpose,
    otpHash: h(c),
    expiresAt: new Date(
      Date.now() + Number(process.env.OTP_TTL_MINUTES || 10) * 60000,
    ),
    lastSentAt: now,
  });
  try {
    await sendOtp(email, c, purpose);
  } catch (e) {
    await Otp.updateMany(
      { email, purpose, consumedAt: null },
      { $set: { consumedAt: new Date() } },
    );
    throw e;
  }
}
async function verify(email, purpose, c) {
  const o = await Otp.findOne({ email, purpose, consumedAt: null }).sort({
    createdAt: -1,
  });
  if (!o || o.expiresAt < new Date() || o.attempts >= 5)
    throw Error("Code expired or invalid; request a new one");
  const a = Buffer.from(o.otpHash),
    b = Buffer.from(h(c));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    o.attempts++;
    await o.save();
    throw Error("Incorrect code");
  }
  o.consumedAt = new Date();
  await o.save();
}
const pub = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  department: u.department,
  emailVerified: u.emailVerified,
});
function cookies(res, u, refresh) {
  const access = jwt.sign(
    { sub: String(u._id) },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: `${process.env.ACCESS_TOKEN_MINUTES || 15}m` },
  );
  const days = Number(process.env.REFRESH_TOKEN_DAYS || 7);
  res.cookie("ns_access", access, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: Number(process.env.ACCESS_TOKEN_MINUTES || 15) * 60000,
    path: "/",
  });
  res.cookie("ns_refresh", refresh, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: days * 86400000,
    path: "/api/auth",
  });
}
r.post("/register", lim, async (q, s) => {
  try {
    const { name, email, password, department } = q.body,
      e = norm(email);
    if (!name?.trim() || !e.includes("@") || String(password || "").length < 10)
      return s
        .status(400)
        .json({
          error:
            "Name, valid email and password of at least 10 characters required",
        });
    if (await User.exists({ email: e }))
      return s.status(409).json({ error: "Email already registered" });
    await User.create({
      name: name.trim(),
      email: e,
      passwordHash: await bcrypt.hash(password, 12),
      department,
    });
    await issue(e, "verify_email");
    s.status(201).json({ message: "Verification code sent" });
  } catch (x) {
    s.status(400).json({ error: x.message });
  }
});
r.post("/verify-email", lim, async (q, s) => {
  try {
    const e = norm(q.body.email);
    await verify(e, "verify_email", String(q.body.otp || ""));
    await User.updateOne({ email: e }, { $set: { emailVerified: true } });
    s.json({ message: "Email verified" });
  } catch (x) {
    s.status(400).json({ error: x.message });
  }
});
r.post("/login", lim, async (q, s) => {
  try {
    const e = norm(q.body.email),
      u = await User.findOne({ email: e }).select("+passwordHash");
    if (
      !u ||
      u.status !== "active" ||
      !(await bcrypt.compare(String(q.body.password || ""), u.passwordHash))
    )
      return s.status(401).json({ error: "Invalid email or password" });
    if (!u.emailVerified)
      return s.status(403).json({ error: "Verify email first" });
    await issue(e, "login");
    s.json({ message: "Login code sent" });
  } catch (x) {
    s.status(400).json({ error: x.message });
  }
});
r.post("/verify-login", lim, async (q, s) => {
  try {
    const e = norm(q.body.email);
    await verify(e, "login", String(q.body.otp || ""));
    const u = await User.findOne({ email: e });
    if (!u || u.status !== "active")
      return s.status(401).json({ error: "Account unavailable" });
    const token = crypto.randomBytes(48).toString("base64url"),
      days = Number(process.env.REFRESH_TOKEN_DAYS || 7);
    await Session.create({
      user: u._id,
      refreshTokenHash: ht(token),
      expiresAt: new Date(Date.now() + days * 86400000),
      userAgent: q.get("user-agent"),
      ip: q.ip,
    });
    cookies(s, u, token);
    issueCsrfToken(q, s);
    u.lastLoginAt = new Date();
    await u.save();
    s.json({ user: pub(u) });
  } catch (x) {
    s.status(400).json({ error: x.message });
  }
});
r.post("/resend-otp", resendLimiter, async (q, s) => {
  try {
    const email = norm(q.body.email);
    const purpose = String(q.body.purpose || "");

    const allowedPurposes = ["verify_email", "login", "password_reset"];

    if (!email.includes("@") || !allowedPurposes.includes(purpose)) {
      return s.status(400).json({
        error: "Invalid email or OTP purpose",
      });
    }

    await issue(email, purpose);

    return s.json({ message: "Code sent" });
  } catch (error) {
    const isCooldown = error.message.includes("Please wait");

    return s.status(isCooldown ? 429 : 400).json({
      error: error.message,
    });
  }
});
r.post("/forgot-password", lim, async (q, s) => {
  try {
    const e = norm(q.body.email);
    if (await User.exists({ email: e, emailVerified: true, status: "active" }))
      await issue(e, "password_reset");
    s.json({ message: "If account exists, recovery code sent" });
  } catch (x) {
    s.status(400).json({ error: x.message });
  }
});
r.post("/verify-reset-otp", lim, async (q, s) => {
  try {
    const e = norm(q.body.email);
    await verify(e, "password_reset", String(q.body.otp || ""));
    const token = crypto.randomBytes(32).toString("hex");
    await Otp.create({
      email: e,
      purpose: "reset_token",
      otpHash: ht(token),
      expiresAt: new Date(Date.now() + 600000),
    });
    s.json({ resetToken: token });
  } catch (x) {
    s.status(400).json({ error: x.message });
  }
});
r.post("/reset-password", lim, async (q, s) => {
  try {
    const e = norm(q.body.email),
      token = String(q.body.resetToken || ""),
      o = await Otp.findOne({
        email: e,
        purpose: "reset_token",
        consumedAt: null,
      }).sort({ createdAt: -1 });
    if (!o || o.expiresAt < new Date() || o.otpHash !== ht(token))
      return s.status(400).json({ error: "Reset session expired" });
    if (String(q.body.password || "").length < 10)
      return s
        .status(400)
        .json({ error: "Password must be at least 10 characters" });
    const u = await User.findOne({ email: e });
    if (!u) return s.status(404).json({ error: "Account not found" });
    u.passwordHash = await bcrypt.hash(q.body.password, 12);
    await u.save();
    o.consumedAt = new Date();
    await o.save();
    await Session.updateMany(
      { user: u._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    s.json({ message: "Password updated" });
  } catch (x) {
    s.status(400).json({ error: x.message });
  }
});
r.post("/refresh", async (q, s) => {
  try {
    const old = q.cookies.ns_refresh;
    if (!old) return s.status(401).json({ error: "No refresh cookie" });
    const sess = await Session.findOne({
      refreshTokenHash: ht(old),
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }).populate("user");
    if (!sess || sess.user.status !== "active")
      return s.status(401).json({ error: "Session invalid" });
    const next = crypto.randomBytes(48).toString("base64url");
    sess.refreshTokenHash = ht(next);
    await sess.save();
    cookies(s, sess.user, next);
    issueCsrfToken(q, s);
    s.json({ message: "Refreshed" });
  } catch {
    s.status(401).json({ error: "Refresh failed" });
  }
});
r.post("/logout", async (q, s) => {
  const t = q.cookies.ns_refresh;
  if (t)
    await Session.updateOne(
      { refreshTokenHash: ht(t), revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  s.clearCookie("ns_access", { path: "/" });
  s.clearCookie("ns_refresh", { path: "/api/auth" });
  s.json({ message: "Logged out" });
});
r.get("/me", async (q, s) => {
  try {
    const p = jwt.verify(q.cookies.ns_access, process.env.JWT_ACCESS_SECRET),
      u = await User.findById(p.sub);
    if (!u || u.status !== "active")
      return s.status(401).json({ error: "Invalid session" });
    s.json({ user: pub(u) });
  } catch {
    s.status(401).json({ error: "Not signed in" });
  }
});
export default r;
