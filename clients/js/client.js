/* The client page: shows the projects shared with this login. */
import { start } from './login.js';

const $ = (id) => document.getElementById(id);
let chosen = new URLSearchParams(location.search).get('project');
let list = [];

function show() {
  const project = list.find((p) => p.id === chosen) || list[0];
  $('empty').hidden = !!project;
  $('portal').hidden = !project;
  $('choose').hidden = list.length < 2;
  if (!project) return $('portal').replaceChildren();
  chosen = project.id;
  $('project').replaceChildren(...list.map((p) => Portal.el('option', { value: p.id, selected: p === project }, p.name)));
  $('admin-link').href = 'admin/?project=' + chosen;
  PortalView.render($('portal'), project);
}

$('project').addEventListener('change', function () { chosen = this.value; show(); });

start(({ admin, projects }) => {
  list = projects;
  $('admin-item').hidden = !admin;
  show();
});
