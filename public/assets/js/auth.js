const messageBox = document.getElementById("message");

async function parseJsonResponse(response) {
  let data = {};

  try {
    data = await response.json();
  } catch (_error) {
    data = {};
  }

  if (!response.ok) {
    throw new Error(data.error || "Authentication failed.");
  }

  return data;
}

function updateMessage(text, isError = false) {
  if (!messageBox) {
    return;
  }

  messageBox.textContent = text;
  messageBox.classList.toggle("is-error", isError);
  messageBox.removeAttribute("data-i18n");
}

async function submitAuth(endpoint, form) {
  const formData = new FormData(form);
  const isRegister = endpoint.includes("register");

  let response;
  if (isRegister) {
    response = await fetch(endpoint, {
      method: "POST",
      credentials: "same-origin",
      body: formData
    });
  } else {
    const payload = {
      username: String(formData.get("username") || "").trim(),
      password: String(formData.get("password") || "").trim()
    };

    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      credentials: "same-origin",
      body: JSON.stringify(payload)
    });
  }

  const data = await parseJsonResponse(response);
  return data;
}

const authForm = document.querySelector("[data-auth-form]");

if (authForm) {
  authForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const mode = authForm.getAttribute("data-auth-form");
    const endpoint = mode === "register" ? "/api/register" : "/api/login";

    try {
      const data = await submitAuth(endpoint, authForm);
      updateMessage(data.message, false);
      window.location.href = "/blog";
    } catch (error) {
      updateMessage(error.message, true);
    }
  });
}
