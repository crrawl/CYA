const productId = Number(window.location.pathname.split("/").pop());

const productImage = document.getElementById("product-image");
const productBadge = document.getElementById("product-badge");
const productTitle = document.getElementById("product-title");
const productDescription = document.getElementById("product-description");
const productPrice = document.getElementById("product-price");
const productStock = document.getElementById("product-stock");
const productShipping = document.getElementById("product-shipping");
const productRating = document.getElementById("product-rating");
const productWishlist = document.getElementById("product-wishlist");
const productAddCart = document.getElementById("product-add-cart");
const productDetailCopy = document.getElementById("product-detail-copy");
const productRatingSummary = document.getElementById("product-rating-summary");
const productReviews = document.getElementById("product-reviews");
const productGallery = document.getElementById("product-gallery");

const PRODUCT_CONTENT = {
  "wifi-pineapple-nano": {
    details: [
      "Compact wireless assessment unit built for internal lab exercises, conference demos and client-side Wi-Fi validation engagements.",
      "Designed for operators who need quick deployment, lightweight field carry and clear signal coverage during short on-site windows.",
      "Recommended for wireless baselining, captive portal simulations and awareness training with security teams."
    ],
    reviews: [
      { name: "Andris K.", role: "Red Team Lead", rating: 5, text: "Perfect for short external assessments. Boots fast and fits into our standard field case." },
      { name: "Marta V.", role: "Security Engineer", rating: 4, text: "Good starter platform for wireless labs. We use it in onboarding workshops and internal demos." },
      { name: "Juris S.", role: "Consultant", rating: 5, text: "Stable in travel setups and easy to explain to clients during findings walkthroughs." }
    ]
  },
  "proxmark-rfid-kit": {
    details: [
      "Badge research toolkit focused on controlled access testing, training labs and badge cloning awareness demonstrations.",
      "Useful when engagements include physical controls, office access paths and social engineering simulations.",
      "Works best for teams that need a portable RFID setup with tags, adapters and clear transport packaging."
    ],
    reviews: [
      { name: "Elina R.", role: "Physical Security Tester", rating: 5, text: "The included kit feels complete and saves time before badge-focused exercises." },
      { name: "Roberts T.", role: "Adversary Simulation Operator", rating: 4, text: "Very solid training set. Carry case and tag selection are especially useful." }
    ]
  },
  "usb-payload-pack": {
    details: [
      "Curated awareness pack for controlled payload demonstrations and phishing workshops in lab-safe conditions.",
      "Often used by security teams to simulate risky employee behavior and show how endpoint policy gaps can be abused.",
      "Compact enough for conference booths, internal training rooms and tabletop exercises."
    ],
    reviews: [
      { name: "Linda P.", role: "Awareness Trainer", rating: 5, text: "Makes phishing demo sessions much more believable and easier to run." },
      { name: "Oskars G.", role: "Pentest Analyst", rating: 4, text: "A good mixed pack for internal awareness scenarios and demo-day workshops." }
    ]
  }
};

let currentUser = null;
let product = null;
let wishlistIds = new Set();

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

function getProductContent(item) {
  return PRODUCT_CONTENT[item.slug] || {
    details: [
      "Operator-selected hardware prepared for security teams, internal labs and field validation workflows.",
      "Chosen for practical handling, repeatable training use and believable storefront presentation.",
      "Suitable for cyber range exercises, technical demos and controlled client-side simulations."
    ],
    reviews: [
      { name: "CYA Operator", role: "Lab Team", rating: 5, text: "Reliable product for repeatable internal exercises and workshop setups." },
      { name: "Field Tester", role: "Consultant", rating: 4, text: "Good packaging, believable workflow and fast integration into our loadout." }
    ]
  };
}

function renderWishlistState() {
  const isSaved = wishlistIds.has(product?.id);
  productWishlist.innerHTML = isSaved ? "&hearts;" : "&#9825;";
  productWishlist.classList.toggle("is-active", isSaved);
}

function renderDetailCopy(content) {
  productDetailCopy.innerHTML = content.details.map((paragraph) => `<p>${paragraph}</p>`).join("");
}

function renderReviewSummary(content) {
  const average = (Number(product.rating || 45) / 10).toFixed(1);
  const sourceReviews = Array.isArray(product.reviews) && product.reviews.length
    ? product.reviews.map((review) => ({
        name: review.fullName || review.username,
        role: "Verified Buyer",
        rating: review.rating,
        text: review.content
      }))
    : content.reviews;

  productRatingSummary.innerHTML = `
    <div class="product-rating-number">${average}</div>
    <div class="product-rating-copy">
      <strong>${product.reviewCount} ${t("shop.reviews")}</strong>
      <p>${t("product.reviewSummary")}</p>
    </div>
  `;

  productReviews.innerHTML = sourceReviews.map((review) => `
    <article class="product-review-card">
      <div class="product-review-top">
        <div>
          <strong>${review.name}</strong>
          <p class="sidebar-copy">${review.role}</p>
        </div>
        <span class="pill">${"*".repeat(review.rating)}</span>
      </div>
      <p>${review.text}</p>
    </article>
  `).join("");
}

function renderGallery() {
  const images = [
    { src: window.CYA_SHOP_UI.getShopImagePath(product), caption: t("product.galleryMain") },
    { src: window.CYA_SHOP_UI.getShopImagePath(product), caption: t("product.galleryDesk") },
    { src: window.CYA_SHOP_UI.getShopImagePath(product), caption: t("product.galleryKit") }
  ];

  productGallery.innerHTML = images.map((image) => `
    <figure class="product-gallery-card">
      <img class="product-gallery-image" src="${image.src}" alt="${window.CYA_SHOP_UI.getShopImageAlt(product)}" />
      <figcaption>${image.caption}</figcaption>
    </figure>
  `).join("");
}

function renderProduct() {
  if (!product) {
    return;
  }

  const content = getProductContent(product);

  document.title = `CYA | ${product.title}`;
  productImage.src = window.CYA_SHOP_UI.getShopImagePath(product);
  productImage.alt = window.CYA_SHOP_UI.getShopImageAlt(product);
  productBadge.textContent = product.badge || t("shop.badgeDefault");
  productTitle.textContent = product.title;
  productDescription.textContent = product.description;
  productPrice.textContent = euroFromCents(product.priceCents);
  productStock.textContent = t("shop.stockLabel", { count: product.stockQty });
  productShipping.textContent = product.shippingLabel || "-";
  productRating.textContent = `${(Number(product.rating || 45) / 10).toFixed(1)} | ${product.reviewCount} ${t("shop.reviews")}`;
  renderWishlistState();
  renderDetailCopy(content);
  renderReviewSummary(content);
  renderGallery();
}

async function loadState() {
  try {
    const auth = await request("/api/auth/me", { headers: {} });
    currentUser = auth.user || null;
  } catch (_error) {
    currentUser = null;
  }

  product = await request(`/api/shop/products/${productId}`, { headers: {} });

  if (currentUser) {
    try {
      const wishlist = await request("/api/shop/wishlist", { headers: {} });
      wishlistIds = new Set((wishlist.items || []).map((item) => item.id));
    } catch (_error) {
      wishlistIds = new Set();
    }
  }

  renderProduct();
}

productAddCart?.addEventListener("click", async () => {
  if (!currentUser) {
    window.location.href = "/login";
    return;
  }

  await request("/api/shop/cart", {
    method: "POST",
    body: JSON.stringify({ productId: product.id, quantity: 1 })
  });
  window.CYA_SHOP_UI.showShopToast(t("shop.toastAdded", { title: product.title }));
});

productWishlist?.addEventListener("click", async () => {
  if (!currentUser) {
    window.location.href = "/login";
    return;
  }

  if (wishlistIds.has(product.id)) {
    const data = await request(`/api/shop/wishlist/${product.id}`, {
      method: "DELETE",
      headers: {}
    });
    wishlistIds = new Set((data.items || []).map((item) => item.id));
    renderWishlistState();
    return;
  }

  const data = await request("/api/shop/wishlist", {
    method: "POST",
    body: JSON.stringify({ productId: product.id })
  });
  wishlistIds = new Set((data.items || []).map((item) => item.id));
  renderWishlistState();
});

document.addEventListener("cya:language-changed", () => {
  renderProduct();
});

document.addEventListener("DOMContentLoaded", () => {
  loadState().catch(() => {
    productTitle.textContent = "Product not found";
  });
});
