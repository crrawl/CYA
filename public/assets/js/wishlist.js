const wishlistPageItems = document.getElementById("wishlist-page-items");
const wishlistPageCount = document.getElementById("wishlist-page-count");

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

function renderWishlist(items) {
  wishlistPageCount.textContent = String(items.length);

  if (!items.length) {
    wishlistPageItems.innerHTML = `<p class="sidebar-copy">${t("shop.wishlistEmpty")}</p>`;
    return;
  }

  wishlistPageItems.innerHTML = items.map((item) => `
    <article class="glass-panel shop-product-card">
      <div class="shop-product-top">
        <span class="pill">${item.badge || t("shop.badgeDefault")}</span>
      </div>
      <a class="shop-product-link" href="/shop/products/${item.id}">
        <img class="shop-product-image" src="${window.CYA_SHOP_UI.getShopImagePath(item)}" alt="${window.CYA_SHOP_UI.getShopImageAlt(item)}" />
      </a>
      <a class="shop-product-title" href="/shop/products/${item.id}"><h3>${item.title}</h3></a>
      <p>${item.description}</p>
      <div class="shop-product-footer">
        <strong>${euroFromCents(item.priceCents)}</strong>
        <div class="shop-product-actions">
          <button class="ghost-button" type="button" data-remove-wishlist="${item.id}">${t("shop.remove")}</button>
          <button class="primary-button" type="button" data-move-cart="${item.id}">${t("wishlist.moveToCart")}</button>
        </div>
      </div>
    </article>
  `).join("");

  wishlistPageItems.querySelectorAll("[data-remove-wishlist]").forEach((button) => {
    button.addEventListener("click", async () => {
      const productId = Number(button.getAttribute("data-remove-wishlist"));
      const data = await request(`/api/shop/wishlist/${productId}`, {
        method: "DELETE",
        headers: {}
      });
      renderWishlist(data.items || []);
    });
  });

  wishlistPageItems.querySelectorAll("[data-move-cart]").forEach((button) => {
    button.addEventListener("click", async () => {
      const productId = Number(button.getAttribute("data-move-cart"));
      await request("/api/shop/cart", {
        method: "POST",
        body: JSON.stringify({ productId, quantity: 1 })
      });
      const data = await request(`/api/shop/wishlist/${productId}`, {
        method: "DELETE",
        headers: {}
      });
      window.CYA_SHOP_UI.showShopToast(t("shop.toastAdded", { title: items.find((item) => item.id === productId)?.title || t("shop.cart") }));
      renderWishlist(data.items || []);
    });
  });
}

async function loadPage() {
  const data = await request("/api/shop/wishlist", { headers: {} });
  renderWishlist(data.items || []);
}

document.addEventListener("cya:language-changed", () => {
  loadPage().catch(() => {});
});

document.addEventListener("DOMContentLoaded", () => {
  loadPage().catch(() => {});
});
