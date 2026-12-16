// Organizer dashboard: overview, review queue, all projects and orders.
// Only people listed in ADMIN_SLACK_IDS (server .env) can open it; the server checks every call.
(function () {
  var state = { tab: 'queue', filter: 'all', orderFilter: 'pending', reviewing: null, action: null };
  var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';
  var CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';

  HO.start('admin', function (me) {
    var main = document.getElementById('main');
    if (!me.user.isAdmin) {
      main.innerHTML = '<div class="wrap"><div class="empty" style="margin-top:2rem"><p>This page is for HACKOUT organizers only.</p><a class="btn" href="index.html">Back to my dashboard</a></div></div>';
      return;
    }
    main.innerHTML =
      '<div class="wrap">' +
      '<div class="page-head"><div><h1>Organizers</h1><p>Review projects, award plates and ship orders.</p></div></div>' +
      '<section class="stats" id="overview" aria-label="Overview"><div class="skeleton" style="height:100px;grid-column:1/-1"></div></section>' +
      '<div id="alerts"></div>' +
      '<div class="toolbar" style="margin-top:2rem">' +
      '<div class="segmented" role="group" aria-label="Section">' +
      '<button type="button" data-tab="queue" aria-pressed="true">Review queue</button>' +
      '<button type="button" data-tab="projects" aria-pressed="false">All projects</button>' +
      '<button type="button" data-tab="orders" aria-pressed="false">Orders</button>' +
      '</div><div id="tabTools" style="display:contents"></div></div>' +
      '<div id="panel"></div>' +
      '</div>';

    main.querySelector('.segmented').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tab]');
      if (!b) return;
      state.tab = b.getAttribute('data-tab');
      main.querySelectorAll('.segmented [data-tab]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      drawTab();
    });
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
      document.getElementById('overview').innerHTML =
        stat('Waiting for review', HO.num(o.projects.in_review), o.projects.changes_requested + ' waiting on changes') +
        stat('Approved projects', HO.num(o.projects.approved), HO.hours(o.hoursApproved) + ' approved in total') +
        stat('Plates', HO.plateIcon + HO.num(o.platesIssued), HO.num(o.platesSpent) + ' spent in the shop') +
        stat('Orders to ship', HO.num(o.orders.pending), o.orders.shipped + ' shipped, ' + o.people + ' builders');
      document.getElementById('alerts').innerHTML = o.lowStock.length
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
        '<div class="card__meta"><span>by @' + HO.esc(p.author) + '</span><span>submitted ' + HO.ago(p.submittedAt || p.updatedAt) + '</span>' +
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
        return '<tr><td><strong>' + HO.esc(p.name) + '</strong><br>' + links(p) + '</td><td>@' + HO.esc(p.author) + '</td><td>' + HO.chip(p.status) + '</td>' +
          '<td>' + HO.hours(p.hours) + '</td><td>' + (p.platesAwarded ? HO.num(p.platesAwarded) : '-') + '</td>' +
          '<td>' + (p.reviewedAt ? HO.ago(p.reviewedAt) + (p.reviewedBy ? '<br><span class="muted">' + HO.esc(p.reviewedBy) + '</span>' : '') : '-') + '</td></tr>';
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

  function onPanelClick(e) {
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

  function setupReview() {
    var form = document.getElementById('reviewForm');
    form.elements.hours.addEventListener('input', function () {
      var h = Number(form.elements.hours.value);
      form.elements.plates.value = h > 0 ? HO.platesFor(h) : '';
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var p = state.reviewing;
      var data = { action: state.action, note: form.elements.note.value.trim() };
      if (state.action === 'approve') {
        data.hours = Number(form.elements.hours.value);
        data.plates = form.elements.plates.value === '' ? '' : Number(form.elements.plates.value);
        if (!(data.hours > 0)) { HO.toast('Enter the approved hours.', true); form.elements.hours.focus(); return; }
      } else if (!data.note) {
        HO.toast('Write a short note so they know why.', true);
        form.elements.note.focus();
        return;
      }
      var btn = document.getElementById('reviewConfirm');
      btn.disabled = true;
      HO.api.reviewProject(p.id, data)
        .then(function (updated) {
          HO.closeModal(document.getElementById('reviewModal'));
          HO.toast(updated.status === 'approved'
            ? 'Approved! @' + p.author + ' earned ' + HO.plates(updated.platesAwarded) + '.'
            : updated.status === 'rejected' ? 'Marked as not approved.' : 'Sent back with your note.');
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
    var form = document.getElementById('reviewForm');
    form.reset();
    var approve = action === 'approve';
    var titles = { approve: 'Approve project', changes: 'Request changes', reject: 'Reject project' };
    document.getElementById('reviewTitle').textContent = titles[action];
    document.getElementById('reviewIntro').innerHTML = '<strong>' + HO.esc(p.name) + '</strong> by @' + HO.esc(p.author);
    document.getElementById('approveFields').hidden = !approve;
    document.getElementById('rNoteLabel').textContent = approve ? 'Note to the builder (optional)' : 'What should they know?';
    document.getElementById('rNoteHint').textContent = approve
      ? "They'll see this on their project."
      : action === 'changes' ? 'Be specific about what to fix. They can resubmit after.' : "Explain why it can't be approved. This is final.";
    document.getElementById('reviewConfirm').textContent = approve ? 'Approve' : action === 'changes' ? 'Send back' : 'Reject';
    if (approve) {
      form.elements.hours.value = p.hours || '';
      form.elements.plates.value = p.hours ? HO.platesFor(p.hours) : '';
      document.getElementById('rHoursHint').textContent = 'Hackatime shows ' + HO.hours(p.hours) + '. Lower it if some time doesn\'t count.';
    }
    HO.openModal(document.getElementById('reviewModal'));
  }
})();
