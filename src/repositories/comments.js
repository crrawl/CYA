const { all, get, run } = require("../lib/database");

function sanitizeComment(row) {
  return {
    id: row.id,
    postId: row.postId,
    userId: row.userId,
    content: row.content,
    username: row.username,
    role: row.role,
    createdAt: row.createdAt
  };
}

async function listByPostId(postId) {
  const rows = await all(
    `SELECT
      comments.id,
      comments.post_id AS postId,
      comments.user_id AS userId,
      comments.content,
      comments.created_at AS createdAt,
      users.username,
      users.role
    FROM comments
    JOIN users ON users.id = comments.user_id
    WHERE comments.post_id = ?
    ORDER BY comments.created_at ASC`,
    [postId]
  );

  return rows.map(sanitizeComment);
}

async function findById(id) {
  return get(
    `SELECT
      id,
      post_id AS postId,
      user_id AS userId,
      content,
      created_at AS createdAt
    FROM comments
    WHERE id = ?`,
    [id]
  );
}

async function create({ postId, userId, content }) {
  const result = await run(
    "INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)",
    [postId, userId, content]
  );

  const row = await get(
    `SELECT
      comments.id,
      comments.post_id AS postId,
      comments.user_id AS userId,
      comments.content,
      comments.created_at AS createdAt,
      users.username,
      users.role
    FROM comments
    JOIN users ON users.id = comments.user_id
    WHERE comments.id = ?`,
    [result.lastID]
  );

  return sanitizeComment(row);
}

async function remove(id) {
  await run("DELETE FROM comments WHERE id = ?", [id]);
}

module.exports = {
  listByPostId,
  findById,
  create,
  remove
};
