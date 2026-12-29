/* Helpers shared by the client and admin pages. Dates are 'YYYY-MM-DD' strings. */
var Portal = (function () {
  var MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  var STATUS = {
    waiting: 'Waiting',
    in_progress: 'In progress',
    done: 'Done',
    approved: 'Approved'
  };

  /* Whole days since 1970, so time zones can't shift a date. */
  function toDay(iso) { return Date.parse(iso + 'T00:00:00Z') / 86400000; }
  function fromDay(n) { return new Date(n * 86400000).toISOString().slice(0, 10); }
  function today() {
    var d = new Date();
    return fromDay(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }
  function fmt(iso) {
    var p = iso.split('-');
    return Number(p[2]) + ' ' + MONTHS[p[1] - 1] + ' ' + p[0];
  }

  /* el('p', {class: 'x', onclick: fn}, 'text', child, ...) - text is never parsed as HTML */
  function el(tag, attrs) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (typeof v === 'function') node.addEventListener(k.slice(2), v);
      else if (v === true) node.setAttribute(k, '');
      else if (v !== false && v != null) node.setAttribute(k, v);
    });
    Array.prototype.slice.call(arguments, 2).flat(Infinity).forEach(function (c) {
      if (c != null && c !== false) node.append(c);
    });
    return node;
  }

  function chip(status) { return el('span', { class: 'status status--' + status }, STATUS[status]); }
  function placeholderTag() { return el('span', { class: 'ph' }, 'placeholder'); }

  function isFinished(task) { return task.status === 'done' || task.status === 'approved'; }

  /* The stage an asset is at: its first unfinished task. */
  function currentTask(asset) {
    return asset.tasks.find(function (t) { return !isFinished(t); }) || null;
  }

  return {
    MONTHS: MONTHS, STATUS: STATUS, toDay: toDay, fromDay: fromDay, today: today, fmt: fmt,
    el: el, chip: chip, placeholderTag: placeholderTag, isFinished: isFinished, currentTask: currentTask
  };
})();
