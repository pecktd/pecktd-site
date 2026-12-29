/* The project page: used by the client's locked page and by the admin preview. */
var PortalView = (function () {
  var P = Portal, el = P.el;

  function fact(label) {
    return el('div', { class: 'fact' }, el('dt', {}, label), el('dd', {}, Array.prototype.slice.call(arguments, 1)));
  }

  function section(id, title) {
    return el('section', { class: 'section', id: id },
      el('div', { class: 'section__head' }, el('h2', {}, title)), Array.prototype.slice.call(arguments, 2));
  }

  function overview(project) {
    var tasks = project.assets.flatMap(function (a) { return a.tasks; })
      .filter(function (t) { return !t.received; });
    var done = tasks.filter(P.isFinished).length;
    var next = project.milestones
      .filter(function (m) { return m.date >= P.today(); })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0];
    var needs = project.needs.split('\n').filter(function (s) { return s.trim(); });
    return [
      el('dl', { class: 'facts' },
        fact('Current phase', project.phase),
        fact('Next milestone', next
          ? [next.name, el('br'), P.fmt(next.date), ' ', next.placeholder && P.placeholderTag()]
          : 'None planned'),
        fact('Stages finished', done + ' of ' + tasks.length,
          el('div', { class: 'progress', 'aria-hidden': 'true' },
            el('div', { style: 'width:' + (tasks.length ? done / tasks.length * 100 : 0) + '%' }))),
        fact('Last updated', P.fmt(project.updated_at))),
      el('div', { class: 'needs' },
        el('h3', {}, 'Needed from you'),
        needs.length
          ? el('ul', {}, needs.map(function (n) { return el('li', {}, n); }))
          : el('p', {}, 'Nothing right now.'))
    ];
  }

  function legend() {
    return el('div', { class: 'legend' }, Object.keys(P.STATUS).map(P.chip),
      el('span', { class: 'key' }, el('i', { class: 'tl__got' }), 'Received from client'),
      el('span', { class: 'key' }, el('i', { class: 'tl__mile' }), 'Milestone'),
      el('span', { class: 'swatch' }, 'Dashed: placeholder date, not confirmed'),
      el('span', { class: 'today' }, 'Today'));
  }

  function asset(a) {
    var now = P.currentTask(a);
    var sent = a.tasks.filter(function (t) { return t.version; }).pop();
    return el('article', { class: 'asset' },
      el('div', { class: 'asset__head' },
        el('div', { class: 'asset__thumb', style: 'background:' + a.color, 'aria-hidden': 'true' }, a.name[0]),
        el('div', {},
          el('h3', {}, a.name),
          el('p', {}, a.type + (sent ? ' · latest version: ' + sent.name + ' ' + sent.version : '')),
          el('p', {}, now ? ['Now: ' + now.name + ' ', P.chip(now.status)] : 'All stages finished'))),
      el('table', { class: 'stages' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Stage'), el('th', {}, 'Date'), el('th', {}, 'Status'))),
        el('tbody', {}, a.tasks.map(function (t) {
          return el('tr', {}, el('td', {}, t.name),
            el('td', {}, P.fmt(t.end), ' ', t.placeholder && P.placeholderTag()),
            el('td', {}, t.received ? el('span', { class: 'status status--received' }, 'Received') : P.chip(t.status)));
        }))),
      a.received.length > 0 && el('div', { class: 'got' }, el('h4', {}, 'Received from client'),
        el('ul', {}, a.received.map(function (r) { return el('li', {}, P.fmt(r.date) + ': ' + r.name); }))));
  }

  function render(box, project) {
    var old = box.querySelector('.tl-box'), scroll = old && old.scrollLeft;
    var timeline = el('div', { class: 'tl-box', tabindex: '0', role: 'region', 'aria-label': 'Schedule timeline, scrolls sideways' });
    box.replaceChildren(
      el('div', {}, project.demo && el('p', { class: 'demo-note' }, 'Demo with made-up names and dates.')),
      el('section', { class: 'hero' },
        el('span', { class: 'hero__eyebrow' }, project.client.name),
        el('h1', { class: 'hero__title' }, project.name),
        el('p', { class: 'hero__lede' }, project.summary)),
      section('overview', 'Overview', overview(project)),
      section('schedule', 'Schedule', timeline, legend(),
        el('div', { class: 'actions' }, el('button', {
          type: 'button', class: 'btn', onclick: function () { PortalExport.download(project); }
        }, 'Export to Excel'))),
      section('assets', 'Assets', el('div', { class: 'assets' }, project.assets.map(asset))));
    box.hidden = false;
    PortalTimeline.render(timeline, project, !old);
    if (old) timeline.scrollLeft = scroll;
  }

  /* Menu links scroll without touching the address, which holds the client's link. */
  document.querySelectorAll('[data-scroll]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var target = document.getElementById(a.dataset.scroll);
      if (target) target.scrollIntoView();
    });
  });

  return { render: render };
})();
