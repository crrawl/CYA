const paymentMethodList = document.getElementById("payment-method-list");
const paymentForm = document.getElementById("payment-method-form");
const paymentMessage = document.getElementById("payment-message");

function t(key, vars = {}) {
  return window.CYA_I18N.t(key, vars);
}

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

function renderMethods(items) {
  if (!items.length) {
    paymentMethodList.innerHTML = `<p class="sidebar-copy">${t("cart.paymentEmpty")}</p>`;
    return;
  }

  paymentMethodList.innerHTML = items.map((item) => `
    <div class="shop-cart-item">
      <div>
        <strong>${item.provider} **** ${item.last4}</strong>
        <p class="sidebar-copy">${item.cardholderName} | ${item.expiryMonth}/${item.expiryYear}${item.isDefault ? ` | ${t("cart.defaultBadge")}` : ""}</p>
      </div>
      <button class="link-button" type="button" data-remove-payment="${item.id}">${t("shop.remove")}</button>
    </div>
  `).join("");

  paymentMethodList.querySelectorAll("[data-remove-payment]").forEach((button) => {
    button.addEventListener("click", async () => {
      const paymentMethodId = Number(button.getAttribute("data-remove-payment"));
      const data = await request(`/api/shop/payment-methods/${paymentMethodId}`, {
        method: "DELETE",
        headers: {}
      });
      renderMethods(data.items || []);
    });
  });
}

async function loadPage() {
  const data = await request("/api/shop/payment-methods", { headers: {} });
  renderMethods(data.items || []);
}

paymentForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  paymentMessage.textContent = t("cart.paymentSaving");
  paymentMessage.classList.remove("is-error");

  const formData = new FormData(paymentForm);

  try {
    const data = await request("/api/shop/payment-methods", {
      method: "POST",
      body: JSON.stringify({
        cardholderName: formData.get("cardholderName"),
        cardNumber: formData.get("cardNumber"),
        expiryMonth: formData.get("expiryMonth"),
        expiryYear: formData.get("expiryYear"),
        isDefault: formData.get("isDefault") === "on"
      })
    });

    paymentForm.reset();
    renderMethods(data.items || []);
    paymentMessage.textContent = t("cart.paymentSaved");
  } catch (error) {
    paymentMessage.textContent = error.message;
    paymentMessage.classList.add("is-error");
  }
});

document.addEventListener("cya:language-changed", () => {
  loadPage().catch(() => {});
});

document.addEventListener("DOMContentLoaded", () => {
  loadPage().catch(() => {
    paymentMessage.textContent = t("cart.paymentLoadError");
    paymentMessage.classList.add("is-error");
  });
});
