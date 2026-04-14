const metricsNode = document.getElementById("admin-metrics");
const systemOverviewNode = document.getElementById("admin-system-overview");
const routeMapNode = document.getElementById("admin-route-map");
const dashboardOrdersNode = document.getElementById("admin-dashboard-orders");
const dashboardRolesNode = document.getElementById("admin-dashboard-roles");
const usersSummaryNode = document.getElementById("admin-users-summary");
const usersNode = document.getElementById("admin-users");
const usersRolesNode = document.getElementById("admin-users-roles");
const blogSummaryNode = document.getElementById("admin-blog-summary");
const blogPostsNode = document.getElementById("admin-blog-posts");
const blogCommentsNode = document.getElementById("admin-blog-comments");
const shopSummaryNode = document.getElementById("admin-shop-summary");
const shopProductsNode = document.getElementById("admin-shop-products");
const shopOrdersNode = document.getElementById("admin-shop-orders");
const shopMetaNode = document.getElementById("admin-shop-meta");
const ticketSummaryNode = document.getElementById("admin-ticket-summary");
const ticketsNode = document.getElementById("admin-tickets");

const siteForm = document.getElementById("admin-site-form");
const siteMessage = document.getElementById("admin-site-message");
const postForm = document.getElementById("admin-post-form");
const postMessage = document.getElementById("admin-post-message");
const productForm = document.getElementById("admin-product-form");
const productMessage = document.getElementById("admin-product-message");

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

function switchSection(section) {
  document.querySelectorAll("[data-admin-section]").forEach((button) => {
    button.classList.toggle("is-active", button.getAttribute("data-admin-section") === section);
  });

  document.querySelectorAll("[data-admin-panel]").forEach((panel) => {
    const isActive = panel.getAttribute("data-admin-panel") === section;
    panel.hidden = !isActive;
    panel.classList.toggle("is-active", isActive);
  });
}

function renderMiniCards(node, cards) {
  node.innerHTML = cards.map((card) => `
    <article class="admin-mini-card">
      <span class="metric-label">${card.label}</span>
      <strong class="metric-value">${card.value}</strong>
      <p class="sidebar-copy">${card.copy || ""}</p>
    </article>
  `).join("");
}

function renderMetrics(metrics) {
  const cards = [
    { label: t("admin.metricUsers"), value: metrics.users || 0 },
    { label: t("admin.metricPosts"), value: metrics.posts || 0 },
    { label: t("admin.metricComments"), value: metrics.comments || 0 },
    { label: t("admin.metricProducts"), value: metrics.products || 0 },
    { label: t("admin.metricOrders"), value: metrics.orders || 0 },
    { label: t("admin.metricInternal"), value: metrics.internalPosts || 0 },
    { label: t("admin.metricWishlist"), value: metrics.wishlistItems || 0 },
    { label: t("admin.metricPayments"), value: metrics.paymentMethods || 0 },
    { label: "Tickets", value: metrics.tickets || 0 }
  ];

  metricsNode.innerHTML = cards.map((card) => `
    <article class="metric-card admin-metric-card">
      <span class="metric-value">${card.value}</span>
      <span class="metric-label">${card.label}</span>
    </article>
  `).join("");
}

function renderSystemOverview(system) {
  const rows = [
    { label: "Application", value: system.appName },
    { label: "Auth mode", value: system.authMode },
    { label: "Database", value: system.database },
    { label: "Port", value: system.serverPort },
    { label: "Support", value: system.supportStatus || "-" },
    { label: "SLA", value: system.responseSla || "-" }
  ];

  systemOverviewNode.innerHTML = rows.map((row) => `
    <div class="admin-kv-row">
      <span>${row.label}</span>
      <strong>${row.value}</strong>
    </div>
  `).join("");
}

function renderRouteMap(system) {
  const routes = [...(system.publicRoutes || []), ...(system.privilegedRoutes || []), ...(system.apiRoutes || [])];
  routeMapNode.innerHTML = routes.map((route) => `<span class="pill">${route}</span>`).join("");
}

function renderRoleList(node, items) {
  node.innerHTML = items.map((item) => `
    <div class="admin-list-item">
      <div><strong>${item.role}</strong></div>
      <span class="pill">${item.count}</span>
    </div>
  `).join("") || `<p class="sidebar-copy">${t("admin.emptyRoles")}</p>`;
}

function renderDashboardOrders(items) {
  dashboardOrdersNode.innerHTML = items.map((item) => `
    <div class="admin-list-item">
      <div>
        <strong>#${item.id} | ${item.username}</strong>
        <p class="sidebar-copy">${item.shippingMethod} | ${item.status}</p>
      </div>
      <span class="pill">${euroFromCents(item.totalCents)}</span>
    </div>
  `).join("") || `<p class="sidebar-copy">${t("admin.emptyOrders")}</p>`;
}

function renderUsers(items) {
  usersNode.innerHTML = items.map((item) => `
    <div class="admin-list-item admin-list-item-block">
      <div>
        <strong>${item.fullName || item.username}</strong>
        <p class="sidebar-copy">${item.username} | ${item.email}</p>
        <p class="sidebar-copy">${t("admin.userMeta", { posts: item.postCount, comments: item.commentCount, orders: item.orderCount })}</p>
      </div>
      <div class="admin-inline-actions">
        <select data-user-role="${item.id}" class="lang-select admin-inline-select">
          ${["user", "support", "intern", "admin"].map((role) => `<option value="${role}" ${item.role === role ? "selected" : ""}>${role}</option>`).join("")}
        </select>
      </div>
    </div>
  `).join("") || `<p class="sidebar-copy">${t("admin.emptyUsers")}</p>`;

  usersNode.querySelectorAll("[data-user-role]").forEach((select) => {
    select.addEventListener("change", async () => {
      const userId = Number(select.getAttribute("data-user-role"));
      await request(`/api/admin/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ role: select.value })
      });
      await loadUsers();
      await loadOverview();
    });
  });
}

function renderBlogPosts(items) {
  blogPostsNode.innerHTML = items.map((item) => `
    <div class="admin-list-item admin-list-item-block">
      <div>
        <strong>${item.title}</strong>
        <p class="sidebar-copy">${item.username} | ${t("admin.postMeta", { comments: item.commentCount })}</p>
        <p class="sidebar-copy">${item.content}</p>
      </div>
      <div class="admin-inline-actions">
        <span class="pill">${item.isInternal ? t("blog.internal") : t("blog.public")}</span>
        <button class="ghost-button" type="button" data-delete-post="${item.id}">${t("blog.delete")}</button>
      </div>
    </div>
  `).join("") || `<p class="sidebar-copy">${t("admin.emptyPosts")}</p>`;

  blogPostsNode.querySelectorAll("[data-delete-post]").forEach((button) => {
    button.addEventListener("click", async () => {
      await request(`/api/admin/posts/${Number(button.getAttribute("data-delete-post"))}`, {
        method: "DELETE",
        headers: {}
      });
      await loadBlog();
      await loadOverview();
    });
  });
}

function renderBlogComments(items) {
  blogCommentsNode.innerHTML = items.map((item) => `
    <div class="admin-list-item admin-list-item-block">
      <div>
        <strong>${item.username}</strong>
        <p class="sidebar-copy">${item.postTitle}</p>
        <p class="sidebar-copy">${item.content}</p>
      </div>
      <button class="ghost-button" type="button" data-delete-comment="${item.id}">${t("blog.deleteComment")}</button>
    </div>
  `).join("") || `<p class="sidebar-copy">${t("admin.emptyComments")}</p>`;

  blogCommentsNode.querySelectorAll("[data-delete-comment]").forEach((button) => {
    button.addEventListener("click", async () => {
      await request(`/api/admin/comments/${Number(button.getAttribute("data-delete-comment"))}`, {
        method: "DELETE",
        headers: {}
      });
      await loadBlog();
      await loadOverview();
    });
  });
}

function renderShopProducts(items) {
  shopProductsNode.innerHTML = items.map((item) => `
    <div class="admin-list-item admin-list-item-block">
      <div>
        <strong>${item.title}</strong>
        <p class="sidebar-copy">${item.category} | ${euroFromCents(item.priceCents)} | stock ${item.stockQty}</p>
        <p class="sidebar-copy">${t("admin.productMeta", { stock: item.stockQty, carts: item.cartCount, saved: item.wishlistCount })}</p>
      </div>
      <button class="ghost-button" type="button" data-delete-product="${item.id}">${t("blog.delete")}</button>
    </div>
  `).join("") || `<p class="sidebar-copy">${t("admin.emptyProducts")}</p>`;

  shopProductsNode.querySelectorAll("[data-delete-product]").forEach((button) => {
    button.addEventListener("click", async () => {
      await request(`/api/admin/products/${Number(button.getAttribute("data-delete-product"))}`, {
        method: "DELETE",
        headers: {}
      });
      await loadShop();
      await loadOverview();
    });
  });
}

function renderShopOrders(items) {
  shopOrdersNode.innerHTML = items.map((item) => `
    <div class="admin-list-item admin-list-item-block">
      <div>
        <strong>#${item.id} | ${item.username}</strong>
        <p class="sidebar-copy">${item.shippingMethod}</p>
      </div>
      <div class="admin-inline-actions">
        <span class="pill">${euroFromCents(item.totalCents)}</span>
        <select data-order-status="${item.id}" class="lang-select admin-inline-select">
          ${["confirmed", "packed", "shipped", "delivered", "cancelled"].map((status) => `<option value="${status}" ${item.status === status ? "selected" : ""}>${status}</option>`).join("")}
        </select>
      </div>
    </div>
  `).join("") || `<p class="sidebar-copy">${t("admin.emptyOrders")}</p>`;

  shopOrdersNode.querySelectorAll("[data-order-status]").forEach((select) => {
    select.addEventListener("change", async () => {
      const orderId = Number(select.getAttribute("data-order-status"));
      await request(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: select.value })
      });
      await loadShop();
      await loadOverview();
    });
  });
}

function renderShopMeta(summary) {
  shopMetaNode.innerHTML = `
    <div class="admin-list-item">
      <div>
        <strong>${t("admin.shippingAddresses")}</strong>
        <p class="sidebar-copy">${t("admin.shippingAddressesText")}</p>
      </div>
      <span class="pill">${summary.shippingAddresses || 0}</span>
    </div>
    <div class="admin-list-item">
      <div>
        <strong>${t("admin.metricPayments")}</strong>
        <p class="sidebar-copy">${t("admin.paymentCoverage")}</p>
      </div>
      <span class="pill">${summary.paymentMethods || 0}</span>
    </div>
  `;
}

function renderTickets(items) {
  ticketsNode.innerHTML = items.map((item) => `
    <div class="admin-list-item admin-list-item-block">
      <div>
        <strong>#${item.id} | ${item.subject}</strong>
        <p class="sidebar-copy">${item.fullName} | ${item.email}</p>
        <p class="sidebar-copy">${item.message}</p>
      </div>
      <div class="admin-inline-actions">
        <a class="ghost-button nav-link" href="/ticket/${item.id}" target="_blank" rel="noreferrer">Open</a>
        <select data-ticket-status="${item.id}" class="lang-select admin-inline-select">
          ${["open", "in_progress", "closed"].map((status) => `<option value="${status}" ${item.status === status ? "selected" : ""}>${status}</option>`).join("")}
        </select>
      </div>
    </div>
  `).join("") || `<p class="sidebar-copy">No tickets found.</p>`;

  ticketsNode.querySelectorAll("[data-ticket-status]").forEach((select) => {
    select.addEventListener("change", async () => {
      const ticketId = Number(select.getAttribute("data-ticket-status"));
      await request(`/api/admin/tickets/${ticketId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: select.value })
      });
      await loadTickets();
      await loadOverview();
    });
  });
}

function fillSiteForm(settings) {
  if (!siteForm) {
    return;
  }

  Object.entries(settings || {}).forEach(([key, value]) => {
    const input = siteForm.elements.namedItem(key);
    if (input) {
      input.value = value;
    }
  });
}

async function loadOverview() {
  const data = await request("/api/admin/overview");
  renderMetrics(data.metrics || {});
  renderSystemOverview(data.system || {});
  renderRouteMap(data.system || {});
  renderDashboardOrders(data.recentOrders || []);
  renderRoleList(dashboardRolesNode, data.roleBreakdown || []);
  fillSiteForm(data.settings || {});
}

async function loadUsers() {
  const data = await request("/api/admin/users");
  renderMiniCards(usersSummaryNode, [
    { label: t("admin.metricUsers"), value: data.summary?.totalUsers || 0, copy: t("admin.usersSummaryA") },
    { label: t("admin.usersPhones"), value: data.summary?.usersWithPhone || 0, copy: t("admin.usersSummaryB") },
    { label: t("admin.usersAvatars"), value: data.summary?.usersWithAvatar || 0, copy: t("admin.usersSummaryC") },
    { label: t("admin.usersBuyers"), value: data.summary?.usersWithOrders || 0, copy: t("admin.usersSummaryD") }
  ]);
  renderUsers(data.items || []);
  renderRoleList(usersRolesNode, data.roles || []);
}

async function loadBlog() {
  const data = await request("/api/admin/blog");
  renderMiniCards(blogSummaryNode, [
    { label: t("admin.metricPosts"), value: data.summary?.totalPosts || 0, copy: t("admin.blogSummaryA") },
    { label: t("admin.metricInternal"), value: data.summary?.internalPosts || 0, copy: t("admin.blogSummaryB") },
    { label: t("admin.metricComments"), value: data.summary?.totalComments || 0, copy: t("admin.blogSummaryC") }
  ]);
  renderBlogPosts(data.posts || []);
  renderBlogComments(data.comments || []);
}

async function loadShop() {
  const data = await request("/api/admin/shop");
  renderMiniCards(shopSummaryNode, [
    { label: t("admin.metricProducts"), value: data.summary?.totalProducts || 0, copy: t("admin.shopSummaryA") },
    { label: t("admin.metricOrders"), value: data.summary?.totalOrders || 0, copy: t("admin.shopSummaryB") },
    { label: t("admin.metricWishlist"), value: data.summary?.wishlistItems || 0, copy: t("admin.shopSummaryC") },
    { label: t("admin.metricPayments"), value: data.summary?.paymentMethods || 0, copy: t("admin.shopSummaryD") }
  ]);
  renderShopProducts(data.products || []);
  renderShopOrders(data.orders || []);
  renderShopMeta(data.summary || {});
}

async function loadTickets() {
  const data = await request("/api/admin/tickets");
  renderMiniCards(ticketSummaryNode, [
    { label: "Tickets", value: data.summary?.totalTickets || 0, copy: "Total client requests currently stored." },
    { label: "Open", value: data.summary?.openTickets || 0, copy: "Requests waiting on support action or currently being handled." },
    { label: "Closed", value: data.summary?.closedTickets || 0, copy: "Resolved or archived support requests." }
  ]);
  renderTickets(data.items || []);
}

async function loadAll() {
  await Promise.all([loadOverview(), loadUsers(), loadBlog(), loadShop(), loadTickets()]);
}

siteForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  siteMessage.textContent = "Saving site settings...";
  siteMessage.classList.remove("is-error");

  try {
    const formData = new FormData(siteForm);
    const payload = Object.fromEntries(formData.entries());
    const data = await request("/api/admin/site-settings", {
      method: "PATCH",
      body: JSON.stringify(payload)
    });
    fillSiteForm(data.settings || {});
    siteMessage.textContent = "Site settings updated.";
    await loadOverview();
  } catch (error) {
    siteMessage.textContent = error.message;
    siteMessage.classList.add("is-error");
  }
});

postForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  postMessage.textContent = "Publishing post...";
  postMessage.classList.remove("is-error");

  try {
    const formData = new FormData(postForm);
    await request("/api/admin/posts", {
      method: "POST",
      body: JSON.stringify({
        title: formData.get("title"),
        content: formData.get("content"),
        isInternal: formData.get("isInternal") === "on"
      })
    });
    postForm.reset();
    postMessage.textContent = "Post published.";
    await loadBlog();
    await loadOverview();
  } catch (error) {
    postMessage.textContent = error.message;
    postMessage.classList.add("is-error");
  }
});

productForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  productMessage.textContent = "Creating product...";
  productMessage.classList.remove("is-error");

  try {
    const formData = new FormData(productForm);
    await request("/api/admin/products", {
      method: "POST",
      body: JSON.stringify({
        title: formData.get("title"),
        slug: formData.get("slug"),
        description: formData.get("description"),
        category: formData.get("category"),
        priceCents: Number(formData.get("priceCents")),
        stockQty: Number(formData.get("stockQty")),
        badge: formData.get("badge"),
        shippingLabel: formData.get("shippingLabel"),
        isFeatured: formData.get("isFeatured") === "on"
      })
    });
    productForm.reset();
    productMessage.textContent = "Product created.";
    await loadShop();
    await loadOverview();
  } catch (error) {
    productMessage.textContent = error.message;
    productMessage.classList.add("is-error");
  }
});

document.querySelectorAll("[data-admin-section]").forEach((button) => {
  button.addEventListener("click", () => {
    switchSection(button.getAttribute("data-admin-section"));
  });
});

document.addEventListener("cya:language-changed", () => {
  loadAll().catch(() => {});
});

document.addEventListener("DOMContentLoaded", () => {
  switchSection("dashboard");
  loadAll().catch(() => {
    metricsNode.innerHTML = `<p class="sidebar-copy">${t("admin.loadError")}</p>`;
  });
});
