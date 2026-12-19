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


// ---- About Us: a full-screen opening that holds the page still while it steps through its screens ----
// Mouse wheel, trackpad, swipe, keys and the arrow all move to the next screen. After the last screen the page scrolls normally
// to About the Author. Scrolling back up to the very top steps back through the screens.
(function () {
  var stage = document.querySelector('[data-stage]');
  if (!stage) return;
  var root = document.documentElement;
  var panes = Array.prototype.slice.call(stage.querySelectorAll('.pane'));
  var arrow = stage.querySelector('[data-next]');
  var last = panes.length - 1;
  var state = 0;
  var lockUntil = 0;       // a short pause after a change so one flick cannot jump two screens
  var pending = 0;         // one scroll that arrived during that pause, played as soon as it ends
  var pendingTimer = null;
  var lastWheel = 0;       // time of the previous wheel event
  var swallow = false;     // the rest of a trackpad swipe that already moved the stage
  var blocked = false;     // a swipe that started down the page never steps the stage when it reaches the top
  var holdLock = false;    // keep the page still until a swipe that just moved the stage is over
  var links = ['#our-journalism', '#more-about']; // where the arrow points on each screen before the last

  stage.classList.add('is-stage');
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; // always arrive at the opening

  // On a very short window the page is never held still.
  var canLock = function () { return window.innerHeight >= 520; };
  var atTop = function () { return window.scrollY <= 2; };
  var canStep = function (dir) { return (dir > 0 && state < last) || (dir < 0 && state > 0 && window.scrollY <= 0); };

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
    root.classList.toggle('stage-locked', (state < last || holdLock) && canLock());
  }
  var LOCK_MS = 420;
  function step(dir) {
    var now = performance.now();
    if (now < lockUntil) {                       // too soon: remember it and play it when the pause ends
      pending = dir;
      if (!pendingTimer) pendingTimer = setTimeout(function () {
        pendingTimer = null;
        var d = pending; pending = 0;
        if (d && ((d > 0 && state < last) || (d < 0 && state > 0 && window.scrollY <= 0))) step(d);
      }, lockUntil - now);
      return;
    }
    lockUntil = now + LOCK_MS;
    set(state + dir);
  }
  set(location.hash === '#author' ? last : 0);
  window.addEventListener('resize', function () { set(state); });
  window.addEventListener('scroll', function () { if (state < last && !atTop()) set(last); }, { passive: true });

  // The arrow moves to the next screen; on the last screen it follows its link and scrolls down.
  if (arrow) arrow.addEventListener('click', function (e) {
    if (state < last) { e.preventDefault(); step(1); }
  });

  // Mouse wheel / trackpad
  window.addEventListener('wheel', function (e) {
    if (e.ctrlKey) return;                                  // pinch zoom
    var now = performance.now();
    if (now - lastWheel > 140) { swallow = false; blocked = !atTop(); }   // a new gesture began
    lastWheel = now;
    if (blocked || !canLock()) return;
    var dir = e.deltaY > 0 ? 1 : e.deltaY < 0 ? -1 : 0;
    if (!dir || !canStep(dir)) return;                      // last screen + scroll down: the page scrolls normally
    e.preventDefault();
    if (swallow) return;
    swallow = true;
    step(dir);
  }, { passive: false });

  // Touch: swipe up for the next screen, swipe down to go back (from the top of the page)
  var startY = null, startScroll = 0, handled = false;
  window.addEventListener('touchstart', function (e) { startY = e.touches[0].clientY; startScroll = window.scrollY; handled = false; }, { passive: true });
  window.addEventListener('touchmove', function (e) {
    if (handled) { e.preventDefault(); return; }          // the rest of a swipe that already moved the stage
    if (startY === null || startScroll > 2 || !canLock()) return;
    var dy = e.touches[0].clientY - startY;
    var dir = dy < -40 ? 1 : dy > 40 ? -1 : 0;
    if (!dir || !canStep(dir)) return;
    e.preventDefault();
    handled = true;
    holdLock = true;
    step(dir);
  }, { passive: false });
  window.addEventListener('touchend', function () { startY = null; handled = false; if (holdLock) { holdLock = false; set(state); } }, { passive: true });
  window.addEventListener('touchcancel', function () { startY = null; handled = false; if (holdLock) { holdLock = false; set(state); } }, { passive: true });

  // Keyboard: Down, Page Down, Space and End go forward; Up, Page Up and Home go back.
  window.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || !canLock() || !atTop()) return;
    var t = e.target;
    if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
    if (e.key === ' ' && t && (t.tagName === 'A' || t.tagName === 'BUTTON' || t.tagName === 'SUMMARY')) return;
    var dir = ['ArrowDown', 'PageDown', ' ', 'End'].indexOf(e.key) > -1 ? 1 : ['ArrowUp', 'PageUp', 'Home'].indexOf(e.key) > -1 ? -1 : 0;
    if (!dir || !canStep(dir)) return;
    e.preventDefault();
    step(dir);
  });
})();
