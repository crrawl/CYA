const heroBadgeNode = document.getElementById("home-hero-badge");
const heroTitleNode = document.getElementById("home-hero-title");
const heroTextNode = document.getElementById("home-hero-text");
const announcementNode = document.getElementById("home-announcement");
const liveGridNode = document.getElementById("home-live-grid");
const postsNode = document.getElementById("home-posts");
const featuredProductsNode = document.getElementById("home-featured-products");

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

async function request(url) {
  const response = await fetch(url, {
    credentials: "same-origin"
  });
  const data = await readJson(response);
  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }
  return data;
}

function renderLiveDesk(settings, stats) {
  const cards = [
    {
      index: "01",
      title: settings.support_status || "Responding within SLA",
      text: settings.response_sla || "Average triage reply in under one hour."
    },
    {
      index: "02",
      title: settings.active_assessments || "0 active engagements",
      text: `${stats.clients || 0} registered platform users and active client operators in the environment.`
    },
    {
      index: "03",
      title: settings.next_window || "Next onboarding window not set",
      text: `${stats.orders || 0} storefront orders and ${stats.advisories || 0} public advisories tracked through the platform.`
    }
  ];

  liveGridNode.innerHTML = cards.map((card) => `
    <div class="process-step">
      <span class="process-index">${card.index}</span>
      <div>
        <h3>${card.title}</h3>
        <p>${card.text}</p>
      </div>
    </div>
  `).join("");
}

function renderPosts(posts) {
  postsNode.innerHTML = posts.map((post) => `
    <div class="process-step">
      <span class="process-index">${String(post.id).padStart(2, "0")}</span>
      <div>
        <h3>${post.title}</h3>
        <p>Published by ${post.authorUsername}</p>
        <a class="link-button" href="/blog">Open in knowledge hub</a>
      </div>
    </div>
  `).join("") || `<p class="sidebar-copy">No advisories published yet.</p>`;
}

function renderFeaturedProducts(products) {
  featuredProductsNode.innerHTML = products.map((product) => `
    <article class="glass-panel shop-product-card">
      <a class="shop-product-link" href="/shop/products/${product.id}">
        <img class="shop-product-image" src="${window.CYA_SHOP_UI.getShopImagePath(product)}" alt="${window.CYA_SHOP_UI.getShopImageAlt(product)}" />
      </a>
      <div class="shop-product-rating">
        <span>${"*".repeat(5)}</span>
        <span class="sidebar-copy">${(Number(product.rating || 0) / 10).toFixed(1)} | ${product.reviewCount} reviews</span>
      </div>
      <a class="shop-product-title" href="/shop/products/${product.id}"><h3>${product.title}</h3></a>
      <p>${product.description}</p>
      <div class="shop-product-footer">
        <strong>${euroFromCents(product.priceCents)}</strong>
        <a class="ghost-button nav-link" href="/shop/products/${product.id}">View Product</a>
      </div>
    </article>
  `).join("");
}

async function loadHome() {
  const data = await request("/api/site/overview");
  const settings = data.settings || {};

  if (heroBadgeNode) {
    heroBadgeNode.textContent = settings.hero_badge || heroBadgeNode.textContent;
  }
  if (heroTitleNode) {
    heroTitleNode.textContent = settings.hero_title || heroTitleNode.textContent;
  }
  if (heroTextNode) {
    heroTextNode.textContent = settings.hero_text || heroTextNode.textContent;
  }
  if (announcementNode) {
    announcementNode.textContent = settings.announcement || "";
  }

  renderLiveDesk(settings, data.stats || {});
  renderPosts(data.latestPosts || []);
  renderFeaturedProducts(data.featuredProducts || []);
}

document.addEventListener("DOMContentLoaded", () => {
  loadHome().catch(() => {});
});

document.addEventListener("cya:language-changed", () => {
  loadHome().catch(() => {});
});
