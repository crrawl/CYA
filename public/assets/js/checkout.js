const shippingAddressesNode = document.getElementById("shipping-addresses");
const shippingForm = document.getElementById("shipping-address-form");
const shippingMessage = document.getElementById("shipping-message");
const paymentMethodsNode = document.getElementById("checkout-payment-methods");
const shippingMethodsNode = document.getElementById("shipping-methods");
const checkoutItemsNode = document.getElementById("checkout-items");
const subtotalNode = document.getElementById("checkout-subtotal");
const shippingCostNode = document.getElementById("checkout-shipping-cost");
const totalNode = document.getElementById("checkout-total");
const checkoutMessage = document.getElementById("checkout-message");
const checkoutSubmit = document.getElementById("checkout-submit");

let checkoutState = {
  cart: { items: [], totalCents: 0 },
  paymentMethods: [],
  shippingAddresses: [],
  shippingMethods: []
};

let selectedPaymentMethodId = null;
let selectedShippingAddressId = null;
let selectedShippingMethodId = "standard";

function t(key, vars = {}) {
  return window.CYA_I18N.t(key, vars);
}

function euroFromCents(value) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0
  }).format((Number(value) || 0) / 100);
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

function renderAddresses() {
  const items = checkoutState.shippingAddresses;
  if (!items.length) {
    shippingAddressesNode.innerHTML = `<p class="sidebar-copy">${t("checkout.noAddresses")}</p>`;
    selectedShippingAddressId = null;
    return;
  }

  if (!selectedShippingAddressId) {
    selectedShippingAddressId = (items.find((item) => item.isDefault) || items[0]).id;
  }

  shippingAddressesNode.innerHTML = items.map((item) => `
    <label class="shop-cart-item">
      <div>
        <strong>${item.recipientName}</strong>
        <p class="sidebar-copy">${item.lineOne}${item.lineTwo ? `, ${item.lineTwo}` : ""}, ${item.city}, ${item.postalCode}, ${item.country}</p>
        <p class="sidebar-copy">${item.phone}${item.isDefault ? ` | ${t("checkout.defaultBadge")}` : ""}</p>
      </div>
      <input type="radio" name="shippingAddress" value="${item.id}" ${item.id === selectedShippingAddressId ? "checked" : ""} />
    </label>
  `).join("");

  shippingAddressesNode.querySelectorAll('input[name="shippingAddress"]').forEach((input) => {
    input.addEventListener("change", () => {
      selectedShippingAddressId = Number(input.value);
    });
  });
}

function renderPaymentMethods() {
  const items = checkoutState.paymentMethods;
  if (!items.length) {
    paymentMethodsNode.innerHTML = `<div class="shop-cart-item"><p class="sidebar-copy">${t("checkout.noPaymentMethods")}</p><a class="primary-button nav-link" href="/shop/payment-methods">${t("cart.addFirstPayment")}</a></div>`;
    selectedPaymentMethodId = null;
    return;
  }

  if (!selectedPaymentMethodId) {
    selectedPaymentMethodId = (items.find((item) => item.isDefault) || items[0]).id;
  }

  paymentMethodsNode.innerHTML = items.map((item) => `
    <label class="shop-cart-item">
      <div>
        <strong>${item.provider} **** ${item.last4}</strong>
        <p class="sidebar-copy">${item.cardholderName} | ${item.expiryMonth}/${item.expiryYear}${item.isDefault ? ` | ${t("checkout.defaultBadge")}` : ""}</p>
      </div>
      <input type="radio" name="paymentMethod" value="${item.id}" ${item.id === selectedPaymentMethodId ? "checked" : ""} />
    </label>
  `).join("");

  paymentMethodsNode.querySelectorAll('input[name="paymentMethod"]').forEach((input) => {
    input.addEventListener("change", () => {
      selectedPaymentMethodId = Number(input.value);
    });
  });
}

function renderShippingMethods() {
  const items = checkoutState.shippingMethods;
  if (!items.length) {
    shippingMethodsNode.innerHTML = "";
    return;
  }

  if (!items.some((item) => item.id === selectedShippingMethodId)) {
    selectedShippingMethodId = items[0].id;
  }

  shippingMethodsNode.innerHTML = items.map((item) => `
    <label class="shop-cart-item">
      <div>
        <strong>${item.label}</strong>
        <p class="sidebar-copy">${item.eta} | ${euroFromCents(item.priceCents)}</p>
      </div>
      <input type="radio" name="shippingMethod" value="${item.id}" ${item.id === selectedShippingMethodId ? "checked" : ""} />
    </label>
  `).join("");

  shippingMethodsNode.querySelectorAll('input[name="shippingMethod"]').forEach((input) => {
    input.addEventListener("change", () => {
      selectedShippingMethodId = input.value;
      updateTotals();
    });
  });
}

function renderCartItems() {
  const items = checkoutState.cart.items || [];
  checkoutItemsNode.innerHTML = items.map((item) => `
    <div class="shop-cart-item">
      <div>
        <strong>${item.product.title}</strong>
        <p class="sidebar-copy">${t("shop.qtyLabel", { count: item.quantity })}</p>
      </div>
      <strong>${euroFromCents(item.lineTotalCents)}</strong>
    </div>
  `).join("") || `<p class="sidebar-copy">${t("shop.cartEmpty")}</p>`;
}

function updateTotals() {
  const subtotalCents = checkoutState.cart.totalCents || 0;
  const shippingMethod = (checkoutState.shippingMethods || []).find((item) => item.id === selectedShippingMethodId);
  const shippingCents = shippingMethod?.priceCents || 0;
  subtotalNode.textContent = euroFromCents(subtotalCents);
  shippingCostNode.textContent = euroFromCents(shippingCents);
  totalNode.textContent = euroFromCents(subtotalCents + shippingCents);
}

async function loadCheckout() {
  checkoutState = await request("/api/shop/checkout", { headers: {} });
  renderAddresses();
  renderPaymentMethods();
  renderShippingMethods();
  renderCartItems();
  updateTotals();
}

shippingForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  shippingMessage.textContent = t("checkout.addressSaving");
  shippingMessage.classList.remove("is-error");
  const formData = new FormData(shippingForm);

  try {
    const data = await request("/api/shop/shipping-addresses", {
      method: "POST",
      body: JSON.stringify({
        recipientName: formData.get("recipientName"),
        lineOne: formData.get("lineOne"),
        lineTwo: formData.get("lineTwo"),
        city: formData.get("city"),
        postalCode: formData.get("postalCode"),
        country: formData.get("country"),
        phone: formData.get("phone"),
        isDefault: formData.get("isDefault") === "on"
      })
    });
    checkoutState.shippingAddresses = data.items || [];
    selectedShippingAddressId = (checkoutState.shippingAddresses.find((item) => item.isDefault) || checkoutState.shippingAddresses[0])?.id || null;
    renderAddresses();
    shippingForm.reset();
    shippingMessage.textContent = t("checkout.addressSaved");
  } catch (error) {
    shippingMessage.textContent = error.message;
    shippingMessage.classList.add("is-error");
  }
});

checkoutSubmit?.addEventListener("click", async () => {
  checkoutMessage.textContent = t("checkout.processing");
  checkoutMessage.classList.remove("is-error");

  try {
    const data = await request("/api/shop/checkout", {
      method: "POST",
      body: JSON.stringify({
        paymentMethodId: selectedPaymentMethodId,
        shippingAddressId: selectedShippingAddressId,
        shippingMethodId: selectedShippingMethodId
      })
    });

    window.location.href = `/shop/checkout/success?order=${data.order.orderId}`;
  } catch (error) {
    checkoutMessage.textContent = error.message;
    checkoutMessage.classList.add("is-error");
  }
});

document.addEventListener("cya:language-changed", () => {
  loadCheckout().catch(() => {});
});

document.addEventListener("DOMContentLoaded", () => {
  loadCheckout().catch(() => {
    checkoutMessage.textContent = t("checkout.loadError");
    checkoutMessage.classList.add("is-error");
  });
});
