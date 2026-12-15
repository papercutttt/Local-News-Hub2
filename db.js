const Database = require('better-sqlite3');
const path = require('path');

// DB_PATH lets a host keep the database on a persistent disk (see README). Default: community.db next to this file.
const db = new Database(process.env.DB_PATH || path.join(__dirname, 'community.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    body TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('news','happenings','gatherings')),
    image_url TEXT,
    image_credit TEXT,
    image_credit_url TEXT,
    image_fit TEXT,
    views INTEGER NOT NULL DEFAULT 0,
    likes INTEGER NOT NULL DEFAULT 0,
    event_date TEXT,
    event_time TEXT,
    location TEXT,
    source_name TEXT,
    source_url TEXT UNIQUE,
    published_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS subscribers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    email TEXT UNIQUE NOT NULL,
    token TEXT NOT NULL,
    confirmed INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_posts_category ON posts(category, published_at DESC);
  CREATE INDEX IF NOT EXISTS idx_posts_published ON posts(published_at DESC);
`);

// Upgrade a database created by an earlier version of the site.
const columns = (table) => db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
if (!columns('posts').includes('event_time')) db.exec('ALTER TABLE posts ADD COLUMN event_time TEXT');
if (!columns('posts').includes('image_fit')) db.exec('ALTER TABLE posts ADD COLUMN image_fit TEXT');
if (!columns('posts').includes('views')) db.exec('ALTER TABLE posts ADD COLUMN views INTEGER NOT NULL DEFAULT 0');
if (!columns('posts').includes('likes')) db.exec('ALTER TABLE posts ADD COLUMN likes INTEGER NOT NULL DEFAULT 0');
if (!columns('posts').includes('updated_at')) db.exec('ALTER TABLE posts ADD COLUMN updated_at TEXT');
if (!columns('subscribers').includes('name')) db.exec('ALTER TABLE subscribers ADD COLUMN name TEXT');

module.exports = db;
