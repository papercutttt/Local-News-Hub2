(function () {
  var searchToggle = document.getElementById('search-toggle');
  var searchPanel = document.getElementById('search-panel');
  var searchInput = document.getElementById('site-search');
  var account = document.getElementById('account-menu');
  var navToggle = document.getElementById('nav-toggle');
  var nav = document.getElementById('main-nav');
  var header = document.getElementById('site-header');

  function setSearch(open) {
    if (!searchPanel) return;
    searchPanel.hidden = !open;
    searchToggle.setAttribute('aria-expanded', String(open));
    if (open) searchInput.focus();
  }

  // The search icon opens a search bar under the header (it still links to /search if JavaScript is off).
  if (searchToggle && searchPanel) {
    searchToggle.addEventListener('click', function (e) {
      e.preventDefault();
      if (account) account.open = false;
      setSearch(searchPanel.hidden);
    });
  }

  if (navToggle && nav) {
    navToggle.addEventListener('click', function () {
      var open = !nav.classList.contains('is-open');
      nav.classList.toggle('is-open', open);
      navToggle.setAttribute('aria-expanded', String(open));
    });
  }

  // Opening the account menu closes the search bar.
  if (account) {
    account.addEventListener('toggle', function () {
      if (account.open) setSearch(false);
    });
  }

  // Click outside or press Escape to close the open panels.
  document.addEventListener('click', function (e) {
    if (header && header.contains(e.target)) return;
    if (account) account.open = false;
    setSearch(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (account) account.open = false;
    setSearch(false);
    if (nav) { nav.classList.remove('is-open'); if (navToggle) navToggle.setAttribute('aria-expanded', 'false'); }
  });
})();

// ---- Heart buttons: like / unlike a post ----
document.addEventListener('click', function (e) {
  var btn = e.target.closest('[data-like]');
  if (!btn) return;
  btn.disabled = true;
  fetch(btn.getAttribute('data-like'), { method: 'POST', headers: { Accept: 'application/json' } })
    .then(function (r) { return r.json(); })
    .then(function (data) {
      btn.classList.toggle('is-liked', data.liked);
      btn.setAttribute('aria-pressed', String(data.liked));
      btn.querySelector('.like-count').textContent = data.likes > 0 ? data.likes : '';
    })
    .catch(function () {})
    .then(function () { btn.disabled = false; });
});

// ---- Three-dot menu: copy link, and close the menu when clicking elsewhere ----
document.addEventListener('click', function (e) {
  var copy = e.target.closest('[data-copy]');
  if (copy) {
    var url = copy.getAttribute('data-copy');
    var note = copy.closest('.share') && copy.closest('.share').querySelector('.share-note');
    var done = function () {
      if (note) { // the icon button in the share row: show a short message beside it instead of changing the icon
        note.textContent = 'Link copied';
        setTimeout(function () { note.textContent = ''; }, 1800);
        return;
      }
      var old = copy.textContent;
      copy.textContent = 'Link copied';
      setTimeout(function () { copy.textContent = old; var d = copy.closest('details'); if (d) d.open = false; }, 1200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, done);
    else done();
  }
  document.querySelectorAll('details.more[open]').forEach(function (d) { if (!d.contains(e.target)) d.open = false; });
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') document.querySelectorAll('details.more[open]').forEach(function (d) { d.open = false; });
});


// ---- About Us: scroll-driven opening ----
// The opening is a tall stretch of page with the screen pinned inside it. How far you have scrolled through that stretch
// decides what shows: the first words and photos, then "Our journalism", then the third screen. Everything glides with
// your scroll (and back again when you scroll up). When the stretch ends, the page carries on to About the Author.
(function () {
  var runway = document.querySelector('[data-runway]');
  var stage = document.querySelector('[data-stage]');
  if (!runway || !stage) return;
  var panes = Array.prototype.slice.call(stage.querySelectorAll('.pane'));
  var arrow = stage.querySelector('[data-next]');
  var n = panes.length;
  if (n < 2) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var HOLD = 0.16;     // share of each stretch where the screen simply rests before the next one starts moving
  var SMOOTH = 120;    // milliseconds: how softly the motion follows the scroll (bigger = floatier)
  var target = 0, cur = 0, raf = null, lastT = 0, idx = -1;

  runway.classList.add('is-runway');
  stage.classList.add('is-stage');

  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var smoothstep = function (t) { return t * t * (3 - 2 * t); };
  function geometry() {
    var top = runway.getBoundingClientRect().top + window.scrollY;
    return { top: top, span: Math.max(1, runway.offsetHeight - stage.offsetHeight) };
  }
  // Where the scroll position puts us: 0 .. n-1, resting on each whole number for a moment.
  function targetFor() {
    var g = geometry();
    var f = clamp((window.scrollY - g.top) / g.span, 0, 1) * (n - 1);
    var i = Math.min(n - 2, Math.floor(f));
    var e = smoothstep(clamp((f - i - HOLD) / (1 - 2 * HOLD), 0, 1));
    return i + e;
  }
  function setScreen(i) {
    idx = i;
    panes.forEach(function (p, k) {
      p.classList.toggle('is-active', k === i);
      p.setAttribute('aria-hidden', k === i ? 'false' : 'true');
      p.inert = k !== i;
    });
    if (arrow) {
      var lastScreen = i === n - 1;
      arrow.setAttribute('href', lastScreen ? '#author' : '#' + panes[i + 1].id);
      arrow.setAttribute('aria-label', lastScreen ? 'Continue to About the Author' : 'Next');
    }
  }
  function apply(f) {
    stage.style.setProperty('--f', f.toFixed(4));
    var i = Math.round(f);
    if (i !== idx) setScreen(i);
  }
  function frame(t) {
    var dt = Math.min(64, t - lastT || 16);
    lastT = t;
    cur += (target - cur) * (reduce ? 1 : 1 - Math.exp(-dt / SMOOTH));
    if (Math.abs(target - cur) < 0.0005) cur = target;
    apply(cur);
    raf = cur !== target ? requestAnimationFrame(frame) : null;
  }
  function update() {
    target = reduce ? Math.round(targetFor()) : targetFor();
    if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); }
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  cur = target = reduce ? Math.round(targetFor()) : targetFor();   // a reload in the middle lands on the right screen
  apply(cur);

  // The arrow scrolls to the next screen (the glide plays as the page moves); on the last screen it follows its link to the author.
  if (arrow) arrow.addEventListener('click', function (e) {
    if (idx >= n - 1) return;
    e.preventDefault();
    var g = geometry();
    window.scrollTo({ top: g.top + ((idx + 1) / (n - 1)) * g.span, behavior: reduce ? 'auto' : 'smooth' });
  });
})();


/* Day / night button */
(function () {
  var btn = document.getElementById('theme-toggle');
  if (!btn) return;
  var root = document.documentElement;
  function paint() {
    var dark = root.getAttribute('data-theme') === 'dark';
    btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    btn.setAttribute('aria-label', dark ? 'Switch to day mode' : 'Switch to night mode');
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', dark ? '#131c18' : '#f9f7f2');
  }
  btn.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.classList.add('theme-fade');
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
    paint();
    setTimeout(function () { root.classList.remove('theme-fade'); }, 400);
  });
  // Follow the device's day/night setting until the reader picks one themselves.
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
      var saved = null;
      try { saved = localStorage.getItem('theme'); } catch (err) {}
      if (saved) return;
      root.setAttribute('data-theme', e.matches ? 'dark' : 'light');
      paint();
    });
  } catch (e) {}
  paint();
})();
