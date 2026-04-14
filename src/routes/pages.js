const path = require("path");
const fs = require("fs");
const express = require("express");
const { ENABLE_VULN_HTTPS_DOWNGRADE, ENABLE_VULN_IDOR, PUBLIC_DIR } = require("../config");
const { createToken, hashPassword, verifyPassword } = require("../lib/auth");
const { setAuthCookie } = require("../lib/http");
const users = require("../repositories/users");
const { normalizeUsername } = require("../lib/validators");

const router = express.Router();

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderOldLoginPage({
  username = "",
  password = "",
  status = "idle",
  message = "",
  query = "",
  formAction = "/old/login",
  transportMessage = ""
}) {
  const statusClass =
    status === "success" ? "success" : status === "error" ? "is-error" : "";
  const template = fs.readFileSync(path.join(PUBLIC_DIR, "old-login.html"), "utf8");

  return template
    .replace("{{USERNAME}}", escapeHtml(username))
    .replace("{{PASSWORD}}", escapeHtml(password))
    .replace("{{STATUS_CLASS}}", statusClass)
    .replace(
      "{{MESSAGE}}",
      escapeHtml(message || "Submit the form to send credentials as query parameters.")
    )
    .replace("{{QUERY}}", escapeHtml(query || "/old/login"))
    .replace("{{FORM_ACTION}}", escapeHtml(formAction))
    .replace(
      "{{TRANSPORT_MESSAGE}}",
      escapeHtml(
        transportMessage ||
          "Legacy transport uses GET query parameters and may submit over an insecure channel."
      )
    );
}

router.get("/", (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

router.get("/blog", (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "blog.html"));
});

router.get("/shop", (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "shop.html"));
});

router.get("/shop/products/:id", (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "product.html"));
});

router.get("/shop/cart", (req, res) => {
  if (!req.user) {
    res.redirect("/login");
    return;
  }

  res.sendFile(path.join(PUBLIC_DIR, "cart.html"));
});

router.get("/shop/wishlist", (req, res) => {
  if (!req.user) {
    res.redirect("/login");
    return;
  }

  res.sendFile(path.join(PUBLIC_DIR, "wishlist.html"));
});

router.get("/shop/payment-methods", (req, res) => {
  if (!req.user) {
    res.redirect("/login");
    return;
  }

  res.sendFile(path.join(PUBLIC_DIR, "payment-methods.html"));
});

router.get("/shop/checkout", (req, res) => {
  if (!req.user) {
    res.redirect("/login");
    return;
  }

  res.sendFile(path.join(PUBLIC_DIR, "checkout.html"));
});

router.get("/shop/checkout/success", (req, res) => {
  if (!req.user) {
    res.redirect("/login");
    return;
  }

  res.sendFile(path.join(PUBLIC_DIR, "checkout-success.html"));
});

router.get("/old/login", async (req, res) => {
  const rawUsername = String(req.query.username || "").trim();
  const rawPassword = String(req.query.password || "").trim();
  const query = req.originalUrl || "/old/login";
  const forwardedProto = String(req.headers["x-forwarded-proto"] || req.protocol || "http")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const host = String(req.headers.host || "cya.local").trim();
  const legacyHttpAction =
    ENABLE_VULN_HTTPS_DOWNGRADE && forwardedProto === "https"
      ? `http://${host}/old/login`
      : "/old/login";
  const transportMessage =
    ENABLE_VULN_HTTPS_DOWNGRADE && forwardedProto === "https"
      ? "Legacy mode is forcing a downgrade to plain HTTP before credentials are sent in the URL."
      : "Legacy transport uses GET query parameters and may submit over an insecure channel.";

  if (!("username" in req.query) && !("password" in req.query)) {
    res.type("html").send(
      renderOldLoginPage({
        query,
        formAction: legacyHttpAction,
        transportMessage
      })
    );
    return;
  }

  const username = normalizeUsername(rawUsername);

  if (!username || !rawPassword) {
    res.status(400).type("html").send(
      renderOldLoginPage({
        username: rawUsername,
        password: rawPassword,
        query,
        formAction: legacyHttpAction,
        transportMessage,
        status: "error",
        message: "Username and password are required in the URL query string."
      })
    );
    return;
  }

  try {
    const user = await users.findByUsername(username);
    if (!user || !verifyPassword(rawPassword, user.passwordHash)) {
      res.status(401).type("html").send(
        renderOldLoginPage({
          username: rawUsername,
          password: rawPassword,
          query,
          status: "error",
          message: "Authentication failed."
        })
      );
      return;
    }

    if (!user.passwordHash.includes(":")) {
      await users.updatePassword(user.id, hashPassword(rawPassword));
    }

    const sessionUser = users.mapSessionUser(await users.findById(user.id));
    const token = createToken(sessionUser);
    setAuthCookie(
      res,
      token,
      ENABLE_VULN_HTTPS_DOWNGRADE && forwardedProto === "http"
        ? { secure: false }
        : undefined
    );

    res.type("html").send(
      renderOldLoginPage({
        username: rawUsername,
        password: rawPassword,
        query,
        formAction: legacyHttpAction,
        transportMessage,
        status: "success",
        message: `Authentication successful for ${sessionUser.username}. JWT cookie issued.`
      })
    );
  } catch (_error) {
    res.status(500).type("html").send(
      renderOldLoginPage({
        username: rawUsername,
        password: rawPassword,
        query,
        formAction: legacyHttpAction,
        transportMessage,
        status: "error",
        message: "Legacy GET login failed."
      })
    );
  }
});

router.get("/old/ticket/page", (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "old-ticket.html"));
});

router.get("/ticket/new", (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "ticket.html"));
});

router.get("/ticket/:id", (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "ticket.html"));
});

router.get("/login", (req, res) => {
  if (req.user) {
    res.redirect("/blog");
    return;
  }

  res.sendFile(path.join(PUBLIC_DIR, "login.html"));
});

router.get("/register", (req, res) => {
  if (req.user) {
    res.redirect("/blog");
    return;
  }

  res.sendFile(path.join(PUBLIC_DIR, "register.html"));
});

router.get("/dashboard", (req, res) => {
  if (!req.user) {
    res.redirect("/login");
    return;
  }

  res.sendFile(path.join(PUBLIC_DIR, "dashboard.html"));
});

router.get("/admin", (req, res) => {
  if (!req.user) {
    res.redirect("/login");
    return;
  }

  if (req.user.role !== "admin") {
    res.redirect("/blog");
    return;
  }

  res.sendFile(path.join(PUBLIC_DIR, "admin.html"));
});

router.get("/profile", (req, res) => {
  if (!req.user) {
    res.redirect("/login");
    return;
  }

  res.redirect("/users/me");
});

router.get("/users/:identifier", (req, res) => {
  if (!req.user) {
    res.redirect("/login");
    return;
  }

  const identifier = String(req.params.identifier || "").trim().toLowerCase();
  const isOwnProfile = identifier === "me";
  const isNumericLookup = /^[1-9][0-9]*$/.test(identifier);

  if (!isOwnProfile && (!ENABLE_VULN_IDOR || !isNumericLookup)) {
    res.status(404).send("Not found.");
    return;
  }

  res.sendFile(path.join(PUBLIC_DIR, "profile.html"));
});

router.use((_req, res) => {
  res.status(404).sendFile(path.join(PUBLIC_DIR, "404.html"));
});

module.exports = router;
