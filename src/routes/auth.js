const express = require("express");
const path = require("path");
const multer = require("multer");
const fs = require("fs");
const { UPLOAD_DIR } = require("../config");
const { hashPassword, verifyPassword, createToken } = require("../lib/auth");
const { clearAuthCookie, setAuthCookie } = require("../lib/http");
const {
  normalizeEmail,
  normalizeUsername,
  validateCredentials,
  isValidPhone
} = require("../lib/validators");
const users = require("../repositories/users");

const router = express.Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(UPLOAD_DIR)) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    }
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const extension = path.extname(file.originalname || "").toLowerCase() || ".png";
    cb(null, `${Date.now()}-${Math.random().toString(16).slice(2)}${extension}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 2 * 1024 * 1024
  },
  fileFilter: (_req, file, cb) => {
    cb(null, /^image\//.test(file.mimetype));
  }
});

function getMe(req, res) {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  res.json({
    user: req.user,
    auth: "jwt"
  });
}

async function login(req, res) {
  const username = normalizeUsername(req.body.username);
  const password = String(req.body.password || "").trim();

  if (!username || !password) {
    res.status(400).json({ error: "Username and password are required." });
    return;
  }

  try {
    const user = await users.findByUsername(username);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: "Invalid credentials." });
      return;
    }

    if (!user.passwordHash.includes(":")) {
      await users.updatePassword(user.id, hashPassword(password));
    }

    const sessionUser = users.mapSessionUser(await users.findById(user.id));
    const token = createToken(sessionUser);
    setAuthCookie(res, token);

    res.json({
      message: `Welcome back, ${username}.`,
      user: sessionUser,
      token
    });
  } catch (_error) {
    res.status(500).json({ error: "Login failed." });
  }
}

async function register(req, res) {
  const username = normalizeUsername(req.body.username);
  const password = String(req.body.password || "").trim();
  const email = normalizeEmail(req.body.email, username);
  const fullName = String(req.body.fullName || "").trim();
  const phone = String(req.body.phone || "").trim();
  const country = "Latvia";
  const city = "Riga";
  const profileImagePath = req.file ? `/uploads/${req.file.filename}` : "/uploads/default-avatar.svg";

  const validationError = validateCredentials({ username, password, email });
  if (validationError) {
    res.status(400).json({ error: validationError });
    return;
  }

  if (!fullName) {
    res.status(400).json({ error: "Full name is required." });
    return;
  }

  if (!phone || !isValidPhone(phone)) {
    res.status(400).json({ error: "A valid phone number is required." });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: "Profile image is required." });
    return;
  }

  try {
    const existing = await users.findByUsername(username);
    if (existing) {
      res.status(409).json({ error: "Username already exists." });
      return;
    }

    const createdUser = await users.create({
      username,
      passwordHash: hashPassword(password),
      role: "user",
      email,
      fullName,
      phone,
      country,
      city,
      profileImagePath
    });

    const sessionUser = users.mapSessionUser(createdUser);
    const token = createToken(sessionUser);
    setAuthCookie(res, token);

    res.status(201).json({
      message: `User ${username} registered successfully.`,
      user: sessionUser,
      token
    });
  } catch (_error) {
    res.status(500).json({ error: "Registration failed." });
  }
}

function logout(req, res) {
  clearAuthCookie(res);
  res.json({ message: "Logged out." });
}

router.get("/auth/me", getMe);
router.post("/auth/login", login);
router.post("/auth/register", upload.single("profileImage"), register);
router.post("/auth/logout", logout);

// Legacy aliases kept for the current frontend and backward compatibility.
router.post("/login", login);
router.post("/register", upload.single("profileImage"), register);
router.post("/logout", logout);

module.exports = router;
