/**
 * Adds the starter stories shown in the homepage design (with their photos) so the
 * site looks complete before the daily updater has run. Safe to run more than once.
 * Run with:  npm run seed
 *
 * The story text below only restates what the design shows (titles, dates, times and
 * the details printed on the District 2 flyer). Replace it with real reporting.
 */
const db = require('../db');

// Remove the plain placeholder posts from the first version of the site.
db.prepare("DELETE FROM posts WHERE slug LIKE 'sample-%'").run();

const stories = [
  {
    slug: 'public-hearings-town-hall-proposed-2027-budget',
    category: 'news',
    title: 'Public Hearings & Town Hall Launched for Proposed 2027 Budget',
    summary: 'The City of Brookhaven is inviting residents to public hearings and town halls on the proposed 2027 budget.',
    body: 'Brookhaven residents can weigh in on the city\'s proposed 2027 budget at a series of public hearings and town halls.\n\nDistrict 2 Council Member Conor Sen is hosting a Community Conversation on the budget on Tuesday, Nov. 10, from 6 to 7 p.m. at Brookhaven City Centre, 4001 Peachtree Rd NE.',
    image_url: '/img/news-hearings.jpg',
    image_fit: 'contain',
    image_credit: 'Image courtesy of the City of Brookhaven',
    event_date: '2026-11-07', event_time: '2:00 PM',
    published_at: '2026-11-19 15:00:00', views: 2
  },
  {
    slug: 'marta-brookhaven-station-evacuated-electrical-fire',
    category: 'news',
    title: 'MARTA Brookhaven Station Evacuated Due to Electrical Fire',
    summary: 'Fire crews responded after an electrical fire forced an evacuation of the MARTA Brookhaven station.',
    body: 'The MARTA Brookhaven station was evacuated on the night of Oct. 27 because of an electrical fire.\n\nFire crews responded to the station.',
    image_url: '/img/news-marta.jpg',
    image_fit: null,
    image_credit: 'Photo credit: Cathy Cobbs | Rough Draft Atlanta',
    event_date: '2026-10-27', event_time: '9:00 PM',
    published_at: '2026-11-19 14:00:00', views: 3
  },
  {
    slug: 'cross-keys-high-school-lockdown-triggered-by-tip',
    category: 'news',
    title: 'Cross Keys High School Lockdown Triggered by Tip',
    summary: 'A tip prompted a lockdown at Cross Keys High School in Brookhaven.',
    body: 'Cross Keys High School went into lockdown on Nov. 5 after a tip.',
    image_url: '/img/news-crosskeys.jpg',
    image_fit: null,
    image_credit: 'Photo credit: "Cross Keys High School, Brookhaven GA" by John Phelan',
    event_date: '2026-11-05', event_time: '1:00 PM',
    published_at: '2026-11-17 14:00:00', views: 5
  },
  {
    slug: 'plaza-fiesta-thanksgiving-celebration',
    category: 'gatherings',
    title: 'Plaza Fiesta Thanksgiving Celebration',
    summary: 'A Thanksgiving celebration at Plaza Fiesta.',
    body: 'Join neighbors for the Plaza Fiesta Thanksgiving Celebration on Sunday, November 22, 2026, from 2:00 PM to 4:00 PM.',
    image_url: '/img/event-plaza.jpg',
    image_fit: null,
    image_credit: 'Photo credit: "Entrance arch Plaza Fiesta" by HispaFacts101, licensed under CC BY-SA 4.0',
    event_date: '2026-11-22', event_time: '2:00 PM - 4:00 PM',
    published_at: '2026-11-28 13:00:00', views: 1
  },
  {
    slug: 'light-up-brookhaven-annual-tree-lighting',
    category: 'gatherings',
    title: 'Light Up Brookhaven Annual Tree Lighting',
    summary: 'The annual Light Up Brookhaven tree lighting.',
    body: 'The annual Light Up Brookhaven tree lighting takes place on Wednesday, December 2, 2026, from 6:00 PM to 9:00 PM.',
    image_url: '/img/event-park.jpg',
    image_fit: null,
    image_credit: 'Photo courtesy of the City of Brookhaven',
    event_date: '2026-12-02', event_time: '6:00 PM - 9:00 PM',
    published_at: '2026-11-28 14:00:00', views: 0
  },
  {
    slug: 'mayors-town-hall-meeting',
    category: 'gatherings',
    title: "Mayor's Town Hall Meeting",
    summary: "A town hall meeting with the mayor.",
    body: "The Mayor's Town Hall Meeting is on Tuesday, January 12, 2027, from 5:00 PM to 6:00 PM.",
    image_url: '/img/event-mayor.jpg',
    image_fit: null,
    image_credit: 'Photo courtesy of the City of Brookhaven',
    event_date: '2027-01-12', event_time: '5:00 PM - 6:00 PM',
    published_at: '2026-11-28 15:00:00', views: 0
  }
];

const upsert = db.prepare(`
  INSERT INTO posts (slug, title, summary, body, category, image_url, image_fit, image_credit, event_date, event_time, published_at, views)
  VALUES (@slug, @title, @summary, @body, @category, @image_url, @image_fit, @image_credit, @event_date, @event_time, @published_at, @views)
  ON CONFLICT(slug) DO UPDATE SET
    title = excluded.title, summary = excluded.summary, body = excluded.body, category = excluded.category,
    image_url = excluded.image_url, image_fit = excluded.image_fit, image_credit = excluded.image_credit,
    event_date = excluded.event_date, event_time = excluded.event_time, published_at = excluded.published_at
`);
stories.forEach((s) => upsert.run(s));
console.log(`Seeded ${stories.length} starter stories.`);
