const express = require("express");
const { parsePositiveInteger } = require("../lib/http");
const { requireAuth } = require("../middleware/auth");
const shop = require("../repositories/shop");

const router = express.Router();

function parseQuantity(value) {
  const quantity = Number.parseInt(String(value), 10);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 25) {
    return null;
  }

  return quantity;
}

function detectProvider(cardNumber) {
  if (/^4/.test(cardNumber)) {
    return "Visa";
  }

  if (/^(5[1-5]|2[2-7])/.test(cardNumber)) {
    return "Mastercard";
  }

  if (/^3[47]/.test(cardNumber)) {
    return "Amex";
  }

  return "Card";
}

function cartSummary(items) {
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalCents = items.reduce((sum, item) => sum + item.lineTotalCents, 0);

  return {
    items,
    itemCount,
    totalCents
  };
}

router.get("/shop/products", async (req, res) => {
  try {
    const products = await shop.listProducts({
      category: String(req.query.category || "").trim().toLowerCase(),
      query: String(req.query.q || "").trim(),
      sort: String(req.query.sort || "featured").trim().toLowerCase()
    });

    res.json({ products });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load products." });
  }
});

router.get("/shop/products/featured", async (_req, res) => {
  try {
    const products = await shop.listProducts({
      featuredOnly: true,
      sort: "featured"
    });

    res.json({ products });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load featured products." });
  }
});

router.get("/shop/products/:id", async (req, res) => {
  const productId = parsePositiveInteger(req.params.id);
  if (!productId) {
    res.status(400).json({ error: "Invalid product id." });
    return;
  }

  try {
    const product = await shop.findProductById(productId);
    if (!product) {
      res.status(404).json({ error: "Product not found." });
      return;
    }

    const reviews = await shop.listReviewsForProduct(productId);
    res.json({
      ...product,
      reviews
    });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load product." });
  }
});

router.get("/shop/categories", async (_req, res) => {
  try {
    const categories = await shop.listCategories();
    res.json({ categories });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load categories." });
  }
});

router.get("/shop/cart", requireAuth, async (req, res) => {
  try {
    const items = await shop.listCart(req.user.id);
    res.json(cartSummary(items));
  } catch (_error) {
    res.status(500).json({ error: "Failed to load cart." });
  }
});

router.post("/shop/cart", requireAuth, async (req, res) => {
  const productId = parsePositiveInteger(req.body.productId);
  const quantity = parseQuantity(req.body.quantity || 1);

  if (!productId || !quantity) {
    res.status(400).json({ error: "Valid productId and quantity are required." });
    return;
  }

  try {
    const product = await shop.findProductById(productId);
    if (!product) {
      res.status(404).json({ error: "Product not found." });
      return;
    }

    const items = await shop.addToCart(req.user.id, productId, quantity);
    res.status(201).json(cartSummary(items));
  } catch (_error) {
    res.status(500).json({ error: "Failed to add product to cart." });
  }
});

router.patch("/shop/cart/:productId", requireAuth, async (req, res) => {
  const productId = parsePositiveInteger(req.params.productId);
  const quantity = parseQuantity(req.body.quantity);

  if (!productId || !quantity) {
    res.status(400).json({ error: "Valid productId and quantity are required." });
    return;
  }

  try {
    const items = await shop.updateCartItem(req.user.id, productId, quantity);
    res.json(cartSummary(items));
  } catch (_error) {
    res.status(500).json({ error: "Failed to update cart item." });
  }
});

router.delete("/shop/cart/:productId", requireAuth, async (req, res) => {
  const productId = parsePositiveInteger(req.params.productId);
  if (!productId) {
    res.status(400).json({ error: "Invalid product id." });
    return;
  }

  try {
    const items = await shop.removeFromCart(req.user.id, productId);
    res.json(cartSummary(items));
  } catch (_error) {
    res.status(500).json({ error: "Failed to remove cart item." });
  }
});

router.get("/shop/wishlist", requireAuth, async (req, res) => {
  try {
    const items = await shop.listWishlist(req.user.id);
    res.json({ items, itemCount: items.length });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load wishlist." });
  }
});

router.post("/shop/wishlist", requireAuth, async (req, res) => {
  const productId = parsePositiveInteger(req.body.productId);
  if (!productId) {
    res.status(400).json({ error: "Invalid product id." });
    return;
  }

  try {
    const product = await shop.findProductById(productId);
    if (!product) {
      res.status(404).json({ error: "Product not found." });
      return;
    }

    const items = await shop.addToWishlist(req.user.id, productId);
    res.status(201).json({ items, itemCount: items.length });
  } catch (_error) {
    res.status(500).json({ error: "Failed to add to wishlist." });
  }
});

router.delete("/shop/wishlist/:productId", requireAuth, async (req, res) => {
  const productId = parsePositiveInteger(req.params.productId);
  if (!productId) {
    res.status(400).json({ error: "Invalid product id." });
    return;
  }

  try {
    const items = await shop.removeFromWishlist(req.user.id, productId);
    res.json({ items, itemCount: items.length });
  } catch (_error) {
    res.status(500).json({ error: "Failed to remove wishlist item." });
  }
});

router.get("/shop/payment-methods", requireAuth, async (req, res) => {
  try {
    const items = await shop.listPaymentMethods(req.user.id);
    res.json({ items });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load payment methods." });
  }
});

router.post("/shop/payment-methods", requireAuth, async (req, res) => {
  const cardholderName = String(req.body.cardholderName || "").trim();
  const rawCardNumber = String(req.body.cardNumber || "").replace(/\D/g, "");
  const expiryMonth = Number.parseInt(String(req.body.expiryMonth || ""), 10);
  const expiryYear = Number.parseInt(String(req.body.expiryYear || ""), 10);
  const isDefault = Boolean(req.body.isDefault);

  if (!cardholderName) {
    res.status(400).json({ error: "Cardholder name is required." });
    return;
  }

  if (!/^\d{13,19}$/.test(rawCardNumber)) {
    res.status(400).json({ error: "A valid card number is required." });
    return;
  }

  if (!Number.isInteger(expiryMonth) || expiryMonth < 1 || expiryMonth > 12) {
    res.status(400).json({ error: "A valid expiry month is required." });
    return;
  }

  if (!Number.isInteger(expiryYear) || expiryYear < 2026 || expiryYear > 2040) {
    res.status(400).json({ error: "A valid expiry year is required." });
    return;
  }

  try {
    const items = await shop.addPaymentMethod(req.user.id, {
      provider: detectProvider(rawCardNumber),
      cardholderName,
      last4: rawCardNumber.slice(-4),
      expiryMonth,
      expiryYear,
      isDefault
    });

    res.status(201).json({ items });
  } catch (_error) {
    res.status(500).json({ error: "Failed to save payment method." });
  }
});

router.delete("/shop/payment-methods/:id", requireAuth, async (req, res) => {
  const paymentMethodId = parsePositiveInteger(req.params.id);
  if (!paymentMethodId) {
    res.status(400).json({ error: "Invalid payment method id." });
    return;
  }

  try {
    const items = await shop.removePaymentMethod(req.user.id, paymentMethodId);
    res.json({ items });
  } catch (_error) {
    res.status(500).json({ error: "Failed to remove payment method." });
  }
});

router.get("/shop/shipping-methods", requireAuth, async (_req, res) => {
  res.json({ items: shop.listShippingMethods() });
});

router.get("/shop/shipping-addresses", requireAuth, async (req, res) => {
  try {
    const items = await shop.listShippingAddresses(req.user.id);
    res.json({ items });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load shipping addresses." });
  }
});

router.post("/shop/shipping-addresses", requireAuth, async (req, res) => {
  const recipientName = String(req.body.recipientName || "").trim();
  const lineOne = String(req.body.lineOne || "").trim();
  const lineTwo = String(req.body.lineTwo || "").trim();
  const city = String(req.body.city || "").trim();
  const postalCode = String(req.body.postalCode || "").trim();
  const country = String(req.body.country || "").trim();
  const phone = String(req.body.phone || "").trim();
  const isDefault = Boolean(req.body.isDefault);

  if (!recipientName || !lineOne || !city || !postalCode || !country || !phone) {
    res.status(400).json({ error: "All required shipping fields must be provided." });
    return;
  }

  try {
    const items = await shop.addShippingAddress(req.user.id, {
      recipientName,
      lineOne,
      lineTwo,
      city,
      postalCode,
      country,
      phone,
      isDefault
    });
    res.status(201).json({ items });
  } catch (_error) {
    res.status(500).json({ error: "Failed to save shipping address." });
  }
});

router.delete("/shop/shipping-addresses/:id", requireAuth, async (req, res) => {
  const addressId = parsePositiveInteger(req.params.id);
  if (!addressId) {
    res.status(400).json({ error: "Invalid shipping address id." });
    return;
  }

  try {
    const items = await shop.removeShippingAddress(req.user.id, addressId);
    res.json({ items });
  } catch (_error) {
    res.status(500).json({ error: "Failed to remove shipping address." });
  }
});

router.get("/shop/checkout", requireAuth, async (req, res) => {
  try {
    const [cartItems, paymentMethods, shippingAddresses] = await Promise.all([
      shop.listCart(req.user.id),
      shop.listPaymentMethods(req.user.id),
      shop.listShippingAddresses(req.user.id)
    ]);

    res.json({
      cart: cartSummary(cartItems),
      paymentMethods,
      shippingAddresses,
      shippingMethods: shop.listShippingMethods()
    });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load checkout data." });
  }
});

router.post("/shop/checkout", requireAuth, async (req, res) => {
  const paymentMethodId = parsePositiveInteger(req.body.paymentMethodId);
  const shippingAddressId = parsePositiveInteger(req.body.shippingAddressId);
  const shippingMethodId = String(req.body.shippingMethodId || "").trim();

  if (!paymentMethodId || !shippingAddressId || !shippingMethodId) {
    res.status(400).json({ error: "Payment, shipping address and shipping method are required." });
    return;
  }

  try {
    const order = await shop.createOrder(req.user.id, {
      paymentMethodId,
      shippingAddressId,
      shippingMethodId
    });

    res.status(201).json({
      message: "Order confirmed.",
      order
    });
  } catch (error) {
    if (error.message === "Cart is empty." || error.message.endsWith("not found.")) {
      res.status(400).json({ error: error.message });
      return;
    }

    res.status(500).json({ error: "Failed to complete checkout." });
  }
});

router.get("/shop/orders/:id", requireAuth, async (req, res) => {
  const orderId = parsePositiveInteger(req.params.id);
  if (!orderId) {
    res.status(400).json({ error: "Invalid order id." });
    return;
  }

  try {
    const order = await shop.getOrderForUser(req.user.id, orderId);
    if (!order) {
      res.status(404).json({ error: "Order not found." });
      return;
    }

    res.json({ order });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load order." });
  }
});

router.post("/shop/reviews", requireAuth, async (req, res) => {
  const productId = parsePositiveInteger(req.body.productId);
  const rating = Number.parseInt(String(req.body.rating || ""), 10);
  const content = String(req.body.content || "").trim();

  if (!productId || !Number.isInteger(rating) || rating < 1 || rating > 5 || content.length < 12) {
    res.status(400).json({ error: "Valid productId, rating and review content are required." });
    return;
  }

  try {
    const reviews = await shop.upsertReview(req.user.id, productId, {
      rating,
      content
    });
    res.status(201).json({ reviews });
  } catch (error) {
    if (error.message === "Review requires a completed purchase.") {
      res.status(403).json({ error: error.message });
      return;
    }

    res.status(500).json({ error: "Failed to save review." });
  }
});

module.exports = router;
