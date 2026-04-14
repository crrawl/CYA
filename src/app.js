const express = require("express");
const { PUBLIC_DIR } = require("./config");
const { attachUser } = require("./middleware/auth");
const adminRoutes = require("./routes/admin");
const authRoutes = require("./routes/auth");
const commentRoutes = require("./routes/comments");
const legacyRoutes = require("./routes/legacy");
const pageRoutes = require("./routes/pages");
const postRoutes = require("./routes/posts");
const siteRoutes = require("./routes/site");
const shopRoutes = require("./routes/shop");
const ticketRoutes = require("./routes/tickets");
const toolsRoutes = require("./routes/tools");
const userRoutes = require("./routes/users");

function parseCookies(req, _res, next) {
  const header = req.headers.cookie || "";
  req.cookies = header.split(";").reduce((accumulator, cookie) => {
    const [rawKey, ...rawValue] = cookie.trim().split("=");
    if (!rawKey) {
      return accumulator;
    }

    accumulator[rawKey] = decodeURIComponent(rawValue.join("="));
    return accumulator;
  }, {});
  next();
}

function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: false }));
  app.use(parseCookies);
  app.use(attachUser);
  app.use(
    express.static(PUBLIC_DIR, {
      index: false
    })
  );

  app.use("/api", authRoutes);
  app.use("/api", adminRoutes);
  app.use("/api", userRoutes);
  app.use("/api", postRoutes);
  app.use("/api", commentRoutes);
  app.use("/api", shopRoutes);
  app.use("/api", ticketRoutes);
  app.use("/api", siteRoutes);
  app.use("/api", toolsRoutes);
  app.use("/", legacyRoutes);
  app.use("/", toolsRoutes);
  app.use("/", pageRoutes);

  return app;
}

module.exports = {
  createApp
};
