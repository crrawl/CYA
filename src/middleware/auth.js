const { AUTH_COOKIE_NAME } = require("../config");
const { verifyToken } = require("../lib/auth");
const users = require("../repositories/users");

async function attachUser(req, _res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    req.user = null;
    next();
    return;
  }

  try {
    const payload = verifyToken(token);
    const user = await users.findById(payload.uid);
    req.user = user ? users.mapSessionUser(user) : null;
  } catch (_error) {
    req.user = null;
  }

  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    res.status(401).json({ error: "Login required." });
    return;
  }

  next();
}

module.exports = {
  attachUser,
  requireAuth
};
