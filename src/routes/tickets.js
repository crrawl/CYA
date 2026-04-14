const express = require("express");
const tickets = require("../repositories/tickets");
const { parsePositiveInteger } = require("../lib/http");
const { isValidEmail } = require("../lib/validators");

const router = express.Router();

router.post("/tickets", async (req, res) => {
  const fullName = String(req.body.fullName || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const subject = String(req.body.subject || "").trim();
  const message = String(req.body.message || "").trim();

  if (!fullName || !email || !subject || !message) {
    res.status(400).json({ error: "Full name, email, subject and message are required." });
    return;
  }

  if (!isValidEmail(email)) {
    res.status(400).json({ error: "A valid email is required." });
    return;
  }

  try {
    const ticket = await tickets.create({ fullName, email, subject, message });
    res.status(201).json({ ticket });
  } catch (_error) {
    res.status(500).json({ error: "Failed to create ticket." });
  }
});

router.get("/tickets/:id", async (req, res) => {
  const ticketId = parsePositiveInteger(req.params.id);
  if (!ticketId) {
    res.status(400).json({ error: "Invalid ticket id." });
    return;
  }

  try {
    const ticket = await tickets.findById(ticketId);
    if (!ticket) {
      res.status(404).json({ error: "Ticket not found." });
      return;
    }

    res.json({ ticket });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load ticket." });
  }
});

module.exports = router;
