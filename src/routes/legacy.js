const express = require("express");
const { parsePositiveInteger } = require("../lib/http");
const tickets = require("../repositories/tickets");

const router = express.Router();

function toLegacyTicket(ticket) {
  return {
    id: ticket.id,
    message: ticket.message
  };
}

router.get("/old/ticket", async (_req, res) => {
  try {
    const items = await tickets.listAll();
    res.json({
      items: items.map(toLegacyTicket)
    });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load legacy tickets." });
  }
});

router.post("/old/ticket", async (req, res) => {
  const message = String(req.body.message || "").trim();

  if (!message) {
    res.status(400).json({ error: "Message is required." });
    return;
  }

  try {
    const ticket = await tickets.create({
      fullName: "Legacy Client",
      email: "legacy@cya.local",
      subject: "Legacy Ticket",
      message
    });

    res.status(201).json(toLegacyTicket(ticket));
  } catch (_error) {
    res.status(500).json({ error: "Failed to create legacy ticket." });
  }
});

router.get("/old/ticket/:id", async (req, res) => {
  const ticketId = parsePositiveInteger(req.params.id);
  if (!ticketId) {
    res.status(400).json({ error: "Invalid ticket id." });
    return;
  }

  try {
    const ticket = await tickets.findById(ticketId);
    if (!ticket) {
      res.status(404).json({ error: "Legacy ticket not found." });
      return;
    }

    res.json(toLegacyTicket(ticket));
  } catch (_error) {
    res.status(500).json({ error: "Failed to load legacy ticket." });
  }
});

router.put("/old/ticket/:id", async (req, res) => {
  const ticketId = parsePositiveInteger(req.params.id);
  const message = String(req.body.message || "").trim();

  if (!ticketId) {
    res.status(400).json({ error: "Invalid ticket id." });
    return;
  }

  if (!message) {
    res.status(400).json({ error: "Message is required." });
    return;
  }

  try {
    const existing = await tickets.findById(ticketId);
    if (!existing) {
      res.status(404).json({ error: "Legacy ticket not found." });
      return;
    }

    const ticket = await tickets.updateLegacy(ticketId, {
      email: existing.email,
      message,
      status: existing.status
    });
    res.json(toLegacyTicket(ticket));
  } catch (_error) {
    res.status(500).json({ error: "Failed to update legacy ticket." });
  }
});

router.patch("/old/ticket/:id", async (req, res) => {
  const ticketId = parsePositiveInteger(req.params.id);
  if (!ticketId) {
    res.status(400).json({ error: "Invalid ticket id." });
    return;
  }

  try {
    const existing = await tickets.findById(ticketId);
    if (!existing) {
      res.status(404).json({ error: "Legacy ticket not found." });
      return;
    }

    const message = String(req.body.message || existing.message || "").trim();
    if (!message) {
      res.status(400).json({ error: "Message is required." });
      return;
    }

    const ticket = await tickets.updateLegacy(ticketId, {
      email: existing.email,
      message,
      status: existing.status
    });
    res.json(toLegacyTicket(ticket));
  } catch (_error) {
    res.status(500).json({ error: "Failed to patch legacy ticket." });
  }
});

router.delete("/old/ticket/:id", async (req, res) => {
  const ticketId = parsePositiveInteger(req.params.id);
  if (!ticketId) {
    res.status(400).json({ error: "Invalid ticket id." });
    return;
  }

  try {
    const existing = await tickets.findById(ticketId);
    if (!existing) {
      res.status(404).json({ error: "Legacy ticket not found." });
      return;
    }

    await tickets.remove(ticketId);
    res.json({ ok: true, id: ticketId });
  } catch (_error) {
    res.status(500).json({ error: "Failed to delete legacy ticket." });
  }
});

module.exports = router;
