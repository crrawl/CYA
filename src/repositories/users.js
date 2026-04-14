const { get, run } = require("../lib/database");

function mapUser(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    username: row.username,
    passwordHash: row.passwordHash,
    role: row.role,
    email: row.email,
    fullName: row.fullName,
    phone: row.phone,
    country: row.country,
    city: row.city,
    profileImagePath: row.profileImagePath,
    createdAt: row.createdAt
  };
}

function mapSessionUser(user) {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    country: user.country,
    city: user.city,
    profileImagePath: user.profileImagePath
  };
}

async function findByUsername(username) {
  const row = await get(
    `SELECT
      id,
      username,
      password_hash AS passwordHash,
      role,
      email,
      full_name AS fullName,
      phone,
      country,
      city,
      profile_image_path AS profileImagePath,
      created_at AS createdAt
    FROM users
    WHERE username = ?`,
    [username]
  );

  return mapUser(row);
}

async function findById(id) {
  const row = await get(
    `SELECT
      id,
      username,
      password_hash AS passwordHash,
      role,
      email,
      full_name AS fullName,
      phone,
      country,
      city,
      profile_image_path AS profileImagePath,
      created_at AS createdAt
    FROM users
    WHERE id = ?`,
    [id]
  );

  return mapUser(row);
}

async function create({
  username,
  passwordHash,
  role = "user",
  email,
  fullName,
  phone,
  country,
  city,
  profileImagePath
}) {
  await run(
    `INSERT INTO users (username, password_hash, role, email, full_name, phone, country, city, profile_image_path)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [username, passwordHash, role, email, fullName, phone, country, city, profileImagePath]
  );

  return findByUsername(username);
}

async function updatePassword(id, passwordHash) {
  await run("UPDATE users SET password_hash = ? WHERE id = ?", [passwordHash, id]);
}

async function updateProfile(id, { fullName, phone, email, country, city, profileImagePath }) {
  await run(
    `UPDATE users
     SET full_name = ?, phone = ?, email = ?, country = ?, city = ?, profile_image_path = ?
     WHERE id = ?`,
    [fullName, phone, email, country, city, profileImagePath, id]
  );

  return findById(id);
}

async function updateLocation(id, country, city) {
  await run("UPDATE users SET country = ?, city = ? WHERE id = ?", [country, city, id]);
  return findById(id);
}

module.exports = {
  mapSessionUser,
  findByUsername,
  findById,
  create,
  updatePassword,
  updateProfile,
  updateLocation
};
