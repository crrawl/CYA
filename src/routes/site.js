const express = require("express");
const { all, get } = require("../lib/database");
const shop = require("../repositories/shop");

const router = express.Router();

async function readSettings() {
  const rows = await all("SELECT setting_key AS settingKey, setting_value AS settingValue FROM site_settings");
  return rows.reduce((accumulator, row) => {
    accumulator[row.settingKey] = row.settingValue;
    return accumulator;
  }, {});
}

router.get("/site/overview", async (_req, res) => {
  try {
    const [settings, latestPosts, featuredProducts, stats] = await Promise.all([
      readSettings(),
      all(
        `SELECT
          posts.id,
          posts.title,
          posts.created_at AS createdAt,
          users.username AS authorUsername
         FROM posts
         JOIN users ON users.id = posts.author_id
         WHERE posts.is_internal = 0
         ORDER BY posts.created_at DESC, posts.id DESC
         LIMIT 3`
      ),
      shop.listProducts({ featuredOnly: true, sort: "featured" }),
      Promise.all([
        get("SELECT COUNT(*) AS count FROM users"),
        get("SELECT COUNT(*) AS count FROM posts WHERE is_internal = 0"),
        get("SELECT COUNT(*) AS count FROM shop_orders")
      ])
    ]);

    res.json({
      settings,
      latestPosts,
      featuredProducts: featuredProducts.slice(0, 3),
      stats: {
        clients: stats[0]?.count || 0,
        advisories: stats[1]?.count || 0,
        orders: stats[2]?.count || 0
      }
    });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load site overview." });
  }
});

module.exports = router;
