// Shop: spend plates on fitness gear. The server re-checks the balance on every order.
(function () {
  var state = { items: [], orders: [], balance: 0, category: 'All', sort: 'price-asc', buying: null };

  HO.start('shop', function (me) {
    state.balance = me.balance;
    var main = document.getElementById('main');

    Promise.all([HO.api.shop(), HO.api.orders()])
      .then(function (r) {
        state.items = r[0];
        state.orders = r[1];
        layout(main);
        drawItems();
        drawOrders();
      })
      .catch(function (err) { HO.showError(main, err); });

    document.getElementById('buyConfirm').addEventListener('click', confirmBuy);
  });

  function layout(main) {
    var categories = ['All'].concat(state.items.reduce(function (list, i) {
      if (list.indexOf(i.category) === -1) list.push(i.category);
      return list;
    }, []));

    main.innerHTML =
      '<div class="wrap">' +
      '<section class="shop-head"><div><h1 style="font-size:clamp(2.2rem,1.6rem + 2.4vw,3.2rem)">Shop</h1>' +
      '<p class="muted" style="margin:.5rem 0 0">Spend your plates on real fitness gear. We ship it to the address on your Hack Club account.</p>' +
      '<p class="muted" style="margin:.35rem 0 0">' + HO.esc(HO.economyLine) + '</p></div>' +
      '<div><div class="muted" style="font-weight:700;font-size:.85rem">Your plates</div><div class="big" id="shopBalance">' + HO.plateIcon + HO.num(state.balance) + '</div></div>' +
      '</section>' +
      '<div class="toolbar">' +
      '<div class="segmented" role="group" aria-label="Category">' +
      categories.map(function (c) {
        return '<button type="button" data-cat="' + HO.esc(c) + '" aria-pressed="' + (c === state.category) + '">' + HO.esc(c) + '</button>';
      }).join('') +
      '</div>' +
      '<label class="sr-only" for="sort">Sort items</label>' +
      '<select id="sort" style="max-width:220px"><option value="price-asc">Cheapest first</option><option value="price-desc">Most expensive first</option><option value="afford">Things I can afford</option></select>' +
      '</div>' +
      '<div id="items"></div>' +
      '<div class="section-title"><h2>Your orders</h2></div>' +
      '<div id="orders"></div>' +
      '</div>';

    main.querySelector('.segmented').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-cat]');
      if (!btn) return;
      state.category = btn.getAttribute('data-cat');
      main.querySelectorAll('.segmented button').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      drawItems();
    });
    document.getElementById('sort').addEventListener('change', function (e) {
      state.sort = e.target.value;
      drawItems();
    });
    document.getElementById('items').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-buy]');
      if (btn) openBuy(btn.getAttribute('data-buy'));
    });
  }

  function drawItems() {
    var items = state.items.filter(function (i) {
      if (state.category !== 'All' && i.category !== state.category) return false;
      if (state.sort === 'afford' && i.price > state.balance) return false;
      return true;
    });
    items.sort(function (a, b) { return state.sort === 'price-desc' ? b.price - a.price : a.price - b.price; });

    var box = document.getElementById('items');
    if (!items.length) {
      box.innerHTML = '<div class="empty"><p>' + (state.sort === 'afford' ? 'Nothing you can afford here yet. Ship a project to earn more plates!' : 'No items in this category yet.') + '</p>' +
        (state.sort === 'afford' ? '<a class="btn" href="projects.html">Go to my projects</a>' : '') + '</div>';
      return;
    }

    box.innerHTML = '<div class="grid">' + items.map(function (i) {
      var short = i.price - state.balance;
      var out = i.stock <= 0;
      var real = /^https?:/.test(i.image || '');
      var img = real ? '<img src="' + HO.esc(HO.safeUrl(i.image)) + '" alt="" loading="lazy">' : '<img class="drawing" src="' + HO.esc(i.image) + '" alt="" loading="lazy">';
      var button = out
        ? '<button class="btn btn--small" type="button" disabled>Out of stock</button>'
        : short > 0
          ? '<button class="btn btn--ghost btn--small" type="button" disabled>' + HO.plates(short) + ' to go</button>'
          : '<button class="btn btn--small" type="button" data-buy="' + HO.esc(i.id) + '">Get it</button>';
      return '<article class="card">' +
        '<div class="card__media">' + img + '</div>' +
        '<div class="card__body">' +
        '<div class="card__top"><h3>' + HO.esc(i.name) + '</h3><span class="tag">' + HO.esc(i.category) + '</span></div>' +
        '<p>' + HO.esc(i.description) + '</p>' +
        '<div class="card__meta"><span class="price">' + HO.plateIcon + HO.num(i.price) + '</span>' +
        (out ? '' : i.stock <= 5 ? '<span class="stock-low">Only ' + i.stock + ' left</span>' : '') + '</div>' +
        '<div class="card__actions">' + button + '</div>' +
        '</div></article>';
    }).join('') + '</div>';
  }

  function drawOrders() {
    var box = document.getElementById('orders');
    if (!state.orders.length) {
      box.innerHTML = '<div class="empty"><p>You haven\'t ordered anything yet.</p></div>';
      return;
    }
    box.innerHTML = '<div class="panel"><table class="orders"><thead><tr><th>Item</th><th>Price</th><th>Ordered</th><th>Status</th></tr></thead><tbody>' +
      state.orders.map(function (o) {
        return '<tr><td>' + HO.esc(o.itemName) + '</td><td><span class="price">' + HO.plateIcon + HO.num(o.price) + '</span></td><td>' + HO.ago(o.createdAt) + '</td><td>' + HO.chip(o.status) + '</td></tr>';
      }).join('') +
      '</tbody></table></div>';
  }

  function openBuy(id) {
    var item = state.items.find(function (i) { return i.id === id; });
    if (!item) return;
    state.buying = item;
    document.getElementById('buyBody').innerHTML =
      '<p style="margin-top:0"><strong>' + HO.esc(item.name) + '</strong><br><span class="muted">' + HO.esc(item.description) + '</span></p>' +
      '<div class="summary">' +
      '<span>Your plates</span><span class="price">' + HO.plateIcon + HO.num(state.balance) + '</span>' +
      '<span>This item</span><span class="price">&minus; ' + HO.num(item.price) + '</span>' +
      '<span class="total">Left after</span><span class="price total">' + HO.plateIcon + HO.num(state.balance - item.price) + '</span>' +
      '</div>' +
      '<p class="muted" style="font-size:.9rem;margin-bottom:0">We\'ll ship it to the address on your Hack Club account. You can follow the order below.</p>';
    HO.openModal(document.getElementById('buyModal'));
  }

  function confirmBuy() {
    var item = state.buying;
    if (!item) return;
    var btn = document.getElementById('buyConfirm');
    btn.disabled = true;
    HO.api.placeOrder(item.id)
      .then(function (order) {
        state.orders.unshift(order);
        return HO.refreshMe();
      })
      .then(function (me) {
        state.balance = me.balance;
        document.getElementById('shopBalance').innerHTML = HO.plateIcon + HO.num(state.balance);
        drawItems();
        drawOrders();
        HO.closeModal(document.getElementById('buyModal'));
        HO.toast('Order placed! Your ' + item.name.toLowerCase() + ' is on its way.');
      })
      .catch(function (err) { HO.toast(err.message, true); })
      .then(function () { btn.disabled = false; });
  }
})();
