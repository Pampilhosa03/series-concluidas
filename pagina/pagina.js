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
const years = (s) => (s.years || '').replace(/^(\d+) - $/, 'desde $1').replace(' - ', '–');
const score = (s) => s.score.toFixed(1).replace('.', ',');
// Alguns finais incluem filmes ou regressos: só se mostra a data se bater com o ano em que a série acabou.
const lastDay = (s) => s.ended && Math.abs(+s.ended.slice(0, 4) - +(/(\d{4})$/.exec(s.years) || [0, s.year])[1]) <= 1;
const cover = (s) => /^capas\/\d+\.(jpg|png)$/.test(s.cover || '') ? s.cover : '';
const size = (s) => s.episodes ? `${plural(s.seasons, 'temporada', 'temporadas')}, ${plural(s.episodes, 'episódio', 'episódios')}` : '';
const picture = (s, lazy) => cover(s) ? `<img src="${cover(s)}" width="210" height="295" alt=""${lazy ? ' loading="lazy" decoding="async"' : ''}>` : `<b aria-hidden="true">${esc(s.title)}</b>`;
// Ícones simples, desenhados para esta página.
const ICON = {
  imdb: '<svg viewBox="0 0 34 18" width="34" height="18" aria-hidden="true"><rect width="34" height="18" rx="3.500" fill="#f5c518"/><text x="17" y="13.300" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="11.500" fill="#000">IMDb</text></svg>',
  rt: '<svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true"><circle cx="10" cy="11.500" r="7.800" fill="#e5301c"/><path d="M10 6.200C8.300 3.600 6 3.500 4.200 4.600c1.400.3 2 .8 2.500 1.600-1 .2-1.700.8-2.100 1.700 1.800-.5 3.200-.4 4.200.3.500.6.900 1.200 1.300 2 .3-.9.700-1.500 1.300-2 1.200-.7 2.500-.7 4 0-.4-1-1.100-1.500-2.100-1.700.5-.8 1.200-1.200 2.400-1.500C13.900 3.900 11.700 4 10.600 5.800L11 2.500 9.600 2.300z" fill="#2f8f3a"/></svg>',
  mc: '<svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#222" stroke="#ffbd3f" stroke-width="2"/><path d="M6 14V7l4 4.500L14 7v7" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>',
};
const metaBox = (n) => `<span class="meta ${n >= 61 ? 'good' : n >= 40 ? 'mid' : 'bad'}">${+n}</span>`;
const tomato = (s) => s.critics ?? s.audience;
const PAGE = 60;
let lists = { done: [], soon: [] }, tab = 'done';
let all = [], shown = [], limit = PAGE, texts = null;

// Em que ponto está a última temporada.
const day = (d) => new Date(d + 'T00:00').toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });
function finale(s) {
  if (!lists.soon.includes(s)) return '';
  const now = new Date().toLocaleDateString('sv');
  if (s.ends && s.ends < now) return `O último episódio saiu a ${day(s.ends)}`;
  if (s.starts && s.starts > now) return s.ends === s.starts ? `Última temporada sai toda a ${day(s.starts)}` : s.ends ? `Última temporada de ${day(s.starts)} a ${day(s.ends)}` : `Última temporada estreia a ${day(s.starts)}`;
  if (s.starts) return s.ends ? `Acaba a ${day(s.ends)}` : 'A dar a última temporada';
  return s.when >= +now.slice(0, 4) ? `Última temporada prevista para ${+s.when}` : 'Última temporada ainda sem data';
}

const card = (s, n) => {
  const marks = [s.score != null && `<span>${ICON.imdb}<i class="sr">IMDb</i> ${score(s)}</span>`, tomato(s) != null && `<span>${ICON.rt}<i class="sr">Rotten Tomatoes</i> ${+tomato(s)}%</span>`, s.meta != null && `<span>${ICON.mc}<i class="sr">Metascore</i>${metaBox(s.meta)}</span>`].filter(Boolean);
  return `<li><a class="show" href="#${id(s)}"><span class="cover">${picture(s, n > 5)}${isNew(s) ? '<span class="new">Nova</span>' : ''}${s.media != null ? `<span class="avg"><i>Média</i> ${+s.media}</span>` : ''}</span>
<h3>${esc(s.title)}</h3>
${finale(s) ? `<p class="finale">${finale(s)}</p>` : ''}<p class="marks">${marks.join(' ') || '<span class="none">Ainda sem nota</span>'}</p>
<p>${esc([years(s), s.network, s.episodes && plural(s.episodes, 'episódio', 'episódios')].filter(Boolean).join(', '))}</p></a></li>`;
};

const desc = (k) => (a, b) => (b[k] ?? -1) - (a[k] ?? -1);
// Uma média feita com um só site vale menos do que uma confirmada por vários.
const sites = (s) => (s.score != null) + (tomato(s) != null) + (s.meta != null);
const SORT = { recent: () => 0, premiere: desc('year'), media: (a, b) => (sites(b) > 1) - (sites(a) > 1) || desc('media')(a, b), score: desc('score'), tomato: (a, b) => (tomato(b) ?? -1) - (tomato(a) ?? -1), meta: desc('meta'), short: (a, b) => (a.episodes ?? 1e9) - (b.episodes ?? 1e9) };
const active = () => $('q').value.trim() || $('genre').value || $('size').value || $('year').value || $('min').value !== '0' || $('fresh').checked;

// Ao pesquisar, primeiro os nomes que começam pelo que se escreveu e depois os que têm uma palavra a começar assim.
const near = (name, q) => name.startsWith(q) ? 0 : name.includes(' ' + q) ? 1 : 2;
function draw(keep) {
  if (keep !== true) limit = PAGE;
  const q = plain($('q').value.trim()), genre = $('genre').value, min = +$('min').value;
  const [from, to] = ($('size').value || '0-0').split('-').map(Number);
  const [since, until] = ($('year').value || '0-9999').split('-').map(Number);
  // Quem procura uma série quer encontrá-la, seja qual for a aba.
  const list = q ? every() : all;
  shown = list.filter((s) => (!q || plain(s.title).includes(q)) && (!genre || genres(s).includes(genre))
    && (!to || (s.episodes >= from && s.episodes <= to)) && (!min || s.media >= min) && s.year >= since && s.year <= until
    && (!$('fresh').checked || isNew(s))).sort(SORT[$('sort').value]);
  if (q) shown.sort((a, b) => near(plain(a.title), q) - near(plain(b.title), q));
  $('list').innerHTML = shown.slice(0, limit).map(card).join('') || `<li class="empty">${q ? 'Não encontrei essa série. Aqui só estão as que já acabaram ou estão quase a acabar.' : 'Nenhuma série com estes filtros. Experimenta baixar a média mínima ou escolher outro género.'}</li>`;
  $('count').textContent = shown.length === list.length ? plural(list.length, 'série', 'séries') : `${shown.length} de ${list.length} séries`;
  $('more').hidden = shown.length <= limit;
  document.dispatchEvent(new Event('desenhada'));
}

// Os mesmos cartões da lista, para a caixa de pesquisa.
window.cartao = card;
window.sugestoes = () => {
  const q = plain($('q').value.trim());
  return [...shown].sort((a, b) => near(plain(a.title), q) - near(plain(b.title), q) || desc('votes')(a, b));
};

// ---------- Ficha, com link próprio ----------
const sheet = $('sheet');
function fill(s) {
  const q = encodeURIComponent;
  const info = s.imdb ? ['IMDb', `https://www.imdb.com/title/${q(s.imdb)}/`] : s.tvmaze ? ['TVmaze', `https://www.tvmaze.com/shows/${q(s.tvmaze)}`] : ['Procurar no IMDb', 'https://www.imdb.com/find/?s=tt&q=' + q(s.title)];
  const marks = [s.score != null && [ICON.imdb + '<span class="sr">IMDb</span> de 0 a 10', score(s)], s.critics != null && [ICON.rt + '<span class="sr">Rotten Tomatoes</span> críticos', +s.critics + '%'], s.audience != null && [ICON.rt + '<span class="sr">Rotten Tomatoes</span> público', +s.audience + '%'], s.meta != null && [ICON.mc + 'Metascore', metaBox(s.meta)]].filter(Boolean);
  const t = texts?.[s.path];
  $('sheetBody').innerHTML = `<article class="sheet"><div class="cover">${picture(s)}</div>
<div class="head"><h2 id="sheetTitle" tabindex="-1">${esc(s.title)}</h2>
<p>${esc([years(s), s.network].filter(Boolean).join(', '))}<br>${esc(genres(s).map(pt).join(', '))}${size(s) ? '<br>' + size(s) : ''}${finale(s) ? '<br><strong>' + finale(s) + '</strong>' : ''}${lastDay(s) ? '<br>Último episódio: ' + new Date(s.ended + 'T00:00').toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}</p></div>
<div class="rest"><section class="where"><h3>Onde ver</h3><p>A carregar…</p></section>
${s.media != null ? `<p class="total"><b>${+s.media}</b> Média de 0 a 100${sites(s) > 1 ? `, com ${sites(s)} sites` : ', só com um site'}</p>` : ''}${marks.length ? `<dl class="scores">${marks.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : '<p>Ainda sem nota.</p>'}
${!texts ? '<p>A carregar o resumo…</p>' : t?.pt ? `<p>${esc(t.pt)}</p>${t.auto ? '<p class="note">Tradução automática.</p>' : ''}` : t?.en ? `<p lang="en">${esc(t.en)}</p>` : ''}
<div class="links"><a class="button main" href="https://www.youtube.com/results?search_query=${q(`${s.title} ${s.year} official trailer`)}">Ver trailer</a>
<button type="button" id="shareShow">Partilhar</button><a class="button" href="${info[1]}">${info[0]}</a>${/^tv\/[\w-]+$/.test(s.rt || '') ? `<a class="button" href="https://www.rottentomatoes.com/${s.rt}">Rotten Tomatoes</a>` : ''}${/^tv\/[\w-]+$/.test(s.mc || '') ? `<a class="button" href="https://www.metacritic.com/${s.mc}/">Metacritic</a>` : ''}${s.tmdb ? `<a class="button" href="https://seriesgraph.com/show/${+s.tmdb}">Notas por episódio</a>` : ''}</div></div>
<button type="button" class="close" aria-label="Fechar"><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M4 4l14 14M18 4L4 18" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/></svg></button></article>`;
  sheet.querySelector('.close').onclick = () => sheet.close();
  onde(sheet.querySelector('.where'), 'onde.json', s.path, 'tv');
  $('shareShow').onclick = () => share(s.title, lists.soon.includes(s) ? `${s.title} está quase a acabar.` : `${s.title} já acabou, dá para ver tudo de seguida.`, '#' + id(s));
}
function route() {
  if (location.hash === '#quase-a-acabar') show('soon');
  const s = every().find((x) => '#' + id(x) === location.hash);
  if (!s) { if (sheet.open) sheet.close(); return; }
  fill(s);
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  $('sheetTitle').focus({ preventScroll: true });
  document.title = s.title + ' | Séries concluídas';
}
sheet.addEventListener('close', () => {
  document.title = 'Séries concluídas';
  if (every().some((x) => '#' + id(x) === location.hash)) history.replaceState(null, '', location.pathname + location.search);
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
  const good = from.filter((s) => s.media >= 75 && sites(s) > 1);
  let pool = good.length > 1 ? good : from;
  if (pool.length > 1) pool = pool.filter((s) => s !== last);
  last = pool[Math.floor(Math.random() * pool.length)];
  location.hash = id(last);
};

$('filters').addEventListener('submit', (e) => { e.preventDefault(); document.activeElement.blur(); });
$('filters').addEventListener('input', () => draw());
$('more').onclick = () => {
  const from = limit;
  limit += PAGE;
  draw(true);
  document.querySelectorAll('#list .show')[from]?.focus({ preventScroll: true });
};
$('clear').onclick = () => { const sort = $('sort').value; $('filters').reset(); $('sort').value = sort; draw(); document.querySelector('main').focus({ preventScroll: true }); };

// ---------- Última verificação ----------
// O GitHub diz publicamente quando correu cada atualização; não é preciso chave nenhuma.
const RUNS = 'https://api.github.com/repos/Pampilhosa03/series-concluidas/actions/workflows/atualizar.yml/runs?branch=main&status=success&per_page=3';
let checked = null;
function ago(ms) {
  const min = Math.floor(ms / 6e4);
  if (min < 1) return 'agora mesmo';
  if (min < 60) return 'há ' + plural(min, 'minuto', 'minutos');
  if (min < 48 * 60) return 'há ' + plural(Math.floor(min / 60), 'hora', 'horas');
  return 'há ' + Math.floor(min / 1440) + ' dias';
}
function drawChecked() {
  if (!checked) return;
  const late = Date.now() - checked;
  $('checked').textContent = `Lista verificada ${ago(late)}.` + (late > 6 * 36e5 ? ' Pode faltar alguma série que tenha acabado entretanto.' : '');
  $('checked').hidden = false;
}
async function readChecked() {
  try {
    const { workflow_runs: runs } = await (await fetch(RUNS)).json();
    for (const run of runs) {
      const { jobs } = await (await fetch(run.jobs_url)).json();
      const step = jobs.flatMap((j) => j.steps).find((s) => s.name === 'Lista verificada' && s.conclusion === 'success');
      if (step) { checked = new Date(step.completed_at); break; }
    }
  } catch {}
  drawChecked();
}
setInterval(drawChecked, 6e4);

// ---------- Abas ----------
const every = () => [...lists.done, ...lists.soon];
function options() {
  $('genre').length = 1;
  $('year').innerHTML = '<option value="">Qualquer</option>';
  const count = {};
  for (const s of all) for (const g of genres(s)) count[g] = (count[g] || 0) + 1;
  for (const g of Object.keys(count).sort((a, b) => pt(a).localeCompare(pt(b), 'pt'))) $('genre').add(new Option(`${pt(g)} (${count[g]})`, g));
  // Décadas para procurar por alto e anos para procurar ao certo.
  const inYears = (a, b) => all.filter((s) => s.year >= a && s.year <= b).length;
  const tens = [...new Set(all.map((s) => Math.floor(s.year / 10) * 10))].sort((a, b) => b - a);
  const single = [...new Set(all.map((s) => s.year))].sort((a, b) => b - a);
  const group = (label, list) => { const g = document.createElement('optgroup'); g.label = label; g.append(...list); $('year').append(g); };
  group('Por década', tens.map((y) => new Option(`${y} a ${y + 9} (${inYears(y, y + 9)})`, `${y}-${y + 9}`)));
  group('Por ano', single.map((y) => new Option(`${y} (${inYears(y, y)})`, `${y}-${y}`)));
  $('freshBox').hidden = !all.some(isNew);
  $('sort').options[0].text = tab === 'soon' ? 'Acabam mais cedo' : 'Acabaram há menos tempo';
}
function show(name) {
  if (name === tab || !lists[name].length) return;
  tab = name;
  all = lists[name];
  $('tabDone').setAttribute('aria-pressed', name === 'done');
  $('tabSoon').setAttribute('aria-pressed', name === 'soon');
  $('soonNote').hidden = name === 'done';
  const sort = $('sort').value;
  $('filters').reset();
  options();
  $('sort').value = sort;
  draw();
}
$('tabDone').onclick = () => show('done');
$('tabSoon').onclick = () => show('soon');

(async () => {
  let data;
  try {
    const r = await fetch('series.json', { cache: 'no-cache' });
    if (!r.ok) throw Error(r.status);
    data = await r.json();
  } catch { $('count').textContent = 'Não consegui carregar as séries. Recarrega a página.'; return; }
  lists = { done: data.series, soon: data.ending || [] };
  $('tabSoon').hidden = !lists.soon.length;
  $('tabDone').textContent = `Já acabaram (${lists.done.length})`;
  $('tabSoon').textContent = `Quase a acabar (${lists.soon.length})`;
  all = lists.done;
  options();
  // Cartazes conhecidos: as mais votadas entre as bem cotadas.
  $('wall').innerHTML = lists.done.filter((s) => cover(s) && s.media >= 75).sort(desc('votes')).slice(0, 20).map((s) => picture(s)).join('');
  const d = new Date(data.updated), old = Math.floor((Date.now() - d) / DAY);
  $('updated').textContent = `Notas atualizadas a ${d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })}.` + (old > 2 ? ` Atenção: já não atualiza há ${old} dias.` : '');
  $('random').disabled = false;
  draw();
  route();
  readChecked();
  // Os resumos vêm à parte para a lista aparecer mais depressa.
  texts = await fetch('resumos.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => ({}));
  const open = sheet.open && every().find((x) => '#' + id(x) === location.hash);
  if (open) fill(open);

  // Quem deixar a página aberta também vê as séries novas.
  setInterval(async () => {
    if (document.hidden) return;
    readChecked();
    if (sheet.open || limit > PAGE || active()) return;
    try {
      const next = await (await fetch('series.json', { cache: 'no-cache' })).json();
      if (next.series.length && next.series[0].path !== lists.done[0].path) location.reload();
    } catch {}
  }, 10 * 60e3);
})();
}
