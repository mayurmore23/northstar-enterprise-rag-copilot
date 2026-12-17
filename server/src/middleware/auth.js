import jwt from "jsonwebtoken";
import { issueCsrfToken } from "../middleware/csrf.js";
import { User } from "../models/index.js";
export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.ns_access;
    if (!token)
      return res.status(401).json({ error: "Authentication required" });
    const p = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const user = await User.findById(p.sub).select(
      "_id name email role department status emailVerified",
    );
    if (!user || user.status !== "active" || !user.emailVerified)
      return res.status(401).json({ error: "Session invalid" });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: "Session expired" });
  }
}
export const allowRoles =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user?.role)
      ? next()
      : res.status(403).json({ error: "Insufficient permissions" });
