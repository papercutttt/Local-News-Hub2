# What every file does

A plain-language guide to the Local News Hub website. Folders are in **bold**.

## Top level

- `package.json` – The shopping list. Names the add-ons the site needs and the commands you can run (`npm start`, `npm run seed`).
- `server.js` – The brain of the website. It decides what each web address shows (home, posts, search, sign up, log in, likes, views, newsletter).
- `db.js` – Sets up the database file (`community.db`) that stores posts, user accounts and newsletter subscribers.
- `.env.example` – A blank form of your private settings (passwords, API keys). Copy it to `.env` on your own computer or fill the same names into your host. **Never upload the real `.env` to GitHub.**
- `.gitignore` – Tells GitHub which files to skip: `.env`, `node_modules` and the database. Keep it.
- `README.md` – Setup and publishing steps.
- `FILES.md` – This guide.

## **content/posts/** – your stories (this is where you add posts)

- One `.md` file per post. The file name is the post's web address.
- Top of the file (between the `---` lines): title, category, image, photo credit, event date and time, publish date, "updated" date, starting view count.
- Under the second `---`: the story text. A blank line starts a new paragraph. Put `**double stars**` around words to make them bold.
- `public-hearings-town-hall-proposed-2027-budget.md`, `marta-brookhaven-station-evacuated-electrical-fire.md`, `cross-keys-high-school-lockdown-triggered-by-tip.md` – the three finished posts.
- `plaza-fiesta-thanksgiving-celebration.md`, `light-up-brookhaven-annual-tree-lighting.md`, `mayors-town-hall-meeting.md` – image only for now. **Paste your story text under the second `---` line and save.**

- `about-slides.md` – The full-screen opening on the About Us page. Top lines: the slogan, the "Our journalism" title and paragraph, an optional third screen (`more:` and `note:`), and which pictures float around the screen (`photos1:` and `photos2:`, up to 7 each). Delete the `more:` line to have only two screens.
- `about-author.md` – The **About the Author** section on the About Us page. Top lines: your name, your title (`role:`) and optional `photo:`. Under the second `---`: your bio (a blank line starts a new paragraph).

## **lib/** – small shared helpers

- `frontmatter.js` – Reads the top lines (between the `---` marks) of the files in `content/`. Used by the posts and the About page. You don't need to edit it.

## **views/** – the pages people see (HTML with small blanks filled in by the server)

- `index.ejs` – Homepage: hero, Latest Community News, Local Happenings & Town Gatherings, The Weekly Digest.
- `blog.ejs` – The News/Happenings page with the three tabs (All Posts, All Happenings/Gatherings posts, All News Posts).
- `post.ejs` – One post: author line, title, "Updated", picture and credit, "Published" line, story, share icons, views, heart, Recent Posts.
- `search.ejs` – Search results.
- `about.ejs` – About Us: a full-screen dark opening with floating photos. The opening stays pinned while you scroll: a few seconds of ordinary scrolling glide through the slogan, "Our journalism" and a third screen (the round arrow does the same with one click), then the page carries on down to About the Author and "How we report". To make the opening longer or shorter, change `--per-screen` in `public/css/style.css`. The words come from `content/about-slides.md`.
- `signup.ejs`, `login.ejs`, `account.ejs` – Create an account, log in, and the account page (newsletter on/off).
- `message.ejs` – Simple message page (for example, unsubscribed).

### **views/partials/** – pieces reused on many pages

- `head.ejs` – Top of every page: fonts, stylesheet, then the header.
- `header.ejs` – (also holds the sun/moon day/night button) Sticky header: logo, Home / About Us / News/Happenings, search icon, account icon.
- `footer.ejs` – Dark green footer with contact info and social icons.
- `newsletter.ejs` – The Weekly Digest sign-up box.
- `card.ejs` – Story card on the homepage.
- `blogcard.ejs` – Post card on the News/Happenings page and in search.
- `recentcard.ejs` – Small card in "Recent Posts" at the bottom of a post.
- `byline.ejs` – Author, date, "1 min read" and the three-dot menu.
- `stats.ejs` – Views count and heart button. There are no comments anywhere.
- `share.ejs` – Facebook, X, LinkedIn and copy-link icons.

## **public/** – files sent straight to the browser

- `css/style.css` – All colors, fonts, spacing and the phone layout.
- `js/site.js` – Small scripts: search bar open/close, account menu, mobile menu, heart button, copy link.
- **img/**
  - `logo.png` – Your logo.
  - `hero-band.png`, `hero-right.png` – Homepage top images.
  - `news-hearings.jpg`, `news-marta.jpg`, `news-crosskeys.jpg` – News post photos.
  - `event-plaza.jpg`, `event-park.jpg`, `event-mayor.jpg` – Gathering photos.
  - Optional: `author.jpg` – your photo for About the Author (shows instead of the initials "AN").
  - Pictures for the About Us opening: save them here, then list their names in `content/about-slides.md` (for example `/img/about-1.jpg`).

## **scripts/** – commands that run behind the scenes

- `seed.js` – Reads every file in `content/posts` and puts it in the database. Updating a post's text never resets its views or likes.
- `daily-update.js` – Collects Brookhaven news from the feeds, has Claude reword it, adds a free Pexels photo and saves it as a post.
- `feeds.json` – The news feeds that `daily-update.js` reads.
- `scheduler.js` – Runs the daily update at 6 AM and the digest on Mondays at 7 AM (only when `ENABLE_CRON=true`).
- `send-digest.js` – Emails The Weekly Digest to subscribers.

## Created on the server, not uploaded

- `node_modules/` – Add-ons downloaded by `npm install`.
- `community.db` – Your database (accounts, subscribers, views, likes). Keep it private.
- `.env` – Your real passwords and keys. Keep it private.


## Day and night colors
- The colors live at the top of `public/css/style.css`. The first block is the day palette; the block called `:root[data-theme='dark']` is the night palette. Change a hex code there and the whole site follows.
- The sun/moon button in the header switches modes. The site starts in whatever your device uses and remembers the reader's choice.
