const { AUTH_COOKIE_NAME, COOKIE_OPTIONS } = require("../config");

function parsePositiveInteger(value) {
  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

function setAuthCookie(res, token, overrides = {}) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...COOKIE_OPTIONS,
    ...overrides
  });
}

function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: COOKIE_OPTIONS.httpOnly,
    sameSite: COOKIE_OPTIONS.sameSite,
    secure: COOKIE_OPTIONS.secure
  });
}

module.exports = {
  parsePositiveInteger,
  setAuthCookie,
  clearAuthCookie
};
