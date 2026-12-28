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

// ---------- Pesquisar no telemóvel: a caixa fica em cima e os resultados logo por baixo ----------
let from = null;
const searching = () => root.classList.contains('searching');
function open() {
  if (searching() || !small.matches) return;
  from = location.hash;
  root.classList.add('searching');
  // Assim o botão "voltar" do telemóvel fecha a pesquisa em vez de sair da página.
  history.pushState({ search: true }, '');
  scrollTo({ top: 0, behavior: 'instant' });
}
function close() {
  if (!searching()) return;
  root.classList.remove('searching');
  q.blur();
  form.scrollIntoView({ block: 'start', behavior: 'instant' });
}
// Só no fim do toque: se a página mudasse logo, o mesmo toque caía num dos resultados.
q.addEventListener('click', open);
q.addEventListener('input', () => {
  open();
  if (searching()) scrollTo({ top: 0, behavior: 'instant' });
  // No computador, sobe a página se os resultados estiverem fora da vista.
  else if (q.value && $('list').getBoundingClientRect().top > innerHeight * 0.6) form.scrollIntoView({ block: 'start', behavior: 'instant' });
});
$('wipe').onclick = () => { reset(q); q.focus(); if (searching()) scrollTo({ top: 0, behavior: 'instant' }); };
$('endSearch').onclick = () => { if (history.state?.search) history.back(); close(); };
addEventListener('popstate', () => { if (!history.state?.search && location.hash === from) close(); });
small.addEventListener('change', () => { if (!small.matches) close(); });
$('list').addEventListener('click', () => { if (document.activeElement === q) q.blur(); }, true);
// Ao percorrer os resultados, o teclado sai da frente.
$('list').addEventListener('touchmove', () => { if (document.activeElement === q) q.blur(); }, { passive: true });
}
