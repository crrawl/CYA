const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const { ENABLE_VULN_GET_PROFILE, ENABLE_VULN_IDOR, UPLOAD_DIR } = require("../config");
const { parsePositiveInteger } = require("../lib/http");
const {
  getCities,
  getCountries,
  getDefaultCity,
  isKnownCity,
  isKnownCountry
} = require("../lib/location-directory");
const { normalizeEmail, isValidEmail, isValidPhone } = require("../lib/validators");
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

router.get("/users/me", async (req, res) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const user = await users.findById(req.user.id);
    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }

    res.json({
      ...users.mapSessionUser(user),
      labs: {
        getCountryUpdate: Boolean(ENABLE_VULN_GET_PROFILE),
        getLocationUpdate: Boolean(ENABLE_VULN_GET_PROFILE)
      }
    });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load profile." });
  }
});

router.patch("/users/me", upload.single("profileImage"), async (req, res) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const existing = await users.findById(req.user.id);
    if (!existing) {
      res.status(404).json({ error: "User not found." });
      return;
    }

    const fullName = String(req.body.fullName || existing.fullName || "").trim();
    const phone = String(req.body.phone || existing.phone || "").trim();
    const email = normalizeEmail(req.body.email, existing.username || req.user.username);
    const country = String(req.body.country || existing.country || "").trim();
    const city = String(req.body.city || existing.city || "").trim();
    const profileImagePath = req.file
      ? `/uploads/${req.file.filename}`
      : existing.profileImagePath || "/uploads/default-avatar.svg";

    if (!fullName) {
      res.status(400).json({ error: "Full name is required." });
      return;
    }

    if (!phone || !isValidPhone(phone)) {
      res.status(400).json({ error: "A valid phone number is required." });
      return;
    }

    if (!email || !isValidEmail(email)) {
      res.status(400).json({ error: "A valid email is required." });
      return;
    }

    if (!country || !isKnownCountry(country)) {
      res.status(400).json({ error: "A valid country is required." });
      return;
    }

    if (!city || !isKnownCity(country, city)) {
      res.status(400).json({ error: "A valid city is required for the selected country." });
      return;
    }

    const updated = await users.updateProfile(req.user.id, {
      fullName,
      phone,
      email,
      country,
      city,
      profileImagePath
    });

    res.json(users.mapSessionUser(updated));
  } catch (_error) {
    res.status(500).json({ error: "Failed to update profile." });
  }
});

router.get("/users/me/location-search", async (req, res) => {
  if (!ENABLE_VULN_GET_PROFILE) {
    res.status(404).json({ error: "Not found." });
    return;
  }

  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const field = String(req.query.field || "country").trim().toLowerCase();
  const query = String(req.query.q || "").trim();
  const country = String(req.query.country || "").trim();

  if (field === "country") {
    res.json({
      transport: "GET",
      field,
      query: {
        q: query
      },
      matches: getCountries(query)
    });
    return;
  }

  if (field === "city") {
    if (!country || !isKnownCountry(country)) {
      res.status(400).json({ error: "A valid country is required for city lookup." });
      return;
    }

    res.json({
      transport: "GET",
      field,
      query: {
        country,
        q: query
      },
      matches: getCities(country, query)
    });
    return;
  }

  res.status(400).json({ error: "Unsupported lookup field." });
});

router.get("/users/me/location", async (req, res) => {
  if (!ENABLE_VULN_GET_PROFILE) {
    res.status(404).json({ error: "Not found." });
    return;
  }

  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const country = String(req.query.country || "").trim();
  const providedCity = String(req.query.city || "").trim();

  if (!country || !isKnownCountry(country)) {
    res.status(400).json({ error: "A valid country is required." });
    return;
  }

  const city = providedCity || getDefaultCity(country);
  if (!city || !isKnownCity(country, city)) {
    res.status(400).json({ error: "A valid city is required." });
    return;
  }

  try {
    const updated = await users.updateLocation(req.user.id, country, city);
    res.json({
      message: "Location updated via GET.",
      transport: "GET",
      query: {
        country,
        city
      },
      user: users.mapSessionUser(updated)
    });
  } catch (_error) {
    res.status(500).json({ error: "Failed to update location." });
  }
});

// Training-only IDOR endpoint.
// When ENABLE_VULN_IDOR=true, any authenticated user can fetch any other user's profile by ID.
router.get("/users/:id", async (req, res) => {
  if (!ENABLE_VULN_IDOR) {
    res.status(404).json({ error: "Not found." });
    return;
  }

  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const userId = parsePositiveInteger(req.params.id);
  if (!userId) {
    res.status(400).json({ error: "Invalid user id." });
    return;
  }

  try {
    const user = await users.findById(userId);
    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }

    // Intentional vulnerability for cyber training:
    // no ownership or role check here.
    res.json(users.mapSessionUser(user));
  } catch (_error) {
    res.status(500).json({ error: "Failed to load profile." });
  }
});

module.exports = router;
