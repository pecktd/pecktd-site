/* Draws a project's schedule as a scrolling timeline, one row per task. */
var PortalTimeline = (function () {
  var P = Portal, el = P.el;

  function render(box, project, scrollToToday) {
    var tasks = project.assets.flatMap(function (a) { return a.tasks; });
    var days = tasks.flatMap(function (t) { return [P.toDay(t.start), P.toDay(t.end)]; })
      .concat(project.milestones.map(function (m) { return P.toDay(m.date); }))
      .concat(project.assets.flatMap(function (a) { return a.received.map(function (r) { return P.toDay(r.date); }); }));
    if (!days.length) { box.textContent = 'Nothing scheduled yet.'; return; }
    var first = Math.min.apply(null, days) - 1, last = Math.max(Math.max.apply(null, days) + 2, first + 25);
    var count = last - first + 1, now = P.toDay(P.today());
    var px = count > 120 ? 6 : count > 50 ? 14 : 34;
    var keep = box.scrollLeft;

    function x(day) { return (day - first) * px; }
    function track() {
      return el('div', { class: 'tl__track' }, Array.prototype.slice.call(arguments));
    }
    function row(cls, label, content) {
      return el('div', { class: 'tl__row ' + cls }, el('div', { class: 'tl__label' }, label), content);
    }

    function square(day, text) {
      return el('span', { class: 'tl__got', role: 'img', 'aria-label': text, title: text,
        style: 'left:' + (x(day) + px / 2) + 'px' });
    }

    var months = [], dates = [], shade = [];
    for (var d = first; d <= last; d++) {
      var iso = P.fromDay(d), weekday = new Date(d * 86400000).getUTCDay();
      if (d === first || iso.slice(8) === '01') {
        months.push(el('span', { style: 'left:' + x(d) + 'px' }, P.MONTHS[iso.slice(5, 7) - 1] + ' ' + iso.slice(0, 4)));
      }
      if (px > 30 || weekday === 1) {
        dates.push(el('span', { class: d === now ? 'is-today' : null, style: 'left:' + x(d) + 'px;width:' + Math.max(px, 24) + 'px' }, String(Number(iso.slice(8)))));
      }
      if (weekday === 0 || weekday === 6) shade.push(el('i', { style: 'left:' + x(d) + 'px;width:' + px + 'px' }));
    }
    /* Drop the first month's label if the next one would overlap it. */
    if (months[1] && parseInt(months[1].style.left, 10) < 80) months.shift();

    var rows = [
      row('tl__row--months', '', track(months)),
      row('tl__row--dates', '', track(dates)),
      row('', 'Milestones', track(project.milestones.map(function (m) {
        var text = m.name + ', ' + P.fmt(m.date) + (m.placeholder ? ' (placeholder)' : '');
        return el('span', {
          class: 'tl__mile' + (m.placeholder ? ' is-ph' : ''), role: 'img', 'aria-label': text, title: text,
          style: 'left:' + (x(P.toDay(m.date)) + px / 2) + 'px'
        });
      })))
    ];
    project.assets.forEach(function (a) {
      rows.push(row('tl__row--asset', a.name, track()));
      a.tasks.forEach(function (t) {
        /* A delivery from the client is one day, drawn as a square. */
        if (t.received) {
          rows.push(row('', t.name, track(square(P.toDay(t.start), a.name + ', ' + t.name +
            (t.version ? ' ' + t.version : '') + ': received from client ' + P.fmt(t.start) + (t.placeholder ? ' (placeholder)' : '')))));
          return;
        }
        var width = (P.toDay(t.end) - P.toDay(t.start) + 1) * px;
        var text = a.name + ', ' + t.name + (t.version ? ' ' + t.version : '') + ': ' + P.fmt(t.start) + ' to ' + P.fmt(t.end) + ', ' +
          P.STATUS[t.status] + (t.placeholder ? ' (placeholder dates)' : '');
        rows.push(row('', t.name, track(el('span', {
          class: 'tl__bar status--' + t.status + (t.placeholder ? ' is-ph' : ''), role: 'img',
          'aria-label': text, title: text, style: 'left:' + x(P.toDay(t.start)) + 'px;width:' + width + 'px'
        }, width >= 64 && t.version))));
      });
      if (a.received.length) {
        rows.push(row('', 'From client', track(a.received.map(function (r) {
          return square(P.toDay(r.date), a.name + ', received from client: ' + r.name + ', ' + P.fmt(r.date));
        }))));
      }
    });

    var back = el('div', { class: 'tl__back', 'aria-hidden': 'true' }, shade,
      now >= first && now <= last && el('b', { style: 'left:' + (x(now) + px / 2) + 'px' }));
    box.replaceChildren(el('div', { class: 'tl', style: '--w:' + count * px + 'px' }, back, rows));
    box.scrollLeft = scrollToToday ? Math.max(0, x(now) - 90) : keep;
  }

  return { render: render };
})();
