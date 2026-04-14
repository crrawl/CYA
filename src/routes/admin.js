const express = require("express");
const { all, get, run } = require("../lib/database");
const { parsePositiveInteger } = require("../lib/http");
const posts = require("../repositories/posts");
const shop = require("../repositories/shop");
const tickets = require("../repositories/tickets");

const router = express.Router();

function requireAdmin(req, res, next) {
  if (!req.user) {
    res.status(401).json({ error: "Login required." });
    return;
  }

  if (req.user.role !== "admin") {
    res.status(403).json({ error: "Admin access required." });
    return;
  }

  next();
}

function normalizeRole(value) {
  const role = String(value || "").trim().toLowerCase();
  return ["user", "support", "admin", "intern"].includes(role) ? role : null;
}

function toBoolean(value) {
  return value === true || value === "true" || value === 1 || value === "1" || value === "on";
}

async function readSiteSettings() {
  const rows = await all("SELECT setting_key AS settingKey, setting_value AS settingValue FROM site_settings");
  return rows.reduce((accumulator, row) => {
    accumulator[row.settingKey] = row.settingValue;
    return accumulator;
  }, {});
}

async function loadOverviewData() {
  const [
    userCount,
    postCount,
    commentCount,
    productCount,
    orderCount,
    internalPostCount,
    wishlistCount,
    paymentMethodCount,
    ticketCount
  ] = await Promise.all([
    get("SELECT COUNT(*) AS count FROM users"),
    get("SELECT COUNT(*) AS count FROM posts"),
    get("SELECT COUNT(*) AS count FROM comments"),
    get("SELECT COUNT(*) AS count FROM shop_products"),
    get("SELECT COUNT(*) AS count FROM shop_orders"),
    get("SELECT COUNT(*) AS count FROM posts WHERE is_internal = 1"),
    get("SELECT COUNT(*) AS count FROM wishlist_items"),
    get("SELECT COUNT(*) AS count FROM payment_methods"),
    get("SELECT COUNT(*) AS count FROM tickets")
  ]);

  const [recentOrders, roleBreakdown, settings] = await Promise.all([
    all(
      `SELECT
        shop_orders.id,
        shop_orders.status,
        shop_orders.total_cents AS totalCents,
        shop_orders.shipping_method AS shippingMethod,
        users.username
       FROM shop_orders
       JOIN users ON users.id = shop_orders.user_id
       ORDER BY shop_orders.created_at DESC, shop_orders.id DESC
       LIMIT 6`
    ),
    all(
      `SELECT role, COUNT(*) AS count
       FROM users
       GROUP BY role
       ORDER BY count DESC, role ASC`
    ),
    readSiteSettings()
  ]);

  return {
    metrics: {
      users: userCount?.count || 0,
      posts: postCount?.count || 0,
      comments: commentCount?.count || 0,
      products: productCount?.count || 0,
      orders: orderCount?.count || 0,
      internalPosts: internalPostCount?.count || 0,
      wishlistItems: wishlistCount?.count || 0,
      paymentMethods: paymentMethodCount?.count || 0,
      tickets: ticketCount?.count || 0
    },
    recentOrders,
    roleBreakdown,
    system: {
      appName: "CYA Web Platform",
      authMode: "JWT Cookie",
      database: "SQLite3",
      serverPort: process.env.PORT || 80,
      publicRoutes: ["/", "/blog", "/shop", "/shop/checkout", "/shop/checkout/success", "/ticket/new", "/ticket/:id"],
      privilegedRoutes: ["/admin", "/users/me"],
      apiRoutes: ["/api/auth/*", "/api/posts", "/api/comments", "/api/shop/*", "/api/admin/*"],
      supportStatus: settings.support_status || "",
      responseSla: settings.response_sla || ""
    },
    settings
  };
}

router.get("/admin/overview", requireAdmin, async (_req, res) => {
  try {
    res.json(await loadOverviewData());
  } catch (_error) {
    res.status(500).json({ error: "Failed to load admin overview." });
  }
});

router.get("/admin/site-settings", requireAdmin, async (_req, res) => {
  try {
    res.json({ settings: await readSiteSettings() });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load site settings." });
  }
});

router.patch("/admin/site-settings", requireAdmin, async (req, res) => {
  const entries = Object.entries(req.body || {}).filter(([, value]) => typeof value === "string");
  if (!entries.length) {
    res.status(400).json({ error: "No site settings provided." });
    return;
  }

  try {
    for (const [settingKey, settingValue] of entries) {
      await run(
        `INSERT INTO site_settings (setting_key, setting_value, updated_at)
         VALUES (?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(setting_key)
         DO UPDATE SET setting_value = excluded.setting_value, updated_at = CURRENT_TIMESTAMP`,
        [settingKey, settingValue.trim()]
      );
    }

    res.json({ settings: await readSiteSettings() });
  } catch (_error) {
    res.status(500).json({ error: "Failed to update site settings." });
  }
});

router.get("/admin/users", requireAdmin, async (_req, res) => {
  try {
    const [items, roleBreakdown, withPhone, withAvatar, withOrders] = await Promise.all([
      all(
        `SELECT
          users.id,
          users.username,
          users.role,
          users.email,
          users.full_name AS fullName,
          users.phone,
          users.created_at AS createdAt,
          COUNT(DISTINCT posts.id) AS postCount,
          COUNT(DISTINCT comments.id) AS commentCount,
          COUNT(DISTINCT shop_orders.id) AS orderCount
         FROM users
         LEFT JOIN posts ON posts.author_id = users.id
         LEFT JOIN comments ON comments.user_id = users.id
         LEFT JOIN shop_orders ON shop_orders.user_id = users.id
         GROUP BY users.id
         ORDER BY users.created_at DESC, users.id DESC`
      ),
      all(
        `SELECT role, COUNT(*) AS count
         FROM users
         GROUP BY role
         ORDER BY count DESC, role ASC`
      ),
      get("SELECT COUNT(*) AS count FROM users WHERE phone IS NOT NULL AND TRIM(phone) <> ''"),
      get("SELECT COUNT(*) AS count FROM users WHERE profile_image_path IS NOT NULL AND TRIM(profile_image_path) <> ''"),
      get("SELECT COUNT(DISTINCT user_id) AS count FROM shop_orders")
    ]);

    res.json({
      items,
      summary: {
        totalUsers: items.length,
        usersWithPhone: withPhone?.count || 0,
        usersWithAvatar: withAvatar?.count || 0,
        usersWithOrders: withOrders?.count || 0
      },
      roles: roleBreakdown
    });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load users." });
  }
});

router.patch("/admin/users/:id", requireAdmin, async (req, res) => {
  const userId = parsePositiveInteger(req.params.id);
  const role = normalizeRole(req.body.role);

  if (!userId || !role) {
    res.status(400).json({ error: "Valid user id and role are required." });
    return;
  }

  try {
    await run("UPDATE users SET role = ? WHERE id = ?", [role, userId]);
    res.json({ ok: true });
  } catch (_error) {
    res.status(500).json({ error: "Failed to update user role." });
  }
});

router.get("/admin/blog", requireAdmin, async (_req, res) => {
  try {
    const [postsList, comments, internalPosts, totalComments] = await Promise.all([
      all(
        `SELECT
          posts.id,
          posts.title,
          posts.content,
          posts.is_internal AS isInternal,
          posts.created_at AS createdAt,
          users.username,
          COUNT(comments.id) AS commentCount
         FROM posts
         JOIN users ON users.id = posts.author_id
         LEFT JOIN comments ON comments.post_id = posts.id
         GROUP BY posts.id
         ORDER BY posts.created_at DESC, posts.id DESC`
      ),
      all(
        `SELECT
          comments.id,
          comments.content,
          comments.created_at AS createdAt,
          users.username,
          posts.title AS postTitle
         FROM comments
         JOIN users ON users.id = comments.user_id
         JOIN posts ON posts.id = comments.post_id
         ORDER BY comments.created_at DESC, comments.id DESC
         LIMIT 8`
      ),
      get("SELECT COUNT(*) AS count FROM posts WHERE is_internal = 1"),
      get("SELECT COUNT(*) AS count FROM comments")
    ]);

    res.json({
      posts: postsList,
      comments,
      summary: {
        totalPosts: postsList.length,
        internalPosts: internalPosts?.count || 0,
        totalComments: totalComments?.count || 0
      }
    });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load blog admin data." });
  }
});

router.post("/admin/posts", requireAdmin, async (req, res) => {
  const title = String(req.body.title || "").trim();
  const content = String(req.body.content || "").trim();
  const isInternal = toBoolean(req.body.isInternal);

  if (!title || !content) {
    res.status(400).json({ error: "Title and content are required." });
    return;
  }

  try {
    const post = await posts.create({
      title,
      content,
      authorId: req.user.id,
      isInternal
    });
    res.status(201).json({ post });
  } catch (_error) {
    res.status(500).json({ error: "Failed to create post." });
  }
});

router.patch("/admin/posts/:id", requireAdmin, async (req, res) => {
  const postId = parsePositiveInteger(req.params.id);
  const title = String(req.body.title || "").trim();
  const content = String(req.body.content || "").trim();
  const isInternal = toBoolean(req.body.isInternal);

  if (!postId || !title || !content) {
    res.status(400).json({ error: "Valid post id, title and content are required." });
    return;
  }

  try {
    const post = await posts.update(postId, { title, content, isInternal });
    res.json({ post });
  } catch (_error) {
    res.status(500).json({ error: "Failed to update post." });
  }
});

router.delete("/admin/posts/:id", requireAdmin, async (req, res) => {
  const postId = parsePositiveInteger(req.params.id);
  if (!postId) {
    res.status(400).json({ error: "Invalid post id." });
    return;
  }

  try {
    await posts.remove(postId);
    res.json({ ok: true });
  } catch (_error) {
    res.status(500).json({ error: "Failed to delete post." });
  }
});

router.delete("/admin/comments/:id", requireAdmin, async (req, res) => {
  const commentId = parsePositiveInteger(req.params.id);
  if (!commentId) {
    res.status(400).json({ error: "Invalid comment id." });
    return;
  }

  try {
    await run("DELETE FROM comments WHERE id = ?", [commentId]);
    res.json({ ok: true });
  } catch (_error) {
    res.status(500).json({ error: "Failed to delete comment." });
  }
});

router.get("/admin/shop", requireAdmin, async (_req, res) => {
  try {
    const [products, orders, shippingAddresses, paymentMethods, cartItems, wishlistItems, totalOrders] = await Promise.all([
      all(
        `SELECT
          sp.id,
          sp.slug,
          sp.title,
          sp.description,
          sp.category,
          sp.price_cents AS priceCents,
          sp.stock_qty AS stockQty,
          sp.review_count AS reviewCount,
          sp.badge,
          sp.shipping_label AS shippingLabel,
          COUNT(DISTINCT ci.id) AS cartCount,
          COUNT(DISTINCT wi.id) AS wishlistCount
         FROM shop_products sp
         LEFT JOIN cart_items ci ON ci.product_id = sp.id
         LEFT JOIN wishlist_items wi ON wi.product_id = sp.id
         GROUP BY sp.id
         ORDER BY sp.created_at DESC, sp.id DESC`
      ),
      all(
        `SELECT
          shop_orders.id,
          shop_orders.status,
          shop_orders.shipping_method AS shippingMethod,
          shop_orders.total_cents AS totalCents,
          users.username
         FROM shop_orders
         JOIN users ON users.id = shop_orders.user_id
         ORDER BY shop_orders.created_at DESC, shop_orders.id DESC
         LIMIT 10`
      ),
      get("SELECT COUNT(*) AS count FROM shipping_addresses"),
      get("SELECT COUNT(*) AS count FROM payment_methods"),
      get("SELECT COUNT(*) AS count FROM cart_items"),
      get("SELECT COUNT(*) AS count FROM wishlist_items"),
      get("SELECT COUNT(*) AS count FROM shop_orders")
    ]);

    res.json({
      products,
      orders,
      summary: {
        totalProducts: products.length,
        totalOrders: totalOrders?.count || 0,
        shippingAddresses: shippingAddresses?.count || 0,
        paymentMethods: paymentMethods?.count || 0,
        cartItems: cartItems?.count || 0,
        wishlistItems: wishlistItems?.count || 0
      }
    });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load shop admin data." });
  }
});

router.get("/admin/tickets", requireAdmin, async (_req, res) => {
  try {
    const items = await tickets.listAll();
    const [openCount, closedCount] = await Promise.all([
      get("SELECT COUNT(*) AS count FROM tickets WHERE status IN ('open', 'in_progress')"),
      get("SELECT COUNT(*) AS count FROM tickets WHERE status = 'closed'")
    ]);

    res.json({
      items,
      summary: {
        totalTickets: items.length,
        openTickets: openCount?.count || 0,
        closedTickets: closedCount?.count || 0
      }
    });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load tickets." });
  }
});

router.patch("/admin/tickets/:id", requireAdmin, async (req, res) => {
  const ticketId = parsePositiveInteger(req.params.id);
  const status = String(req.body.status || "").trim().toLowerCase();

  if (!ticketId || !["open", "in_progress", "closed"].includes(status)) {
    res.status(400).json({ error: "Valid ticket id and status are required." });
    return;
  }

  try {
    const ticket = await tickets.updateStatus(ticketId, status, req.user.id);
    res.json({ ticket });
  } catch (_error) {
    res.status(500).json({ error: "Failed to update ticket." });
  }
});

router.post("/admin/products", requireAdmin, async (req, res) => {
  const title = String(req.body.title || "").trim();
  const slug = String(req.body.slug || "").trim().toLowerCase();
  const description = String(req.body.description || "").trim();
  const category = String(req.body.category || "").trim().toLowerCase();
  const priceCents = Number.parseInt(String(req.body.priceCents || ""), 10);
  const stockQty = Number.parseInt(String(req.body.stockQty || ""), 10);
  const badge = String(req.body.badge || "").trim();
  const shippingLabel = String(req.body.shippingLabel || "").trim();
  const isFeatured = toBoolean(req.body.isFeatured);

  if (!title || !slug || !description || !category || !Number.isInteger(priceCents) || !Number.isInteger(stockQty)) {
    res.status(400).json({ error: "Valid product data is required." });
    return;
  }

  try {
    const product = await shop.createProduct({
      slug,
      title,
      description,
      category,
      priceCents,
      stockQty,
      badge,
      shippingLabel,
      isFeatured
    });
    res.status(201).json({ product });
  } catch (_error) {
    res.status(500).json({ error: "Failed to create product." });
  }
});

router.patch("/admin/products/:id", requireAdmin, async (req, res) => {
  const productId = parsePositiveInteger(req.params.id);
  const title = String(req.body.title || "").trim();
  const slug = String(req.body.slug || "").trim().toLowerCase();
  const description = String(req.body.description || "").trim();
  const category = String(req.body.category || "").trim().toLowerCase();
  const priceCents = Number.parseInt(String(req.body.priceCents || ""), 10);
  const stockQty = Number.parseInt(String(req.body.stockQty || ""), 10);
  const badge = String(req.body.badge || "").trim();
  const shippingLabel = String(req.body.shippingLabel || "").trim();
  const isFeatured = toBoolean(req.body.isFeatured);

  if (!productId || !title || !slug || !description || !category || !Number.isInteger(priceCents) || !Number.isInteger(stockQty)) {
    res.status(400).json({ error: "Valid product update data is required." });
    return;
  }

  try {
    const product = await shop.updateProduct(productId, {
      slug,
      title,
      description,
      category,
      priceCents,
      stockQty,
      badge,
      shippingLabel,
      isFeatured
    });
    res.json({ product });
  } catch (_error) {
    res.status(500).json({ error: "Failed to update product." });
  }
});

router.delete("/admin/products/:id", requireAdmin, async (req, res) => {
  const productId = parsePositiveInteger(req.params.id);
  if (!productId) {
    res.status(400).json({ error: "Invalid product id." });
    return;
  }

  try {
    await shop.deleteProduct(productId);
    res.json({ ok: true });
  } catch (_error) {
    res.status(500).json({ error: "Failed to delete product." });
  }
});

router.patch("/admin/orders/:id", requireAdmin, async (req, res) => {
  const orderId = parsePositiveInteger(req.params.id);
  const status = String(req.body.status || "").trim().toLowerCase();

  if (!orderId || !["confirmed", "packed", "shipped", "delivered", "cancelled"].includes(status)) {
    res.status(400).json({ error: "Valid order id and status are required." });
    return;
  }

  try {
    await shop.updateOrderStatus(orderId, status);
    res.json({ ok: true });
  } catch (_error) {
    res.status(500).json({ error: "Failed to update order status." });
  }
});

module.exports = router;
