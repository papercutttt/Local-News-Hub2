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
