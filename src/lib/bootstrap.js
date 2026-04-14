const fs = require("fs");
const { AUTH_FILE, DATA_DIR, UPLOAD_DIR } = require("../config");
const { hashPassword } = require("./auth");
const { connect, run, get, close, all } = require("./database");
const users = require("../repositories/users");

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

function ensureAuthFile() {
  if (!fs.existsSync(AUTH_FILE)) {
    const defaults = [
      `admin:${hashPassword("admin123")}`,
      `analyst:${hashPassword("cya2026")}`
    ];
    fs.writeFileSync(AUTH_FILE, `${defaults.join("\n")}\n`, "utf8");
  }
}

function readCredentials() {
  ensureAuthFile();

  return fs
    .readFileSync(AUTH_FILE, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const separatorIndex = line.indexOf(":");
      if (separatorIndex === -1) {
        return null;
      }

      return {
        username: line.slice(0, separatorIndex).trim(),
        secret: line.slice(separatorIndex + 1).trim()
      };
    })
    .filter(Boolean);
}

async function ensureUsersSchema() {
  const columns = await all("PRAGMA table_info(users)");
  const hasRole = columns.some((column) => column.name === "role");
  const hasEmail = columns.some((column) => column.name === "email");
  const hasFullName = columns.some((column) => column.name === "full_name");
  const hasPhone = columns.some((column) => column.name === "phone");
  const hasCountry = columns.some((column) => column.name === "country");
  const hasCity = columns.some((column) => column.name === "city");
  const hasProfileImagePath = columns.some((column) => column.name === "profile_image_path");

  if (!hasRole) {
    await run("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user'");
  }

  if (!hasEmail) {
    await run("ALTER TABLE users ADD COLUMN email TEXT");
  }

  if (!hasFullName) {
    await run("ALTER TABLE users ADD COLUMN full_name TEXT");
  }

  if (!hasPhone) {
    await run("ALTER TABLE users ADD COLUMN phone TEXT");
  }

  if (!hasCountry) {
    await run("ALTER TABLE users ADD COLUMN country TEXT");
  }

  if (!hasCity) {
    await run("ALTER TABLE users ADD COLUMN city TEXT");
  }

  if (!hasProfileImagePath) {
    await run("ALTER TABLE users ADD COLUMN profile_image_path TEXT");
  }

  await run("UPDATE users SET role = 'user' WHERE role IS NULL OR role = ''");
  await run(
    "UPDATE users SET email = username || '@cya.local' WHERE email IS NULL OR email = ''"
  );
  await run("UPDATE users SET full_name = username WHERE full_name IS NULL OR full_name = ''");
  await run("UPDATE users SET phone = '+37100000000' WHERE phone IS NULL OR phone = ''");
  await run("UPDATE users SET country = 'Latvia' WHERE country IS NULL OR country = ''");
  await run("UPDATE users SET city = 'Riga' WHERE city IS NULL OR city = ''");
  await run(
    "UPDATE users SET profile_image_path = '/uploads/default-avatar.svg' WHERE profile_image_path IS NULL OR profile_image_path = ''"
  );
}

async function seedUsersFromAuthFile() {
  const credentials = readCredentials();

  for (const credential of credentials) {
    const existingUser = await users.findByUsername(credential.username);
    if (existingUser) {
      continue;
    }

    await users.create({
      username: credential.username,
      passwordHash: credential.secret,
      role: credential.username === "admin" ? "admin" : "support",
      email: `${credential.username}@cya.local`,
      fullName: credential.username === "admin" ? "Admin User" : "Support User",
      phone: "+37100000000",
      country: "Latvia",
      city: "Riga",
      profileImagePath: "/uploads/default-avatar.svg"
    });
  }
}

async function ensureDefaultAdminAccount() {
  const username = "owner";
  const passwordHash = hashPassword("OwnerAdmin2026!");
  const existingUser = await users.findByUsername(username);

  if (existingUser) {
    await run(
      `UPDATE users
       SET role = 'admin',
           password_hash = ?,
           email = 'owner@cya.local',
           full_name = 'CYA Owner',
           phone = '+37120000999',
           country = 'Latvia',
           city = 'Riga',
           profile_image_path = '/uploads/default-avatar.svg'
       WHERE id = ?`,
      [passwordHash, existingUser.id]
    );
    return;
  }

  await users.create({
    username,
    passwordHash,
    role: "admin",
    email: "owner@cya.local",
    fullName: "CYA Owner",
    phone: "+37120000999",
    country: "Latvia",
    city: "Riga",
    profileImagePath: "/uploads/default-avatar.svg"
  });
}

async function seedBlogData() {
  const postCount = await get("SELECT COUNT(*) AS count FROM posts");
  if (postCount && postCount.count > 0) {
    return;
  }

  let supportUser = await users.findByUsername("support");
  if (!supportUser) {
    supportUser = await users.create({
      username: "support",
      passwordHash: hashPassword("support123"),
      role: "support",
      email: "support@cya.local",
      fullName: "Support Team",
      phone: "+37120000001",
      country: "Latvia",
      city: "Riga",
      profileImagePath: "/uploads/default-avatar.svg"
    });
  }

  let internUser = await users.findByUsername("intern");
  if (!internUser) {
    internUser = await users.create({
      username: "intern",
      passwordHash: hashPassword("intern123"),
      role: "intern",
      email: "intern@cya.local",
      fullName: "Summer Intern",
      phone: "+37120000002",
      country: "Latvia",
      city: "Riga",
      profileImagePath: "/uploads/default-avatar.svg"
    });
  }

  const adminUser = (await users.findByUsername("admin")) || supportUser;

  await run(
    "INSERT INTO posts (title, content, author_id, is_internal) VALUES (?, ?, ?, ?)",
    [
      "Platform Monitoring Update",
      "We tuned alert thresholds on payment traffic and reduced noise across edge collectors for client-facing dashboards.",
      supportUser.id,
      0
    ]
  );

  await run(
    "INSERT INTO posts (title, content, author_id, is_internal) VALUES (?, ?, ?, ?)",
    [
      "Internal: Auth Proxy Cleanup",
      "Rotate legacy callback URLs, remove old staging secrets, and review shared dashboard screenshots before the audit window closes.",
      adminUser.id,
      1
    ]
  );

  const publicPost = await get("SELECT id FROM posts WHERE title = ?", [
    "Platform Monitoring Update"
  ]);

  if (publicPost) {
    await run("INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)", [
      publicPost.id,
      internUser.id,
      "Uploaded draft notes to the shared drive too. Hope that helps."
    ]);
  }
}

async function seedShopData() {
  const productCount = await get("SELECT COUNT(*) AS count FROM shop_products");
  if (productCount && productCount.count > 0) {
    return;
  }

  const products = [
    {
      slug: "wifi-pineapple-nano",
      title: "Wi-Fi Pineapple Nano",
      description: "Compact wireless auditing platform for field assessments, training labs and conference demos.",
      category: "wireless",
      priceCents: 21900,
      stockQty: 14,
      rating: 49,
      reviewCount: 128,
      badge: "Bestseller",
      imageLabel: "WP",
      featured: 1,
      shippingLabel: "Ships in 48h"
    },
    {
      slug: "proxmark-rfid-kit",
      title: "Proxmark RFID Toolkit",
      description: "Badge and access card research kit with cables, tags and carry case for lab and client-side exercises.",
      category: "wireless",
      priceCents: 38900,
      stockQty: 7,
      rating: 48,
      reviewCount: 84,
      badge: "Lab Ready",
      imageLabel: "PM",
      featured: 1,
      shippingLabel: "Low stock"
    },
    {
      slug: "usb-payload-pack",
      title: "USB Payload Pack",
      description: "Curated payload devices for awareness demos, internal drills and controlled phishing workshops.",
      category: "payload",
      priceCents: 14900,
      stockQty: 32,
      rating: 47,
      reviewCount: 203,
      badge: "Popular",
      imageLabel: "UP",
      featured: 1,
      shippingLabel: "Ready to dispatch"
    },
    {
      slug: "mini-lan-tap",
      title: "Mini LAN Tap",
      description: "Portable inline capture adapter for mirrored traffic exercises and mobile test benches.",
      category: "payload",
      priceCents: 12900,
      stockQty: 19,
      rating: 46,
      reviewCount: 57,
      badge: "Field Tested",
      imageLabel: "LT",
      featured: 0,
      shippingLabel: "Ships in 24h"
    },
    {
      slug: "physical-entry-essentials",
      title: "Physical Entry Essentials",
      description: "Practice set with bypass tools, training locks and protective case for controlled simulations.",
      category: "physical",
      priceCents: 27900,
      stockQty: 5,
      rating: 48,
      reviewCount: 66,
      badge: "Training Kit",
      imageLabel: "PE",
      featured: 1,
      shippingLabel: "Backorder"
    },
    {
      slug: "operator-cable-case",
      title: "Operator Cable & Adapter Case",
      description: "EDC cable roll with blockers, adapters, charge-only leads and compact travel storage.",
      category: "physical",
      priceCents: 8900,
      stockQty: 27,
      rating: 45,
      reviewCount: 142,
      badge: "Everyday Carry",
      imageLabel: "CC",
      featured: 0,
      shippingLabel: "Ready to dispatch"
    },
    {
      slug: "rogue-ap-bundle",
      title: "Rogue AP Bundle",
      description: "Portable access point bundle for training scenarios, captive portal drills and on-site workshops.",
      category: "wireless",
      priceCents: 45900,
      stockQty: 8,
      rating: 49,
      reviewCount: 51,
      badge: "Featured",
      imageLabel: "AP",
      featured: 1,
      shippingLabel: "Ships in 72h"
    },
    {
      slug: "dropbox-implant-case",
      title: "Dropbox Implant Case",
      description: "Compact field case with labeled power options, shielding pouch and mounting accessories.",
      category: "payload",
      priceCents: 19900,
      stockQty: 11,
      rating: 46,
      reviewCount: 73,
      badge: "Operator Pick",
      imageLabel: "DB",
      featured: 0,
      shippingLabel: "Ready to dispatch"
    }
  ];

  for (const product of products) {
    await run(
      `INSERT INTO shop_products
        (slug, title, description, category, price_cents, stock_qty, rating, review_count, badge, image_label, is_featured, shipping_label)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        product.slug,
        product.title,
        product.description,
        product.category,
        product.priceCents,
        product.stockQty,
        product.rating,
        product.reviewCount,
        product.badge,
        product.imageLabel,
        product.featured,
        product.shippingLabel
      ]
    );
  }
}

async function ensureSiteSettings() {
  const defaults = {
    hero_badge: "Active Client Operations",
    hero_title: "Pentesting, validation and operator support for live production teams.",
    hero_text:
      "CYA helps fintech, SaaS and e-commerce teams validate exposed attack paths, harden customer workflows and keep client-facing systems monitored with practical offensive security support.",
    announcement:
      "Now booking May application assessments and API review windows for Baltic and Nordic product teams.",
    support_status: "Responding within SLA",
    response_sla: "Average triage reply in 42 minutes",
    active_assessments: "7 active client engagements",
    next_window: "Next onboarding window: April 18"
  };

  for (const [settingKey, settingValue] of Object.entries(defaults)) {
    await run(
      `INSERT INTO site_settings (setting_key, setting_value)
       VALUES (?, ?)
       ON CONFLICT(setting_key) DO NOTHING`,
      [settingKey, settingValue]
    );
  }
}

async function seedShopReviews() {
  const reviewCount = await get("SELECT COUNT(*) AS count FROM shop_reviews");
  if (reviewCount && reviewCount.count > 0) {
    return;
  }

  const owner = await users.findByUsername("owner");
  const support = await users.findByUsername("support");
  const intern = await users.findByUsername("intern");
  const reviewers = [owner, support, intern].filter(Boolean);

  const products = await all("SELECT id, slug FROM shop_products ORDER BY id ASC LIMIT 4");
  if (!products.length || !reviewers.length) {
    return;
  }

  const reviewMap = {
    "wifi-pineapple-nano": [
      "Excellent for client-side wireless validation and quick lab deployments.",
      "Compact enough for travel kits and stable during workshops."
    ],
    "proxmark-rfid-kit": [
      "Useful starter pack for badge research exercises and access control demos."
    ],
    "usb-payload-pack": [
      "Good training hardware for awareness sessions and controlled phishing drills."
    ],
    "physical-entry-essentials": [
      "Well packaged kit for supervised physical training scenarios."
    ]
  };

  for (const product of products) {
    const texts = reviewMap[product.slug] || ["Reliable field gear for internal team exercises."];
    for (let index = 0; index < texts.length; index += 1) {
      const reviewer = reviewers[index % reviewers.length];
      await run(
        `INSERT INTO shop_reviews (product_id, user_id, rating, content)
         VALUES (?, ?, ?, ?)`,
        [product.id, reviewer.id, 4 + (index % 2), texts[index]]
      );
    }
  }
}

async function initializeDatabase() {
  ensureDataDir();
  connect();
  await run("PRAGMA foreign_keys = ON");

  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      email TEXT,
      full_name TEXT,
      phone TEXT,
      country TEXT,
      city TEXT,
      profile_image_path TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await ensureUsersSchema();

  await run(`
    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      author_id INTEGER NOT NULL,
      is_internal INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (author_id) REFERENCES users (id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (post_id) REFERENCES posts (id),
      FOREIGN KEY (user_id) REFERENCES users (id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      path TEXT NOT NULL,
      uploaded_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (uploaded_by) REFERENCES users (id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS shop_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      price_cents INTEGER NOT NULL,
      stock_qty INTEGER NOT NULL DEFAULT 0,
      rating INTEGER NOT NULL DEFAULT 45,
      review_count INTEGER NOT NULL DEFAULT 0,
      badge TEXT,
      image_label TEXT,
      is_featured INTEGER NOT NULL DEFAULT 0,
      shipping_label TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES shop_products (id) ON DELETE CASCADE
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS wishlist_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES shop_products (id) ON DELETE CASCADE
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS payment_methods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      provider TEXT NOT NULL,
      cardholder_name TEXT NOT NULL,
      last4 TEXT NOT NULL,
      expiry_month INTEGER NOT NULL,
      expiry_year INTEGER NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS shipping_addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      recipient_name TEXT NOT NULL,
      line_one TEXT NOT NULL,
      line_two TEXT,
      city TEXT NOT NULL,
      postal_code TEXT NOT NULL,
      country TEXT NOT NULL,
      phone TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS shop_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      payment_method_id INTEGER NOT NULL,
      shipping_address_id INTEGER NOT NULL,
      shipping_method TEXT NOT NULL,
      subtotal_cents INTEGER NOT NULL,
      shipping_cents INTEGER NOT NULL,
      total_cents INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (payment_method_id) REFERENCES payment_methods (id),
      FOREIGN KEY (shipping_address_id) REFERENCES shipping_addresses (id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS shop_order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      price_cents INTEGER NOT NULL,
      FOREIGN KEY (order_id) REFERENCES shop_orders (id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES shop_products (id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS shop_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      rating INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(product_id, user_id),
      FOREIGN KEY (product_id) REFERENCES shop_products (id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS site_settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      assigned_admin_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (assigned_admin_id) REFERENCES users (id)
    )
  `);

  const existingUsers = await get("SELECT COUNT(*) AS count FROM users");
  if (!existingUsers || existingUsers.count === 0) {
    await seedUsersFromAuthFile();
  }

  await ensureDefaultAdminAccount();
  await seedBlogData();
  await seedShopData();
  await seedShopReviews();
  await ensureSiteSettings();
}

module.exports = {
  initializeDatabase,
  closeDatabase: close
};
