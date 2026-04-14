const orderId = Number(new URLSearchParams(window.location.search).get("order"));
const titleNode = document.getElementById("checkout-success-title");
const copyNode = document.getElementById("checkout-success-copy");
const itemsNode = document.getElementById("checkout-success-items");
const metaNode = document.getElementById("checkout-success-meta");
const formsNode = document.getElementById("checkout-review-forms");
const reviewMessageNode = document.getElementById("checkout-review-message");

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

function renderOrder(order) {
  titleNode.textContent = `Order #${order.id} confirmed.`;
  copyNode.textContent = `Your order was placed successfully and is currently marked as ${order.status}.`;

  itemsNode.innerHTML = order.items.map((item) => `
    <div class="shop-cart-item">
      <img class="shop-cart-thumb" src="${window.CYA_SHOP_UI.getShopImagePath(item.product)}" alt="${window.CYA_SHOP_UI.getShopImageAlt(item.product)}" />
      <div class="shop-cart-copy">
        <strong>${item.product.title}</strong>
        <p class="sidebar-copy">${item.quantity} pcs | ${euroFromCents(item.lineTotalCents)}</p>
      </div>
    </div>
  `).join("");

  metaNode.innerHTML = `
    <div class="admin-kv-row"><span>Payment</span><strong>${order.provider} **** ${order.last4}</strong></div>
    <div class="admin-kv-row"><span>Shipping</span><strong>${order.shippingMethod}</strong></div>
    <div class="admin-kv-row"><span>Recipient</span><strong>${order.recipientName}</strong></div>
    <div class="admin-kv-row"><span>Address</span><strong>${order.lineOne}, ${order.city}, ${order.postalCode}, ${order.country}</strong></div>
    <div class="admin-kv-row"><span>Total</span><strong>${euroFromCents(order.totalCents)}</strong></div>
  `;

  formsNode.innerHTML = order.items.map((item) => `
    <form class="process-step checkout-review-form" data-product-id="${item.product.id}">
      <span class="process-index">${item.quantity}x</span>
      <div>
        <h3>${item.product.title}</h3>
        <div class="shop-form-row">
          <label>
            <span>Rating</span>
            <select name="rating" class="lang-select">
              <option value="5">5</option>
              <option value="4">4</option>
              <option value="3">3</option>
              <option value="2">2</option>
              <option value="1">1</option>
            </select>
          </label>
        </div>
        <label>
          <span>Review</span>
          <textarea name="content" placeholder="Share how the product performed in your lab or field workflow." required></textarea>
        </label>
        <button class="primary-button" type="submit">Submit review</button>
      </div>
    </form>
  `).join("");

  formsNode.querySelectorAll(".checkout-review-form").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const formData = new FormData(form);
      reviewMessageNode.textContent = "Saving review...";
      reviewMessageNode.classList.remove("is-error");

      try {
        await request("/api/shop/reviews", {
          method: "POST",
          body: JSON.stringify({
            productId: Number(form.getAttribute("data-product-id")),
            rating: Number(formData.get("rating")),
            content: formData.get("content")
          })
        });
        reviewMessageNode.textContent = "Review saved successfully.";
        form.reset();
      } catch (error) {
        reviewMessageNode.textContent = error.message;
        reviewMessageNode.classList.add("is-error");
      }
    });
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  if (!orderId) {
    titleNode.textContent = "Order not found.";
    return;
  }

  try {
    const data = await request(`/api/shop/orders/${orderId}`);
    renderOrder(data.order);
  } catch (error) {
    titleNode.textContent = "Order unavailable.";
    copyNode.textContent = error.message;
  }
});
