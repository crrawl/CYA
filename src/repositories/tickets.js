const { all, get, run } = require("../lib/database");

function mapTicket(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    subject: row.subject,
    message: row.message,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    assignedAdmin: row.assignedAdmin || null
  };
}

async function create({ fullName, email, subject, message }) {
  const result = await run(
    `INSERT INTO tickets (full_name, email, subject, message, status)
     VALUES (?, ?, ?, ?, 'open')`,
    [fullName, email, subject, message]
  );

  return findById(result.lastID);
}

async function findById(id) {
  const row = await get(
    `SELECT
      tickets.id,
      tickets.full_name AS fullName,
      tickets.email,
      tickets.subject,
      tickets.message,
      tickets.status,
      tickets.created_at AS createdAt,
      tickets.updated_at AS updatedAt,
      users.username AS assignedAdmin
     FROM tickets
     LEFT JOIN users ON users.id = tickets.assigned_admin_id
     WHERE tickets.id = ?`,
    [id]
  );

  return mapTicket(row);
}

async function listAll() {
  const rows = await all(
    `SELECT
      tickets.id,
      tickets.full_name AS fullName,
      tickets.email,
      tickets.subject,
      tickets.message,
      tickets.status,
      tickets.created_at AS createdAt,
      tickets.updated_at AS updatedAt,
      users.username AS assignedAdmin
     FROM tickets
     LEFT JOIN users ON users.id = tickets.assigned_admin_id
     ORDER BY tickets.created_at DESC, tickets.id DESC`
  );

  return rows.map(mapTicket);
}

async function updateStatus(id, status, adminId) {
  await run(
    `UPDATE tickets
     SET status = ?, assigned_admin_id = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [status, adminId, id]
  );

  return findById(id);
}

async function updateLegacy(id, { email, message, status }) {
  await run(
    `UPDATE tickets
     SET email = ?, message = ?, status = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [email, message, status, id]
  );

  return findById(id);
}

async function remove(id) {
  await run("DELETE FROM tickets WHERE id = ?", [id]);
}

module.exports = {
  create,
  findById,
  listAll,
  updateStatus,
  updateLegacy,
  remove
};
