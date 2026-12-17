// Projects: your own projects (create, edit, screenshot, submit, delete) and a community Explore tab.
(function () {
  var state = { view: 'mine', mine: [], explore: null, query: '', editing: null, shot: null, submitting: null };
  var DRAWINGS = ['rad_skater_dino', 'Merlin04_improper_posture_dino', 'Rishav_12_dino_eating_apple', 'Gautam_flash_Swimming_dino', 'ahujaesh_drinking_dino', 'Furtsy_muscular_but_small_legged'];
  var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';
  var CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';

  HO.start('projects', function () {
    var main = document.getElementById('main');
    main.innerHTML =
      '<div class="wrap">' +
      '<div class="page-head"><div><h1>Projects</h1>' +
      '<p>Build something about health, fitness or sports. When it\'s ready, submit it for review. ' + HO.esc(HO.economyLine) + '</p></div>' +
      '<button class="btn" type="button" id="newProject">+ New project</button></div>' +
      '<div class="toolbar">' +
      '<div class="segmented" role="group" aria-label="Which projects">' +
      '<button type="button" data-view="mine" aria-pressed="true">My projects</button>' +
      '<button type="button" data-view="explore" aria-pressed="false">Explore</button></div>' +
      '<label class="sr-only" for="search">Search projects</label>' +
      '<input class="search" id="search" type="search" placeholder="Search projects">' +
      '</div>' +
      '<div id="list"><div class="skeleton" style="height:240px"></div></div>' +
      '</div>';

    document.getElementById('newProject').addEventListener('click', function () { openForm(null); });
    document.querySelector('.toolbar .segmented').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-view]');
      if (btn) setView(btn.getAttribute('data-view'));
    });
    document.getElementById('search').addEventListener('input', function (e) {
      state.query = e.target.value.trim().toLowerCase();
      draw();
    });
    document.getElementById('list').addEventListener('click', onCardClick);
    setupForm();
    setupSubmit();

    HO.api.projects()
      .then(function (projects) {
        state.mine = projects;
        draw();
        if (location.hash === '#new') openForm(null);
      })
      .catch(function (err) { HO.showError(document.getElementById('list'), err); });
  });

  // ---------- list ----------

  function setView(view) {
    state.view = view;
    document.querySelectorAll('.toolbar .segmented button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === view));
    });
    if (view === 'explore' && !state.explore) {
      document.getElementById('list').innerHTML = '<div class="skeleton" style="height:240px"></div>';
      HO.api.explore()
        .then(function (items) { state.explore = items; draw(); })
        .catch(function (err) { HO.showError(document.getElementById('list'), err); });
      return;
    }
    draw();
  }

  function matches(p) {
    if (!state.query) return true;
    return (p.name + ' ' + (p.description || '') + ' ' + (p.author || '')).toLowerCase().indexOf(state.query) !== -1;
  }

  function draw() {
    var list = document.getElementById('list');
    var items = (state.view === 'mine' ? state.mine : state.explore || []).filter(matches);

    if (!items.length) {
      if (state.query) {
        list.innerHTML = '<div class="empty"><p>No projects match "' + HO.esc(state.query) + '".</p></div>';
      } else if (state.view === 'mine') {
        list.innerHTML = '<div class="empty"><img class="drawing" src="../assets/orpheus/leaping_dino.png" alt="">' +
          '<p>You haven\'t started a project yet. It can be small: a reminder, a tiny game, a tracker.</p>' +
          '<button class="btn" type="button" data-action="new">Start your first project</button></div>';
      } else {
        list.innerHTML = '<div class="empty"><p>No community projects yet. Yours could be the first!</p></div>';
      }
      return;
    }

    list.innerHTML = '<div class="grid">' + items.map(state.view === 'mine' ? mineCard : exploreCard).join('') + '</div>';
  }

  // Real screenshots show as photos; the sample drawings show as chalk drawings.
  function media(p, i) {
    var src = p.image || '';
    if (/^data:image\//.test(src) || /^https?:/.test(src)) {
      var safe = /^data:image\//.test(src) ? src : HO.safeUrl(src);
      return '<div class="card__media"><img src="' + HO.esc(safe) + '" alt="Screenshot of ' + HO.esc(p.name) + '" loading="lazy"></div>';
    }
    if (src) return '<div class="card__media"><img class="drawing" src="' + HO.esc(src) + '" alt="" loading="lazy"></div>';
    if (state.view === 'mine') {
      return '<div class="card__media card__media--empty"><span>No screenshot yet</span></div>';
    }
    return '<div class="card__media"><img class="drawing" src="../assets/orpheus/' + DRAWINGS[i % DRAWINGS.length] + '.png" alt="" loading="lazy"></div>';
  }

  function links(p) {
    var out = [];
    var repo = HO.safeUrl(p.repoUrl);
    var demo = HO.safeUrl(p.demoUrl);
    if (repo && p.repoUrl) out.push('<a class="btn btn--ghost btn--small" href="' + HO.esc(repo) + '" target="_blank" rel="noopener">Code</a>');
    if (demo && p.demoUrl) out.push('<a class="btn btn--ghost btn--small" href="' + HO.esc(demo) + '" target="_blank" rel="noopener">' + 'Try it' + '</a>');
    return out.join('');
  }

  function mineCard(p, i) {
    var editable = p.status === 'draft' || p.status === 'changes_requested';
    var missing = editable ? HO.rules.missing(p) : [];
    var actions = links(p);
    if (editable) {
      actions += '<button class="btn btn--ghost btn--small" type="button" data-action="edit" data-id="' + HO.esc(p.id) + '">Edit</button>' +
        '<button class="btn btn--small" type="button" data-action="submit" data-id="' + HO.esc(p.id) + '">' + (p.status === 'changes_requested' ? 'Resubmit' : 'Submit for review') + '</button>';
    }
    if (p.status === 'draft') {
      actions += '<button class="btn btn--ghost btn--small" type="button" data-action="delete" data-id="' + HO.esc(p.id) + '">Delete</button>';
    }
    return '<article class="card">' + media(p, i) +
      '<div class="card__body">' +
      '<div class="card__top"><h3>' + HO.esc(p.name) + '</h3>' + HO.chip(p.status) + '</div>' +
      (p.description ? '<p>' + HO.esc(p.description) + '</p>' : '<p class="muted">No description yet.</p>') +
      '<div class="card__meta"><span>' + HO.hours(p.hours) + ' logged</span>' +
      (p.platesAwarded
        ? '<span class="price">' + HO.plateIcon + HO.plates(p.platesAwarded) + ' earned</span>'
        : p.hours ? '<span>About ' + HO.plates(HO.platesFor(p.hours)) + ' if approved</span>' : '') +
      '<span>Updated ' + HO.ago(p.updatedAt) + '</span></div>' +
      ((p.status === 'changes_requested' || p.status === 'rejected' || p.status === 'approved') && p.reviewNote ? '<div class="note"><strong>Feedback from ' + (p.reviewedBy ? HO.esc(p.reviewedBy) : 'a HACKOUT reviewer') + ':</strong> ' + HO.esc(p.reviewNote) + '</div>' : '') +
      (missing.length ? '<div class="todo"><strong>Still needed to submit:</strong> ' + missing.map(function (m) { return HO.esc(m.label.charAt(0).toLowerCase() + m.label.slice(1)); }).join(', ') + '</div>' : '') +
      (p.status === 'in_review' ? '<p class="muted" style="font-size:.88rem">A reviewer will look at this soon. You\'ll get a message on Slack.</p>' : '') +
      '<div class="card__actions">' + actions + '</div>' +
      '</div></article>';
  }

  function exploreCard(p, i) {
    return '<article class="card">' + media(p, i) +
      '<div class="card__body">' +
      '<div class="card__top"><h3>' + HO.esc(p.name) + '</h3>' + HO.chip(p.status) + '</div>' +
      '<p>' + HO.esc(p.description) + '</p>' +
      '<div class="card__meta"><span>by @' + HO.esc(p.author) + '</span><span>' + HO.hours(p.hours) + '</span></div>' +
      '<div class="card__actions">' + links(p) + '</div>' +
      '</div></article>';
  }

  function onCardClick(e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var id = btn.getAttribute('data-id');
    var action = btn.getAttribute('data-action');
    var project = state.mine.find(function (p) { return p.id === id; });

    if (action === 'new') openForm(null);
    if (action === 'edit') openForm(project);
    if (action === 'submit') openSubmit(project);

    if (action === 'delete') {
      if (!window.confirm('Delete "' + project.name + '"? This can\'t be undone.')) return;
      HO.api.deleteProject(id)
        .then(function () {
          state.mine = state.mine.filter(function (p) { return p.id !== id; });
          draw();
          HO.toast('Project deleted.');
        })
        .catch(function (err) { HO.toast(err.message, true); });
    }
  }

  function replace(updated) {
    var found = false;
    state.mine = state.mine.map(function (p) {
      if (p.id !== updated.id) return p;
      found = true;
      return updated;
    });
    if (!found) state.mine.unshift(updated);
    draw();
  }

  // ---------- create / edit form ----------

  function form() {
    return document.getElementById('projectForm');
  }

  function setupForm() {
    var f = form();
    f.addEventListener('submit', onSave);
    f.elements.description.addEventListener('input', updateCount);
    f.addEventListener('change', function (e) {
      if (e.target.name === 'image' && e.target.files[0]) pickShot(e.target.files[0]);
    });

    var drop = document.getElementById('drop');
    ['dragenter', 'dragover'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-over'); });
    });
    drop.addEventListener('drop', function (e) {
      var file = e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) pickShot(file);
    });
  }


  function updateCount() {
    var n = form().elements.description.value.trim().length;
    var el = document.getElementById('descCount');
    el.textContent = n;
    el.parentNode.classList.toggle('is-ok', n >= HO.rules.minDescription);
  }

  function showShot(src) {
    var img = document.getElementById('shotPreview');
    var text = document.getElementById('dropText');
    if (src) {
      img.src = src;
      img.classList.toggle('drawing', !/^(data:image\/|https?:)/.test(src));
      img.hidden = false;
      text.innerHTML = '<strong>Change screenshot</strong>';
    } else {
      img.hidden = true;
      img.removeAttribute('src');
      text.innerHTML = '<strong>Click to upload</strong> or drag an image here<br><small>PNG, JPG, WEBP or GIF, up to 5 MB</small>';
    }
  }

  function shotError(message) {
    var field = form().querySelector('[data-field="image"]');
    document.getElementById('imageError').textContent = message || '';
    field.classList.toggle('has-error', !!message);
  }

  // Check the file, shrink big images to at most 1600px wide, and keep it ready to upload on save.
  function pickShot(file) {
    shotError('');
    if (HO.rules.imageTypes.indexOf(file.type) === -1) {
      shotError('Please choose a PNG, JPG, WEBP or GIF image.');
      return;
    }
    if (file.size > HO.rules.maxScreenshotBytes) {
      shotError('That image is over 5 MB. Try a smaller screenshot.');
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var original = reader.result;
      if (file.type === 'image/gif') return useShot(file.name, original);
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, 1600 / img.width);
        if (scale === 1 && file.size < 1024 * 1024) return useShot(file.name, original);
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        useShot(file.name.replace(/\.\w+$/, '') + '.jpg', canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = function () { shotError("That image couldn't be opened. Try another file."); };
      img.src = original;
    };
    reader.readAsDataURL(file);
  }

  function useShot(filename, dataUrl) {
    var m = dataUrl.match(/^data:(image\/[a-z+]+);base64,(.*)$/);
    if (!m) return shotError("That image couldn't be read. Try another file.");
    state.shot = { filename: filename, contentType: m[1], data: m[2] };
    showShot(dataUrl);
  }

  function openForm(project) {
    state.editing = project;
    state.shot = null;
    var f = form();
    f.reset();
    f.querySelectorAll('.field').forEach(function (el) { el.classList.remove('has-error'); });
    document.getElementById('projectModalTitle').textContent = project ? 'Edit project' : 'New project';
    if (project) {
      ['name', 'description', 'repoUrl', 'demoUrl', 'hackatimeProject'].forEach(function (k) {
        f.elements[k].value = project[k] || '';
      });
    }
    showShot(project && project.image);
    updateCount();
    HO.openModal(document.getElementById('projectModal'));
  }

  function validate(f) {
    var ok = true;
    function flag(name, bad) {
      f.querySelector('[data-field="' + name + '"]').classList.toggle('has-error', bad);
      if (bad) ok = false;
    }
    flag('name', !f.elements.name.value.trim());
    ['repoUrl', 'demoUrl'].forEach(function (k) {
      var v = f.elements[k].value.trim();
      flag(k, !!v && !/^https?:\/\/\S+\.\S+/.test(v));
    });
    return ok;
  }

  function onSave(e) {
    e.preventDefault();
    var f = e.target;
    if (!validate(f)) {
      var bad = f.querySelector('.has-error input, .has-error textarea');
      if (bad) bad.focus();
      return;
    }
    var data = {};
    ['name', 'description', 'repoUrl', 'demoUrl', 'hackatimeProject'].forEach(function (k) {
      data[k] = f.elements[k].value.trim();
    });
    var editing = state.editing;
    var shot = state.shot;
    var save = document.getElementById('projectSave');
    save.disabled = true;
    save.textContent = shot ? 'Uploading...' : 'Saving...';

    (editing ? HO.api.updateProject(editing.id, data) : HO.api.createProject(data))
      .then(function (project) {
        return shot ? HO.api.uploadScreenshot(project.id, shot) : project;
      })
      .then(function (project) {
        if (!editing && state.view !== 'mine') state.view = 'mine';
        replace(project);
        HO.closeModal(document.getElementById('projectModal'));
        var left = HO.rules.missing(project).length;
        HO.toast(left ? 'Saved! Add the missing bits, then submit it for review.' : 'Saved! It\'s ready to submit for review.');
        if (location.hash === '#new') history.replaceState(null, '', location.pathname);
      })
      .catch(function (err) { HO.toast(err.message, true); })
      .then(function () {
        save.disabled = false;
        save.textContent = 'Save project';
      });
  }

  // ---------- submit for review ----------

  function setupSubmit() {
    document.getElementById('submitBody').addEventListener('change', syncSubmit);
    document.getElementById('submitBody').addEventListener('click', function (e) {
      if (e.target.closest('[data-fix]')) {
        HO.closeModal(document.getElementById('submitModal'));
        openForm(state.submitting);
      }
    });
    document.getElementById('submitConfirm').addEventListener('click', confirmSubmit);
  }

  function openSubmit(project) {
    state.submitting = project;
    var checks = HO.rules.check(project);
    var missing = checks.filter(function (c) { return !c.ok; });
    var body = document.getElementById('submitBody');

    body.innerHTML =
      '<p style="margin-top:0"><strong>' + HO.esc(project.name) + '</strong> needs these before a reviewer can look at it:</p>' +
      '<ul class="reqs">' + checks.map(function (c) {
        return '<li class="' + (c.ok ? 'is-ok' : 'is-missing') + '"><span class="reqs__icon">' + (c.ok ? TICK : CROSS) + '</span>' + HO.esc(c.label) + '</li>';
      }).join('') + '</ul>' +
      (missing.length
        ? '<div class="todo" style="margin-top:1rem">Add the missing pieces first. <button class="linkish" type="button" data-fix>Edit project</button></div>'
        : '<p style="margin:1.25rem 0 .5rem"><strong>Please confirm:</strong></p>' +
          '<div class="confirms">' + HO.rules.confirmations.map(function (c) {
            return '<label class="confirm"><input type="checkbox" data-confirm="' + c.key + '"> <span>' + HO.esc(c.label) + '</span></label>';
          }).join('') + '</div>' +
          '<p class="muted" style="font-size:.88rem;margin-bottom:0">Once submitted, you can\'t edit it until a reviewer replies. Reviews usually come back through Slack.</p>');

    document.getElementById('submitConfirm').disabled = true;
    HO.openModal(document.getElementById('submitModal'));
  }

  function confirmations() {
    var out = {};
    document.querySelectorAll('#submitBody [data-confirm]').forEach(function (box) {
      out[box.getAttribute('data-confirm')] = box.checked;
    });
    return out;
  }

  function syncSubmit() {
    var boxes = document.querySelectorAll('#submitBody [data-confirm]');
    var all = boxes.length > 0 && Array.prototype.every.call(boxes, function (b) { return b.checked; });
    document.getElementById('submitConfirm').disabled = !all;
  }

  function confirmSubmit() {
    var project = state.submitting;
    var btn = document.getElementById('submitConfirm');
    btn.disabled = true;
    HO.api.submitProject(project.id, confirmations())
      .then(function (updated) {
        replace(updated);
        HO.closeModal(document.getElementById('submitModal'));
        HO.toast('Submitted! A reviewer will take a look soon.');
      })
      .catch(function (err) {
        HO.toast(err.message, true);
        syncSubmit();
      });
  }
})();
