/* The admin page: edit a project, choose who can see it, and add projects from a file. */
import { start } from './login.js';
import { saveProject } from './cloud.js';

const P = Portal, el = P.el;
const $ = (id) => document.getElementById(id);
let chosen = new URLSearchParams(location.search).get('project');
let list = [], project = null, shown = '', saving = 0, queue = Promise.resolve();

function say(text, bad) {
  $('message').textContent = text;
  $('message').className = 'message' + (bad ? ' message--bad' : '');
}

/* Same text for the same data, whatever order the fields come in. */
function stamp(v) {
  return JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x);
}

/* Our own saves count at once, without waiting for Firebase to send them back. */
function keep(saved) {
  list = [...list.filter((p) => p.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name));
}

/* What the page shows after our edit. If someone else changed the project too, the saved copy differs
   from this, and refresh() draws it again. */
function expected(edit, updated) {
  const p = structuredClone(project);
  try { edit(p); } catch (e) { return ''; }
  p.updated_at = updated;
  return stamp(p);
}

/* edit(project) changes the newest copy. Saves run one after another. */
function save(what, edit, redraw) {
  const id = project.id;
  saving++;
  const run = queue.then(() => saveProject(id, (p) => {
    if (!p) throw new Error('the project no longer exists');
    edit(p);
    return p;
  }));
  queue = run.catch(() => {});
  return run.then((saved) => {
    saving--;
    keep(saved);
    if (project.id === id) {
      shown = expected(edit, saved.updated_at);
      project = saved;
      if (redraw) render();
    }
    say('Saved: ' + what);
    refresh();
  }, (e) => {
    saving--;
    say('Not saved: ' + (e.code === 'permission-denied' ? 'this login may not change projects' : e.message), true);
  });
}

function row(p, table, id) {
  const rows = table === 'milestones' ? p.milestones : p.assets.flatMap((a) => a[table]);
  const found = rows.find((r) => r.id === id);
  if (!found) throw new Error('it was removed by someone else. Reload the page');
  return found;
}

const goodDate = (v) => /^\d{4}-\d\d-\d\d$/.test(v) && v >= '2020-01-01' && v <= '2099-12-31' && !isNaN(P.toDay(v));
const field = (label, input) => el('label', { class: 'field' }, el('span', {}, label), input);
const box = (checked) => el('input', { type: 'checkbox', checked: !!checked });

/* Checks the whole row, so a wrong pair of dates is never saved. */
function taskRow(asset, t) {
  const start = el('input', { type: 'date', value: t.start }), end = el('input', { type: 'date', value: t.end });
  const ph = box(t.placeholder), version = el('input', { type: 'text', value: t.version || '' });
  const status = el('select', {}, Object.keys(P.STATUS).map((k) => el('option', { value: k, selected: k === t.status }, P.STATUS[k])));
  const name = asset.name + ', ' + t.name;
  const line = el('div', { class: 'edit', role: 'group', 'aria-label': name },
    el('strong', {}, t.name), field(t.received ? 'Received' : 'Start', start),
    t.received ? el('span') : field('End', end), t.received ? el('span') : field('Status', status),
    field('Version', version), field('Placeholder', ph));
  line.addEventListener('change', () => {
    if (t.received) end.value = start.value;
    const problem = !goodDate(start.value) || !goodDate(end.value) ? 'enter a full start and end date'
      : end.value < start.value ? 'the end date is before the start date' : '';
    line.classList.toggle('is-bad', !!problem);
    if (problem) return say('Not saved: ' + name + ': ' + problem, true);
    const patch = { start: start.value, end: end.value, status: status.value, version: version.value.trim(), placeholder: ph.checked };
    save(name, (p) => Object.assign(row(p, 'tasks', t.id), patch));
  });
  return line;
}

function dateRow(table, r, name, extra, patch) {
  const date = el('input', { type: 'date', value: r.date });
  const line = el('div', { class: 'edit', role: 'group', 'aria-label': name }, el('strong', {}, name), field('Date', date), extra);
  line.addEventListener('change', () => {
    const bad = !goodDate(date.value);
    line.classList.toggle('is-bad', bad);
    if (bad) return say('Not saved: ' + name + ': enter a full date', true);
    const next = { date: date.value, ...patch() };
    save(name, (p) => Object.assign(row(p, table, r.id), next));
  });
  return line;
}

function milestoneRow(m) {
  const ph = box(m.placeholder);
  return dateRow('milestones', m, m.name, field('Placeholder', ph), () => ({ placeholder: ph.checked }));
}

function receivedRow(asset, r) {
  const name = asset.name + ', ' + r.name;
  return dateRow('received', r, name, el('button', { type: 'button', class: 'btn', onclick: () => save('removed ' + name, (p) => {
    p.assets.forEach((a) => { a.received = a.received.filter((x) => x.id !== r.id); });
  }, true) }, 'Remove'), () => ({}));
}

function memberRow(uid) {
  return el('div', { class: 'member' }, el('code', {}, uid), el('button', { type: 'button', class: 'btn', onclick: () =>
    save('this login can no longer see ' + project.name, (p) => { p.members = p.members.filter((x) => x !== uid); }, true)
  }, 'Remove'));
}

function render() {
  shown = stamp(project);
  $('editor').hidden = !project;
  $('no-project').hidden = !!project;
  $('choose').hidden = list.length < 2;
  if (!project) return;
  $('project').replaceChildren(...list.map((p) => el('option', { value: p.id, selected: p.id === project.id }, p.name)));
  $('project-name').textContent = project.name;
  $('preview').href = '../?project=' + project.id;
  $('phase').value = project.phase;
  $('needs').value = project.needs;
  $('tasks').replaceChildren(...project.assets.flatMap((a) => [el('h3', {}, a.name), ...a.tasks.map((t) => taskRow(a, t))]));
  $('milestones').replaceChildren(...project.milestones.map(milestoneRow));
  $('received').replaceChildren(...project.assets.flatMap((a) => a.received.map((r) => receivedRow(a, r))));
  $('received-asset').replaceChildren(...project.assets.map((a) => el('option', { value: a.id }, a.name)));
  $('members').replaceChildren(...(project.members.length ? project.members.map(memberRow) : [el('p', {}, 'No client can see this project yet.')]));
}

/* Shows changes made elsewhere, but not while a field is being filled in. */
function refresh() {
  const latest = list.find((p) => p.id === chosen) || list[0] || null;
  if (saving || stamp(latest) === shown) return;
  if (project && latest && latest.id === project.id && $('editor').contains(document.activeElement) &&
      document.activeElement.matches('input, select, textarea')) return;
  project = latest;
  chosen = latest && latest.id;
  render();
}
document.addEventListener('focusout', () => setTimeout(refresh));

$('project').addEventListener('change', function () { chosen = this.value; this.blur(); refresh(); });
$('phase').addEventListener('change', function () { const v = this.value; save('current phase', (p) => { p.phase = v; }); });
$('needs').addEventListener('change', function () { const v = this.value; save('needed from the client', (p) => { p.needs = v; }); });
$('export').addEventListener('click', () => PortalExport.download(project));

$('received-date').value = P.today();
$('received-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const asset = $('received-asset').value;
  const item = { id: 'r' + Date.now(), name: $('received-name').value.trim(), date: $('received-date').value };
  if (!item.name) return say('Not added: type what you received', true);
  if (!goodDate(item.date)) return say('Not added: enter a full date', true);
  $('received-name').value = '';
  save('added ' + item.name, (p) => {
    const a = p.assets.find((x) => x.id === asset);
    a.received = [...a.received, item].sort((x, y) => (x.date < y.date ? -1 : 1));
  }, true);
});

$('member-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const uid = $('member').value.trim();
  if (!/^[A-Za-z0-9]{20,128}$/.test(uid)) return say('Not added: paste the User UID from Firebase, not the email', true);
  $('member').value = '';
  save('this login can now see ' + project.name, (p) => { p.members = [...new Set([...p.members, uid])]; }, true);
});

/* Project files: the same shape as a saved project, without who can see it. */
function readProject(text) {
  const f = JSON.parse(text);
  const need = (ok, what) => { if (!ok) throw new Error(what); };
  const str = (v) => (typeof v === 'string' ? v : '');
  const ids = new Set();
  const base = (r, kind) => {
    need(r && str(r.id) && str(r.name), 'a ' + kind + ' has no id or name');
    need(!ids.has(kind + r.id), 'two of its ' + kind + 's have the id ' + r.id);
    ids.add(kind + r.id);
    return { id: r.id, name: r.name };
  };
  const date = (v, name) => { need(goodDate(str(v)), name + ' has a wrong date'); return v; };
  need(/^[a-z0-9-]{1,40}$/.test(str(f.id)) && str(f.name) && Array.isArray(f.assets), 'it is not a project file');
  return {
    id: f.id, name: f.name, client: { name: str(f.client && f.client.name) },
    summary: str(f.summary), phase: str(f.phase), needs: str(f.needs),
    milestones: (f.milestones || []).map((m) => ({ ...base(m, 'milestone'), date: date(m.date, m.name), placeholder: !!m.placeholder })),
    assets: f.assets.map((a) => ({
      ...base(a, 'character'), type: str(a.type), color: /^#[0-9a-f]{6}$/i.test(a.color) ? a.color : '#0a246a',
      tasks: (a.tasks || []).map((t) => {
        need(P.STATUS[t.status], t.name + ' has an unknown status');
        need(date(t.start, t.name) <= date(t.end, t.name), t.name + ' ends before it starts');
        return { ...base(t, 'task'), start: t.start, end: t.end, status: t.status, version: str(t.version), placeholder: !!t.placeholder, received: !!t.received };
      }),
      received: (a.received || []).map((r) => ({ ...base(r, 'received item'), date: date(r.date, r.name) }))
    }))
  };
}

let picked = null;
$('file').addEventListener('change', async function () {
  picked = null;
  $('import').hidden = true;
  if (!this.files[0]) return;
  try {
    picked = readProject(await this.files[0].text());
  } catch (e) {
    return say('This file cannot be used: ' + (e instanceof SyntaxError ? 'it is not a project file' : e.message), true);
  }
  const old = list.some((p) => p.id === picked.id);
  $('import').textContent = (old ? 'Replace ' : 'Add ') + picked.name;
  $('import').hidden = false;
  say(old ? picked.name + ' is already here. Replacing it overwrites its schedule. Who can see it stays the same.'
    : 'Ready to add ' + picked.name + '.');
});
$('import').addEventListener('click', async () => {
  const next = picked;
  $('import').hidden = true;
  $('file').value = '';
  try {
    keep(await saveProject(next.id, (old) => ({ ...next, members: old ? old.members : [] })));
    chosen = next.id;
    refresh();
    say('Saved: ' + next.name);
  } catch (e) {
    say('Not saved: ' + (e.code === 'permission-denied' ? 'this login may not change projects' : e.message), true);
  }
});
$('backup').addEventListener('click', () => {
  const { members, ...copy } = project;
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json' })), download: project.id + '_' + P.today() + '.json' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
});

start(({ admin, projects }) => {
  $('admin').hidden = !admin;
  $('not-admin').hidden = admin;
  if (!admin) return;
  list = projects;
  if (!list.length) render();
  refresh();
});
