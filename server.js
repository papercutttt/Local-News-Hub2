require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const db = require('./db');
const { parse: parseFile } = require('./lib/frontmatter');

const app = express();
const PORT = process.env.PORT || 3000;

const CATEGORIES = {
  news: { label: 'News', blurb: 'What is happening around Brookhaven today.' },
  happenings: { label: 'Happenings', blurb: 'Openings, projects, and things going on around town.' },
  gatherings: { label: 'Gatherings', blurb: 'Events, meetups, and community get-togethers.' }
};

// Contact details and social links used in the footer. Change them here or in .env.
const SITE = {
  name: 'Local News Hub',
  author: process.env.SITE_AUTHOR || 'Adrian Nava',
  address: process.env.SITE_ADDRESS || '123 News Plaza, Acres Center',
  email: process.env.SITE_EMAIL || 'local_news@localnewshub.com',
  phone: process.env.SITE_PHONE || '+1 (555) 010-9999',
  social: {
    facebook: process.env.SOCIAL_FACEBOOK || 'https://www.facebook.com/',
    youtube: process.env.SOCIAL_YOUTUBE || 'https://www.youtube.com/',
    x: process.env.SOCIAL_X || 'https://x.com/',
    tiktok: process.env.SOCIAL_TIKTOK || 'https://www.tiktok.com/'
  }
};

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
// Self-hosted fonts (Libre Baskerville, Public Sans, Playfair Display)
app.use('/fonts', express.static(path.join(__dirname, 'node_modules', '@fontsource')));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'change-me-in-env',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 24 * 14 }
}));

/* "November 22, 2026 | 2:00 PM - 4:00 PM" — shown under every story title */
const fmtDate = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
function when(p) {
  if (p.event_date) return p.event_time ? `${fmtDate(p.event_date)} | ${p.event_time}` : fmtDate(p.event_date);
  const d = new Date(p.published_at.replace(' ', 'T') + 'Z');
  const date = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
  return `${date} | ${time}`;
}
app.locals.when = when;
app.locals.site = SITE;

/* ---------- Blog-card helpers ---------- */
const initials = (name) => name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
const shortDate = (p) => new Date(p.published_at.replace(' ', 'T') + 'Z')
  .toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' });
const longDate = (p) => new Date(p.published_at.replace(' ', 'T') + 'Z')
  .toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' });
const readMinutes = (p) => Math.max(1, Math.ceil(`${p.summary} ${p.body}`.split(/\s+/).length / 200));
// "2:00 PM EDT November 7, 2026" (news) or "November 22, 2026, 2:00 PM - 4:00 PM" (gatherings)
function whenLine(p) {
  const date = p.event_date ? fmtDate(p.event_date) : longDate(p);
  if (p.category === 'gatherings') return `Date: ${date}${p.event_time ? ', ' + p.event_time : ''}`;
  return `Published: ${p.event_time ? p.event_time + ' EDT ' : ''}${date}`;
}
// The text under each blog card title: photo credit, the date line, then the story (the card cuts it to three lines).
const excerpt = (p) => [p.image_credit, whenLine(p), p.summary, p.body.replace(/\*\*/g, '').replace(/\s+/g, ' ')].filter(Boolean).join(' ');
// "Updated: Nov 20" under the post title (only when the post has an updated date)
const updatedLabel = (p) => (p.updated_at
  ? new Date(p.updated_at.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  : '');
// Story text: safe HTML, with **double asterisks** making bold text (for lead-ins like "BROOKHAVEN, Ga.")
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const richText = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
// The post page prints the credit with a slash ("Cathy Cobbs / Rough Draft Atlanta"); the cards keep the " | " form.
const creditLine = (p) => (p.image_credit || '').replace(' | ', ' / ');
Object.assign(app.locals, { initials, shortDate, readMinutes, whenLine, excerpt, updatedLabel, richText, creditLine });

// Values available in every template
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.categories = CATEGORIES;
  res.locals.q = '';
  res.locals.path = req.path;
  res.locals.origin = (process.env.SITE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  res.locals.liked = req.session.liked || [];
  res.locals.avatar = fs.existsSync(path.join(__dirname, 'public', 'img', 'author.jpg'));
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  next();
});

const flash = (req, type, text, where) => { req.session.flash = { type, text, where }; };
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const PER_PAGE = 9;

// Send people back to the page they came from (same site only), optionally to an anchor.
function backTo(req, hash = '') {
  try {
    const ref = new URL(req.get('referer') || '', `http://${req.get('host')}`);
    if (ref.host === req.get('host')) return ref.pathname + ref.search + hash;
  } catch (e) { /* fall through */ }
  return '/' + hash;
}

/* ---------- Home ---------- */
app.get('/', (req, res) => {
  const news = db.prepare(`
    SELECT * FROM posts WHERE category IN ('news','happenings')
    ORDER BY published_at DESC LIMIT 6
  `).all();

  // Three gatherings: the soonest upcoming ones first, topped up with the most recent past ones, shown oldest to newest.
  const events = db.prepare(`
    SELECT * FROM posts WHERE category = 'gatherings'
    ORDER BY (COALESCE(event_date, '') >= date('now')) DESC,
             CASE WHEN COALESCE(event_date, '') >= date('now') THEN event_date END ASC,
             event_date DESC
    LIMIT 3
  `).all().sort((a, b) => (a.event_date || '9999').localeCompare(b.event_date || '9999'));

  res.render('index', { title: 'Home', wide: true, news, events });
});

/* ---------- About Us: a full-screen opening that steps through 3 screens, then the author section ---------- */
// The author's name, title and bio live in content/about-author.md so they can be edited without touching code.
function loadAuthor() {
  const fallback = { name: SITE.author, role: '', photo: '/img/author.jpg', bio: [] };
  try {
    const { meta, body } = parseFile(fs.readFileSync(path.join(__dirname, 'content', 'about-author.md'), 'utf8'), 'about-author.md');
    return {
      name: meta.name || fallback.name,
      role: meta.role || '',
      photo: meta.photo || fallback.photo,
      bio: body.split(/\n\n+/).filter(Boolean)
    };
  } catch (e) { return fallback; }
}
const publicFile = (url) => !!url && fs.existsSync(path.join(__dirname, 'public', url.replace(/^\//, '')));
// The full-screen opening (slogan, "Our journalism", photos) is edited in content/about-slides.md.
function loadStage() {
  const d = {
    slogan: 'Reporting for Our Community', title: 'Our journalism',
    text: 'Local News Hub is an independent news source for Brookhaven. We cover the decisions being made around town, the local news, events, and happenings around the community.',
    more: '', note: '', photos1: [], photos2: []
  };
  try {
    const { meta } = parseFile(fs.readFileSync(path.join(__dirname, 'content', 'about-slides.md'), 'utf8'), 'about-slides.md');
    const list = (v) => (v || '').split(',').map((x) => x.trim()).filter(publicFile).slice(0, 7);
    return {
      slogan: meta.slogan || d.slogan, title: meta.title || d.title, text: meta.text || d.text,
      more: meta.more || '', note: meta.note || '',
      photos1: list(meta.photos1), photos2: list(meta.photos2)
    };
  } catch (e) { return d; }
}
app.get('/about', (req, res) => {
  const author = loadAuthor();
  res.render('about', {
    title: 'About Us', wide: true, author, stage: loadStage(),
    authorPhoto: publicFile(author.photo) ? author.photo : null
  });
});

/* ---------- News/Happenings: three tabs, each a list of posts ---------- */
const BLOG_PER_PAGE = 12;
const BLOG_TABS = {
  all: { path: '/posts', label: 'All Posts', heading: 'All Posts', blurb: '', cats: ['news', 'happenings', 'gatherings'] },
  gatherings: {
    path: '/posts/happenings-gatherings', label: 'All Happenings/Gatherings posts', heading: 'All Happenings/Gatherings posts',
    blurb: 'Local happenings, meetups, and community gatherings published will be here.', cats: ['happenings', 'gatherings']
  },
  news: { path: '/posts/news', label: 'All News Posts', heading: 'All News Posts', blurb: 'All news published will display here.', cats: ['news'] }
};
app.locals.blogTabs = BLOG_TABS;

function blogPage(tabKey) {
  return (req, res) => {
    const tab = BLOG_TABS[tabKey];
    const marks = tab.cats.map(() => '?').join(',');
    const total = db.prepare(`SELECT COUNT(*) AS n FROM posts WHERE category IN (${marks})`).get(...tab.cats).n;
    const pages = Math.max(1, Math.ceil(total / BLOG_PER_PAGE));
    const page = Math.min(pages, Math.max(1, parseInt(req.query.page, 10) || 1));
    const posts = db.prepare(`
      SELECT * FROM posts WHERE category IN (${marks})
      ORDER BY published_at DESC, id DESC LIMIT ? OFFSET ?
    `).all(...tab.cats, BLOG_PER_PAGE, (page - 1) * BLOG_PER_PAGE);
    res.render('blog', { title: tab.label, tabKey, tab, posts, page, pages });
  };
}
app.get('/posts', blogPage('all'));
app.get('/posts/happenings-gatherings', blogPage('gatherings'));
app.get('/posts/news', blogPage('news'));

// Old addresses still work
app.get('/category/news', (req, res) => res.redirect(301, '/posts/news'));
app.get('/category/:key', (req, res, next) => (CATEGORIES[req.params.key] ? res.redirect(301, '/posts/happenings-gatherings') : next()));

/* ---------- Individual post page ---------- */
app.get('/post/:slug', (req, res, next) => {
  let post = db.prepare('SELECT * FROM posts WHERE slug = ?').get(req.params.slug);
  if (!post) return next();
  // Count one view per visitor session, so refreshing the page does not run the number up.
  // Search-engine and link-preview robots are not counted.
  const robot = /bot|crawl|spider|slurp|preview|facebookexternalhit/i.test(req.get('user-agent') || '');
  const seen = req.session.viewed || [];
  if (!robot && !seen.includes(post.id)) {
    db.prepare('UPDATE posts SET views = views + 1 WHERE id = ?').run(post.id);
    req.session.viewed = seen.concat(post.id);
    post = db.prepare('SELECT * FROM posts WHERE id = ?').get(post.id);
  }
  // "Recent Posts" at the bottom of the page: the newest other posts, any category.
  const recent = db.prepare(`
    SELECT * FROM posts WHERE id != ?
    ORDER BY published_at DESC, id DESC LIMIT 4
  `).all(post.id);
  res.render('post', { title: post.title, post, recent });
});

// Heart button: each visitor can like a post once (click again to take it back).
app.post('/post/:slug/like', (req, res) => {
  const post = db.prepare('SELECT id, likes FROM posts WHERE slug = ?').get(req.params.slug);
  if (!post) return res.status(404).json({ error: 'Not found' });
  const liked = req.session.liked || [];
  const has = liked.includes(post.id);
  db.prepare('UPDATE posts SET likes = MAX(0, likes + ?) WHERE id = ?').run(has ? -1 : 1, post.id);
  req.session.liked = has ? liked.filter((id) => id !== post.id) : liked.concat(post.id);
  res.json({ liked: !has, likes: db.prepare('SELECT likes FROM posts WHERE id = ?').get(post.id).likes });
});

/* ---------- Search (the icon in the header opens it on every page) ---------- */
app.get('/search', (req, res) => {
  const q = (req.query.q || '').trim().slice(0, 100);
  let results = [];
  if (q) {
    const like = `%${q.replace(/[%_]/g, '\\$&')}%`;
    results = db.prepare(`
      SELECT * FROM posts
      WHERE title LIKE ? ESCAPE '\\' OR summary LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\' OR location LIKE ? ESCAPE '\\'
      ORDER BY published_at DESC LIMIT 50
    `).all(like, like, like, like);
  }
  res.render('search', { title: q ? `Search: ${q}` : 'Search', q, results });
});

/* ---------- Accounts ---------- */
app.get('/signup', (req, res) => res.render('signup', { title: 'Sign up', errors: [], form: {} }));

app.post('/signup', (req, res) => {
  const name = (req.body.name || '').trim();
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';
  const wantsNewsletter = req.body.newsletter === 'on';
  const errors = [];

  if (name.length < 2) errors.push('Please enter your name.');
  if (!validEmail(email)) errors.push('Please enter a valid email address.');
  if (password.length < 8) errors.push('Password must be at least 8 characters.');
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) errors.push('An account with that email already exists.');

  if (errors.length) return res.status(400).render('signup', { title: 'Sign up', errors, form: { name, email } });

  const hash = bcrypt.hashSync(password, 12);
  const info = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(name, email, hash);
  if (wantsNewsletter) {
    db.prepare('INSERT OR IGNORE INTO subscribers (name, email, token) VALUES (?, ?, ?)').run(name.split(' ')[0], email, crypto.randomBytes(16).toString('hex'));
  }
  req.session.user = { id: info.lastInsertRowid, name, email };
  flash(req, 'success', `Welcome, ${name}! Your account is ready.`);
  res.redirect('/account');
});

app.get('/login', (req, res) => res.render('login', { title: 'Log in', error: null, next: req.query.next || '/' }));

app.post('/login', (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(req.body.password || '', user.password_hash)) {
    return res.status(401).render('login', { title: 'Log in', error: 'Incorrect email or password.', next: '/' });
  }
  req.session.user = { id: user.id, name: user.name, email: user.email };
  const next = typeof req.body.next === 'string' && req.body.next.startsWith('/') && !req.body.next.startsWith('//') ? req.body.next : '/';
  res.redirect(next);
});

app.post('/logout', (req, res) => req.session.destroy(() => res.redirect('/')));

app.get('/account', (req, res) => {
  if (!req.session.user) return res.redirect('/login?next=/account');
  const subscribed = !!db.prepare('SELECT id FROM subscribers WHERE email = ?').get(req.session.user.email);
  res.render('account', { title: 'My account', subscribed });
});

/* ---------- The Weekly Digest (newsletter) ---------- */
app.post('/subscribe', (req, res) => {
  const name = (req.body.name || '').trim().slice(0, 60);
  const email = (req.body.email || '').trim().toLowerCase();
  const back = backTo(req, '#digest');
  if (!name) {
    flash(req, 'error', 'Please enter your first name.', 'digest');
    return res.redirect(back);
  }
  if (!validEmail(email)) {
    flash(req, 'error', 'Please enter a valid email address.', 'digest');
    return res.redirect(back);
  }
  db.prepare(`
    INSERT INTO subscribers (name, email, token) VALUES (?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET name = excluded.name
  `).run(name, email, crypto.randomBytes(16).toString('hex'));
  flash(req, 'success', `Thanks, ${name}! You are signed up for The Weekly Digest.`, 'digest');
  res.redirect(back);
});

app.post('/account/newsletter', (req, res) => {
  if (!req.session.user) return res.redirect('/login');
  const { email, name } = req.session.user;
  if (req.body.action === 'unsubscribe') {
    db.prepare('DELETE FROM subscribers WHERE email = ?').run(email);
    flash(req, 'success', 'You have been unsubscribed.');
  } else {
    db.prepare('INSERT OR IGNORE INTO subscribers (name, email, token) VALUES (?, ?, ?)').run(name.split(' ')[0], email, crypto.randomBytes(16).toString('hex'));
    flash(req, 'success', 'You are subscribed to The Weekly Digest.');
  }
  res.redirect('/account');
});

app.get('/unsubscribe/:token', (req, res) => {
  db.prepare('DELETE FROM subscribers WHERE token = ?').run(req.params.token);
  res.render('message', { title: 'Unsubscribed', heading: 'You have been unsubscribed', text: 'You will no longer receive The Weekly Digest.' });
});

/* ---------- 404 ---------- */
app.use((req, res) => {
  res.status(404).render('message', { title: 'Not found', heading: 'Page not found', text: 'We could not find that page. Try the search icon at the top of the page.' });
});

app.listen(PORT, () => {
  console.log(`Local News Hub running at http://localhost:${PORT}`);
  if (process.env.ENABLE_CRON === 'true') require('./scripts/scheduler');
});
