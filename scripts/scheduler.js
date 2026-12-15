/**
 * Runs the daily jobs while the server is up (set ENABLE_CRON=true in .env).
 * Every day 6:00 AM Eastern: pull and rewrite new stories. Mondays 7:00 AM Eastern: email The Weekly Digest.
 */
const { CronJob } = require('cron');
const dailyUpdate = require('./daily-update');
const sendDigest = require('./send-digest');

const TZ = 'America/New_York';

new CronJob('0 6 * * *', () => dailyUpdate().catch((e) => console.error('Daily update failed:', e)), null, true, TZ);
new CronJob('0 7 * * 1', () => sendDigest().catch((e) => console.error('Digest failed:', e)), null, true, TZ);

console.log('Jobs scheduled (stories daily at 6:00 AM, Weekly Digest Mondays at 7:00 AM Eastern).');
