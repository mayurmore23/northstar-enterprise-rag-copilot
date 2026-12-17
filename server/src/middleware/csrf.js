
import crypto from "crypto";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function issueCsrfToken(req, res) {
  const token = crypto.randomBytes(32).toString("hex");

  res.cookie("ns_csrf", token, {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return token;
}

export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const origin = req.get("origin");
  const allowedOrigin =
    process.env.CLIENT_ORIGIN || "http://localhost:5173";

  if (origin !== allowedOrigin) {
    return res.status(403).json({ error: "Invalid request origin" });
  }

  const cookieToken = req.cookies?.ns_csrf;
  const headerToken = req.get("x-csrf-token");

  if (
    !cookieToken ||
    !headerToken ||
    cookieToken.length !== 64 ||
    headerToken.length !== 64 ||
    !crypto.timingSafeEqual(
      Buffer.from(cookieToken),
      Buffer.from(headerToken)
    )
  ) {
    return res.status(403).json({ error: "CSRF validation failed" });
  }

  next();
}
