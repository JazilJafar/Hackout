// Dashboard: plates, hours, projects, next reward and a getting-started checklist.
(function () {
  var cfg = window.HACKOUT_CONFIG;
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';

  HO.start('dashboard', function (me) {
    var main = document.getElementById('main');

    Promise.all([HO.api.hours(), HO.api.projects(), HO.api.orders(), HO.api.shop()])
      .then(function (r) {
        render(main, me, r[0], r[1], r[2], r[3]);
      })
      .catch(function (err) { HO.showError(main, err); });
  });

  function render(main, me, hours, projects, orders, shop) {
    var first = (me.user.name || 'there').split(' ')[0];
    var approved = projects.filter(function (p) { return p.status === 'approved'; }).length;
    var inReview = projects.filter(function (p) { return p.status === 'in_review'; }).length;
    var openOrders = orders.filter(function (o) { return o.status === 'pending'; }).length;

    main.innerHTML =
      '<div class="wrap">' +
      '<section class="hello">' +
      '<div><h1>Hey ' + HO.esc(first) + '!</h1>' +
      '<p>' + greeting(projects) + '</p>' +
      '<div class="hello__actions"><a class="btn" href="projects.html#new">Start a project</a>' +
      '<a class="btn btn--ghost" href="shop.html">Visit the shop</a></div></div>' +
      '<img class="drawing" src="../assets/workout/orpheus-pushups.png" alt="" style="object-fit:cover;object-position:left;aspect-ratio:320/200">' +
      '</section>' +

      '<section class="stats" aria-label="Your numbers">' +
      stat('Plates', HO.plateIcon + HO.num(me.balance), HO.num(me.earned) + ' earned, ' + HO.num(me.spent) + ' spent') +
      stat('Hours this week', HO.hours(hours.week), HO.hours(hours.total) + ' in total on Hackatime') +
      stat('Projects', HO.num(projects.length), approved + ' approved, ' + inReview + ' in review') +
      stat('Orders', HO.num(orders.length), openOrders ? openOrders + ' on the way' : 'Nothing on the way') +
      '</section>' +

      '<div class="dash-grid">' +
      '<div>' +
      '<div class="section-title"><h2>Your projects</h2><a href="projects.html">See all &raquo;</a></div>' +
      projectsBlock(projects) +
      '<div class="section-title"><h2>This week</h2><span class="muted">' + HO.hours(hours.today) + ' today</span></div>' +
      '<div class="panel">' + chart(hours.daily) + '</div>' +
      '</div>' +
      '<div>' +
      '<div class="section-title"><h2>Next reward</h2><a href="shop.html">Shop &raquo;</a></div>' +
      nextReward(me.balance, shop) +
      '<div class="section-title"><h2>Getting started</h2></div>' +
      '<div class="panel"><ul class="checklist" id="checklist"></ul></div>' +
      '<div class="section-title"><h2>How plates work</h2></div>' +
      '<div class="panel econ">' +
      '<div class="econ__row"><span class="econ__big">' + HO.plateIcon + HO.economy.platesPerHour + '</span><span>plates for every hour you spend building, once your project is approved</span></div>' +
      '<div class="econ__row"><span class="econ__big">' + HO.plateIcon + 'Shop</span><span>spend your plates on real fitness gear, mailed to you</span></div>' +
      '<p class="muted" style="margin:.75rem 0 0;font-size:.88rem">So far you have earned ' + HO.plates(me.earned) + ' and spent ' + HO.plates(me.spent) + '.</p>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</div>';

    renderChecklist(me, hours, projects);
  }

  function greeting(projects) {
    var changes = projects.filter(function (p) { return p.status === 'changes_requested'; })[0];
    if (changes) return 'A reviewer left a note on <strong>' + HO.esc(changes.name) + '</strong>. Take a look, fix it up and send it back in.';
    if (!projects.length) return "Welcome to HACKOUT! Start your first project, build something about health, fitness or sports, and earn plates to spend in the shop.";
    return 'Keep going! Every approved project earns you plates you can spend on real fitness gear.';
  }

  function stat(label, value, hint) {
    return '<div class="stat"><div class="stat__label">' + label + '</div><div class="stat__value">' + value + '</div><div class="stat__hint">' + HO.esc(hint) + '</div></div>';
  }

  function projectsBlock(projects) {
    if (!projects.length) {
      return '<div class="empty"><p>No projects yet. Your first one can be tiny!</p><a class="btn" href="projects.html#new">Start a project</a></div>';
    }
    return '<div class="panel"><ul class="mini-list">' +
      projects.slice(0, 4).map(function (p) {
        return '<li><div><strong>' + HO.esc(p.name) + '</strong><span class="muted">' + HO.hours(p.hours) + ' logged · updated ' + HO.ago(p.updatedAt) + '</span></div>' + HO.chip(p.status) + '</li>';
      }).join('') +
      '</ul></div>';
  }

  function chart(days) {
    var max = Math.max.apply(null, days.map(function (d) { return d.hours; }).concat([1]));
    return '<div class="chart" role="img" aria-label="Coding hours for each of the last 7 days">' +
      days.map(function (d, i) {
        var pct = Math.round((d.hours / max) * 100);
        var day = new Date(d.date).toLocaleDateString(undefined, { weekday: 'short' });
        return '<div class="chart__bar' + (i === days.length - 1 ? ' is-today' : '') + '" title="' + HO.hours(d.hours) + '">' +
          '<span style="height:' + pct + '%"></span>' + HO.esc(day) + '</div>';
      }).join('') +
      '</div>';
  }

  function nextReward(balance, shop) {
    var target = shop
      .filter(function (i) { return i.stock > 0 && i.price > balance; })
      .sort(function (a, b) { return a.price - b.price; })[0];
    if (!target) {
      return '<div class="panel"><p style="margin:0">You can afford everything in the shop right now. Go treat yourself!</p></div>';
    }
    var pct = Math.min(100, Math.round((balance / target.price) * 100));
    return '<div class="panel next-reward">' +
      '<img class="drawing" src="' + HO.esc(target.image) + '" alt="">' +
      '<div><h3>' + HO.esc(target.name) + '</h3>' +
      '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="' + target.price + '" aria-valuenow="' + balance + '"><span style="width:' + pct + '%"></span></div>' +
      '<span class="muted">' + HO.plates(target.price - balance) + ' to go</span></div>' +
      '</div>';
  }

  function renderChecklist(me, hours, projects) {
    var list = document.getElementById('checklist');
    var manual = me.checklist || {};
    var items = [
      { key: 'rsvp', text: 'RSVP for HACKOUT', link: cfg.rsvpUrl, done: !!manual.rsvp, manual: true },
      { key: 'slack', text: 'Say hi in #hackout', link: cfg.slackChannelUrl, done: !!manual.slack, manual: true },
      { key: 'hackatime', text: 'Connect Hackatime so your coding hours count', link: cfg.hackatimeUrl, done: !!me.user.hackatimeConnected },
      { key: 'project', text: 'Start your first project', link: 'projects.html#new', done: projects.length > 0 },
      { key: 'ship', text: 'Submit a project for review', link: 'projects.html', done: projects.some(function (p) { return p.status !== 'draft'; }) }
    ];

    list.innerHTML = items.map(function (item) {
      var external = /^https?:/.test(item.link);
      return '<li><button class="check' + (item.done ? ' is-done' : '') + '" type="button" data-key="' + item.key + '"' +
        (item.manual ? '' : ' disabled') + ' aria-pressed="' + item.done + '" aria-label="' + HO.esc(item.text) + (item.manual ? ': mark as done' : '') + '">' + CHECK + '</button>' +
        '<a class="' + (item.done ? 'is-done-text' : '') + '" href="' + HO.esc(item.link) + '"' + (external ? ' target="_blank" rel="noopener"' : '') + '>' + HO.esc(item.text) + '</a></li>';
    }).join('');

    list.addEventListener('click', function (e) {
      var btn = e.target.closest('.check:not([disabled])');
      if (!btn) return;
      var value = !btn.classList.contains('is-done');
      btn.classList.toggle('is-done', value);
      btn.setAttribute('aria-pressed', String(value));
      btn.nextElementSibling.classList.toggle('is-done-text', value);
      HO.api.setChecklist(btn.getAttribute('data-key'), value).catch(function (err) { HO.toast(err.message, true); });
    });
  }
})();
