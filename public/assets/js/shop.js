const grid = document.getElementById("featured-grid");
const searchInput = document.getElementById("shop-search");
const sortSelect = document.getElementById("shop-sort");
const authHint = document.getElementById("shop-auth-hint");
const cartItems = document.getElementById("cart-items");
const cartTotal = document.getElementById("cart-total");
const wishlistItems = document.getElementById("wishlist-items");
const wishlistTotal = document.getElementById("wishlist-total");

let currentCategory = "all";
let currentUser = null;
let products = [];
let cart = [];
let wishlist = [];

function setText(selector, value) {
  document.querySelectorAll(selector).forEach((node) => {
    node.textContent = value;
  });
}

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

async function loadAuthState() {
  try {
    const data = await request("/api/auth/me", { headers: {} });
    currentUser = data.user || null;
  } catch (_error) {
    currentUser = null;
  }
}

async function loadProducts() {
  const params = new URLSearchParams();
  if (currentCategory !== "all") {
    params.set("category", currentCategory);
  }

  const query = String(searchInput?.value || "").trim();
  if (query) {
    params.set("q", query);
  }

  params.set("sort", sortSelect?.value || "featured");
  const data = await request(`/api/shop/products?${params.toString()}`, {
    headers: {}
  });
  products = data.products || [];
}

async function loadCart() {
  if (!currentUser) {
    cart = [];
    return;
  }

  const data = await request("/api/shop/cart", { headers: {} });
  cart = data.items || [];
}

async function loadWishlist() {
  if (!currentUser) {
    wishlist = [];
    return;
  }

  const data = await request("/api/shop/wishlist", { headers: {} });
  wishlist = data.items || [];
}

function isWishlisted(productId) {
  return wishlist.some((item) => item.id === productId);
}

function wishlistIcon(productId) {
  return isWishlisted(productId) ? "&hearts;" : "&#9825;";
}

function renderProducts() {
  grid.innerHTML = products.map((product) => `
    <article class="glass-panel shop-product-card">
      <div class="shop-product-top">
        <span class="pill">${product.badge || t("shop.badgeDefault")}</span>
        <button class="icon-button ${isWishlisted(product.id) ? "is-active" : ""}" type="button" data-wishlist="${product.id}" aria-label="${t("shop.wishlist")}">${wishlistIcon(product.id)}</button>
      </div>
      <a class="shop-product-link" href="/shop/products/${product.id}">
        <img class="shop-product-image" src="${window.CYA_SHOP_UI.getShopImagePath(product)}" alt="${window.CYA_SHOP_UI.getShopImageAlt(product)}" />
      </a>
      <div class="shop-product-rating">
        <span>${"*".repeat(5)}</span>
        <span class="sidebar-copy">${(Number(product.rating || 45) / 10).toFixed(1)} | ${product.reviewCount} ${t("shop.reviews")}</span>
      </div>
      <a class="shop-product-title" href="/shop/products/${product.id}"><h3>${product.title}</h3></a>
      <p>${product.description}</p>
      <div class="shop-product-meta">
        <span class="sidebar-copy">${t("shop.stockLabel", { count: product.stockQty })}</span>
        <span class="sidebar-copy">${t(`shop.category.${product.category}`)}</span>
      </div>
      <div class="shop-product-footer">
        <strong>${euroFromCents(product.priceCents)}</strong>
        <div class="shop-product-actions">
          <a class="ghost-button nav-link" href="/shop/products/${product.id}">${t("shop.viewProduct")}</a>
          <button class="primary-button" type="button" data-add-cart="${product.id}">${t("shop.addToCart")}</button>
        </div>
      </div>
    </article>
  `).join("");

  grid.querySelectorAll("[data-add-cart]").forEach((button) => {
    button.addEventListener("click", async () => {
      const productId = Number(button.getAttribute("data-add-cart"));
      await addToCart(productId);
    });
  });

  grid.querySelectorAll("[data-wishlist]").forEach((button) => {
    button.addEventListener("click", async () => {
      const productId = Number(button.getAttribute("data-wishlist"));
      await toggleWishlist(productId);
    });
  });
}

function renderCart() {
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  setText("[data-shop-cart-count]", String(itemCount));

  if (!cart.length) {
    cartItems.innerHTML = `<p class="sidebar-copy">${t("shop.cartEmpty")}</p>`;
    cartTotal.textContent = euroFromCents(0);
    return;
  }

  cartItems.innerHTML = cart.map((item) => `
    <div class="shop-cart-item">
      <img class="shop-cart-thumb" src="${window.CYA_SHOP_UI.getShopImagePath(item.product)}" alt="${window.CYA_SHOP_UI.getShopImageAlt(item.product)}" />
      <div class="shop-cart-copy">
        <strong>${item.product.title}</strong>
        <p class="sidebar-copy">${euroFromCents(item.product.priceCents)} | ${t("shop.qtyLabel", { count: item.quantity })}</p>
      </div>
      <button class="link-button" type="button" data-remove-cart="${item.product.id}">${t("shop.remove")}</button>
    </div>
  `).join("");

  cartItems.querySelectorAll("[data-remove-cart]").forEach((button) => {
    button.addEventListener("click", async () => {
      await removeFromCart(Number(button.getAttribute("data-remove-cart")));
    });
  });

  const totalCents = cart.reduce((sum, item) => sum + item.lineTotalCents, 0);
  cartTotal.textContent = euroFromCents(totalCents);
}

function renderWishlist() {
  setText("[data-shop-wishlist-count]", String(wishlist.length));
  wishlistTotal.textContent = String(wishlist.length);

  if (!wishlist.length) {
    wishlistItems.innerHTML = `<p class="sidebar-copy">${t("shop.wishlistEmpty")}</p>`;
    return;
  }

  wishlistItems.innerHTML = wishlist.map((item) => `
    <div class="shop-cart-item">
      <img class="shop-cart-thumb" src="${window.CYA_SHOP_UI.getShopImagePath(item)}" alt="${window.CYA_SHOP_UI.getShopImageAlt(item)}" />
      <div class="shop-cart-copy">
        <strong>${item.title}</strong>
        <p class="sidebar-copy">${euroFromCents(item.priceCents)} | ${item.shippingLabel || ""}</p>
      </div>
      <button class="link-button" type="button" data-remove-wishlist="${item.id}">${t("shop.remove")}</button>
    </div>
  `).join("");

  wishlistItems.querySelectorAll("[data-remove-wishlist]").forEach((button) => {
    button.addEventListener("click", async () => {
      await removeFromWishlist(Number(button.getAttribute("data-remove-wishlist")));
    });
  });
}

function renderAuthHint() {
  authHint.textContent = currentUser ? t("shop.authReady", { name: currentUser.username }) : t("shop.authHint");
}

async function addToCart(productId, quantity = 1) {
  if (!currentUser) {
    window.location.href = "/login";
    return;
  }

  const data = await request("/api/shop/cart", {
    method: "POST",
    body: JSON.stringify({ productId, quantity })
  });
  cart = data.items || [];
  renderCart();

  const product = products.find((item) => item.id === productId) || cart.find((item) => item.product.id === productId)?.product;
  window.CYA_SHOP_UI.showShopToast(t("shop.toastAdded", { title: product?.title || t("shop.cart") }));
}

async function removeFromCart(productId) {
  const data = await request(`/api/shop/cart/${productId}`, {
    method: "DELETE",
    headers: {}
  });
  cart = data.items || [];
  renderCart();
}

async function toggleWishlist(productId) {
  if (!currentUser) {
    window.location.href = "/login";
    return;
  }

  if (isWishlisted(productId)) {
    await removeFromWishlist(productId);
    return;
  }

  const data = await request("/api/shop/wishlist", {
    method: "POST",
    body: JSON.stringify({ productId })
  });
  wishlist = data.items || [];
  renderWishlist();
  renderProducts();
}

async function removeFromWishlist(productId) {
  const data = await request(`/api/shop/wishlist/${productId}`, {
    method: "DELETE",
    headers: {}
  });
  wishlist = data.items || [];
  renderWishlist();
  renderProducts();
}

async function addBundle() {
  const data = await request("/api/shop/products/featured", { headers: {} });
  const bundleProducts = (data.products || []).slice(0, 3);

  for (const product of bundleProducts) {
    await addToCart(product.id, 1);
  }
}

async function refreshStore() {
  await loadProducts();
  renderProducts();
  renderCart();
  renderWishlist();
  renderAuthHint();
}

document.querySelectorAll("[data-category-filter]").forEach((button) => {
  button.addEventListener("click", async () => {
    currentCategory = button.getAttribute("data-category-filter") || "all";
    document.querySelectorAll("[data-category-filter]").forEach((node) => {
      node.classList.toggle("is-active", node === button);
    });
    await refreshStore();
  });
});

document.querySelectorAll("[data-shop-scroll]").forEach((button) => {
  button.addEventListener("click", () => {
    const target = document.querySelector(button.getAttribute("data-shop-scroll"));
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

document.querySelector("[data-bundle-add]")?.addEventListener("click", async () => {
  await addBundle();
});

searchInput?.addEventListener("input", async () => {
  await refreshStore();
});

sortSelect?.addEventListener("change", async () => {
  await refreshStore();
});

document.addEventListener("cya:language-changed", () => {
  renderProducts();
  renderCart();
  renderWishlist();
  renderAuthHint();
});

document.addEventListener("DOMContentLoaded", async () => {
  await loadAuthState();
  if (currentUser) {
    await Promise.all([loadCart(), loadWishlist()]);
  }
  await refreshStore();
});
