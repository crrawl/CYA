const userName = document.getElementById("user-name");
const sessionState = document.getElementById("session-state");
const tokenState = document.getElementById("token-state");
const logoutButton = document.getElementById("logout-button");
let currentUser = null;

function renderStatus() {
  if (!currentUser) {
    return;
  }

  userName.textContent = currentUser.username;
  sessionState.textContent = window.CYA_I18N.t("dashboard.jwtOnly");
  tokenState.textContent = window.CYA_I18N.t("dashboard.issued");
}

async function loadProfile() {
  const response = await fetch("/api/auth/me", {
    credentials: "same-origin"
  });

  if (!response.ok) {
    window.location.href = "/login";
    return;
  }

  const data = await response.json();
  currentUser = data.user;
  renderStatus();
}

logoutButton.addEventListener("click", async () => {
  await fetch("/api/logout", {
    method: "POST",
    credentials: "same-origin"
  });

  window.location.href = "/login";
});

loadProfile();

document.addEventListener("cya:language-changed", () => {
  renderStatus();
});
