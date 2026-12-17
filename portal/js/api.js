// One place for every data call. Pages use HO.api.* and never fetch directly.
// With no apiBase in config.js it uses the demo API from mock.js.
(function () {
  var HO = (window.HO = window.HO || {});
  var cfg = window.HACKOUT_CONFIG || {};
  var base = (cfg.apiBase || '').replace(/\/+$/, '');

  function ApiError(message, status) {
    this.name = 'ApiError';
    this.message = message;
    this.status = status;
  }
  ApiError.prototype = Object.create(Error.prototype);
  HO.ApiError = ApiError;

  function request(path, options) {
    options = options || {};
    var init = {
      method: options.method || 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' }
    };
    if (options.body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }
    return fetch(base + path, init)
      .catch(function () {
        throw new ApiError("Can't reach the HACKOUT server. Check your connection and try again.", 0);
      })
      .then(function (res) {
        if (res.status === 204) return null;
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok) throw new ApiError(data.error || 'Something went wrong (' + res.status + ').', res.status);
          return data;
        });
      });
  }

  var live = {
    me: function () { return request('/api/me'); },
    setChecklist: function (key, value) { return request('/api/me/checklist', { method: 'POST', body: { key: key, value: value } }); },
    hours: function () { return request('/api/hours'); },
    projects: function () { return request('/api/projects'); },
    createProject: function (data) { return request('/api/projects', { method: 'POST', body: data }); },
    updateProject: function (id, data) { return request('/api/projects/' + encodeURIComponent(id), { method: 'PATCH', body: data }); },
    submitProject: function (id, confirm) { return request('/api/projects/' + encodeURIComponent(id) + '/submit', { method: 'POST', body: { confirm: confirm } }); },
    // file = { filename, contentType, data } where data is the image as base64
    uploadScreenshot: function (id, file) { return request('/api/projects/' + encodeURIComponent(id) + '/screenshot', { method: 'POST', body: file }); },
    deleteProject: function (id) { return request('/api/projects/' + encodeURIComponent(id), { method: 'DELETE' }); },
    explore: function () { return request('/api/explore'); },
    shop: function () { return request('/api/shop'); },
    orders: function () { return request('/api/orders'); },
    placeOrder: function (itemId) { return request('/api/orders', { method: 'POST', body: { itemId: itemId } }); },
    adminOverview: function () { return request('/api/admin/overview'); },
    adminProjects: function (status) { return request('/api/admin/projects?status=' + encodeURIComponent(status || 'in_review')); },
    reviewProject: function (id, data) { return request('/api/admin/projects/' + encodeURIComponent(id) + '/review', { method: 'POST', body: data }); },
    adminOrders: function () { return request('/api/admin/orders'); },
    updateOrder: function (id, status) { return request('/api/admin/orders/' + encodeURIComponent(id), { method: 'PATCH', body: { status: status } }); },
    adminBans: function () { return request('/api/admin/bans'); },
    unban: function (id) { return request('/api/admin/bans/' + encodeURIComponent(id), { method: 'DELETE' }); },
    // provider: 'slack' (default) or 'hackclub' (Hack Club Auth).
    loginUrl: function (provider) {
      var path = provider === 'hackclub' ? '/api/auth/hackclub/login' : '/api/auth/login';
      return base + path + '?return_to=' + encodeURIComponent(location.href);
    },
    health: function () { return request('/api/health'); },
    logout: function () { return request('/api/auth/logout', { method: 'POST' }); }
  };

  HO.demo = !base;
  HO.api = HO.demo ? HO.mock.api : live;
})();
