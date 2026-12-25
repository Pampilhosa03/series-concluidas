'use strict';
{
const $ = (i) => document.getElementById(i);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const DAY = 864e5;
const GENRES = { Comedy: 'Comédia', 'Sci-fi': 'Ficção científica', Action: 'Ação', Legal: 'Tribunal', Crime: 'Crime', Talk: 'Talk show', Fantasy: 'Fantasia', Horror: 'Terror', Animated: 'Animação', Documentary: 'Documentário', Food: 'Culinária', Mystery: 'Mistério', Adventure: 'Aventura', Thriller: 'Suspense', Medical: 'Médico', Supernatural: 'Sobrenatural', History: 'História', Historical: 'Histórico', Music: 'Música', Family: 'Família', Game: 'Concurso', 'Game Show': 'Concurso', Sports: 'Desporto', War: 'Guerra', Superhero: 'Super-heróis', News: 'Notícias', Variety: 'Variedades', Anthology: 'Antologia' };
const genres = (s) => (s.genre || '').split(/\s*\/\s*/).filter(Boolean);
const pt = (g) => GENRES[g] || g;
const isNew = (s) => s.added && Date.now() - new Date(s.added + 'T00:00') < 14 * DAY;
const id = (s) => s.path.replace(/^\/show\/|\/$/g, '').replace(/[^\w-]+/g, '-');
const years = (s) => (s.years || '').replace(' - ', '–');
const score = (s) => s.score.toFixed(1).replace('.', ',') + (s.sure ? '' : '?');
const cover = (s) => /^capas\/\d+\.(jpg|png)$/.test(s.cover || '') ? s.cover : '';
const size = (s) => s.episodes ? `${plural(s.seasons, 'temporada', 'temporadas')}, ${plural(s.episodes, 'episódio', 'episódios')}` : '';
const picture = (s, lazy) => cover(s) ? `<img src="${cover(s)}" width="210" height="295" alt=""${lazy ? ' loading="lazy" decoding="async"' : ''}>` : `<b aria-hidden="true">${esc(s.title)}</b>`;
let all = [], shown = [];

const card = (s, n) => {
  const marks = [s.score != null && `<b>${score(s)}</b> TVmaze`, s.critics != null && `<b>${+s.critics}%</b> críticos`].filter(Boolean);
  return `<li><a class="show" href="#${id(s)}"><span class="cover">${picture(s, n > 5)}${isNew(s) ? '<span class="new">Nova</span>' : ''}</span>
<h3>${esc(s.title)}</h3>
<p class="marks">${marks.join('<br>') || '<span class="none">Ainda sem nota</span>'}</p>
<p>${esc([s.network, s.episodes && plural(s.episodes, 'episódio', 'episódios')].filter(Boolean).join(', '))}</p></a></li>`;
};

const desc = (k) => (a, b) => (b[k] ?? -1) - (a[k] ?? -1);
const SORT = { recent: () => 0, score: desc('score'), critics: desc('critics'), audience: desc('audience'), short: (a, b) => (a.episodes ?? 1e9) - (b.episodes ?? 1e9) };
const active = () => $('q').value.trim() || $('genre').value || $('size').value || $('min').value !== '0' || $('fresh').checked;

function draw() {
  const q = plain($('q').value.trim()), genre = $('genre').value, min = +$('min').value;
  const [from, to] = ($('size').value || '0-0').split('-').map(Number);
  shown = all.filter((s) => (!q || plain(s.title).includes(q)) && (!genre || genres(s).includes(genre))
    && (!to || (s.episodes >= from && s.episodes <= to)) && (!min || s.score >= min)
    && (!$('fresh').checked || isNew(s))).sort(SORT[$('sort').value]);
  $('list').innerHTML = shown.map(card).join('') || '<li class="empty">Nenhuma série com estes filtros. Experimenta baixar a nota mínima ou escolher outro género.</li>';
  $('count').textContent = shown.length === all.length ? plural(all.length, 'série', 'séries') : `${shown.length} de ${all.length} séries`;
  $('clear').hidden = !active();
}

// ---------- Ficha, com link próprio ----------
const sheet = $('sheet');
function fill(s) {
  const q = encodeURIComponent;
  const info = s.imdb ? ['IMDb', `https://www.imdb.com/title/${q(s.imdb)}/`] : s.tvmaze ? ['TVmaze', `https://www.tvmaze.com/shows/${q(s.tvmaze)}`] : ['Procurar no IMDb', 'https://www.imdb.com/find/?s=tt&q=' + q(s.title)];
  const marks = [s.score != null && ['TVmaze, de 0 a 10', score(s)], s.critics != null && ['Críticos', +s.critics + '%'], s.audience != null && ['Público', +s.audience + '%']].filter(Boolean);
  $('sheetBody').innerHTML = `<article class="sheet"><div class="cover">${picture(s)}</div>
<div class="head"><h2 id="sheetTitle" tabindex="-1">${esc(s.title)}</h2>
<p>${esc([years(s), s.network].filter(Boolean).join(', '))}<br>${esc(genres(s).map(pt).join(', '))}${size(s) ? '<br>' + size(s) : ''}</p></div>
<div class="rest">${marks.length ? `<dl class="scores">${marks.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : '<p>Ainda sem nota.</p>'}
${s.sure === false ? '<p>A nota e o resumo podem ser de outra série com um nome parecido. Confirma no link.</p>' : ''}
${s.summary ? `<p lang="en">${esc(s.summary)}</p>` : ''}
<div class="links"><a class="button main" href="https://www.youtube.com/results?search_query=${q(`${s.title} ${s.year} official trailer`)}">Ver trailer</a>
<button type="button" id="shareShow">Partilhar</button><a class="button" href="${info[1]}">${info[0]}</a>${/^tv\/[\w-]+$/.test(s.rt || '') ? `<a class="button" href="https://www.rottentomatoes.com/${s.rt}">Rotten Tomatoes</a>` : ''}</div></div>
<button type="button" class="close" aria-label="Fechar"><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M4 4l14 14M18 4L4 18" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/></svg></button></article>`;
  sheet.querySelector('.close').onclick = () => sheet.close();
  $('shareShow').onclick = () => share(s.title, `${s.title} já acabou, dá para ver tudo de seguida.`, '#' + id(s));
}
function route() {
  const s = all.find((x) => '#' + id(x) === location.hash);
  if (!s) { if (sheet.open) sheet.close(); return; }
  fill(s);
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  $('sheetTitle').focus({ preventScroll: true });
  document.title = s.title + ' | Séries concluídas';
}
sheet.addEventListener('close', () => {
  document.title = 'Séries concluídas';
  if (all.some((x) => '#' + id(x) === location.hash)) history.replaceState(null, '', location.pathname + location.search);
});
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
addEventListener('hashchange', route);

// ---------- Partilhar ----------
let timer;
function toast(text) {
  // Dentro da ficha aberta, para não ficar tapado por ela.
  (sheet.open ? sheet : document.body).append($('toast'));
  $('toast').textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => { $('toast').textContent = ''; }, 3500);
}
async function share(title, text, hash) {
  const url = location.origin + location.pathname + hash;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast('Link copiado'); } catch { toast('Copia o link: ' + url); }
}
$('share').onclick = () => share('Séries concluídas', 'Séries que já acabaram, prontas para ver de seguida.', '');

// Escolhe entre as que estão à vista, de preferência com boa nota.
let last;
$('random').onclick = () => {
  const from = shown.length ? shown : all;
  const good = from.filter((s) => s.score >= 7);
  let pool = good.length > 1 ? good : from;
  if (pool.length > 1) pool = pool.filter((s) => s !== last);
  last = pool[Math.floor(Math.random() * pool.length)];
  location.hash = id(last);
};

$('filters').addEventListener('submit', (e) => { e.preventDefault(); document.activeElement.blur(); });
$('filters').addEventListener('input', draw);
$('clear').onclick = () => { const sort = $('sort').value; $('filters').reset(); $('sort').value = sort; draw(); $('q').focus(); };

(async () => {
  let data;
  try {
    const r = await fetch('series.json', { cache: 'no-cache' });
    if (!r.ok) throw Error(r.status);
    data = await r.json();
  } catch { $('count').textContent = 'Não consegui carregar as séries. Recarrega a página.'; return; }
  all = data.series;
  const count = {};
  for (const s of all) for (const g of genres(s)) count[g] = (count[g] || 0) + 1;
  for (const g of Object.keys(count).sort((a, b) => pt(a).localeCompare(pt(b), 'pt'))) $('genre').add(new Option(`${pt(g)} (${count[g]})`, g));
  $('freshBox').hidden = !all.some(isNew);
  $('wall').innerHTML = all.filter(cover).sort(SORT.score).slice(0, 20).map((s) => picture(s)).join('');
  const d = new Date(data.updated), old = Math.floor((Date.now() - d) / DAY);
  $('updated').textContent = `Notas atualizadas a ${d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })}. A lista é verificada de hora em hora.` + (old > 2 ? ` Atenção: já não atualiza há ${old} dias.` : '');
  $('random').disabled = false;
  draw();
  route();
})();
}
