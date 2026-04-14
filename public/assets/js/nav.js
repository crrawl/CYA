async function readNavJson(response) {
  try {
    return await response.json();
  } catch (_error) {
    return {};
  }
}

function syncGuestLabels() {
  document.querySelectorAll('[data-auth-link="guest"]').forEach((node) => {
    node.textContent = "Login / Register";
  });
}

const COMMON_LINKS = [
  { href: "/blog", label: "Blog" },
  { href: "/shop", label: "Shop" }
];

function normalizePath(pathname) {
  if (!pathname || pathname === "/") {
    return "/";
  }

  return pathname.replace(/\/+$/, "") || "/";
}

function ensureBrandHomeLink() {
  document.querySelectorAll(".brand").forEach((brand) => {
    if (brand.dataset.homeBound === "true") {
      return;
    }

    brand.dataset.homeBound = "true";
    brand.style.cursor = "pointer";
    brand.setAttribute("role", "link");
    brand.setAttribute("tabindex", "0");
    brand.setAttribute("aria-label", "Home");

    const goHome = () => {
      window.location.href = "/";
    };

    brand.addEventListener("click", goHome);
    brand.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        goHome();
      }
    });
  });
}

function pruneNavigation() {
  const currentPath = normalizePath(window.location.pathname);

  document.querySelectorAll('.nav-actions a[href], .admin-sidebar-links a[href]').forEach((link) => {
    const href = link.getAttribute("href");
    if (!href) {
      return;
    }

    const normalizedHref = normalizePath(href);
    if (normalizedHref === "/" || normalizedHref === currentPath) {
      link.remove();
    }
  });
}

function ensureCommonNavLinks() {
  document.querySelectorAll(".nav-actions").forEach((nav) => {
    const existingHrefs = new Set(
      Array.from(nav.querySelectorAll("a[href]")).map((link) => link.getAttribute("href"))
    );

    const firstAuthNode =
      nav.querySelector('[data-auth-link="admin"]') ||
      nav.querySelector('[data-auth-link="user"]') ||
      nav.querySelector('[data-auth-link="guest"]') ||
      nav.querySelector("[data-logout-button]");

    COMMON_LINKS.forEach((item) => {
      if (existingHrefs.has(item.href)) {
        return;
      }

      const link = document.createElement("a");
      link.className = "ghost-button nav-link";
      link.href = item.href;
      link.textContent = item.label;

      if (firstAuthNode) {
        nav.insertBefore(link, firstAuthNode);
      } else {
        nav.appendChild(link);
      }
    });
  });
}

function ensureSupportFab() {
  if (document.querySelector(".support-fab")) {
    return;
  }

  const currentPath = window.location.pathname;
  if (currentPath.startsWith("/admin") || currentPath.startsWith("/ticket/")) {
    return;
  }

  const link = document.createElement("a");
  link.className = "support-fab";
  link.href = "/ticket/new";
  link.setAttribute("aria-label", "Support");
  link.title = "Support";
  link.innerHTML = `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 3C7.03 3 3 6.58 3 11c0 2.26 1.05 4.31 2.74 5.77V21l3.82-2.09c.47.06.95.09 1.44.09 4.97 0 9-3.58 9-8s-4.03-8-9-8Zm-4 7h8v2H8v-2Zm0-3h8v2H8V7Zm0 6h5v2H8v-2Z"></path>
    </svg>
  `;
  document.body.appendChild(link);
}

function ensureShopFabLinks() {
  const currentPath = normalizePath(window.location.pathname);
  const isShopSurface =
    currentPath === "/shop" || currentPath.startsWith("/shop/products/");

  if (!isShopSurface || document.querySelector(".shop-fab-stack")) {
    return;
  }

  const stack = document.createElement("div");
  stack.className = "shop-fab-stack";
  stack.innerHTML = `
    <a class="shop-fab-link" href="/shop/wishlist" aria-label="Wishlist">
      <span class="shop-fab-icon">&#9825;</span>
      <span class="shop-fab-label">Wishlist</span>
      <strong class="shop-fab-count" data-shop-wishlist-count>0</strong>
    </a>
    <a class="shop-fab-link" href="/shop/cart" aria-label="Cart">
      <span class="shop-fab-icon">&#128722;</span>
      <span class="shop-fab-label">Cart</span>
      <strong class="shop-fab-count" data-shop-cart-count>0</strong>
    </a>
  `;
  document.body.appendChild(stack);
}

async function initNavigation() {
  ensureBrandHomeLink();
  ensureCommonNavLinks();
  pruneNavigation();
  ensureSupportFab();
  ensureShopFabLinks();

  const guestLinks = document.querySelectorAll('[data-auth-link="guest"]');
  const userLinks = document.querySelectorAll('[data-auth-link="user"]');
  const adminLinks = document.querySelectorAll('[data-auth-link="admin"]');
  const logoutButtons = document.querySelectorAll("[data-logout-button]");

  let isAuthenticated = false;
  let isAdmin = false;

  try {
    const response = await fetch("/api/auth/me", {
      credentials: "same-origin"
    });
    const data = await readNavJson(response);
    isAuthenticated = Boolean(response.ok && data.user);
    isAdmin = Boolean(response.ok && data.user?.role === "admin");
  } catch (_error) {
    isAuthenticated = false;
    isAdmin = false;
  }

  guestLinks.forEach((node) => {
    node.hidden = isAuthenticated;
  });

  syncGuestLabels();

  userLinks.forEach((node) => {
    node.hidden = !isAuthenticated;
  });

  adminLinks.forEach((node) => {
    node.hidden = !isAdmin;
  });

  logoutButtons.forEach((button) => {
    button.addEventListener("click", async () => {
      await fetch("/api/logout", {
        method: "POST",
        credentials: "same-origin"
      });
      window.location.href = "/";
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initNavigation();
});

document.addEventListener("cya:language-changed", () => {
  syncGuestLabels();
});
