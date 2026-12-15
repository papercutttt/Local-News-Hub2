/**
 * Loads every post in content/posts/*.md into the database.
 * Safe to run any number of times: it updates existing posts and never resets view counts or likes.
 * Run with:  npm run seed      (npm start also runs it first)
 *
 * To add or edit a post, change its .md file (see README, "Adding a post"). Nothing here needs editing.
 */
const fs = require('fs');
const path = require('path');
const db = require('../db');

const DIR = path.join(__dirname, '..', 'content', 'posts');

// A post file is a few "key: value" lines between two --- lines, then the story text.
function parse(file) {
  const raw = fs.readFileSync(path.join(DIR, file), 'utf8').replace(/\r\n/g, '\n');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`${file}: the top of the file must be between two --- lines`);
  const meta = {};
  m[1].split('\n').forEach((line) => {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  });
  ['title', 'category', 'published'].forEach((k) => { if (!meta[k]) throw new Error(`${file}: "${k}:" is missing`); });
  return { slug: file.replace(/\.md$/, ''), meta, body: m[2].trim() };
}

const normalizeDate = (s) => (s ? (s.length <= 10 ? s + ' 00:00:00' : s.length === 16 ? s + ':00' : s) : null);

// Remove the plain placeholder posts from the first version of the site.
db.prepare("DELETE FROM posts WHERE slug LIKE 'sample-%'").run();

const upsert = db.prepare(`
  INSERT INTO posts (slug, title, summary, body, category, image_url, image_fit, image_credit, event_date, event_time, location, published_at, updated_at, views)
  VALUES (@slug, @title, @summary, @body, @category, @image_url, @image_fit, @image_credit, @event_date, @event_time, @location, @published_at, @updated_at, @views)
  ON CONFLICT(slug) DO UPDATE SET
    title = excluded.title, summary = excluded.summary, body = excluded.body, category = excluded.category,
    image_url = excluded.image_url, image_fit = excluded.image_fit, image_credit = excluded.image_credit,
    event_date = excluded.event_date, event_time = excluded.event_time, location = excluded.location,
    published_at = excluded.published_at, updated_at = excluded.updated_at
`);

const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith('.md')) : [];
files.forEach((f) => {
  const { slug, meta, body } = parse(f);
  upsert.run({
    slug,
    title: meta.title,
    summary: '', // these posts show their full text, so no separate summary is needed
    body,
    category: meta.category,
    image_url: meta.image || null,
    image_fit: meta.image_fit || null,
    image_credit: meta.credit || null,
    event_date: meta.event_date || null,
    event_time: meta.event_time || null,
    location: meta.location || null,
    published_at: normalizeDate(meta.published),
    updated_at: meta.updated || null,
    views: parseInt(meta.views, 10) || 0 // only used the first time a post is added
  });
});
console.log(`Loaded ${files.length} posts from content/posts.`);
