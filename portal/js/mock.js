// Demo mode: a fake API with sample data, saved in this browser's localStorage.
// It answers the same calls, with the same shapes, as the real server in portal/server,
// so the pages don't care which one they talk to.
(function () {
  var HO = (window.HO = window.HO || {});
  var KEY = 'hackout-demo-v4';
  var ART = '../assets/orpheus/';

  function daysAgo(n) {
    return new Date(Date.now() - n * 86400000).toISOString();
  }

  var SHOP = [
    { id: 'item_jumprope', name: 'Speed jump rope', description: 'Adjustable rope with ball-bearing handles.', price: 40, category: 'Cardio', image: ART + 'rad_skater_dino.png', stock: 30 },
    { id: 'item_bands', name: 'Resistance band set', description: 'Five bands from light to extra heavy.', price: 60, category: 'Strength', image: ART + 'citricacid2_buffdino.png', stock: 25 },
    { id: 'item_bottle', name: 'HACKOUT water bottle', description: 'Steel bottle that keeps water cold all day.', price: 35, category: 'Everyday', image: ART + 'ahujaesh_drinking_dino.png', stock: 50 },
    { id: 'item_dumbbells', name: 'Adjustable dumbbells', description: 'A pair you can set from 2 to 10 kg.', price: 180, category: 'Strength', image: ART + 'MohammedMMC_Strong_Dino.png', stock: 6 },
    { id: 'item_mat', name: 'Yoga mat', description: 'Thick, grippy mat for stretching and floor work.', price: 90, category: 'Recovery', image: ART + 'leaping_dino.png', stock: 20 },
    { id: 'item_grip', name: 'Grip trainer', description: 'Adjustable hand grip for stronger forearms.', price: 25, category: 'Strength', image: ART + 'Furtsy_muscular_but_small_legged.png', stock: 40 },
    { id: 'item_goggles', name: 'Swim goggles', description: 'Anti-fog goggles for the pool.', price: 45, category: 'Sports', image: ART + 'Gautam_flash_Swimming_dino.png', stock: 15 },
    { id: 'item_roller', name: 'Foam roller', description: 'For sore legs after a long run.', price: 70, category: 'Recovery', image: ART + 'peepwamic_dino_sleeps.png', stock: 3 },
    { id: 'item_ball', name: 'Ball for your sport', description: 'Football, basketball, cricket or tennis. You pick.', price: 55, category: 'Sports', image: ART + 'dino_playing_cricket.png', stock: 20 },
    { id: 'item_hockey', name: 'Reaction light kit', description: 'Light-up pads for reaction drills.', price: 150, category: 'Sports', image: ART + 'orpheus-playing-hockey.png', stock: 4 }
  ];

  var EXPLORE = [
    { id: 'pub_1', name: 'Squat Jumper', description: 'A platformer where every jump is a real squat, tracked with your webcam.', author: 'sample_user_1', hours: 22.5, status: 'approved', image: ART + 'rad_skater_dino.png', repoUrl: '', demoUrl: '' },
    { id: 'pub_2', name: 'sit-up-straight', description: 'A tiny CLI that pings you every 30 minutes to fix your posture.', author: 'sample_user_2', hours: 6, status: 'approved', image: ART + 'Merlin04_improper_posture_dino.png', repoUrl: '', demoUrl: '' },
    { id: 'pub_3', name: 'Lap Counter', description: 'A waterproof button box that counts swim laps and shows your pace.', author: 'sample_user_3', hours: 31, status: 'in_review', image: ART + 'Gautam_flash_Swimming_dino.png', repoUrl: '', demoUrl: '' },
    { id: 'pub_4', name: 'Bowl Speed', description: 'Measures how fast you bowl in cricket using your phone camera.', author: 'sample_user_4', hours: 14, status: 'approved', image: ART + 'dino_playing_cricket.png', repoUrl: '', demoUrl: '' },
    { id: 'pub_5', name: 'Sip', description: 'A water reminder that grows a little plant when you drink enough.', author: 'sample_user_5', hours: 9.5, status: 'approved', image: ART + 'ahujaesh_drinking_dino.png', repoUrl: '', demoUrl: '' },
    { id: 'pub_6', name: 'Bedtime', description: 'Helps you wind down and get to bed on time.', author: 'sample_user_6', hours: 12, status: 'in_review', image: ART + 'peepwamic_dino_sleeps.png', repoUrl: '', demoUrl: '' }
  ];

  function seed() {
    return {
      user: { id: 'demo', name: 'Demo athlete', handle: 'demo', avatar: null, hackatimeConnected: true, role: 'admin' },
      projects: [
        {
          id: 'proj_demo_1', name: 'Rep Counter', description: 'A website that counts your push-ups using your laptop camera and cheers you on.',
          repoUrl: 'https://github.com/example/rep-counter', demoUrl: 'https://example.com/rep-counter', image: ART + 'rad_skater_dino.png',
          hackatimeProject: 'rep-counter', hours: 11.5, status: 'approved', platesAwarded: 115, reviewNote: '',
          createdAt: daysAgo(20), updatedAt: daysAgo(6)
        },
        {
          id: 'proj_demo_2', name: 'Water Buddy', description: 'A desktop reminder to drink water, with a streak counter that grows a plant.',
          repoUrl: 'https://github.com/example/water-buddy', demoUrl: '', image: '',
          hackatimeProject: 'water-buddy', hours: 4.25, status: 'changes_requested', platesAwarded: 0,
          reviewNote: 'Nice idea! Please add a screenshot and a link so we can try it.',
          createdAt: daysAgo(9), updatedAt: daysAgo(2)
        },
        {
          id: 'proj_demo_3', name: 'Stretch Timer', description: 'A CLI that walks you through a 5 minute stretch.',
          repoUrl: '', demoUrl: '', image: '', hackatimeProject: 'stretch-timer', hours: 1.5, status: 'draft', platesAwarded: 0,
          reviewNote: '', createdAt: daysAgo(1), updatedAt: daysAgo(1)
        }
      ],
      orders: [
        { id: 'ord_demo_1', itemId: 'item_bottle', itemName: 'HACKOUT water bottle', price: 35, status: 'shipped', createdAt: daysAgo(5) }
      ],
      // Other people's projects and orders, so the organizer dashboard has something to review.
      community: [
        { id: 'c_1', author: 'sample_maya', name: 'Squat Jumper', description: 'A platformer where every jump is a real squat, tracked with your webcam.', repoUrl: 'https://github.com/example/squat-jumper', demoUrl: 'https://example.com/squat-jumper', image: ART + 'rad_skater_dino.png', hackatimeProject: 'squat-jumper', hours: 22.5, status: 'in_review', platesAwarded: 0, reviewNote: '', createdAt: daysAgo(12), updatedAt: daysAgo(1), submittedAt: daysAgo(1) },
        { id: 'c_2', author: 'sample_leo', name: 'sit-up-straight', description: 'A tiny command line tool that reminds you every 30 minutes to fix your posture.', repoUrl: 'https://github.com/example/sit-up-straight', demoUrl: 'https://example.com/sit-up-straight', image: ART + 'Merlin04_improper_posture_dino.png', hackatimeProject: 'sit-up-straight', hours: 6, status: 'in_review', platesAwarded: 0, reviewNote: '', createdAt: daysAgo(8), updatedAt: daysAgo(3), submittedAt: daysAgo(3) },
        { id: 'c_3', author: 'sample_ana', name: 'Sip', description: 'A water reminder that grows a little plant every time you drink enough in a day.', repoUrl: 'https://github.com/example/sip', demoUrl: 'https://example.com/sip', image: ART + 'ahujaesh_drinking_dino.png', hackatimeProject: 'sip', hours: 9.5, status: 'in_review', platesAwarded: 0, reviewNote: '', createdAt: daysAgo(10), updatedAt: daysAgo(2), submittedAt: daysAgo(2) },
        { id: 'c_4', author: 'sample_sam', name: 'Bowl Speed', description: 'Measures how fast you bowl in cricket using only your phone camera.', repoUrl: 'https://github.com/example/bowl-speed', demoUrl: 'https://example.com/bowl-speed', image: ART + 'dino_playing_cricket.png', hackatimeProject: 'bowl-speed', hours: 14, status: 'approved', platesAwarded: 140, reviewNote: 'Great work!', technicalFeatures: 'Camera speed estimate with frame differencing, works offline.', technicalJustification: 'Tested it with three throws, numbers looked right. Full hours.', trackedHours: 14, reviewerVisible: true, reviewedBy: 'Demo organizer', reviewedAt: daysAgo(4), createdAt: daysAgo(20), updatedAt: daysAgo(4), submittedAt: daysAgo(6) },
        { id: 'c_5', author: 'sample_kai', name: 'Bedtime', description: 'Helps you wind down and get to bed on time with a gentle routine.', repoUrl: 'https://github.com/example/bedtime', demoUrl: '', image: ART + 'peepwamic_dino_sleeps.png', hackatimeProject: 'bedtime', hours: 12, status: 'changes_requested', platesAwarded: 0, reviewNote: 'Please add a demo link so we can try it.', reviewerVisible: false, reviewedBy: 'Demo organizer', reviewedAt: daysAgo(3), createdAt: daysAgo(15), updatedAt: daysAgo(3), submittedAt: daysAgo(5) }
      ],
      communityOrders: [
        { id: 'co_1', author: 'sample_sam', itemId: 'item_bands', itemName: 'Resistance band set', price: 60, status: 'pending', createdAt: daysAgo(1) },
        { id: 'co_2', author: 'sample_sam', itemId: 'item_jumprope', itemName: 'Speed jump rope', price: 40, status: 'shipped', createdAt: daysAgo(3) }
      ],
      banned: [],
      checklist: { rsvp: true, slack: false }
    };
  }

  function load() {
    try {
      var data = JSON.parse(localStorage.getItem(KEY));
      if (data && data.user) return data;
    } catch (e) {}
    var fresh = seed();
    save(fresh);
    return fresh;
  }

  function save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function clone(x) {
    return JSON.parse(JSON.stringify(x));
  }

  function respond(value) {
    return new Promise(function (resolve) {
      setTimeout(function () { resolve(clone(value)); }, 250);
    });
  }

  function fail(message, status) {
    return new Promise(function (resolve, reject) {
      setTimeout(function () { reject(new HO.ApiError(message, status || 400)); }, 250);
    });
  }

  function balance(data) {
    var earned = data.projects.reduce(function (sum, p) { return sum + (p.platesAwarded || 0); }, 0);
    var spent = data.orders.reduce(function (sum, o) { return o.status === 'cancelled' ? sum : sum + o.price; }, 0);
    return { earned: earned, spent: spent, balance: earned - spent };
  }

  function hours(data) {
    var total = data.projects.reduce(function (sum, p) { return sum + (p.hours || 0); }, 0);
    var daily = [0.5, 1.25, 0, 2, 1.5, 0.75, 1.1];
    return {
      total: total,
      week: daily.reduce(function (a, b) { return a + b; }, 0),
      today: daily[6],
      daily: daily.map(function (h, i) { return { date: daysAgo(6 - i), hours: h }; }),
      projects: data.projects.map(function (p) { return { name: p.hackatimeProject || p.name, hours: p.hours }; })
    };
  }

  // What a builder is allowed to see: no internal notes, and no reviewer name unless they chose to show it.
  function forBuilder(p) {
    var out = Object.assign({}, p);
    ['technicalFeatures', 'technicalJustification', 'trackedHours', 'banReason'].forEach(function (k) { delete out[k]; });
    if (!out.reviewerVisible) delete out.reviewedBy;
    delete out.reviewerVisible;
    return out;
  }

  function bannedSet(data) {
    var set = {};
    (data.banned || []).forEach(function (b) { set[b.author] = b; });
    return set;
  }

  function allProjects(data) {
    var mine = data.projects.map(function (p) { return Object.assign({ author: data.user.handle }, p); });
    return mine.concat(data.community);
  }

  function allOrders(data) {
    var mine = data.orders.map(function (o) { return Object.assign({ author: data.user.handle }, o); });
    return mine.concat(data.communityOrders);
  }

  // Same role rules as the server. Admins pass every check.
  function roleError(data, roles) {
    var role = data.user.role;
    if (!role) return fail('This is for HACKOUT staff only.', 403);
    if (role !== 'admin' && roles.indexOf(role) === -1) return fail('Your role does not allow this.', 403);
    return null;
  }

  function clean(input) {
    var out = {};
    ['name', 'description', 'repoUrl', 'demoUrl', 'hackatimeProject'].forEach(function (k) {
      out[k] = typeof input[k] === 'string' ? input[k].trim() : '';
    });
    return out;
  }

  HO.mock = {
    // Demo only: try the organizer page as each staff role.
    setRole: function (role) {
      var d = load();
      d.user.role = role;
      save(d);
    },
    reset: function () {
      save(seed());
    },
    api: {
      me: function () {
        var d = load();
        var b = balance(d);
        var ban = bannedSet(d)[d.user.handle];
        var user = Object.assign({}, d.user, { banned: !!ban, isAdmin: d.user.role === 'admin' });
        return respond({ user: user, balance: b.balance, earned: b.earned, spent: b.spent, checklist: d.checklist });
      },
      setChecklist: function (key, value) {
        var d = load();
        d.checklist[key] = !!value;
        save(d);
        return respond(d.checklist);
      },
      hours: function () {
        return respond(hours(load()));
      },
      projects: function () {
        return respond(load().projects.map(forBuilder));
      },
      createProject: function (input) {
        var d = load();
        if (bannedSet(d)[d.user.handle]) return fail('Your account is banned from HACKOUT.', 403);
        var p = clean(input);
        if (!p.name) return fail('Your project needs a name.');
        var now = new Date().toISOString();
        var project = Object.assign(p, {
          id: 'proj_' + Date.now().toString(36), image: '', hours: 0, status: 'draft', platesAwarded: 0, reviewNote: '',
          createdAt: now, updatedAt: now
        });
        d.projects.unshift(project);
        save(d);
        return respond(forBuilder(project));
      },
      updateProject: function (id, input) {
        var d = load();
        if (bannedSet(d)[d.user.handle]) return fail('Your account is banned from HACKOUT.', 403);
        var project = d.projects.find(function (p) { return p.id === id; });
        if (!project) return fail('Project not found.', 404);
        if (project.status === 'approved' || project.status === 'in_review') return fail('This project is locked while it is being reviewed or after approval.');
        var p = clean(input);
        if (!p.name) return fail('Your project needs a name.');
        Object.assign(project, p, { updatedAt: new Date().toISOString() });
        save(d);
        return respond(forBuilder(project));
      },
      uploadScreenshot: function (id, file) {
        var d = load();
        if (bannedSet(d)[d.user.handle]) return fail('Your account is banned from HACKOUT.', 403);
        var project = d.projects.find(function (p) { return p.id === id; });
        if (!project) return fail('Project not found.', 404);
        if (project.status === 'approved' || project.status === 'in_review') return fail('This project is locked while it is being reviewed or after approval.');
        if (!file || HO.rules.imageTypes.indexOf(file.contentType) === -1) return fail('Screenshots must be PNG, JPG, WEBP or GIF.');
        if (Math.ceil(file.data.length * 3 / 4) > HO.rules.maxScreenshotBytes) return fail('That screenshot is too big. Keep it under 5 MB.');
        project.image = 'data:' + file.contentType + ';base64,' + file.data;
        project.updatedAt = new Date().toISOString();
        save(d);
        return respond(forBuilder(project));
      },
      submitProject: function (id, confirm) {
        var d = load();
        if (bannedSet(d)[d.user.handle]) return fail('Your account is banned from HACKOUT.', 403);
        var project = d.projects.find(function (p) { return p.id === id; });
        if (!project) return fail('Project not found.', 404);
        if (project.status !== 'draft' && project.status !== 'changes_requested') return fail('This project was already submitted.');
        var missing = HO.rules.missing(project);
        if (missing.length) return fail('Before submitting, add: ' + missing.map(function (m) { return m.label.charAt(0).toLowerCase() + m.label.slice(1); }).join('; ') + '.');
        var agreed = HO.rules.confirmations.every(function (c) { return confirm && confirm[c.key] === true; });
        if (!agreed) return fail('Please tick every box to confirm your project follows the rules.');
        project.status = 'in_review';
        project.reviewNote = '';
        project.updatedAt = new Date().toISOString();
        save(d);
        return respond(forBuilder(project));
      },
      deleteProject: function (id) {
        var d = load();
        if (bannedSet(d)[d.user.handle]) return fail('Your account is banned from HACKOUT.', 403);
        var project = d.projects.find(function (p) { return p.id === id; });
        if (!project) return fail('Project not found.', 404);
        if (project.status !== 'draft') return fail('Only drafts can be deleted.');
        d.projects = d.projects.filter(function (p) { return p.id !== id; });
        save(d);
        return respond({ ok: true });
      },
      explore: function () {
        return respond(EXPLORE);
      },
      shop: function () {
        return respond(SHOP);
      },
      orders: function () {
        return respond(load().orders);
      },
      placeOrder: function (itemId) {
        var d = load();
        if (bannedSet(d)[d.user.handle]) return fail('Your account is banned from HACKOUT.', 403);
        var item = SHOP.find(function (i) { return i.id === itemId; });
        if (!item) return fail('That item is not in the shop.', 404);
        if (item.stock <= 0) return fail('Sorry, that item is out of stock.');
        if (balance(d).balance < item.price) return fail('You need more plates for this one. Keep building!');
        var order = { id: 'ord_' + Date.now().toString(36), itemId: item.id, itemName: item.name, price: item.price, status: 'pending', createdAt: new Date().toISOString() };
        d.orders.unshift(order);
        save(d);
        return respond(order);
      },
      // ---------- organizer dashboard ----------
      adminOverview: function () {
        var denied = roleError(load(), ['reviewer', 'fulfiller']);
        if (denied) return denied;
        var d = load();
        var all = allProjects(d);
        var orders = allOrders(d);
        var count = function (st) { return all.filter(function (p) { return p.status === st; }).length; };
        var approved = all.filter(function (p) { return p.status === 'approved'; });
        var people = {};
        all.forEach(function (p) { people[p.author] = true; });
        return respond({
          projects: { total: all.length, draft: count('draft'), in_review: count('in_review'), changes_requested: count('changes_requested'), approved: count('approved'), rejected: count('rejected') },
          people: Object.keys(people).length,
          hoursApproved: approved.reduce(function (n, p) { return n + (p.hours || 0); }, 0),
          platesIssued: approved.reduce(function (n, p) { return n + (p.platesAwarded || 0); }, 0),
          platesSpent: orders.reduce(function (n, o) { return o.status === 'cancelled' ? n : n + o.price; }, 0),
          orders: { pending: orders.filter(function (o) { return o.status === 'pending'; }).length, shipped: orders.filter(function (o) { return o.status === 'shipped'; }).length },
          banned: (d.banned || []).length,
          lowStock: SHOP.filter(function (i) { return i.stock <= 5; }).map(function (i) { return { name: i.name, stock: i.stock }; })
        });
      },
      adminProjects: function (status) {
        var denied = roleError(load(), ['reviewer']);
        if (denied) return denied;
        var d = load();
        var bans = bannedSet(d);
        var list = allProjects(d).map(function (p) {
          var b = bans[p.author];
          return Object.assign({}, p, { banned: !!b, banReason: b ? b.reason : '' });
        }).filter(function (p) { return !status || status === 'all' ? p.status !== 'draft' : p.status === status; });
        list.sort(function (a, b) {
          return status === 'in_review'
            ? new Date(a.submittedAt || a.updatedAt) - new Date(b.submittedAt || b.updatedAt)
            : new Date(b.updatedAt) - new Date(a.updatedAt);
        });
        return respond(list);
      },
      reviewProject: function (id, input) {
        var denied = roleError(load(), ['reviewer']);
        if (denied) return denied;
        var d = load();
        var mine = d.projects.find(function (x) { return x.id === id; });
        var p = mine || d.community.find(function (x) { return x.id === id; });
        if (!p) return fail('Project not found.', 404);
        if (p.status !== 'in_review') return fail('Only projects waiting for review can be reviewed.');
        var author = mine ? d.user.handle : p.author;
        var txt = function (k, max) { return String(input[k] || '').trim().slice(0, max); };
        var features = txt('features', 2000);
        var justification = txt('justification', 2000);
        var feedback = txt('feedback', 1000);
        var now = new Date().toISOString();
        var base = {
          technicalFeatures: features, technicalJustification: justification, reviewNote: feedback,
          reviewerVisible: !!input.showReviewer, reviewedBy: 'Demo organizer', reviewedAt: now, updatedAt: now
        };
        if (input.action === 'approve') {
          var hours = Number(input.hours);
          if (!(hours > 0) || hours > 500) return fail('Enter the approved hours (more than 0).');
          if (!features) return fail('Write the technical features you checked.');
          if (!justification) return fail('Write a technical justification.');
          var rate = (window.HACKOUT_CONFIG.economy || {}).platesPerHour || 10;
          var plates = input.plates === '' || input.plates == null ? Math.round(hours * rate) : Number(input.plates);
          if (!(plates >= 0)) return fail('Plates must be 0 or more.');
          Object.assign(p, base, { status: 'approved', trackedHours: p.hours, hours: hours, platesAwarded: Math.round(plates) });
        } else if (input.action === 'changes') {
          if (!feedback) return fail('Tell the builder what to fix.');
          Object.assign(p, base, { status: 'changes_requested', platesAwarded: 0 });
        } else if (input.action === 'reject') {
          if (!justification) return fail('Write a technical justification.');
          if (!feedback) return fail('Tell the builder why it was not approved.');
          if (input.ban && !txt('banReason', 1000)) return fail('Write the ban reason.');
          if (input.ban && d.user.role !== 'admin') return fail('Only admins can ban. Reject it and tell an admin.', 403);
          Object.assign(p, base, { status: 'rejected', platesAwarded: 0 });
          if (input.ban && !bannedSet(d)[author]) {
            d.banned = d.banned || [];
            d.banned.push({ author: author, reason: txt('banReason', 1000), by: 'Demo organizer', at: now });
            allProjects(d).forEach(function (other) {
              if (other.author !== author || other.id === p.id || other.status !== 'in_review') return;
              var real = d.projects.find(function (x) { return x.id === other.id; }) || d.community.find(function (x) { return x.id === other.id; });
              Object.assign(real, { status: 'rejected', platesAwarded: 0, reviewNote: 'This account was banned.', reviewedAt: now, updatedAt: now });
            });
          }
        } else {
          return fail('Unknown review action.');
        }
        save(d);
        return respond(p);
      },
      adminBans: function () {
        var d = load();
        var denied = roleError(d, []);
        if (denied) return denied;
        return respond((d.banned || []).map(function (b) { return { id: b.author, slackId: b.author, name: '@' + b.author, reason: b.reason, by: b.by, at: b.at }; }));
      },
      unban: function (id) {
        var d = load();
        var denied = roleError(d, []);
        if (denied) return denied;
        d.banned = (d.banned || []).filter(function (b) { return b.author !== id; });
        save(d);
        return respond({ ok: true });
      },
      adminOrders: function () {
        var denied = roleError(load(), ['fulfiller']);
        if (denied) return denied;
        var list = allOrders(load());
        list.sort(function (a, b) {
          if ((a.status === 'pending') !== (b.status === 'pending')) return a.status === 'pending' ? -1 : 1;
          return new Date(b.createdAt) - new Date(a.createdAt);
        });
        return respond(list);
      },
      updateOrder: function (id, status) {
        var denied = roleError(load(), ['fulfiller']);
        if (denied) return denied;
        if (['pending', 'shipped', 'cancelled'].indexOf(status) === -1) return fail('Unknown order status.');
        var d = load();
        var o = d.orders.find(function (x) { return x.id === id; }) || d.communityOrders.find(function (x) { return x.id === id; });
        if (!o) return fail('Order not found.', 404);
        o.status = status;
        save(d);
        return respond(o);
      },

      loginUrl: function () {
        return null;
      },
      logout: function () {
        return respond({ ok: true });
      }
    }
  };
})();
