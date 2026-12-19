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


// ---- About Us: the arrow, the mouse wheel and a swipe step through the full-screen opening, then scroll to the author ----
(function () {
  var stage = document.querySelector('[data-stage]');
  if (!stage) return;
  var panes = Array.prototype.slice.call(stage.querySelectorAll('.pane'));
  var arrow = stage.querySelector('[data-next]');
  var last = panes.length - 1;
  var state = 0;
  var lockUntil = 0;       // ignore extra input while a change is still animating
  var lastWheel = 0;       // time of the previous wheel event
  var swallow = false;     // true while the tail of a trackpad swipe that already moved the stage is still arriving
  var links = ['#our-journalism', '#more-about']; // where the arrow points on each screen before the last

  stage.classList.add('is-stage');

  function set(n) {
    state = Math.max(0, Math.min(last, n));
    stage.setAttribute('data-state', String(state));
    panes.forEach(function (p, i) {
      p.classList.toggle('is-active', i === state);
      p.classList.toggle('is-past', i < state);
      p.setAttribute('aria-hidden', i === state ? 'false' : 'true');
      p.inert = i !== state;
    });
    if (arrow) {
      // On the last screen the arrow is a normal link down to the author.
      arrow.setAttribute('href', state === last ? '#author' : links[state]);
      arrow.setAttribute('aria-label', state === last ? 'Continue to About the Author' : 'Next');
    }
  }
  function step(dir) {
    lockUntil = performance.now() + 1000;
    set(state + dir);
  }
  set(location.hash === '#author' ? last : 0);

  // The arrow moves to the next screen; on the last screen it follows its link and scrolls down.
  if (arrow) arrow.addEventListener('click', function (e) {
    if (performance.now() < lockUntil) { e.preventDefault(); return; }
    if (state < last) { e.preventDefault(); step(1); }
  });

  // Mouse wheel / trackpad: only while the opening fills the top of the page.
  window.addEventListener('wheel', function (e) {
    var now = performance.now();
    var gap = now - lastWheel;
    lastWheel = now;
    if (e.ctrlKey || window.scrollY > 2) { swallow = false; return; }
    if (gap > 140) swallow = false;          // a new gesture began
    if (swallow) { e.preventDefault(); return; }
    if (Math.abs(e.deltaY) < 4) return;
    var dir = e.deltaY > 0 ? 1 : -1;
    var canStep = (dir > 0 && state < last) || (dir < 0 && state > 0);
    if (!canStep) return;                    // last screen + scroll down: the page scrolls normally
    e.preventDefault();
    swallow = true;
    if (now >= lockUntil) step(dir);
  }, { passive: false });

  // Touch: swipe up for the next screen, swipe down to go back (only while the page is at the top).
  var startY = null;
  window.addEventListener('touchstart', function (e) { startY = e.touches[0].clientY; }, { passive: true });
  window.addEventListener('touchmove', function (e) {
    if (startY === null || window.scrollY > 2) return;
    var dy = e.touches[0].clientY - startY;
    var dir = dy < -40 ? 1 : dy > 40 ? -1 : 0;
    if (!dir) return;
    var canStep = (dir > 0 && state < last) || (dir < 0 && state > 0);
    if (!canStep) return;
    e.preventDefault();
    startY = null;
    if (performance.now() >= lockUntil) step(dir);
  }, { passive: false });
  window.addEventListener('touchend', function () { startY = null; }, { passive: true });

  // Keyboard: with the arrow focused, Up and Down keys go back and forward.
  stage.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' && state < last) { e.preventDefault(); step(1); }
    if (e.key === 'ArrowUp' && state > 0) { e.preventDefault(); step(-1); }
  });
})();
