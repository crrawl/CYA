const { all, get, run } = require("../lib/database");

function mapProduct(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    category: row.category,
    priceCents: row.priceCents,
    stockQty: row.stockQty,
    rating: row.rating,
    reviewCount: row.reviewCount,
    badge: row.badge,
    imageLabel: row.imageLabel,
    isFeatured: Boolean(row.isFeatured),
    shippingLabel: row.shippingLabel,
    createdAt: row.createdAt
  };
}

function mapProductRow(row) {
  return mapProduct({
    ...row,
    isFeatured: row.isFeatured
  });
}

function mapCartItem(row) {
  return {
    id: row.cartItemId,
    quantity: row.quantity,
    lineTotalCents: row.priceCents * row.quantity,
    product: mapProductRow(row)
  };
}

function mapReview(row) {
  return {
    id: row.id,
    productId: row.productId,
    userId: row.userId,
    username: row.username,
    fullName: row.fullName || row.username,
    rating: row.rating,
    content: row.content,
    createdAt: row.createdAt
  };
}

async function listProducts({ category, query, sort, featuredOnly = false }) {
  const clauses = [];
  const params = [];

  if (category && category !== "all") {
    clauses.push("category = ?");
    params.push(category);
  }

  if (query) {
    clauses.push("(LOWER(title) LIKE ? OR LOWER(description) LIKE ?)");
    params.push(`%${query.toLowerCase()}%`, `%${query.toLowerCase()}%`);
  }

  if (featuredOnly) {
    clauses.push("is_featured = 1");
  }

  let orderBy = "is_featured DESC, price_cents ASC, id ASC";
  if (sort === "price-desc") {
    orderBy = "price_cents DESC, id ASC";
  } else if (sort === "price-asc") {
    orderBy = "price_cents ASC, id ASC";
  } else if (sort === "rating") {
    orderBy = "rating DESC, review_count DESC, id ASC";
  } else if (sort === "newest") {
    orderBy = "created_at DESC, id DESC";
  }

  const whereSql = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = await all(
    `SELECT
      id,
      slug,
      title,
      description,
      category,
      price_cents AS priceCents,
      stock_qty AS stockQty,
      rating,
      review_count AS reviewCount,
      badge,
      image_label AS imageLabel,
      is_featured AS isFeatured,
      shipping_label AS shippingLabel,
      created_at AS createdAt
     FROM shop_products
     ${whereSql}
     ORDER BY ${orderBy}`,
    params
  );

  return rows.map(mapProductRow);
}

async function findProductById(id) {
  const row = await get(
    `SELECT
      id,
      slug,
      title,
      description,
      category,
      price_cents AS priceCents,
      stock_qty AS stockQty,
      rating,
      review_count AS reviewCount,
      badge,
      image_label AS imageLabel,
      is_featured AS isFeatured,
      shipping_label AS shippingLabel,
      created_at AS createdAt
     FROM shop_products
     WHERE id = ?`,
    [id]
  );

  return mapProductRow(row);
}

async function listCategories() {
  const rows = await all(
    `SELECT category, COUNT(*) AS itemCount
     FROM shop_products
     GROUP BY category
     ORDER BY category ASC`
  );

  return rows.map((row) => ({
    key: row.category,
    itemCount: row.itemCount
  }));
}

async function listCart(userId) {
  const rows = await all(
    `SELECT
      ci.id AS cartItemId,
      ci.quantity,
      sp.id,
      sp.slug,
      sp.title,
      sp.description,
      sp.category,
      sp.price_cents AS priceCents,
      sp.stock_qty AS stockQty,
      sp.rating,
      sp.review_count AS reviewCount,
      sp.badge,
      sp.image_label AS imageLabel,
      sp.is_featured AS isFeatured,
      sp.shipping_label AS shippingLabel,
      sp.created_at AS createdAt
     FROM cart_items ci
     JOIN shop_products sp ON sp.id = ci.product_id
     WHERE ci.user_id = ?
     ORDER BY ci.created_at DESC, ci.id DESC`,
    [userId]
  );

  return rows.map(mapCartItem);
}

async function addToCart(userId, productId, quantity) {
  await run(
    `INSERT INTO cart_items (user_id, product_id, quantity)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id, product_id)
     DO UPDATE SET quantity = quantity + excluded.quantity`,
    [userId, productId, quantity]
  );

  return listCart(userId);
}

async function updateCartItem(userId, productId, quantity) {
  await run(
    `UPDATE cart_items
     SET quantity = ?
     WHERE user_id = ? AND product_id = ?`,
    [quantity, userId, productId]
  );

  return listCart(userId);
}

async function removeFromCart(userId, productId) {
  await run("DELETE FROM cart_items WHERE user_id = ? AND product_id = ?", [userId, productId]);
  return listCart(userId);
}

async function listWishlist(userId) {
  const rows = await all(
    `SELECT
      sp.id,
      sp.slug,
      sp.title,
      sp.description,
      sp.category,
      sp.price_cents AS priceCents,
      sp.stock_qty AS stockQty,
      sp.rating,
      sp.review_count AS reviewCount,
      sp.badge,
      sp.image_label AS imageLabel,
      sp.is_featured AS isFeatured,
      sp.shipping_label AS shippingLabel,
      sp.created_at AS createdAt
     FROM wishlist_items wi
     JOIN shop_products sp ON sp.id = wi.product_id
     WHERE wi.user_id = ?
     ORDER BY wi.created_at DESC, wi.id DESC`,
    [userId]
  );

  return rows.map(mapProductRow);
}

async function addToWishlist(userId, productId) {
  await run(
    `INSERT INTO wishlist_items (user_id, product_id)
     VALUES (?, ?)
     ON CONFLICT(user_id, product_id) DO NOTHING`,
    [userId, productId]
  );

  return listWishlist(userId);
}

async function removeFromWishlist(userId, productId) {
  await run("DELETE FROM wishlist_items WHERE user_id = ? AND product_id = ?", [userId, productId]);
  return listWishlist(userId);
}

const SHIPPING_METHODS = [
  {
    id: "standard",
    label: "Standard Courier",
    eta: "2-4 business days",
    priceCents: 1290
  },
  {
    id: "priority",
    label: "Priority Express",
    eta: "next business day",
    priceCents: 2490
  },
  {
    id: "pickup",
    label: "Riga Office Pickup",
    eta: "same day",
    priceCents: 0
  }
];

async function listPaymentMethods(userId) {
  const rows = await all(
    `SELECT
      id,
      provider,
      cardholder_name AS cardholderName,
      last4,
      expiry_month AS expiryMonth,
      expiry_year AS expiryYear,
      is_default AS isDefault,
      created_at AS createdAt
     FROM payment_methods
     WHERE user_id = ?
     ORDER BY is_default DESC, created_at DESC, id DESC`,
    [userId]
  );

  return rows.map((row) => ({
    id: row.id,
    provider: row.provider,
    cardholderName: row.cardholderName,
    last4: row.last4,
    expiryMonth: row.expiryMonth,
    expiryYear: row.expiryYear,
    isDefault: Boolean(row.isDefault),
    createdAt: row.createdAt
  }));
}

async function addPaymentMethod(userId, paymentMethod) {
  const existingCountRow = await get(
    "SELECT COUNT(*) AS count FROM payment_methods WHERE user_id = ?",
    [userId]
  );
  const shouldBeDefault = paymentMethod.isDefault || !existingCountRow?.count;

  if (shouldBeDefault) {
    await run("UPDATE payment_methods SET is_default = 0 WHERE user_id = ?", [userId]);
  }

  await run(
    `INSERT INTO payment_methods
      (user_id, provider, cardholder_name, last4, expiry_month, expiry_year, is_default)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      paymentMethod.provider,
      paymentMethod.cardholderName,
      paymentMethod.last4,
      paymentMethod.expiryMonth,
      paymentMethod.expiryYear,
      shouldBeDefault ? 1 : 0
    ]
  );

  return listPaymentMethods(userId);
}

async function removePaymentMethod(userId, paymentMethodId) {
  const existing = await get(
    "SELECT is_default AS isDefault FROM payment_methods WHERE id = ? AND user_id = ?",
    [paymentMethodId, userId]
  );

  await run("DELETE FROM payment_methods WHERE id = ? AND user_id = ?", [
    paymentMethodId,
    userId
  ]);

  if (existing?.isDefault) {
    const fallback = await get(
      "SELECT id FROM payment_methods WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 1",
      [userId]
    );

    if (fallback?.id) {
      await run("UPDATE payment_methods SET is_default = 1 WHERE id = ?", [fallback.id]);
    }
  }

  return listPaymentMethods(userId);
}

function listShippingMethods() {
  return SHIPPING_METHODS.slice();
}

async function listShippingAddresses(userId) {
  const rows = await all(
    `SELECT
      id,
      recipient_name AS recipientName,
      line_one AS lineOne,
      line_two AS lineTwo,
      city,
      postal_code AS postalCode,
      country,
      phone,
      is_default AS isDefault,
      created_at AS createdAt
     FROM shipping_addresses
     WHERE user_id = ?
     ORDER BY is_default DESC, created_at DESC, id DESC`,
    [userId]
  );

  return rows.map((row) => ({
    id: row.id,
    recipientName: row.recipientName,
    lineOne: row.lineOne,
    lineTwo: row.lineTwo,
    city: row.city,
    postalCode: row.postalCode,
    country: row.country,
    phone: row.phone,
    isDefault: Boolean(row.isDefault),
    createdAt: row.createdAt
  }));
}

async function addShippingAddress(userId, address) {
  const existingCountRow = await get(
    "SELECT COUNT(*) AS count FROM shipping_addresses WHERE user_id = ?",
    [userId]
  );
  const shouldBeDefault = address.isDefault || !existingCountRow?.count;

  if (shouldBeDefault) {
    await run("UPDATE shipping_addresses SET is_default = 0 WHERE user_id = ?", [userId]);
  }

  await run(
    `INSERT INTO shipping_addresses
      (user_id, recipient_name, line_one, line_two, city, postal_code, country, phone, is_default)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      address.recipientName,
      address.lineOne,
      address.lineTwo || "",
      address.city,
      address.postalCode,
      address.country,
      address.phone,
      shouldBeDefault ? 1 : 0
    ]
  );

  return listShippingAddresses(userId);
}

async function removeShippingAddress(userId, addressId) {
  const existing = await get(
    "SELECT is_default AS isDefault FROM shipping_addresses WHERE id = ? AND user_id = ?",
    [addressId, userId]
  );

  await run("DELETE FROM shipping_addresses WHERE id = ? AND user_id = ?", [addressId, userId]);

  if (existing?.isDefault) {
    const fallback = await get(
      "SELECT id FROM shipping_addresses WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 1",
      [userId]
    );

    if (fallback?.id) {
      await run("UPDATE shipping_addresses SET is_default = 1 WHERE id = ?", [fallback.id]);
    }
  }

  return listShippingAddresses(userId);
}

async function createOrder(userId, { paymentMethodId, shippingAddressId, shippingMethodId }) {
  const cartItems = await listCart(userId);
  if (!cartItems.length) {
    throw new Error("Cart is empty.");
  }

  const paymentMethod = await get(
    "SELECT id FROM payment_methods WHERE id = ? AND user_id = ?",
    [paymentMethodId, userId]
  );
  if (!paymentMethod) {
    throw new Error("Payment method not found.");
  }

  const shippingAddress = await get(
    "SELECT id FROM shipping_addresses WHERE id = ? AND user_id = ?",
    [shippingAddressId, userId]
  );
  if (!shippingAddress) {
    throw new Error("Shipping address not found.");
  }

  const shippingMethod = SHIPPING_METHODS.find((item) => item.id === shippingMethodId);
  if (!shippingMethod) {
    throw new Error("Shipping method not found.");
  }

  const subtotalCents = cartItems.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const shippingCents = shippingMethod.priceCents;
  const totalCents = subtotalCents + shippingCents;

  const orderInsert = await run(
    `INSERT INTO shop_orders
      (user_id, payment_method_id, shipping_address_id, shipping_method, subtotal_cents, shipping_cents, total_cents, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'confirmed')`,
    [
      userId,
      paymentMethodId,
      shippingAddressId,
      shippingMethod.id,
      subtotalCents,
      shippingCents,
      totalCents
    ]
  );

  for (const item of cartItems) {
    await run(
      `INSERT INTO shop_order_items (order_id, product_id, quantity, price_cents)
       VALUES (?, ?, ?, ?)`,
      [orderInsert.lastID, item.product.id, item.quantity, item.product.priceCents]
    );
  }

  await run("DELETE FROM cart_items WHERE user_id = ?", [userId]);

  return {
    orderId: orderInsert.lastID,
    subtotalCents,
    shippingCents,
    totalCents,
    shippingMethod: shippingMethod.id,
    status: "confirmed"
  };
}

async function listReviewsForProduct(productId) {
  const rows = await all(
    `SELECT
      shop_reviews.id,
      shop_reviews.product_id AS productId,
      shop_reviews.user_id AS userId,
      shop_reviews.rating,
      shop_reviews.content,
      shop_reviews.created_at AS createdAt,
      users.username,
      users.full_name AS fullName
     FROM shop_reviews
     JOIN users ON users.id = shop_reviews.user_id
     WHERE shop_reviews.product_id = ?
     ORDER BY shop_reviews.created_at DESC, shop_reviews.id DESC`,
    [productId]
  );

  return rows.map(mapReview);
}

async function hasPurchasedProduct(userId, productId) {
  if (!userId) {
    return false;
  }

  const row = await get(
    `SELECT shop_order_items.id
     FROM shop_order_items
     JOIN shop_orders ON shop_orders.id = shop_order_items.order_id
     WHERE shop_orders.user_id = ? AND shop_order_items.product_id = ?
     LIMIT 1`,
    [userId, productId]
  );

  return Boolean(row);
}

async function upsertReview(userId, productId, { rating, content }) {
  if (!(await hasPurchasedProduct(userId, productId))) {
    throw new Error("Review requires a completed purchase.");
  }

  await run(
    `INSERT INTO shop_reviews (product_id, user_id, rating, content)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(product_id, user_id)
     DO UPDATE SET rating = excluded.rating, content = excluded.content, created_at = CURRENT_TIMESTAMP`,
    [productId, userId, rating, content]
  );

  return listReviewsForProduct(productId);
}

async function getOrderForUser(userId, orderId) {
  const order = await get(
    `SELECT
      shop_orders.id,
      shop_orders.status,
      shop_orders.shipping_method AS shippingMethod,
      shop_orders.subtotal_cents AS subtotalCents,
      shop_orders.shipping_cents AS shippingCents,
      shop_orders.total_cents AS totalCents,
      shop_orders.created_at AS createdAt,
      shipping_addresses.recipient_name AS recipientName,
      shipping_addresses.line_one AS lineOne,
      shipping_addresses.line_two AS lineTwo,
      shipping_addresses.city,
      shipping_addresses.postal_code AS postalCode,
      shipping_addresses.country,
      payment_methods.provider,
      payment_methods.last4
     FROM shop_orders
     JOIN shipping_addresses ON shipping_addresses.id = shop_orders.shipping_address_id
     JOIN payment_methods ON payment_methods.id = shop_orders.payment_method_id
     WHERE shop_orders.id = ? AND shop_orders.user_id = ?`,
    [orderId, userId]
  );

  if (!order) {
    return null;
  }

  const items = await all(
    `SELECT
      shop_order_items.product_id AS productId,
      shop_order_items.quantity,
      shop_order_items.price_cents AS priceCents,
      shop_products.title,
      shop_products.slug,
      shop_products.category,
      shop_products.image_label AS imageLabel,
      shop_products.shipping_label AS shippingLabel
     FROM shop_order_items
     JOIN shop_products ON shop_products.id = shop_order_items.product_id
     WHERE shop_order_items.order_id = ?
     ORDER BY shop_order_items.id ASC`,
    [orderId]
  );

  return {
    ...order,
    items: items.map((item) => ({
      product: {
        id: item.productId,
        title: item.title,
        slug: item.slug,
        category: item.category,
        imageLabel: item.imageLabel,
        shippingLabel: item.shippingLabel,
        priceCents: item.priceCents
      },
      quantity: item.quantity,
      lineTotalCents: item.priceCents * item.quantity
    }))
  };
}

async function createProduct({ slug, title, description, category, priceCents, stockQty, badge, shippingLabel, isFeatured }) {
  const result = await run(
    `INSERT INTO shop_products
      (slug, title, description, category, price_cents, stock_qty, rating, review_count, badge, image_label, is_featured, shipping_label)
     VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?)`,
    [
      slug,
      title,
      description,
      category,
      priceCents,
      stockQty,
      badge || "",
      (title || "").slice(0, 2).toUpperCase(),
      isFeatured ? 1 : 0,
      shippingLabel || ""
    ]
  );

  return findProductById(result.lastID);
}

async function updateProduct(productId, { slug, title, description, category, priceCents, stockQty, badge, shippingLabel, isFeatured }) {
  await run(
    `UPDATE shop_products
     SET slug = ?, title = ?, description = ?, category = ?, price_cents = ?, stock_qty = ?, badge = ?, shipping_label = ?, is_featured = ?, image_label = ?
     WHERE id = ?`,
    [
      slug,
      title,
      description,
      category,
      priceCents,
      stockQty,
      badge || "",
      shippingLabel || "",
      isFeatured ? 1 : 0,
      (title || "").slice(0, 2).toUpperCase(),
      productId
    ]
  );

  return findProductById(productId);
}

async function deleteProduct(productId) {
  await run("DELETE FROM shop_products WHERE id = ?", [productId]);
}

async function updateOrderStatus(orderId, status) {
  await run("UPDATE shop_orders SET status = ? WHERE id = ?", [status, orderId]);
}

module.exports = {
  listProducts,
  findProductById,
  listCategories,
  listCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  listWishlist,
  addToWishlist,
  removeFromWishlist,
  listPaymentMethods,
  addPaymentMethod,
  removePaymentMethod,
  listShippingMethods,
  listShippingAddresses,
  addShippingAddress,
  removeShippingAddress,
  createOrder,
  listReviewsForProduct,
  hasPurchasedProduct,
  upsertReview,
  getOrderForUser,
  createProduct,
  updateProduct,
  deleteProduct,
  updateOrderStatus
};
