const servicesNode = document.getElementById("ping-services");
const resultNode = document.getElementById("ping-result");
const cmdiLabPanel = document.getElementById("cmdi-lab-panel");
const cmdiLabForm = document.getElementById("cmdi-lab-form");
const cmdiLabResult = document.getElementById("cmdi-lab-result");

async function readJson(response) {
  try {
    return await response.json();
  } catch (_error) {
    return {};
  }
}

async function request(url, options = {}) {
  const response = await fetch(url, {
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

function renderResult(payload) {
  const { service, result } = payload;
  resultNode.innerHTML = `
    <div class="status-row">
      <span>Service</span>
      <strong>${service.label}</strong>
    </div>
    <div class="status-row">
      <span>Target</span>
      <strong>${service.host}:${service.port}</strong>
    </div>
    <div class="status-row">
      <span>Status</span>
      <strong>${result.ok ? "reachable" : "failed"}</strong>
    </div>
    <div class="status-row">
      <span>Latency</span>
      <strong>${result.latencyMs ? `${result.latencyMs} ms` : "-"}</strong>
    </div>
    <p class="sidebar-copy">${result.error || service.description}</p>
  `;
}

function renderCmdiResult(result) {
  cmdiLabResult.innerHTML = `
    <div class="status-row">
      <span>Constructed command</span>
      <strong>${result.simulatedCommand}</strong>
    </div>
    <div class="status-row">
      <span>Status</span>
      <strong>${result.ok ? "executed (simulated)" : "failed"}</strong>
    </div>
    <p class="sidebar-copy">${result.note}</p>
    <pre class="detail-content"><code>${result.output}</code></pre>
  `;
}

async function loadServices() {
  const data = await request("/api/tools/ping/services");
  const services = data.services || [];
  const cmdiLabEnabled = Boolean(data.cmdiLabEnabled);

  if (cmdiLabEnabled && cmdiLabPanel) {
    cmdiLabPanel.hidden = false;
  }

  servicesNode.innerHTML = services.map((service) => `
    <button class="post-card" type="button" data-service-key="${service.key}">
      <div class="post-card-top">
        <strong>${service.label}</strong>
        <span class="pill">${service.host}:${service.port}</span>
      </div>
      <p>${service.description}</p>
    </button>
  `).join("");

  servicesNode.querySelectorAll("[data-service-key]").forEach((button) => {
    button.addEventListener("click", async () => {
      resultNode.innerHTML = `<p class="sidebar-copy">Checking service...</p>`;
      try {
        const payload = await request("/api/tools/ping", {
          method: "POST",
          body: JSON.stringify({
            serviceKey: button.getAttribute("data-service-key")
          })
        });
        renderResult(payload);
      } catch (error) {
        resultNode.innerHTML = `<p class="sidebar-copy">${error.message}</p>`;
      }
    });
  });
}

cmdiLabForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(cmdiLabForm);
  cmdiLabResult.innerHTML = `<p class="sidebar-copy">Running simulated vulnerable command...</p>`;

  try {
    const payload = await request("/api/tools/ping", {
      method: "POST",
      body: JSON.stringify({
        target: formData.get("target")
      })
    });
    renderCmdiResult(payload.result);
  } catch (error) {
    cmdiLabResult.innerHTML = `<p class="sidebar-copy">${error.message}</p>`;
  }
});

document.addEventListener("DOMContentLoaded", () => {
  loadServices().catch((error) => {
    resultNode.innerHTML = `<p class="sidebar-copy">${error.message}</p>`;
  });
});
