const express = require("express");
const { createApp } = require("./src/app");
const { initializeDatabase, closeDatabase } = require("./src/lib/bootstrap");
const { PORT } = require("./src/config");

async function start() {
  try {
    await initializeDatabase();
    const app = createApp();

    // Remove useless headers
    app.disable("x-powered-by");
    app.set("etag", false);
    app.use(express.static("public", {
      etag: false,
      lastModified: false,
      acceptRanges: false
    }));

    app.listen(PORT, () => {
      console.log(`CYA server running at http://localhost:${PORT}`);
      console.log("Landing page available at http://cya.local and blog at http://cya.local/blog");
    });
  } catch (error) {
    console.error("Failed to start CYA server.", error);
    process.exit(1);
  }
}

function shutdown() {
  closeDatabase(() => {
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

start();