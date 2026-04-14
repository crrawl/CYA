const form = document.getElementById("legacy-ticket-form");
const message = document.getElementById("legacy-ticket-message");
const output = document.getElementById("legacy-ticket-output");

async function readJson(response) {
  try {
    return await response.json();
  } catch (_error) {
    return {};
  }
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const data = await readJson(response);
  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }

  return data;
}

function setOutput(data) {
  output.textContent = JSON.stringify(data, null, 2);
}

function readForm() {
  const formData = new FormData(form);
  return {
    id: String(formData.get("id") || "").trim(),
    message: String(formData.get("message") || "").trim()
  };
}

async function runAction(action) {
  const payload = readForm();
  message.classList.remove("is-error");

  if (action !== "list" && action !== "create" && !payload.id) {
    message.textContent = "Ticket ID is required for this action.";
    message.classList.add("is-error");
    return;
  }

  try {
    let data;

    if (action === "create") {
      data = await request("/old/ticket", {
        method: "POST",
        body: JSON.stringify({
          message: payload.message
        })
      });
    } else if (action === "list") {
      data = await request("/old/ticket");
    } else if (action === "read") {
      data = await request(`/old/ticket/${payload.id}`);
    } else if (action === "put") {
      data = await request(`/old/ticket/${payload.id}`, {
        method: "PUT",
        body: JSON.stringify({
          message: payload.message
        })
      });
    } else if (action === "patch") {
      data = await request(`/old/ticket/${payload.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          message: payload.message
        })
      });
    } else if (action === "delete") {
      data = await request(`/old/ticket/${payload.id}`, {
        method: "DELETE",
        headers: {}
      });
    }

    message.textContent = `Legacy action ${action.toUpperCase()} completed.`;
    setOutput(data || {});
  } catch (error) {
    message.textContent = error.message;
    message.classList.add("is-error");
    setOutput({ error: error.message });
  }
}

document.querySelectorAll("[data-legacy-action]").forEach((button) => {
  button.addEventListener("click", () => {
    runAction(button.getAttribute("data-legacy-action"));
  });
});
