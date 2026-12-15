/**
 * Daily update: pulls recent items from the RSS feeds in feeds.json, has Claude
 * rewrite each one in completely original wording, attaches a free-to-use Pexels
 * photo, and saves it as a post. Run with:  npm run update
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const Parser = require('rss-parser');
const db = require('../db');
const config = require('./feeds.json');

const MAX_NEW_POSTS = parseInt(process.env.MAX_POSTS_PER_RUN, 10) || 8;
const MAX_AGE_DAYS = 3;
const parser = new Parser({ timeout: 15000 });

const stripHtml = (s = '') => s.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);

function uniqueSlug(title) {
  const base = slugify(title) || 'post';
  let slug = base, n = 2;
  while (db.prepare('SELECT 1 FROM posts WHERE slug = ?').get(slug)) slug = `${base}-${n++}`;
  return slug;
}

async function collectItems() {
  const cutoff = Date.now() - MAX_AGE_DAYS * 86400000;
  const items = [];
  for (const feed of config.feeds) {
    try {
      const parsed = await parser.parseURL(feed.url);
      for (const item of parsed.items) {
        const when = new Date(item.isoDate || item.pubDate || Date.now()).getTime();
        if (when < cutoff || !item.link) continue;
        const text = stripHtml(item.contentSnippet || item.content || item.summary || '');
        const haystack = `${item.title} ${text}`.toLowerCase();
        if (config.requireKeywordMatch && !config.keywords.some((k) => haystack.includes(k))) continue;
        if (db.prepare('SELECT 1 FROM posts WHERE source_url = ?').get(item.link)) continue;
        items.push({
          title: stripHtml(item.title),
          text,
          link: item.link,
          source: item.creator || (item.title.includes(' - ') ? item.title.split(' - ').pop() : feed.name),
          date: new Date(when).toISOString()
        });
      }
    } catch (err) {
      console.warn(`Could not read feed "${feed.name}": ${err.message}`);
    }
  }
  // de-duplicate near-identical headlines from different feeds
  const seen = new Set();
  return items.filter((i) => {
    const key = i.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 60);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function rewriteWithClaude(item) {
  const prompt = `You are the editor of a friendly community news blog for Brookhaven, Georgia.

Rewrite the item below as a short original blog post. Rules:
- Use completely your own wording and sentence structure. Do not copy phrases from the source.
- Use ONLY facts stated in the source text. Never invent names, dates, quotes, numbers or places.
- If the source text has too little real information to write 2 honest paragraphs, or it is not actually about Brookhaven, GA, return {"skip": true}.
- Tone: warm, clear, neighborly. 2 to 4 short paragraphs separated by a blank line.
- category must be one of: "news" (government, safety, schools, business, development), "happenings" (openings, projects, local life), "gatherings" (events, meetups, festivals, with a date to attend).
- event_date is YYYY-MM-DD for when the event or incident happens or will happen, only if the source states it, else null. event_time is the time or range as written for readers (for example "2:00 PM" or "6:00 PM - 9:00 PM"), only if stated, else null. location only if stated, else null.
- image_query: 2 to 4 generic words for a stock photo (for example "autumn park trail"). Never a person's name or brand.

Return ONLY JSON: {"skip":false,"title":"","summary":"one sentence under 30 words","body":"","category":"","event_date":null,"event_time":null,"location":null,"image_query":""}

SOURCE HEADLINE: ${item.title}
SOURCE TEXT: ${item.text || '(headline only)'}`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: process.env.CLAUDE_MODEL || 'claude-sonnet-5-5',
      max_tokens: 1200,
      messages: [{ role: 'user', content: prompt }]
    })
  });
  if (!res.ok) throw new Error(`Claude API ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const raw = data.content.map((b) => b.text || '').join('');
  const json = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1);
  return JSON.parse(json);
}

async function findImage(query) {
  if (!process.env.PEXELS_API_KEY || !query) return null;
  try {
    const res = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=5&orientation=landscape`, {
      headers: { Authorization: process.env.PEXELS_API_KEY }
    });
    if (!res.ok) return null;
    const { photos } = await res.json();
    if (!photos || !photos.length) return null;
    // vary the pick so the site does not reuse the same photo every day
    const used = new Set(db.prepare('SELECT image_url FROM posts WHERE image_url IS NOT NULL').all().map((r) => r.image_url));
    const photo = photos.find((p) => !used.has(p.src.large2x)) || photos[0];
    return { url: photo.src.large2x, credit: `Photo credit: ${photo.photographer} on Pexels`, creditUrl: photo.url };
  } catch {
    return null;
  }
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error('Missing ANTHROPIC_API_KEY in .env — cannot rewrite stories.');
    process.exit(1);
  }
  const items = await collectItems();
  console.log(`Found ${items.length} new candidate item(s).`);
  let added = 0;

  for (const item of items) {
    if (added >= MAX_NEW_POSTS) break;
    try {
      const post = await rewriteWithClaude(item);
      if (post.skip || !post.title || !post.body) { console.log(`Skipped: ${item.title}`); continue; }
      if (!['news', 'happenings', 'gatherings'].includes(post.category)) post.category = 'news';

      const image = await findImage(post.image_query);
      db.prepare(`
        INSERT INTO posts (slug, title, summary, body, category, image_url, image_credit, image_credit_url,
                           event_date, event_time, location, source_name, source_url, published_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      `).run(
        uniqueSlug(post.title), post.title, post.summary, post.body, post.category,
        image?.url || null, image?.credit || null, image?.creditUrl || null,
        /^\d{4}-\d{2}-\d{2}$/.test(post.event_date || '') ? post.event_date : null,
        (post.event_time || '').slice(0, 40) || null,
        post.location || null, item.source, item.link
      );
      added++;
      console.log(`Added [${post.category}] ${post.title}`);
    } catch (err) {
      console.warn(`Failed on "${item.title}": ${err.message}`);
    }
  }
  console.log(`Done. ${added} new post(s) published.`);
}

if (require.main === module) main().then(() => process.exit(0));
module.exports = main;
