function normalizeUsername(value) {
  return String(value || "").trim();
}

function normalizeEmail(value, fallbackUsername = "") {
  const normalized = String(value || "").trim().toLowerCase();
  if (normalized) {
    return normalized;
  }

  return fallbackUsername ? `${fallbackUsername}@cya.local` : "";
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone) {
  return /^[0-9+\-()\s]{7,24}$/.test(phone);
}

function validateCredentials({ username, password, email }) {
  if (!username || !password) {
    return "Username and password are required.";
  }

  if (username.length < 3 || password.length < 6) {
    return "Username must be at least 3 chars and password at least 6 chars.";
  }

  if (username.length > 64 || password.length > 256) {
    return "Credentials exceed allowed length.";
  }

  if (email !== undefined && !isValidEmail(email)) {
    return "A valid email is required.";
  }

  return null;
}

function validatePostInput({ title, content }) {
  if (!title || !content) {
    return "Title and content are required.";
  }

  if (title.length > 200 || content.length > 10000) {
    return "Post exceeds allowed length.";
  }

  return null;
}

function validateCommentInput({ postId, content }) {
  if (!postId || !content) {
    return "postId and content are required.";
  }

  if (content.length > 2000) {
    return "Comment exceeds allowed length.";
  }

  return null;
}

module.exports = {
  normalizeUsername,
  normalizeEmail,
  isValidEmail,
  isValidPhone,
  validateCredentials,
  validatePostInput,
  validateCommentInput
};
