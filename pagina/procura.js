'use strict';
// Pesquisa e filtros, iguais nas séries e nos filmes. As páginas avisam com o evento "desenhada" quando a lista muda.
{
const $ = (i) => document.getElementById(i);
const form = $('filters'), q = $('q'), root = document.documentElement;
const small = matchMedia('(max-width: 699px)');
const X = '<svg viewBox="0 0 22 22" width="16" height="16" aria-hidden="true"><path d="M4 4l14 14M18 4L4 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
const changed = () => form.dispatchEvent(new Event('input', { bubbles: true }));

// ---------- Um botão por filtro ativo, para tirar só esse ----------
const NAME = { min: 'Média de ' };
function active() {
  const list = [];
  if (q.value.trim()) list.push([q, `“${q.value.trim()}”`]);
  for (const s of form.querySelectorAll('select')) if (s.id !== 'sort' && s.selectedIndex > 0) list.push([s, (NAME[s.id] || '') + s.selectedOptions[0].text.replace(/ \(\d+\)$/, '')]);
  for (const c of form.querySelectorAll('input[type=checkbox]')) if (c.checked) list.push([c, c.parentElement.textContent.trim()]);
  return list;
}
function reset(field) {
  if (field.type === 'checkbox') field.checked = false;
  else if (field === q) q.value = '';
  else field.selectedIndex = 0;
  changed();
}
const chips = document.createElement('ul');
chips.id = 'chips';
chips.setAttribute('aria-label', 'Filtros ativos');
document.querySelector('.bar').after(chips);
document.addEventListener('desenhada', () => {
  const list = active();
  chips.hidden = !list.length;
  chips.replaceChildren(...list.map(([field, label], n) => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', 'Tirar o filtro ' + label);
    b.append(Object.assign(document.createElement('span'), { textContent: label }));
    b.insertAdjacentHTML('beforeend', X);
    b.onclick = () => {
      reset(field);
      (chips.querySelectorAll('button')[Math.min(n, list.length - 2)] || document.querySelector('main')).focus({ preventScroll: true });
    };
    if (field === q) li.className = 'text-chip';
    li.append(b);
    return li;
  }));
  $('clear').hidden = list.length < 2;
  $('wipe').hidden = !q.value;
});

// ---------- Resultados em pequenino, logo por baixo da caixa ----------
const hits = $('hits'), box = q.closest('.search'), view = window.visualViewport;
const MAX = 20;
let typing = false;
const searching = () => root.classList.contains('searching');
function drawHits() {
  const text = q.value.trim(), on = (typing || searching()) && text && window.sugestoes;
  hits.hidden = !on;
  $('hitCount').textContent = '';
  if (!on) return;
  const list = window.sugestoes(), filtered = active().some(([f]) => f !== q);
  hits.innerHTML = list.slice(0, MAX).map((h) => `<a href="${h.href}"><span class="cover">${h.cover()}</span><span><b>${h.title}</b><small>${h.note}</small></span></a>`).join('')
    + (list.length ? `<button type="button" class="text" data-all>${list.length === 1 ? 'Ver na lista' : `Ver os ${list.length} na lista`}</button>` : `<p>Não encontrei nada com esse nome${filtered ? ' e com estes filtros' : ''}.</p>`)
    + (filtered ? '<button type="button" class="text" data-free>Procurar sem os outros filtros</button>' : '');
  hits.scrollTop = 0;
  $('hitCount').textContent = list.length === 1 ? '1 resultado' : list.length + ' resultados';
  fit();
}
// A lista acaba onde começa o teclado, para nada ficar escondido atrás dele.
function fit() {
  if (hits.hidden) return;
  const h = view ? view.height : innerHeight, top = hits.getBoundingClientRect().top - (view ? view.offsetTop : 0);
  hits.style.maxHeight = searching() ? Math.max(120, h - top) + 'px' : '';
}
view?.addEventListener('resize', fit);
view?.addEventListener('scroll', fit);
document.addEventListener('desenhada', drawHits);
hits.addEventListener('click', (e) => {
  if (e.target.closest('a')) { q.blur(); if (!searching()) hide(); }
  else if (e.target.closest('[data-all]')) toList();
  else if (e.target.closest('[data-free]')) { active().forEach(([f]) => { if (f !== q) f.type === 'checkbox' ? f.checked = false : f.selectedIndex = 0; }); changed(); q.focus(); }
});
// Ao percorrer os resultados, o teclado sai da frente.
hits.addEventListener('touchmove', () => q.blur(), { passive: true });
function hide() { typing = false; drawHits(); }
for (const type of ['pointerdown', 'focusin']) document.addEventListener(type, (e) => { if (typing && !searching() && !box.contains(e.target)) hide(); });
box.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !hits.hidden) { e.preventDefault(); if (searching()) leave(form); else { q.focus(); hide(); } }
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' || hits.hidden) return;
  const stops = [q, ...hits.querySelectorAll('a, button')], next = stops.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
  if (stops[next]) { e.preventDefault(); stops[next].focus(); }
});

// ---------- No telemóvel, a caixa vai para o topo e fica só a pesquisa ----------
let from = null, goal = null;
function open() {
  typing = true;
  if (!searching() && small.matches) {
    from = location.hash;
    root.classList.add('searching');
    // Assim o botão "voltar" do telemóvel fecha a pesquisa em vez de sair da página.
    history.pushState({ search: true }, '');
  }
  if (searching()) scrollTo({ top: 0, behavior: 'instant' });
  drawHits();
}
function close(target = form) {
  if (searching()) { root.classList.remove('searching'); q.blur(); }
  hide();
  target.scrollIntoView({ block: 'start', behavior: 'instant' });
}
function leave(target) {
  if (searching() && history.state?.search) { goal = target; history.back(); } else close(target);
}
const toList = () => { q.blur(); leave(document.querySelector('.bar')); };
// Só no fim do toque: se a página mudasse logo, o mesmo toque caía num dos resultados.
q.addEventListener('click', open);
// Antes de a página voltar a desenhar a lista.
q.addEventListener('input', () => {
  open();
  // No computador, sobe a página se a lista não couber por baixo da caixa.
  if (!searching() && q.value && q.getBoundingClientRect().bottom > innerHeight * 0.5) form.scrollIntoView({ block: 'start', behavior: 'instant' });
});
form.addEventListener('submit', () => { if (q.value.trim()) toList(); });
$('wipe').onclick = () => { reset(q); q.focus(); open(); };
$('endSearch').onclick = () => leave(form);
addEventListener('popstate', () => {
  if (!searching() || history.state?.search || location.hash !== from) return;
  const target = goal || form;
  goal = null;
  close(target);
  // O browser repõe a posição antiga ao voltar atrás; a nossa fica por último.
  setTimeout(() => target.scrollIntoView({ block: 'start', behavior: 'instant' }), 60);
});
small.addEventListener('change', () => { if (!small.matches && searching()) close(); });

// ---------- Página aberta há muito tempo: ao voltar a ela, traz a versão nova ----------
const version = (html) => /procura\.js\?v=(\d+)/.exec(html)?.[1];
const mine = version(document.documentElement.innerHTML);
let left = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { left = Date.now(); return; }
  if (!mine || Date.now() - left < 6e4) return;
  try {
    const now = version(await (await fetch(location.pathname, { cache: 'no-cache' })).text());
    if (now && now !== mine && !searching() && !active().length && !$('sheet').open) location.reload();
  } catch {}
});
}
