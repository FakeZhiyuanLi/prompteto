// prompteto: a tiny, dependency-free browser for data/prompts.json

const STAGES = [
  { id: 'interview', label: 'Interview' },
  { id: 'plan', label: 'Plan & spec' },
  { id: 'build', label: 'Build & loop' },
  { id: 'test', label: 'Test & TDD' },
  { id: 'debug', label: 'Debug' },
  { id: 'review', label: 'Review & verify' },
  { id: 'context', label: 'Context & memory' },
  { id: 'rules', label: 'Rules files' },
  { id: 'ship', label: 'Git & ship' },
  { id: 'write', label: 'Writing' },
];
const STAGE = Object.fromEntries(STAGES.map((s) => [s.id, s]));

const KINDS = {
  prompt: 'Prompt',
  skill: 'Skill',
  rules: 'Rules file',
  command: 'Command',
  workflow: 'Workflow',
  collection: 'Collection',
  'tool-spec': 'Tool spec',
};

const LINK_LABEL = { x: 'X', github: 'GH', site: '↗' };
const LINK_TITLE = { x: 'X', github: 'GitHub', site: 'Website' };

const state = { view: 'prompts', q: '', stage: '', kind: '', by: '', sort: 'curated', open: '' };
const data = { people: [], prompts: [], person: {}, prompt: {}, order: [] };
let visible = [];
let lastFocus = null;

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

// ── Data ──────────────────────────────────────────────
async function load() {
  const [people, prompts] = await Promise.all([
    fetch('data/people.json').then((r) => r.json()),
    fetch('data/prompts.json').then((r) => r.json()),
  ]);
  data.people = people;
  data.prompts = prompts;
  people.forEach((p) => { data.person[p.id] = p; p.count = 0; });
  prompts.forEach((p, i) => {
    data.prompt[p.id] = p;
    p._i = i;
    const who = data.person[p.author];
    if (who) who.count++;
    p._hay = norm([
      p.title, p.summary, ...(p.points || []), ...(p.techniques || []), ...(p.tools || []),
      who?.name, who?.handle, KINDS[p.kind], ...(p.stages || []).map((s) => STAGE[s]?.label),
      p.quote, p.source?.label, p.derived?.by,
    ].join(' \n '));
    p._title = norm(p.title);
  });
}

// ── URL state ─────────────────────────────────────────
function readURL() {
  const u = new URLSearchParams(location.search);
  state.view = u.get('view') === 'people' ? 'people' : 'prompts';
  state.q = u.get('q') || '';
  state.stage = STAGE[u.get('stage')] ? u.get('stage') : '';
  state.kind = KINDS[u.get('kind')] ? u.get('kind') : '';
  state.by = data.person[u.get('by')] ? u.get('by') : '';
  state.sort = ['curated', 'newest', 'author', 'title'].includes(u.get('sort')) ? u.get('sort') : 'curated';
  state.open = data.prompt[u.get('p')] ? u.get('p') : '';
}
function writeURL(push = false) {
  const u = new URLSearchParams();
  if (state.view === 'people') u.set('view', 'people');
  if (state.q) u.set('q', state.q);
  if (state.stage) u.set('stage', state.stage);
  if (state.kind) u.set('kind', state.kind);
  if (state.by) u.set('by', state.by);
  if (state.sort !== 'curated') u.set('sort', state.sort);
  if (state.open) u.set('p', state.open);
  const url = location.pathname + (u.toString() ? `?${u}` : '');
  history[push ? 'pushState' : 'replaceState'](null, '', url);
}

// ── Filtering ─────────────────────────────────────────
function matches(p, { skip } = {}) {
  if (skip !== 'stage' && state.stage && !p.stages.includes(state.stage)) return false;
  if (skip !== 'kind' && state.kind && p.kind !== state.kind) return false;
  if (skip !== 'by' && state.by && p.author !== state.by) return false;
  if (state.q) {
    const terms = norm(state.q).split(/\s+/).filter(Boolean);
    if (!terms.every((t) => p._hay.includes(t))) return false;
  }
  return true;
}
function score(p) {
  if (!state.q) return 0;
  const terms = norm(state.q).split(/\s+/).filter(Boolean);
  return terms.reduce((s, t) => s + (p._title.includes(t) ? 3 : 0) + (norm(data.person[p.author]?.name).includes(t) ? 2 : 0), 0);
}
const dateKey = (p) => (p.date ? p.date.padEnd(10, '-00') : '0000');
function sortList(list) {
  const byName = (p) => norm(data.person[p.author]?.name);
  const sorters = {
    curated: (a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || a._i - b._i,
    newest: (a, b) => dateKey(b).localeCompare(dateKey(a)) || a._i - b._i,
    author: (a, b) => byName(a).localeCompare(byName(b)) || a._i - b._i,
    title: (a, b) => a._title.localeCompare(b._title),
  };
  const out = [...list].sort(sorters[state.sort]);
  if (state.q) out.sort((a, b) => score(b) - score(a));
  return out;
}

// ── Helpers ───────────────────────────────────────────
function initials(name) {
  return name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
}
function avatar(person, size = '') {
  if (!person) return '';
  return `<span class="avatar ${size}" data-initials="${esc(initials(person.name))}">${person.avatar ? `<img src="${esc(person.avatar)}${person.avatar.includes('github.com') ? '?size=96' : ''}" alt="" loading="lazy" decoding="async" onerror="this.parentElement.textContent=this.parentElement.dataset.initials">` : esc(initials(person.name))}</span>`;
}
function fmtDate(d) {
  if (!d) return '';
  const [y, m, day] = d.split('-');
  if (!m) return y;
  const mon = new Date(Date.UTC(+y, +m - 1, 1)).toLocaleString('en', { month: 'short', timeZone: 'UTC' });
  return day ? `${mon} ${+day}, ${y}` : `${mon} ${y}`;
}
function highlight(text) {
  const safe = esc(text);
  if (!state.q) return safe;
  const terms = state.q.trim().split(/\s+/).filter((t) => t.length > 1).map((t) => esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!terms.length) return safe;
  return safe.replace(new RegExp(`(${terms.join('|')})`, 'gi'), '<mark>$1</mark>');
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 1600);
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
}

// ── Rendering: prompts view ───────────────────────────
function renderRail() {
  const people = [...data.people].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  $('#rail').innerHTML = people.map((p) => `
    <button type="button" class="person-chip" data-by="${esc(p.id)}" aria-pressed="${state.by === p.id}" title="${esc(p.bio)}">
      ${avatar(p, 'sm')}<span>${esc(p.name)}</span><span class="n">${p.count}</span>
    </button>`).join('');
  const on = $('#rail [aria-pressed="true"]');
  if (on) {
    const rail = $('#rail');
    const left = on.offsetLeft - rail.offsetLeft;
    if (left < rail.scrollLeft || left + on.offsetWidth > rail.scrollLeft + rail.clientWidth * 0.9) {
      rail.scrollTo({ left: Math.max(0, left - 24), behavior: 'smooth' });
    }
  }
}

function renderStages() {
  const base = data.prompts.filter((p) => matches(p, { skip: 'stage' }));
  const count = (id) => base.filter((p) => p.stages.includes(id)).length;
  $('#stages').innerHTML = `
    <button type="button" class="stage-chip" data-stage="" aria-pressed="${!state.stage}">All stages <span class="n">${base.length}</span></button>
    ${STAGES.map((s) => {
      const n = count(s.id);
      return `<button type="button" class="stage-chip" data-stage="${s.id}" aria-pressed="${state.stage === s.id}" ${n || state.stage === s.id ? '' : 'disabled'}>
        <span class="dot" style="--c: var(--s-${s.id})"></span>${esc(s.label)} <span class="n">${n}</span></button>`;
    }).join('')}`;
}

function renderStatus() {
  const chips = [];
  if (state.q) chips.push(['q', `“${state.q}”`]);
  if (state.by) chips.push(['by', data.person[state.by].name]);
  if (state.stage) chips.push(['stage', STAGE[state.stage].label]);
  if (state.kind) chips.push(['kind', KINDS[state.kind]]);
  const n = visible.length;
  $('#status').innerHTML = chips.length
    ? `<span><strong>${n}</strong> of ${data.prompts.length} match</span>
       ${chips.map(([k, v]) => `<button type="button" class="pill-x" data-clear="${k}" aria-label="Remove filter ${esc(v)}">${esc(v)}<span aria-hidden="true">×</span></button>`).join('')}
       <button type="button" class="link-btn" data-clear="all">Clear all</button>`
    : `<span><strong>${n}</strong> prompts, skills and rules files · essentials first</span>`;
}

function cardHTML(p, i) {
  const who = data.person[p.author];
  return `
  <article class="card ${p.featured ? 'featured' : ''}" tabindex="0" role="button" data-open="${esc(p.id)}" style="--i:${Math.min(i, 24)}" aria-label="${esc(p.title)} by ${esc(who?.name)}">
    <div class="card-top">
      <span class="kind">${esc(KINDS[p.kind])}</span>
      ${p.date ? `<span class="sep">·</span><span>${esc(fmtDate(p.date))}</span>` : ''}
      ${p.featured ? '<span class="ess">Essential</span>' : ''}
    </div>
    <h3>${highlight(p.title)}</h3>
    <p class="sum">${highlight(p.summary)}</p>
    ${p.quote ? `<blockquote>${esc(p.quote)}</blockquote>` : ''}
    <div class="card-foot">
      ${avatar(who, 'sm')}
      <span class="who">${esc(who?.name)}${p.derived ? ' <span style="color:var(--faint);font-weight:400">· inspired</span>' : ''}</span>
      <span class="dots" aria-label="Stages: ${esc(p.stages.map((s) => STAGE[s]?.label).join(', '))}">
        ${p.stages.map((s) => `<span class="dot" title="${esc(STAGE[s]?.label)}" style="--c: var(--s-${s})"></span>`).join('')}
      </span>
    </div>
  </article>`;
}

function renderGrid() {
  visible = sortList(data.prompts.filter((p) => matches(p)));
  $('#grid').innerHTML = visible.length
    ? visible.map(cardHTML).join('')
    : `<div class="empty"><h3>Nothing here yet.</h3><p>No prompt matches those filters. <button type="button" class="link-btn" data-clear="all">Clear filters</button></p></div>`;
}

// ── Rendering: people view ────────────────────────────
function renderPeople() {
  const people = [...data.people].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  $('#people-grid').innerHTML = people.map((p) => `
    <article class="person">
      <div class="person-head">
        ${avatar(p, 'lg')}
        <div><h3>${esc(p.name)}</h3><div class="handle">@${esc(p.handle)}</div></div>
      </div>
      <p>${esc(p.bio)}</p>
      <div class="tags">${(p.known_for || []).map((k) => `<button type="button" class="tag" data-search="${esc(k)}">${esc(k)}</button>`).join('')}</div>
      <div class="person-foot">
        ${Object.entries(p.links || {}).map(([k, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(LINK_TITLE[k] || k)}</a>`).join('')}
        <button type="button" class="btn" data-by-view="${esc(p.id)}">${p.count} prompt${p.count === 1 ? '' : 's'} →</button>
      </div>
    </article>`).join('');
}

// ── Rendering: drawer ─────────────────────────────────
function renderDrawer() {
  const drawer = $('#drawer');
  const scrim = $('#scrim');
  const p = data.prompt[state.open];
  if (!p) {
    if (!drawer.hidden) {
      drawer.hidden = true; scrim.hidden = true;
      document.body.classList.remove('locked');
      lastFocus?.focus?.();
    }
    return;
  }
  const who = data.person[p.author];
  const list = visible.some((v) => v.id === p.id) ? visible : sortList(data.prompts);
  const idx = list.findIndex((v) => v.id === p.id);
  const more = data.prompts.filter((x) => x.author === p.author && x.id !== p.id);
  const host = (() => { try { return new URL(p.source.url).hostname.replace(/^www\./, ''); } catch { return ''; } })();

  drawer.innerHTML = `
    <div class="drawer-bar">
      <span class="pos">${idx + 1} / ${list.length}</span>
      <button type="button" class="icon-btn" data-nav-rel="-1" aria-label="Previous prompt" title="Previous (←)" ${idx <= 0 ? 'disabled' : ''}>←</button>
      <button type="button" class="icon-btn" data-nav-rel="1" aria-label="Next prompt" title="Next (→)" ${idx >= list.length - 1 ? 'disabled' : ''}>→</button>
      <button type="button" class="icon-btn" data-copy-link aria-label="Copy link to this prompt" title="Copy link">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>
      </button>
      <button type="button" class="icon-btn" data-close aria-label="Close" title="Close (Esc)">✕</button>
    </div>
    <div class="drawer-body">
      <div class="meta-top">
        <span class="kind-tag">${esc(KINDS[p.kind])}</span>
        ${p.stages.map((s) => `<button type="button" class="stage-tag" data-stage-jump="${s}"><span class="dot" style="--c: var(--s-${s})"></span>${esc(STAGE[s]?.label)}</button>`).join('')}
      </div>
      <h2 id="drawer-title">${esc(p.title)}</h2>

      <div class="byline">
        ${avatar(who, 'md')}
        <div>
          <button type="button" class="who" data-by-view="${esc(who.id)}">${esc(who.name)}</button>
          <div class="bio">${esc(who.known_for?.slice(0, 3).join(' · '))}</div>
        </div>
        <div class="links">
          ${Object.entries(who.links || {}).map(([k, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener" title="${esc(LINK_TITLE[k] || k)}">${esc(LINK_LABEL[k] || '↗')}</a>`).join('')}
        </div>
      </div>

      ${p.derived ? `<p class="notice"><strong>Inspired by, not written by, ${esc(who.name)}.</strong> ${esc(p.derived.note)} Packaged by ${esc(p.derived.by)}.${p.derived.original ? ` <a href="${esc(p.derived.original)}" target="_blank" rel="noopener">See the original post ↗</a>` : ''}</p>` : ''}

      <p class="summary">${esc(p.summary)}</p>

      <h4>What it tells the agent</h4>
      <ol class="points">${p.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>

      ${p.quote ? `<blockquote class="bigquote"><span class="q">${esc(p.quote)}</span><cite>from the original · ${esc(p.source.label)}</cite></blockquote>` : ''}

      ${p.starter ? `
        <h4>Starter prompt</h4>
        <div class="starter">
          <div class="starter-head">prompteto distillation<button type="button" class="copy" data-copy-starter>
            <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M8 8h11v11H8zM5 16V5h11"/></svg>Copy</button></div>
          <pre>${esc(p.starter)}</pre>
        </div>
        <p class="fineprint">Our own condensed wording of the idea, for quick use. The original has the full nuance; read it.</p>` : ''}

      <h4>Techniques</h4>
      <div class="tags">${p.techniques.map((t) => `<button type="button" class="tag" data-search="${esc(t)}">${esc(t)}</button>`).join('')}</div>

      ${p.notes ? `<h4>Note</h4><p class="fineprint" style="font-size:13.5px">${esc(p.notes)}</p>` : ''}

      <h4>Details</h4>
      <dl class="meta">
        <dt>Source</dt><dd><a href="${esc(p.source.url)}" target="_blank" rel="noopener">${esc(p.source.label)}</a></dd>
        <dt>Works with</dt><dd>${esc(p.tools.join(', '))}</dd>
        ${p.date ? `<dt>Published</dt><dd>${esc(fmtDate(p.date))}</dd>` : ''}
        <dt>License</dt><dd>${esc(p.license || 'Not stated: link and quote, don\'t copy')}</dd>
      </dl>

      <div class="cta">
        <a class="btn primary" href="${esc(p.source.url)}" target="_blank" rel="noopener">Read the original on ${esc(host)} ↗</a>
        ${p.starter ? '<button type="button" class="btn" data-copy-starter>Copy starter</button>' : ''}
      </div>

      ${more.length ? `
        <h4>More from ${esc(who.name)}</h4>
        <div class="more">${more.map((m) => `<button type="button" data-open="${esc(m.id)}">${esc(m.title)}<span class="k">${esc(KINDS[m.kind])}</span></button>`).join('')}</div>` : ''}
    </div>`;

  hydrateAvatars(drawer);
  if (drawer.hidden) {
    lastFocus = document.activeElement;
    drawer.hidden = false; scrim.hidden = false;
    document.body.classList.add('locked');
  }
  drawer.scrollTop = 0;
  drawer.focus({ preventScroll: true });
}

function hydrateAvatars(root = document) {
  root.querySelectorAll('.avatar img').forEach((img) => {
    if (img.dataset.bound) return;
    img.dataset.bound = '1';
    img.addEventListener('error', () => {
      const span = img.parentElement;
      span.textContent = span.dataset.initials;
    }, { once: true });
  });
}

// ── Orchestration ─────────────────────────────────────
function render() {
  document.querySelectorAll('[data-nav]').forEach((el) => {
    if (el.classList.contains('nav-link')) el.setAttribute('aria-current', el.dataset.nav === state.view ? 'page' : 'false');
  });
  $('#view-prompts').hidden = state.view !== 'prompts';
  $('#view-people').hidden = state.view !== 'people';
  $('.hero').hidden = state.view !== 'prompts';
  const key = JSON.stringify([state.view, state.q, state.stage, state.kind, state.by, state.sort]);
  if (key !== render._key) {
    render._key = key;
    if (state.view === 'prompts') {
      renderRail(); renderStages(); renderGrid(); renderStatus();
    } else {
      renderPeople();
    }
    hydrateAvatars();
  }
  renderDrawer();
  $('#q').value = state.q;
  $('#kind').value = state.kind;
  $('#sort').value = state.sort;
}

function update(patch, { push = false, scroll = false } = {}) {
  Object.assign(state, patch);
  writeURL(push);
  render();
  if (scroll) {
    const top = $('#rail').getBoundingClientRect().top + window.scrollY - 70;
    if (window.scrollY > top) window.scrollTo({ top, behavior: 'smooth' });
  }
}

function open(id) { update({ open: id }, { push: !state.open }); }
function step(dir) {
  const list = visible.some((v) => v.id === state.open) ? visible : sortList(data.prompts);
  const i = list.findIndex((v) => v.id === state.open);
  const next = list[i + dir];
  if (next) update({ open: next.id });
}

function bind() {
  let qTimer;
  $('#q').addEventListener('input', (e) => {
    clearTimeout(qTimer);
    const v = e.target.value;
    qTimer = setTimeout(() => update({ q: v.trim() ? v : '' }), 90);
  });
  $('#kind').addEventListener('change', (e) => update({ kind: e.target.value }));
  $('#sort').addEventListener('change', (e) => update({ sort: e.target.value }));
  $('#kind').innerHTML = '<option value="">All types</option>' + Object.entries(KINDS)
    .filter(([k]) => data.prompts.some((p) => p.kind === k))
    .map(([k, v]) => `<option value="${k}">${v}s</option>`).join('');

  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, [data-open], a[data-nav]');
    if (!t) {
      if (e.target.id === 'scrim') update({ open: '' });
      return;
    }
    const d = t.dataset;
    if (d.nav) { e.preventDefault(); update({ view: d.nav, open: '' }, { push: true }); window.scrollTo({ top: 0 }); return; }
    if (d.open) { open(d.open); return; }
    if (d.by !== undefined) { update({ by: state.by === d.by ? '' : d.by }, { scroll: true }); return; }
    if (d.stage !== undefined) { update({ stage: d.stage === state.stage ? '' : d.stage }, { scroll: true }); return; }
    if (d.clear) {
      update(d.clear === 'all' ? { q: '', stage: '', kind: '', by: '' } : { [d.clear]: '' });
      return;
    }
    if (d.byView) { update({ view: 'prompts', by: d.byView, open: '', q: '', stage: '', kind: '' }, { push: true }); window.scrollTo({ top: 0 }); return; }
    if (d.stageJump) { update({ view: 'prompts', stage: d.stageJump, open: '' }, { scroll: true }); return; }
    if (d.search) { update({ view: 'prompts', q: d.search, open: '', stage: '', kind: '', by: '' }, { scroll: true }); return; }
    if ('close' in d) { update({ open: '' }); return; }
    if (d.navRel) { step(+d.navRel); return; }
    if ('copyStarter' in d) { copy(data.prompt[state.open].starter); toast('Starter prompt copied'); return; }
    if ('copyLink' in d) { copy(location.href); toast('Link copied'); return; }
    if (t.id === 'theme-toggle') { toggleTheme(); }
  });

  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select') ) {
      if (e.key === 'Escape' && e.target.id === 'q') { e.target.blur(); if (state.q) update({ q: '' }); }
      return;
    }
    const card = e.target.closest?.('.card');
    if (card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(card.dataset.open); return; }
    if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && !state.open) {
      e.preventDefault();
      if (state.view !== 'prompts') update({ view: 'prompts' });
      $('#q').focus(); $('#q').select();
      return;
    }
    if (!state.open) return;
    if (e.key === 'Escape') update({ open: '' });
    else if (e.key === 'ArrowRight' || e.key === 'j') step(1);
    else if (e.key === 'ArrowLeft' || e.key === 'k') step(-1);
    else if (e.key === 'c' && !e.metaKey && !e.ctrlKey && data.prompt[state.open].starter) { copy(data.prompt[state.open].starter); toast('Starter prompt copied'); }
    else if (e.key === 'Tab') trapFocus(e);
  });

  window.addEventListener('popstate', () => { readURL(); render(); });
  const bar = $('.topbar');
  window.addEventListener('scroll', () => bar.classList.toggle('scrolled', window.scrollY > 8), { passive: true });
}

function trapFocus(e) {
  const f = [...$('#drawer').querySelectorAll('button:not([disabled]), a[href]')];
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && (document.activeElement === first || document.activeElement === $('#drawer'))) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

function toggleTheme() {
  const root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = dark ? 'light' : 'dark';
  localStorage.setItem('prompteto-theme', root.dataset.theme);
}

// ── Boot ──────────────────────────────────────────────
(async function main() {
  try {
    await load();
  } catch (err) {
    $('#grid').innerHTML = `<div class="empty"><h3>Couldn't load the index.</h3><p>Serve this folder over HTTP (for example <code>python3 -m http.server</code>) rather than opening the file directly.</p></div>`;
    console.error(err);
    return;
  }
  const engineers = data.people.length;
  $('#hero-stats').innerHTML = `<b>${data.prompts.length}</b> prompts · <b>${engineers}</b> engineers · <b>${STAGES.length}</b> stages of the work`;
  readURL();
  bind();
  render();
})();
