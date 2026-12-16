// Submission rules, shared by the pages and the demo API.
// The server (server/server.js) checks the same things again, so they can't be skipped.
// These follow the usual Hack Club YSWS requirements: public code with a README, something
// people can try, a screenshot, tracked hours, and no double-submitting to other YSWS programs.
(function () {
  var HO = (window.HO = window.HO || {});
  var LINK = /^https?:\/\/[^\s]+\.[^\s]+$/;

  HO.rules = {
    minDescription: 50,
    maxScreenshotBytes: 5 * 1024 * 1024,
    imageTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],

    // What a project needs before it can be submitted.
    check: function (p) {
      return [
        { key: 'description', label: 'A description of at least ' + HO.rules.minDescription + ' characters', ok: (p.description || '').trim().length >= HO.rules.minDescription },
        { key: 'repoUrl', label: 'A link to your public code (GitHub, GitLab...)', ok: LINK.test(p.repoUrl || '') },
        { key: 'demoUrl', label: 'A demo link people can try', ok: LINK.test(p.demoUrl || '') },
        { key: 'image', label: 'A screenshot of your project', ok: !!p.image },
        { key: 'hackatimeProject', label: 'Hours tracked with Hackatime', ok: !!(p.hackatimeProject || '').trim() }
      ];
    },

    missing: function (p) {
      return HO.rules.check(p).filter(function (r) { return !r.ok; });
    },

    // What people confirm when they submit.
    confirmations: [
      { key: 'own', label: 'I made this myself. Tutorials and libraries were only there to help.' },
      { key: 'theme', label: "It's about health, fitness, sports or moving your body." },
      { key: 'readme', label: 'My README explains what it does and how to try it.' },
      { key: 'unique', label: "I haven't submitted this project to any other YSWS." }
    ]
  };
})();
