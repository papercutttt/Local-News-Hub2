# Local News Hub

A news site for Brookhaven, GA with three categories (News, Happenings, Gatherings), a sticky header with search and account icons on every page, user accounts, and The Weekly Digest email signup.

## Run it

```bash
npm install
cp .env.example .env     # then fill in your keys
npm run seed             # adds the six starter stories from the homepage design
npm start                # http://localhost:3000
```

Requires Node 18 or newer.

## Pages

| URL | What it shows |
| --- | --- |
| `/` | Homepage: Reporting for Our Community, Latest Community News, Local Happenings & Town Gatherings, The Weekly Digest, footer |
| `/about` | About Us (placeholder until its design is ready) |
| `/posts` | News/Happenings: **All Posts** (newest first) |
| `/posts/happenings-gatherings` | **All Happenings/Gatherings posts** |
| `/posts/news` | **All News Posts** |
| `/post/<slug>` | One post: photo, credit, date, story, views and a heart button (no comments) |
| `/search?q=...` | Search results (the search icon is in the header on every page) |
| `/signup`, `/login`, `/account` | User accounts and newsletter preference |

## Homepage images

The hero photos, the six story photos and the logo are in `public/img/`. The six story photos and the logo mark are your originals (resized for the web). The two hero photos were cut from your screenshots, so they are small. Replace any of them with your original files under the same name (`logo.png`, `hero-band.png`, `hero-right.png`, `news-*.jpg`, `event-*.jpg`) for sharper results.

## Footer details

Address, email, phone and social links are set at the top of `server.js` and can be overridden in `.env` (`SITE_ADDRESS`, `SITE_EMAIL`, `SITE_PHONE`, `SOCIAL_FACEBOOK`, `SOCIAL_YOUTUBE`, `SOCIAL_X`, `SOCIAL_TIKTOK`). The social links currently go to each network's home page.

## Header and footer

The sticky header (logo, navigation, search icon, account menu) is `views/partials/header.ejs`. The footer is `views/partials/footer.ejs`. Colors and sizes are at the top of `public/css/style.css`.

## Daily updates

```bash
npm run update    # fetch feeds, rewrite stories, attach photos
npm run digest    # email The Weekly Digest (the last 7 days of posts) to subscribers
```

To run both automatically every day, set `ENABLE_CRON=true` in `.env` and keep the server running (stories every day at 6:00 AM, The Weekly Digest on Mondays at 7:00 AM Eastern). Or call the two commands from your host's scheduler.

How a story is made:
1. `scripts/feeds.json` lists the RSS feeds to check. Add local sources there (city website, local papers, community calendars).
2. Only items from the last 3 days that mention "brookhaven" are kept, and each source link is stored once so nothing repeats.
3. Claude rewrites each item in original wording using only facts in the source snippet. Thin or off-topic items are skipped.
4. A free Pexels photo matching a generic topic is attached, with the photographer credited on the page.
5. Each post links back to the original outlet.

Review the first week of posts by hand. Automatic rewriting is fast but can still make mistakes, and you are the publisher.

## Notes

- Photos come from Pexels, whose license allows free use without permission. The photographer credit is shown as a courtesy.
- Passwords are hashed with bcrypt. Before going live, serve the site over HTTPS, set a strong `SESSION_SECRET`, and add rate limiting on `/login`.
- Newsletter emails include an unsubscribe link. Confirm your SMTP provider's sending rules before emailing real subscribers.
- Data is stored in `community.db` (SQLite). Back it up regularly.

## Author photo

Posts show an initials circle (AN) next to the author name `Adrian Nava`. To use a real photo, save a square picture as `public/img/author.jpg`. Change the name with `SITE_AUTHOR` in `.env`.

## Views and hearts

Views are counted once per visitor session when a post page opens. Hearts can be added or removed by each visitor. Both numbers are stored in `community.db`.


## Adding or editing a post (works right on GitHub)

1. Open `content/posts/` and click the post's `.md` file (or **Add file → Create new file** to start a new one).
2. Paste the story under the second `---` line. A blank line starts a new paragraph; `**bold**` makes bold text.
3. Click **Commit changes**. When the site restarts, the post updates. To refresh it on your own computer, run `npm start`.
4. A post's image goes in `public/img/`; point to it with `image: /img/your-file.jpg`.

`FILES.md` explains every file.

## See the website from GitHub (Codespaces)

1. On the repo page click the green **Code** button, then the **Codespaces** tab, then **Create codespace on main**.
2. Wait about a minute. It installs everything and starts the site, then opens it in a new browser tab. If no tab opens, open the **Ports** tab at the bottom and click the globe next to port 3000.
3. The preview stops when you close the codespace. To keep the site online for everyone, use a host such as Render (see below).

## Putting it on GitHub

- Upload everything in this folder **except** `node_modules`, `community.db` and `.env` (`.gitignore` already skips them). `.gitignore` starts with a dot, so on a Mac press Cmd+Shift+. in Finder to see it, or use **Add file → Create new file** on GitHub and paste its contents.
- GitHub Pages cannot run this site (it needs Node). Use GitHub Codespaces to preview it, or connect the repo to Render, Railway or Fly.io to publish it.
- On the host, set the build command to `npm install` and the start command to `npm start`. Add the settings from `.env.example` in the host's environment settings (at least `SESSION_SECRET` and `SITE_URL`).
- Hosts with a temporary disk erase `community.db` on restart (accounts, views and likes would reset). Mount a persistent disk and set `DB_PATH` to a file on it, for example `/data/community.db`.
