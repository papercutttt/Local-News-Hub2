/**
 * Emails The Weekly Digest: the posts published in the last 7 days.
 * Run with:  npm run digest
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const nodemailer = require('nodemailer');
const db = require('../db');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function main() {
  const base = (process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
  const posts = db.prepare(`SELECT * FROM posts WHERE published_at >= datetime('now', '-7 days') ORDER BY published_at DESC LIMIT 10`).all();
  if (!posts.length) return console.log('No new posts in the last 7 days, so no digest was sent.');

  const subs = db.prepare('SELECT name, email, token FROM subscribers WHERE confirmed = 1').all();
  if (!subs.length) return console.log('No subscribers yet.');

  if (!process.env.SMTP_HOST) {
    console.error('Missing SMTP settings in .env — cannot send the digest.');
    process.exit(1);
  }
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
  });

  const items = posts.map((p) => `
    <div style="margin-bottom:22px">
      <div style="font-size:12px;text-transform:uppercase;color:#667085">${esc(p.category)}</div>
      <a href="${base}/post/${esc(p.slug)}" style="font-size:18px;font-weight:bold;color:#1f2933;text-decoration:none">${esc(p.title)}</a>
      <p style="margin:4px 0 0;color:#4a5560">${esc(p.summary)}</p>
    </div>`).join('');

  let sent = 0;
  for (const s of subs) {
    const unsub = `${base}/unsubscribe/${s.token}`;
    try {
      await transport.sendMail({
        from: process.env.MAIL_FROM || 'Local News Hub <no-reply@example.com>',
        to: s.email,
        subject: `The Weekly Digest: ${posts[0].title}`,
        html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto">
          <h2>The Weekly Digest</h2>${items}
          <hr><p style="font-size:12px;color:#667085">You are receiving this because you subscribed.
          <a href="${unsub}">Unsubscribe</a></p></div>`,
        headers: { 'List-Unsubscribe': `<${unsub}>` }
      });
      sent++;
    } catch (err) {
      console.warn(`Could not send to ${s.email}: ${err.message}`);
    }
  }
  console.log(`Digest sent to ${sent} of ${subs.length} subscriber(s).`);
}

if (require.main === module) main().then(() => process.exit(0));
module.exports = main;
