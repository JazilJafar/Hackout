// Organizer dashboard: overview, review queue, all projects and orders.
// Only people listed in ADMIN_SLACK_IDS (server .env) can open it; the server checks every call.
(function () {
  var state = { tab: 'queue', filter: 'all', orderFilter: 'pending', reviewing: null, action: null };
  var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';
  var CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';

  // What each staff role can open. Admins get everything.
  var ROLES = {
    admin: { title: 'Admin', intro: 'Everything: reviews, orders, bans and the full overview.', tabs: ['queue', 'projects', 'orders', 'bans'] },
    reviewer: { title: 'Reviewing', intro: 'Review projects and award plates.', tabs: ['queue', 'projects'] },
    fulfiller: { title: 'Fulfillment', intro: 'Ship shop orders and keep an eye on stock.', tabs: ['orders'] }
  };
  var TAB_NAMES = { queue: 'Review queue', projects: 'All projects', orders: 'Orders', bans: 'Bans' };

  // Demo only: admin.html?as=reviewer (or fulfiller, admin) opens that role's view.
  var asRole = /[?&]as=(admin|reviewer|fulfiller)\b/.exec(location.search);
  if (HO.demo && asRole && HO.mock) HO.mock.setRole(asRole[1]);

  HO.start('admin', function (me) {
    var main = document.getElementById('main');
    var role = ROLES[me.user.role];
    if (!role) {
      main.innerHTML = '<div class="wrap"><div class="empty" style="margin-top:2rem"><p>This page is for HACKOUT staff only.</p><a class="btn" href="index.html">Back to my dashboard</a></div></div>';
      return;
    }
    state.role = me.user.role;
    state.tab = role.tabs[0];
    var switcher = HO.demo
      ? '<label class="role-switch"><span>Demo: view as</span><select id="roleSwitch">' +
        ['admin', 'reviewer', 'fulfiller'].map(function (r) {
          return '<option value="' + r + '"' + (r === state.role ? ' selected' : '') + '>' + ROLES[r].title + '</option>';
        }).join('') + '</select></label>'
      : '';
    main.innerHTML =
      '<div class="wrap">' +
      '<div class="page-head"><div><h1>' + role.title + '</h1><p>' + role.intro + ' <span class="role-badge">' + HO.esc(me.user.role) + '</span></p></div>' + switcher + '</div>' +
      '<section class="stats" id="overview" aria-label="Overview"><div class="skeleton" style="height:100px;grid-column:1/-1"></div></section>' +
      '<div id="alerts"></div>' +
      '<div class="toolbar" style="margin-top:2rem">' +
      (role.tabs.length > 1
        ? '<div class="segmented" role="group" aria-label="Section">' + role.tabs.map(function (t, i) {
            return '<button type="button" data-tab="' + t + '" aria-pressed="' + (i === 0) + '">' + TAB_NAMES[t] + '</button>';
          }).join('') + '</div>'
        : '<h2 style="margin:0">' + TAB_NAMES[role.tabs[0]] + '</h2>') +
      '<div id="tabTools" style="display:contents"></div></div>' +
      '<div id="panel"></div>' +
      '</div>';

    var seg = main.querySelector('.segmented');
    if (seg) {
      seg.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-tab]');
        if (!b) return;
        state.tab = b.getAttribute('data-tab');
        seg.querySelectorAll('[data-tab]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        drawTab();
      });
    }
    var rs = document.getElementById('roleSwitch');
    if (rs) rs.addEventListener('change', function () { HO.mock.setRole(rs.value); location.reload(); });
    document.getElementById('panel').addEventListener('click', onPanelClick);
    setupReview();
    loadOverview();
    drawTab();
  });

  // ---------- overview ----------

  function stat(label, value, hint) {
    return '<div class="stat"><div class="stat__label">' + label + '</div><div class="stat__value">' + value + '</div><div class="stat__hint">' + HO.esc(hint) + '</div></div>';
  }

  function loadOverview() {
    HO.api.adminOverview().then(function (o) {
      var tiles = {
        review: stat('Waiting for review', HO.num(o.projects.in_review), o.projects.changes_requested + ' waiting on changes'),
        approved: stat('Approved projects', HO.num(o.projects.approved), HO.hours(o.hoursApproved) + ' approved in total'),
        plates: stat('Plates', HO.plateIcon + HO.num(o.platesIssued), HO.num(o.platesSpent) + ' spent in the shop'),
        ship: stat('Orders to ship', HO.num(o.orders.pending), o.orders.shipped + ' shipped so far'),
        people: stat('Builders', HO.num(o.people), (o.banned || 0) + ' banned')
      };
      var pick = { admin: ['review', 'approved', 'plates', 'ship', 'people'], reviewer: ['review', 'approved'], fulfiller: ['ship', 'plates'] }[state.role];
      document.getElementById('overview').innerHTML = pick.map(function (k) { return tiles[k]; }).join('');
      document.getElementById('alerts').innerHTML = state.role !== 'reviewer' && o.lowStock.length
        ? '<div class="todo" style="margin-top:1rem"><strong>Low stock:</strong> ' + o.lowStock.map(function (i) { return HO.esc(i.name) + ' (' + i.stock + ' left)'; }).join(', ') + '. Restock in Airtable.</div>'
        : '';
    }).catch(function (err) { HO.showError(document.getElementById('overview'), err); });
  }

  // ---------- tabs ----------

  function drawTab() {
    var tools = document.getElementById('tabTools');
    var panel = document.getElementById('panel');
    panel.innerHTML = '<div class="skeleton" style="height:220px"></div>';
    tools.innerHTML = '';

    if (state.tab === 'queue') {
      HO.api.adminProjects('in_review').then(drawQueue).catch(function (err) { HO.showError(panel, err); });
    }
    if (state.tab === 'projects') {
      tools.innerHTML = '<label class="sr-only" for="pFilter">Status</label><select id="pFilter" style="max-width:220px">' +
        [['all', 'All submitted'], ['in_review', 'In review'], ['changes_requested', 'Needs changes'], ['approved', 'Approved'], ['rejected', 'Not approved']].map(function (o) {
          return '<option value="' + o[0] + '"' + (state.filter === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select>';
      document.getElementById('pFilter').addEventListener('change', function (e) { state.filter = e.target.value; drawTab(); });
      HO.api.adminProjects(state.filter).then(drawProjects).catch(function (err) { HO.showError(panel, err); });
    }
    if (state.tab === 'bans') {
      HO.api.adminBans().then(drawBans).catch(function (err) { HO.showError(panel, err); });
    }
    if (state.tab === 'orders') {
      tools.innerHTML = '<label class="sr-only" for="oFilter">Orders</label><select id="oFilter" style="max-width:220px">' +
        [['pending', 'To ship'], ['all', 'All orders']].map(function (o) {
          return '<option value="' + o[0] + '"' + (state.orderFilter === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select>';
      document.getElementById('oFilter').addEventListener('change', function (e) { state.orderFilter = e.target.value; drawTab(); });
      HO.api.adminOrders().then(drawOrders).catch(function (err) { HO.showError(panel, err); });
    }
  }

  function shot(p) {
    var src = p.image || '';
    if (/^data:image\//.test(src)) return '<img src="' + HO.esc(src) + '" alt="Screenshot of ' + HO.esc(p.name) + '">';
    if (/^https?:/.test(src)) return '<img src="' + HO.esc(HO.safeUrl(src)) + '" alt="Screenshot of ' + HO.esc(p.name) + '">';
    if (src) return '<img class="drawing" src="' + HO.esc(src) + '" alt="">';
    return '<span class="muted">No screenshot</span>';
  }

  function links(p) {
    var out = '';
    if (HO.safeUrl(p.repoUrl) && p.repoUrl) out += '<a class="btn btn--ghost btn--small" href="' + HO.esc(HO.safeUrl(p.repoUrl)) + '" target="_blank" rel="noopener">Code</a>';
    if (HO.safeUrl(p.demoUrl) && p.demoUrl) out += '<a class="btn btn--ghost btn--small" href="' + HO.esc(HO.safeUrl(p.demoUrl)) + '" target="_blank" rel="noopener">Try it</a>';
    return out;
  }

  function drawQueue(list) {
    var panel = document.getElementById('panel');
    if (!list.length) {
      panel.innerHTML = '<div class="empty"><p>Nothing waiting for review. Nice work!</p></div>';
      return;
    }
    panel.innerHTML = '<p class="muted" style="margin-top:0">Oldest first, so nobody waits too long.</p>' + list.map(function (p) {
      var checks = HO.rules.check(p);
      return '<article class="review">' +
        '<div class="review__shot">' + shot(p) + '</div>' +
        '<div class="review__body">' +
        '<div class="card__top"><h3>' + HO.esc(p.name) + '</h3>' + HO.chip(p.status) + '</div>' +
        '<div class="card__meta"><span>by @' + HO.esc(p.author) + (p.banned ? ' <span class="chip chip--banned">Banned</span>' : '') + '</span><span>submitted ' + HO.ago(p.submittedAt || p.updatedAt) + '</span>' +
        '<span>Hackatime: <strong>' + HO.hours(p.hours) + '</strong>' + (p.hackatimeProject ? ' on "' + HO.esc(p.hackatimeProject) + '"' : '') + '</span></div>' +
        '<p>' + HO.esc(p.description) + '</p>' +
        '<ul class="reqs reqs--compact">' + checks.map(function (c) {
          return '<li class="' + (c.ok ? 'is-ok' : 'is-missing') + '"><span class="reqs__icon">' + (c.ok ? TICK : CROSS) + '</span>' + HO.esc(c.label) + '</li>';
        }).join('') + '</ul>' +
        '<div class="card__actions">' + links(p) +
        '<button class="btn btn--small" type="button" data-review="approve" data-id="' + HO.esc(p.id) + '">Approve</button>' +
        '<button class="btn btn--ghost btn--small" type="button" data-review="changes" data-id="' + HO.esc(p.id) + '">Request changes</button>' +
        '<button class="btn btn--ghost btn--small" type="button" data-review="reject" data-id="' + HO.esc(p.id) + '">Reject</button>' +
        '</div></div></article>';
    }).join('');
    state.queue = list;
  }

  function drawProjects(list) {
    var panel = document.getElementById('panel');
    if (!list.length) {
      panel.innerHTML = '<div class="empty"><p>No projects here yet.</p></div>';
      return;
    }
    panel.innerHTML = '<div class="panel" style="overflow-x:auto"><table class="orders"><thead><tr><th>Project</th><th>Builder</th><th>Status</th><th>Hours</th><th>Plates</th><th>Reviewed</th></tr></thead><tbody>' +
      list.map(function (p) {
        var deflated = p.status === 'approved' && p.trackedHours && p.hours < p.trackedHours;
        var notes = [['Technical features', p.technicalFeatures], ['Technical justification', p.technicalJustification], ['Feedback to submitter', p.reviewNote], ['Ban reason', p.banReason]]
          .filter(function (n) { return n[1]; })
          .map(function (n) { return '<p style="margin:.4rem 0 0"><strong>' + n[0] + ':</strong> ' + HO.esc(n[1]) + '</p>'; }).join('');
        return '<tr><td><strong>' + HO.esc(p.name) + '</strong><br>' + links(p) +
          (notes ? '<details style="margin-top:.4rem"><summary>Review notes</summary>' + notes + '</details>' : '') + '</td>' +
          '<td>@' + HO.esc(p.author) + (p.banned ? '<br><span class="chip chip--banned">Banned</span>' : '') + '</td><td>' + HO.chip(p.status) + '</td>' +
          '<td>' + HO.hours(p.hours) + (deflated ? '<br><span class="deflated">of ' + HO.hours(p.trackedHours) + '</span>' : '') + '</td>' +
          '<td>' + (p.platesAwarded ? HO.num(p.platesAwarded) : '-') + '</td>' +
          '<td>' + (p.reviewedAt ? HO.ago(p.reviewedAt) + (p.reviewedBy ? '<br><span class="muted">' + HO.esc(p.reviewedBy) + (p.reviewerVisible ? '' : ' (hidden)') + '</span>' : '') : '-') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function drawOrders(list) {
    var panel = document.getElementById('panel');
    if (state.orderFilter === 'pending') list = list.filter(function (o) { return o.status === 'pending'; });
    if (!list.length) {
      panel.innerHTML = '<div class="empty"><p>' + (state.orderFilter === 'pending' ? 'No orders waiting to ship.' : 'No orders yet.') + '</p></div>';
      return;
    }
    panel.innerHTML = '<div class="panel" style="overflow-x:auto"><table class="orders"><thead><tr><th>Item</th><th>Builder</th><th>Price</th><th>Ordered</th><th>Status</th><th></th></tr></thead><tbody>' +
      list.map(function (o) {
        var actions = o.status === 'pending'
          ? '<button class="btn btn--small" type="button" data-order="shipped" data-id="' + HO.esc(o.id) + '">Mark shipped</button> ' +
            '<button class="btn btn--ghost btn--small" type="button" data-order="cancelled" data-id="' + HO.esc(o.id) + '">Cancel</button>'
          : '<button class="btn btn--ghost btn--small" type="button" data-order="pending" data-id="' + HO.esc(o.id) + '">Move back to processing</button>';
        return '<tr><td>' + HO.esc(o.itemName) + '</td><td>@' + HO.esc(o.author) + '</td><td><span class="price">' + HO.plateIcon + HO.num(o.price) + '</span></td>' +
          '<td>' + HO.ago(o.createdAt) + '</td><td>' + HO.chip(o.status) + '</td><td style="white-space:nowrap">' + actions + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function drawBans(list) {
    var panel = document.getElementById('panel');
    if (!list.length) {
      panel.innerHTML = '<div class="empty"><p>Nobody is banned.</p></div>';
      return;
    }
    panel.innerHTML = '<div class="panel" style="overflow-x:auto"><table class="orders"><thead><tr><th>Builder</th><th>Reason</th><th>Banned by</th><th>When</th><th></th></tr></thead><tbody>' +
      list.map(function (b) {
        return '<tr><td><strong>' + HO.esc(b.name || b.slackId) + '</strong></td><td>' + HO.esc(b.reason) + '</td><td>' + HO.esc(b.by) + '</td>' +
          '<td>' + (b.at ? HO.ago(b.at) : '-') + '</td>' +
          '<td><button class="btn btn--ghost btn--small" type="button" data-unban="' + HO.esc(b.id) + '" data-name="' + HO.esc(b.name || b.slackId) + '">Lift ban</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function onPanelClick(e) {
    var unban = e.target.closest('[data-unban]');
    if (unban) {
      if (!window.confirm('Lift the ban on ' + unban.getAttribute('data-name') + '? They can submit and order again. Rejected projects stay rejected.')) return;
      unban.disabled = true;
      HO.api.unban(unban.getAttribute('data-unban'))
        .then(function () { HO.toast('Ban lifted.'); drawTab(); loadOverview(); })
        .catch(function (err) { unban.disabled = false; HO.toast(err.message, true); });
      return;
    }
    var review = e.target.closest('[data-review]');
    if (review) {
      var p = (state.queue || []).find(function (x) { return x.id === review.getAttribute('data-id'); });
      if (p) openReview(p, review.getAttribute('data-review'));
      return;
    }
    var order = e.target.closest('[data-order]');
    if (order) {
      var status = order.getAttribute('data-order');
      if (status === 'cancelled' && !window.confirm('Cancel this order? The plates go back to the builder.')) return;
      order.disabled = true;
      HO.api.updateOrder(order.getAttribute('data-id'), status)
        .then(function () {
          HO.toast(status === 'shipped' ? 'Marked as shipped.' : status === 'cancelled' ? 'Order cancelled. Plates refunded.' : 'Moved back to processing.');
          drawTab();
          loadOverview();
        })
        .catch(function (err) { order.disabled = false; HO.toast(err.message, true); });
    }
  }

  // ---------- review modal ----------

  function q(id) { return document.getElementById(id); }

  function showDeflation() {
    var form = q('reviewForm');
    var tracked = Number(state.reviewing && state.reviewing.hours) || 0;
    var h = Number(form.elements.hours.value);
    var out = q('rDeflated');
    out.className = '';
    out.textContent = '';
    if (tracked > 0 && h > 0 && h < tracked) {
      var pct = Math.round((1 - h / tracked) * 100);
      out.className = 'deflated';
      out.textContent = 'Deflated by ' + pct + '% (' + HO.hours(h) + ' of ' + HO.hours(tracked) + ')';
    } else if (tracked > 0 && h > tracked) {
      out.textContent = 'More than Hackatime tracked. Explain why in the justification.';
    }
    var btns = document.querySelectorAll('[data-deflate]');
    for (var i = 0; i < btns.length; i++) {
      var want = Math.round(tracked * (1 - Number(btns[i].getAttribute('data-deflate')) / 100) * 4) / 4;
      btns[i].classList.toggle('is-active', tracked > 0 && want === h);
    }
  }

  function setupReview() {
    var form = q('reviewForm');
    form.elements.hours.addEventListener('input', function () {
      var h = Number(form.elements.hours.value);
      form.elements.plates.value = h > 0 ? HO.platesFor(h) : '';
      showDeflation();
    });
    form.addEventListener('click', function (e) {
      var b = e.target.closest('[data-deflate]');
      if (!b) return;
      var tracked = Number(state.reviewing.hours) || 0;
      var h = Math.max(0.25, Math.round(tracked * (1 - Number(b.getAttribute('data-deflate')) / 100) * 4) / 4);
      form.elements.hours.value = h;
      form.elements.plates.value = HO.platesFor(h);
      showDeflation();
    });
    form.elements.ban.addEventListener('change', function () {
      q('banReasonField').hidden = !form.elements.ban.checked;
      q('reviewConfirm').textContent = form.elements.ban.checked ? 'Reject and ban' : 'Reject';
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var p = state.reviewing;
      var a = state.action;
      var el = form.elements;
      var data = {
        action: a,
        features: el.features.value.trim(),
        justification: el.justification.value.trim(),
        feedback: el.feedback.value.trim(),
        showReviewer: el.showReviewer.checked,
        ban: a === 'reject' && el.ban.checked,
        banReason: a === 'reject' && el.ban.checked ? el.banReason.value.trim() : ''
      };
      function need(field, msg) { HO.toast(msg, true); el[field].focus(); return true; }
      if (a === 'approve') {
        data.hours = Number(el.hours.value);
        data.plates = el.plates.value === '' ? '' : Number(el.plates.value);
        if (!(data.hours > 0)) return need('hours', 'Enter the approved hours.');
        if (!data.features) return need('features', 'Write the technical features you checked.');
        if (!data.justification) return need('justification', 'Write a technical justification.');
        if (data.hours < Number(p.hours) && data.justification.length < 20) return need('justification', 'You deflated the hours. Explain why in the justification.');
      } else if (a === 'changes') {
        if (!data.feedback) return need('feedback', 'Tell the builder what to fix.');
      } else {
        if (!data.justification) return need('justification', 'Write a technical justification.');
        if (!data.feedback) return need('feedback', 'Tell the builder why it was not approved.');
        if (data.ban && !data.banReason) return need('banReason', 'Write the ban reason.');
        if (data.ban && !window.confirm('Permanently ban @' + p.author + '? This also rejects their other waiting projects.')) return;
      }
      var btn = q('reviewConfirm');
      btn.disabled = true;
      HO.api.reviewProject(p.id, data)
        .then(function (updated) {
          HO.closeModal(q('reviewModal'));
          HO.toast(updated.status === 'approved'
            ? 'Approved! @' + p.author + ' earned ' + HO.plates(updated.platesAwarded) + '.'
            : data.ban ? '@' + p.author + ' is banned.'
            : updated.status === 'rejected' ? 'Marked as not approved.' : 'Sent back with your feedback.');
          drawTab();
          loadOverview();
          HO.refreshMe();
        })
        .catch(function (err) { HO.toast(err.message, true); })
        .then(function () { btn.disabled = false; });
    });
  }

  function openReview(p, action) {
    state.reviewing = p;
    state.action = action;
    var form = q('reviewForm');
    form.reset();
    var approve = action === 'approve';
    var reject = action === 'reject';
    var titles = { approve: 'Approve project', changes: 'Request changes', reject: 'Reject project' };
    q('reviewTitle').textContent = titles[action];
    q('reviewIntro').innerHTML = '<strong>' + HO.esc(p.name) + '</strong> by @' + HO.esc(p.author) +
      (p.banned ? ' <span class="chip chip--banned">Banned</span>' : '');
    q('approveFields').hidden = !approve;
    // Only admins can ban. Reviewers reject and tell an admin.
    q('banFields').hidden = !reject || p.banned || state.role !== 'admin';
    q('banReasonField').hidden = true;
    q('featuresField').hidden = action === 'changes';
    q('featuresReq').hidden = !approve;
    q('justReq').hidden = action === 'changes';
    q('rFeedback').placeholder = approve ? 'Optional. Something they did well, or a tip for next time.'
      : action === 'changes' ? 'Be specific about what to fix. They can resubmit after.'
      : "Explain why it can't be approved. This is final.";
    q('rFeedbackHint').textContent = approve ? 'Optional. The builder sees this on their project.' : 'Required. The builder sees this on their project.';
    q('reviewConfirm').textContent = approve ? 'Approve' : action === 'changes' ? 'Send back' : 'Reject';
    q('reviewConfirm').className = reject ? 'btn btn--danger' : 'btn';
    q('rTracked').textContent = HO.hours(p.hours || 0);
    if (approve) {
      form.elements.hours.value = p.hours || '';
      form.elements.plates.value = p.hours ? HO.platesFor(p.hours) : '';
      showDeflation();
    }
    HO.openModal(q('reviewModal'));
  }
})();
