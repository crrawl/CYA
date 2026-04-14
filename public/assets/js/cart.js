const cartItemsNode = document.getElementById("cart-page-items");
const cartTotalNode = document.getElementById("cart-page-total");
const cartPaymentSummaryNode = document.getElementById("cart-payment-summary");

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

function renderCart(items) {
  if (!items.length) {
    cartItemsNode.innerHTML = `<p class="sidebar-copy">${t("shop.cartEmpty")}</p>`;
    cartTotalNode.textContent = euroFromCents(0);
    return;
  }

  cartItemsNode.innerHTML = items.map((item) => `
    <div class="shop-cart-item">
      <img class="shop-cart-thumb" src="${window.CYA_SHOP_UI.getShopImagePath(item.product)}" alt="${window.CYA_SHOP_UI.getShopImageAlt(item.product)}" />
      <div class="shop-cart-copy">
        <a class="shop-inline-link" href="/shop/products/${item.product.id}"><strong>${item.product.title}</strong></a>
        <p class="sidebar-copy">${euroFromCents(item.product.priceCents)} | ${t("shop.qtyLabel", { count: item.quantity })}</p>
      </div>
      <button class="link-button" type="button" data-remove-cart="${item.product.id}">${t("shop.remove")}</button>
    </div>
  `).join("");

  cartItemsNode.querySelectorAll("[data-remove-cart]").forEach((button) => {
    button.addEventListener("click", async () => {
      const productId = Number(button.getAttribute("data-remove-cart"));
      const data = await request(`/api/shop/cart/${productId}`, {
        method: "DELETE",
        headers: {}
      });
      renderCart(data.items || []);
    });
  });

  const totalCents = items.reduce((sum, item) => sum + item.lineTotalCents, 0);
  cartTotalNode.textContent = euroFromCents(totalCents);
}

function renderPaymentSummary(items) {
  const defaultMethod = items.find((item) => item.isDefault) || items[0];

  if (!defaultMethod) {
    cartPaymentSummaryNode.innerHTML = `
      <div class="shop-cart-item">
        <div>
          <strong>${t("cart.noPaymentTitle")}</strong>
          <p class="sidebar-copy">${t("cart.noPaymentText")}</p>
        </div>
        <a class="primary-button nav-link" href="/shop/payment-methods">${t("cart.addFirstPayment")}</a>
      </div>
    `;
    return;
  }

  cartPaymentSummaryNode.innerHTML = `
    <div class="shop-cart-item">
      <div>
        <strong>${defaultMethod.provider} **** ${defaultMethod.last4}</strong>
        <p class="sidebar-copy">${defaultMethod.cardholderName} | ${defaultMethod.expiryMonth}/${defaultMethod.expiryYear}</p>
      </div>
      <span class="pill">${defaultMethod.isDefault ? t("cart.defaultBadge") : t("cart.savedBadge")}</span>
    </div>
  `;
}

async function loadPage() {
  const [cartData, paymentData] = await Promise.all([
    request("/api/shop/cart", { headers: {} }),
    request("/api/shop/payment-methods", { headers: {} })
  ]);

  renderCart(cartData.items || []);
  renderPaymentSummary(paymentData.items || []);
}

document.addEventListener("cya:language-changed", () => {
  loadPage().catch(() => {});
});

document.addEventListener("DOMContentLoaded", () => {
  loadPage().catch(() => {
    cartPaymentSummaryNode.innerHTML = `<p class="sidebar-copy">${t("cart.paymentLoadError")}</p>`;
  });
});
