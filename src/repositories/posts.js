const { all, get, run } = require("../lib/database");

function sanitizePost(row) {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    authorId: row.authorId,
    authorUsername: row.authorUsername,
    authorRole: row.authorRole,
    isInternal: Boolean(row.isInternal),
    createdAt: row.createdAt
  };
}

async function list(user) {
  const rows = await all(
    `SELECT
      posts.id,
      posts.title,
      posts.content,
      posts.author_id AS authorId,
      posts.is_internal AS isInternal,
      posts.created_at AS createdAt,
      users.username AS authorUsername,
      users.role AS authorRole
    FROM posts
    JOIN users ON users.id = posts.author_id
    WHERE posts.is_internal = 0 OR ? IS NOT NULL
    ORDER BY posts.created_at DESC`,
    [user ? user.id : null]
  );

  return rows.map(sanitizePost);
}

async function findById(id) {
  const row = await get(
    `SELECT
      posts.id,
      posts.title,
      posts.content,
      posts.author_id AS authorId,
      posts.is_internal AS isInternal,
      posts.created_at AS createdAt,
      users.username AS authorUsername,
      users.role AS authorRole
    FROM posts
    JOIN users ON users.id = posts.author_id
    WHERE posts.id = ?`,
    [id]
  );

  return row ? sanitizePost(row) : null;
}

async function create({ title, content, authorId, isInternal }) {
  const result = await run(
    "INSERT INTO posts (title, content, author_id, is_internal) VALUES (?, ?, ?, ?)",
    [title, content, authorId, isInternal ? 1 : 0]
  );

  return findById(result.lastID);
}

async function update(id, { title, content, isInternal }) {
  await run(
    "UPDATE posts SET title = ?, content = ?, is_internal = ? WHERE id = ?",
    [title, content, isInternal ? 1 : 0, id]
  );

  return findById(id);
}

async function remove(id) {
  await run("DELETE FROM comments WHERE post_id = ?", [id]);
  await run("DELETE FROM posts WHERE id = ?", [id]);
}

module.exports = {
  list,
  findById,
  create,
  update,
  remove
};
