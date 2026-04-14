const path = require("path");

const ROOT_DIR = path.join(__dirname, "..");

module.exports = {
  PORT: process.env.PORT || 80,
  // ENABLE_VULN_IDOR: String(process.env.ENABLE_VULN_IDOR || "").toLowerCase() === "true",
  // ENABLE_VULN_CMDI: String(process.env.ENABLE_VULN_CMDI || "").toLowerCase() === "true",
  // ENABLE_VULN_GET_PROFILE: String(process.env.ENABLE_VULN_GET_PROFILE || "").toLowerCase() === "true",
  ENABLE_VULN_IDOR: "true",
  ENABLE_VULN_CMDI: "true",
  ENABLE_VULN_GET_PROFILE: "true",
  ENABLE_VULN_HTTPS_DOWNGRADE: String(process.env.ENABLE_VULN_HTTPS_DOWNGRADE || "").toLowerCase() === "true",
  ROOT_DIR,
  PUBLIC_DIR: path.join(ROOT_DIR, "public"),
  UPLOAD_DIR: path.join(ROOT_DIR, "public", "uploads"),
  DATA_DIR: path.join(ROOT_DIR, "data"),
  DB_FILE: path.join(ROOT_DIR, "data", "cya.sqlite3"),
  AUTH_FILE: path.join(ROOT_DIR, "auth.txt"),
  JWT_SECRET: process.env.JWT_SECRET || "cya-jwt-secret-dev",
  AUTH_COOKIE_NAME: "cya_token",
  COOKIE_OPTIONS: {
    httpOnly: true,
    sameSite: "lax",
    secure: String(process.env.COOKIE_SECURE || "").toLowerCase() === "true",
    maxAge: 1000 * 60 * 60 * 2
  }
};
