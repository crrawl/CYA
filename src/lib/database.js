const sqlite3 = require("sqlite3").verbose();
const { DB_FILE } = require("../config");

let db;

function connect() {
  if (!db) {
    db = new sqlite3.Database(DB_FILE);
  }

  return db;
}

function getDb() {
  if (!db) {
    throw new Error("Database is not initialized.");
  }

  return db;
}

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    getDb().run(sql, params, function onRun(error) {
      if (error) {
        reject(error);
        return;
      }

      resolve(this);
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    getDb().get(sql, params, (error, row) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    getDb().all(sql, params, (error, rows) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(rows);
    });
  });
}

function close(callback) {
  if (!db) {
    callback?.();
    return;
  }

  db.close(() => {
    db = null;
    callback?.();
  });
}

module.exports = {
  connect,
  getDb,
  run,
  get,
  all,
  close
};
