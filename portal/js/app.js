// Shared shell for every portal page: header, theme, sign-in, toasts, modals, helpers.
(function () {
  var HO = (window.HO = window.HO || {});
  var cfg = window.HACKOUT_CONFIG || {};
  var root = document.documentElement;

  // ---------- small helpers ----------

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  HO.esc = function (value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  };

  HO.safeUrl = function (url) {
    try {
      var u = new URL(url, location.href);
      return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : '';
    } catch (e) {
      return '';
    }
  };

  HO.num = function (n) {
    return Number(n || 0).toLocaleString();
  };

  HO.hours = function (h) {
    h = Number(h || 0);
    if (h < 1) return Math.round(h * 60) + 'm';
    var whole = Math.floor(h);
    var mins = Math.round((h - whole) * 60);
    return mins ? whole + 'h ' + mins + 'm' : whole + 'h';
  };

  HO.ago = function (iso) {
    var s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    if (s < 86400 * 30) return Math.floor(s / 86400) + 'd ago';
    return new Date(iso).toLocaleDateString();
  };

  HO.plateIcon =
    '<svg class="plate" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="var(--accent)"/>' +
    '<circle cx="12" cy="12" r="6.5" fill="none" stroke="#fff" stroke-width="1.5" opacity=".7"/>' +
    '<circle cx="12" cy="12" r="2.4" fill="var(--paper)"/></svg>';

  HO.plates = function (n) {
    var word = Math.abs(n) === 1 ? cfg.currency.one : cfg.currency.many;
    return HO.num(n) + ' ' + word;
  };

  var ECON = cfg.economy || { platesPerHour: 10 };
  HO.economy = ECON;

  // Plates a project would earn for its hours.
  HO.platesFor = function (hours) {
    return Math.round((hours || 0) * ECON.platesPerHour);
  };

  HO.economyLine = 'Every approved hour earns ' + ECON.platesPerHour + ' plates to spend in the shop.';

  var STATUS = {
    draft: 'Draft',
    in_review: 'In review',
    changes_requested: 'Needs changes',
    approved: 'Approved',
    rejected: 'Not approved',
    pending: 'Processing',
    shipped: 'Shipped',
    cancelled: 'Cancelled'
  };

  HO.chip = function (status) {
    var key = STATUS[status] ? status : 'draft';
    return '<span class="chip chip--' + key + '">' + STATUS[key] + '</span>';
  };

  // ---------- toast ----------

  var toastEl;
  var toastTimer;
  HO.toast = function (message, isError) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.classList.toggle('is-error', !!isError);
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-visible'); }, 4500);
  };

  // ---------- modal ----------

  var lastFocus;
  HO.openModal = function (modal) {
    lastFocus = document.activeElement;
    modal.hidden = false;
    var first = modal.querySelector('input, textarea, select, button:not([data-close])') || modal.querySelector('button');
    if (first) first.focus();
  };

  HO.closeModal = function (modal) {
    modal.hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };

  document.addEventListener('click', function (e) {
    var closer = e.target.closest('[data-close]');
    if (closer) HO.closeModal(closer.closest('.modal'));
    else if (e.target.classList && e.target.classList.contains('modal')) HO.closeModal(e.target);
  });

  document.addEventListener('keydown', function (e) {
    var open = document.querySelector('.modal:not([hidden])');
    if (!open) return;
    if (e.key === 'Escape') HO.closeModal(open);
    if (e.key === 'Tab') {
      var items = open.querySelectorAll('a[href], button:not([disabled]), input, textarea, select');
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
    }
  });

  // ---------- header ----------

  var PAGES = [
    { id: 'dashboard', label: 'Dashboard', href: 'index.html' },
    { id: 'projects', label: 'Projects', href: 'projects.html' },
    { id: 'shop', label: 'Shop', href: 'shop.html' }
  ];

  function renderHeader(active) {
    HO.activePage = active;
    var header = document.getElementById('app-header');
    header.className = 'app-header';
    header.innerHTML =
      '<div class="wrap">' +
      '<a class="brand" href="' + HO.esc(cfg.landingUrl) + '"><span class="brand__dot"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2v12M12 2v12M4 8h8"/></svg></span>HACKOUT</a>' +
      '<nav class="tabs" aria-label="Portal">' +
      PAGES.map(function (p) {
        return '<a href="' + p.href + '"' + (p.id === active ? ' aria-current="page"' : '') + '>' + p.label + '</a>';
      }).join('') +
      '</nav>' +
      '<div class="header__right">' +
      '<span class="balance" id="balance" title="Your plates">' + HO.plateIcon + '<span>…</span></span>' +
      '<button class="icon-btn" type="button" id="themeToggle" aria-label="Dark mode" aria-pressed="true">' +
      '<svg class="icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>' +
      '<svg class="icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.2M12 19.8V22M2 12h2.2M19.8 12H22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>' +
      '</button>' +
      '<div class="menu"><button class="avatar" type="button" id="userBtn" aria-haspopup="true" aria-expanded="false" aria-label="Account">?</button>' +
      '<div class="menu__panel" id="userMenu" hidden></div></div>' +
      '</div></div>';

    if (HO.demo) {
      var banner = document.createElement('div');
      banner.className = 'demo-banner';
      banner.innerHTML =
        '<div class="wrap"><span><strong>Demo mode.</strong> You\'re seeing sample data saved only in this browser. ' +
        'Real accounts, hours and orders turn on once the API keys are added.</span>' +
        '<button type="button" id="demoReset">Reset demo data</button></div>';
      header.insertAdjacentElement('afterend', banner);
      banner.querySelector('#demoReset').addEventListener('click', function () {
        HO.mock.reset();
        location.reload();
      });
    }

    setupTheme();
    setupMenu();
  }

  function setupTheme() {
    var btn = document.getElementById('themeToggle');
    function sync() {
      btn.setAttribute('aria-pressed', String(root.getAttribute('data-theme') === 'dark'));
    }
    sync();
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('hackout-theme', next); } catch (e) {}
      sync();
    });
  }

  function setupMenu() {
    var btn = document.getElementById('userBtn');
    var panel = document.getElementById('userMenu');
    btn.addEventListener('click', function () {
      var open = panel.hidden;
      panel.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.menu')) {
        panel.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function fillUser(me) {
    var btn = document.getElementById('userBtn');
    var panel = document.getElementById('userMenu');
    var user = me.user;
    btn.innerHTML = user.avatar
      ? '<img src="' + HO.esc(HO.safeUrl(user.avatar)) + '" alt="">'
      : HO.esc((user.name || '?').trim().charAt(0).toUpperCase());
    panel.innerHTML =
      '<p>Signed in as <strong>' + HO.esc(user.name) + '</strong></p>' +
      '<a href="' + HO.esc(cfg.slackChannelUrl) + '" target="_blank" rel="noopener">Open #hackout on Slack</a>' +
      '<a href="' + HO.esc(cfg.hackatimeUrl) + '" target="_blank" rel="noopener">Hackatime</a>' +
      '<a href="' + HO.esc(cfg.landingUrl) + '">HACKOUT home page</a>' +
      '<button type="button" id="resetAllBtn">Reset everything on this device</button>' +
      (HO.demo ? '' : '<button type="button" id="logoutBtn">Sign out</button>');
    document.getElementById('resetAllBtn').addEventListener('click', HO.resetEverything);
    var logout = document.getElementById('logoutBtn');
    if (logout) {
      logout.addEventListener('click', function () {
        HO.api.logout().then(function () { location.reload(); });
      });
    }
    HO.setBalance(me.balance);
    var header = document.getElementById('app-header');
    if (user.banned && header && !document.querySelector('.ban-banner')) {
      header.insertAdjacentHTML('afterend', '<div class="ban-banner" role="alert"><div class="wrap">Your account has been banned from HACKOUT, so you can no longer submit projects or order from the shop. If you think this is a mistake, message the organizers in #hackout.</div></div>');
    }
    // Staff get an extra tab for their role.
    var tabs = document.querySelector('.tabs');
    var staffTab = { admin: 'Admin', reviewer: 'Reviewing', fulfiller: 'Fulfillment' }[me.user.role];
    if (staffTab && tabs && !tabs.querySelector('a[href="admin.html"]')) {
      tabs.insertAdjacentHTML('beforeend', '<a href="admin.html"' + (HO.activePage === 'admin' ? ' aria-current="page"' : '') + '>' + staffTab + '</a>');
    }
  }

  // Wipes everything HACKOUT saved in this browser: demo projects and orders, theme choice,
  // checklist ticks. With a real account it also signs you out (your account data stays safe).
  HO.resetEverything = function () {
    var message = HO.demo
      ? 'Reset everything? This deletes the demo projects, orders and settings saved in this browser and starts fresh.'
      : "Reset this device? You'll be signed out and your settings here will be cleared. Your projects and orders stay safe on your account.";
    if (!window.confirm(message)) return;
    function clear(store) {
      try {
        Object.keys(store).forEach(function (k) { if (k.indexOf('hackout') === 0) store.removeItem(k); });
      } catch (e) {}
    }
    clear(window.localStorage);
    clear(window.sessionStorage);
    var done = function () { location.href = 'index.html'; };
    if (HO.demo) done();
    else HO.api.logout().then(done, done);
  };

  HO.setBalance = function (n) {
    var el = document.querySelector('#balance span');
    if (el) el.textContent = HO.num(n);
    var label = document.getElementById('balance');
    if (label) label.title = 'You have ' + HO.plates(n);
  };

  function showSignIn(main) {
    main.innerHTML =
      '<div class="wrap"><div class="empty" style="margin-top:2rem">' +
      '<img class="drawing" src="../assets/orpheus/MohammedMMC_Strong_Dino.png" alt="">' +
      '<h1 style="font-size:2rem;margin-bottom:.75rem">Sign in to HACKOUT</h1>' +
      '<p>Use your Hack Club account to see your projects, hours and plates. Both options open the same account.</p>' +
      '<div class="signin" id="signinButtons">' +
      '<a class="btn" href="' + HO.esc(HO.api.loginUrl('hackclub')) + '" data-provider="hackclubAuth">Sign in with Hack Club</a>' +
      '<a class="btn btn--ghost" href="' + HO.esc(HO.api.loginUrl('slack')) + '" data-provider="slack">Sign in with Slack</a>' +
      '</div></div></div>';
    // Hide a button if that sign-in isn't set up on the server yet.
    if (HO.api.health) {
      HO.api.health().then(function (h) {
        var on = (h && h.configured) || {};
        var links = main.querySelectorAll('[data-provider]');
        var any = false;
        for (var i = 0; i < links.length; i++) any = any || !!on[links[i].getAttribute('data-provider')];
        if (!any) return;
        for (var j = 0; j < links.length; j++) {
          if (!on[links[j].getAttribute('data-provider')]) links[j].remove();
        }
        var first = main.querySelector('[data-provider]');
        if (first) first.className = 'btn';
      }).catch(function () {});
    }
  }

  HO.showError = function (container, err) {
    container.innerHTML = '<div class="error-box">' + HO.esc(err && err.message ? err.message : 'Something went wrong.') + '</div>';
  };

  // Every page calls HO.start('page-id', function (me) { ... }).
  HO.start = function (active, run) {
    renderHeader(active);
    var main = document.getElementById('main');
    HO.api.me()
      .then(function (me) {
        HO.me = me;
        fillUser(me);
        run(me);
      })
      .catch(function (err) {
        if (err && err.status === 401) showSignIn(main);
        else HO.showError(main, err);
      });
  };

  // Keep the balance in the header fresh after an order or approval.
  HO.refreshMe = function () {
    return HO.api.me().then(function (me) {
      HO.me = me;
      HO.setBalance(me.balance);
      return me;
    });
  };
})();
