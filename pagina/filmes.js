'use strict';
{
const $ = (i) => document.getElementById(i);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const DAY = 864e5, PAGE = 60, HOME = 'Filmes para ver em casa';
// Datas e horas sempre em hora de Portugal, esteja quem estiver a ver onde estiver.
const TZ = { timeZone: 'Europe/Lisbon' };
const now = () => new Date().toLocaleDateString('sv', TZ);
const until = (d) => Math.round((Date.parse(d) - Date.parse(now())) / DAY);
const day = (d) => new Date(d + 'T00:00').toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', ...(Math.abs(until(d)) > 300 && { year: 'numeric' }) });
const id = (f) => f.tmdb + '-' + plain(f.en).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const find = () => all().find((f) => +f.tmdb === parseInt(location.hash.slice(1), 10));
const score = (f) => f.score.toFixed(1).replace('.', ',');
const image = (f, w) => /^\/[\w-]+\.(jpg|png)$/.test(f.poster || '') ? `https://image.tmdb.org/t/p/w${w}${f.poster}` : '';
const picture = (f, lazy, w = 342) => image(f, w) ? `<img src="${image(f, w)}" width="210" height="315" alt=""${lazy ? ' loading="lazy" decoding="async"' : ''}>` : `<b aria-hidden="true">${esc(f.title)}</b>`;
// Ícones simples, desenhados para esta página.
const ICON = {
  imdb: '<svg viewBox="0 0 34 18" width="34" height="18" aria-hidden="true"><rect width="34" height="18" rx="3.500" fill="#f5c518"/><text x="17" y="13.300" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="11.500" fill="#000">IMDb</text></svg>',
  rt: '<svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true"><circle cx="10" cy="11.500" r="7.800" fill="#e5301c"/><path d="M10 6.200C8.300 3.600 6 3.500 4.200 4.600c1.400.3 2 .8 2.500 1.600-1 .2-1.700.8-2.100 1.700 1.800-.5 3.200-.4 4.200.3.500.6.900 1.200 1.300 2 .3-.9.700-1.500 1.300-2 1.200-.7 2.500-.7 4 0-.4-1-1.100-1.500-2.100-1.700.5-.8 1.200-1.200 2.400-1.500C13.900 3.900 11.700 4 10.600 5.800L11 2.500 9.600 2.300z" fill="#2f8f3a"/></svg>',
  mc: '<svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#222" stroke="#ffbd3f" stroke-width="2"/><path d="M6 14V7l4 4.500L14 7v7" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>',
};
const metaBox = (n) => `<span class="meta ${n >= 61 ? 'good' : n >= 40 ? 'mid' : 'bad'}">${+n}</span>`;
const tomato = (f) => f.critics ?? f.audience;
const sites = (f) => (f.score != null) + (tomato(f) != null) + (f.meta != null);
const desc = (k) => (a, b) => (b[k] ?? -1) - (a[k] ?? -1);

// ---------- Quando sai ----------
// Só conta como disponível quando alguma loja ou plataforma o tem; chegar o dia não basta.
const ready = (f) => f.ready;
const since = (f) => f.since;
const hour = (t) => new Date(t).toLocaleTimeString('pt-PT', { ...TZ, hour: '2-digit', minute: '2-digit' });
const late = (f) => !ready(f) && f.at && Date.parse(f.at) <= Date.now();
const isNew = (f) => ready(f) && since(f) && until(since(f)) > -7;
function about(d) {
  const n = +d.slice(8);
  const month = new Date(d + 'T00:00').toLocaleDateString('pt-PT', { month: 'long', ...(Math.abs(until(d)) > 300 && { year: 'numeric' }) });
  return (n <= 10 ? 'início de ' : n <= 20 ? 'meados de ' : 'fim de ') + month;
}
// Dia e hora por extenso: "hoje às 05:00", "a 8 de janeiro às 08:00".
function moment(t) {
  const d = new Date(t).toLocaleDateString('sv', TZ), n = until(d);
  return `${n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : 'a ' + day(d)} às ${hour(t)}`;
}
function when(f) {
  if (ready(f)) return !since(f) ? 'Já disponível' : since(f) === now() ? 'Saiu hoje' : 'Disponível desde ' + day(since(f));
  if (!f.out) return 'Ainda sem data';
  const n = until(f.out);
  if (late(f)) return `Previsto para ${moment(f.at).replace(/^a | às .*/g, '')}, mas ainda não apareceu em nenhuma loja`;
  const left = Math.ceil((Date.parse(f.at) - Date.now()) / 36e5);
  return `Sai ${moment(f.at)}, ` + (left <= 24 ? (left === 1 ? 'falta menos de 1 hora' : `faltam ${left} horas`) : n === 1 ? 'falta 1 dia' : `faltam ${n} dias`);
}
function guess(f) {
  if (ready(f) && f.seen) return 'Confirmado ' + moment(f.seen);
  if (late(f)) return f.next && Date.parse(f.next) > Date.now() ? 'Próxima hora provável: ' + moment(f.next) : '';
  if (ready(f) || f.out || !f.guess || until(f.guess[1]) <= 0) return '';
  const [from, to] = f.guess.map(about);
  return 'Estimativa: ' + (until(f.guess[0]) <= 0 ? 'até ' + to : from === to ? to : `entre ${from} e ${to}`);
}
function portugal(f) {
  const n = f.pt && f.out ? Math.round((Date.parse(f.pt) - Date.parse(f.out)) / DAY) : 0;
  return n > 0 ? plural(n, 'dia', 'dias') + ' mais cedo do que em Portugal' : '';
}

let lists = { ready: [], soon: [] }, tab = 'ready', shown = [], limit = PAGE, texts = null;
const all = () => [...lists.ready, ...lists.soon];
const NOTE = {
  ready: 'Já saíram oficialmente em digital, com boa qualidade. Os mais recentes estão confirmados em pelo menos uma loja ou plataforma.',
  soon: 'As horas são de Portugal. São as habituais de cada plataforma, porque quase nunca são anunciadas. Um filme só passa para "Já disponíveis" quando alguma loja ou plataforma o tiver mesmo. As estimativas são contas nossas, com base no tempo que os outros filmes têm demorado.',
};

const card = (f, n) => {
  const marks = [f.score != null && `<span>${ICON.imdb}<i class="sr">IMDb</i> ${score(f)}</span>`, tomato(f) != null && `<span>${ICON.rt}<i class="sr">Rotten Tomatoes</i> ${+tomato(f)}%</span>`, f.meta != null && `<span>${ICON.mc}<i class="sr">Metascore</i>${metaBox(f.meta)}</span>`].filter(Boolean);
  return `<li><a class="show" href="#${id(f)}"><span class="cover">${picture(f, n > 5)}${isNew(f) ? '<span class="new">Novo</span>' : ''}${f.media != null ? `<span class="avg"><i>Média</i> ${+f.media}</span>` : ''}</span>
<h3>${esc(f.title)}</h3>
<p class="finale">${when(f)}</p>${guess(f) && !(ready(f) && !isNew(f)) ? `<p>${guess(f)}</p>` : ''}<p class="marks">${marks.join(' ') || '<span class="none">Ainda sem nota</span>'}</p>
<p>${esc(f.genres.slice(0, 2).join(', '))}</p></a></li>`;
};

const byDate = { ready: (a, b) => (since(b) || '').localeCompare(since(a) || '') || desc('votes')(a, b), soon: (a, b) => !a.out - !b.out || (a.at || a.guess?.[1] || '9').localeCompare(b.at || b.guess?.[1] || '9') || desc('votes')(a, b) };
const cinema = (f) => f.here || f.start;
const SORT = { date: (a, b) => byDate[tab](a, b), known: desc('votes'), cinema: (a, b) => cinema(b).localeCompare(cinema(a)), media: (a, b) => (sites(b) > 1) - (sites(a) > 1) || desc('media')(a, b), score: desc('score'), tomato: (a, b) => (tomato(b) ?? -1) - (tomato(a) ?? -1), meta: desc('meta') };

// Ao pesquisar, primeiro os nomes que começam pelo que se escreveu e depois os que têm uma palavra a começar assim.
const near = (name, q) => name.startsWith(q) ? 0 : name.includes(' ' + q) ? 1 : 2;
const rank = (f, q) => Math.min(near(plain(f.title), q), near(plain(f.en), q));
function draw(keep) {
  if (keep !== true) limit = PAGE;
  const q = plain($('q').value.trim()), genre = $('genre').value, min = +$('min').value;
  // Quem procura um filme quer saber se já saiu, seja qual for a aba.
  const from = q ? all() : lists[tab];
  shown = from.filter((f) => (!q || plain(f.title + ' ' + f.en).includes(q)) && (!genre || f.genres.includes(genre)) && (!min || f.media >= min)).sort(SORT[$('sort').value]);
  if (q) shown.sort((a, b) => rank(a, q) - rank(b, q));
  $('list').innerHTML = shown.slice(0, limit).map(card).join('') || `<li class="empty">${q ? 'Não encontrei esse filme. Aqui só estão os que passaram pelo cinema nos últimos meses.' : 'Nenhum filme com estes filtros. Experimenta baixar a média mínima ou escolher outro género.'}</li>`;
  $('count').textContent = shown.length === from.length ? plural(from.length, 'filme', 'filmes') : `${shown.length} de ${from.length} filmes`;
  $('more').hidden = shown.length <= limit;
  document.dispatchEvent(new Event('desenhada'));
}

// Os mesmos cartões da lista, para a caixa de pesquisa.
window.cartao = card;
window.sugestoes = () => {
  const q = plain($('q').value.trim());
  return [...shown].sort((a, b) => rank(a, q) - rank(b, q) || desc('votes')(a, b));
};

// ---------- Onde ver ----------
const country = new Intl.DisplayNames('pt-PT', { type: 'region' });
function places(f) {
  if (!ready(f)) return '';
  const w = f.where, home = w?.land === 'PT';
  const link = `https://www.themoviedb.org/movie/${+f.tmdb}/watch?locale=${encodeURIComponent(w?.land || 'PT')}`;
  const rows = w ? [['Com subscrição', w.play], ['Grátis', w.free], ['Alugar ou comprar', w.shop]].filter(([, l]) => l.length) : [];
  return `<section class="where"><h3>Onde ver</h3>
${!w ? '<p>Ainda não sabemos em que lojas ou plataformas está.</p>' : home ? '<p>Em Portugal:</p>' : `<p>Ainda não aparece em Portugal. Já está lá fora, por exemplo: ${esc(country.of(w.land))}.</p>`}
${rows.length ? `<dl>${rows.map(([k, l]) => `<div><dt>${k}</dt><dd>${l.map(esc).join(', ')}</dd></div>`).join('')}</dl><a class="button" href="${link}">Ver lojas e preços</a><p class="note">Informação do JustWatch.</p>` : ''}</section>`;
}

// ---------- Ficha, com link próprio ----------
const sheet = $('sheet');
function fill(f) {
  const marks = [f.score != null && [ICON.imdb + '<span class="sr">IMDb</span> de 0 a 10', score(f)], f.critics != null && [ICON.rt + '<span class="sr">Rotten Tomatoes</span> críticos', +f.critics + '%'], f.audience != null && [ICON.rt + '<span class="sr">Rotten Tomatoes</span> público', +f.audience + '%'], f.meta != null && [ICON.mc + 'Metascore', metaBox(f.meta)]].filter(Boolean);
  const t = texts?.[f.tmdb];
  const trailer = /^[\w-]{6,20}$/.test(f.trailer || '') ? 'https://www.youtube.com/watch?v=' + f.trailer : 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${f.en} ${f.year} official trailer`);
  const time = f.minutes ? (f.minutes >= 60 ? Math.floor(f.minutes / 60) + ' h ' : '') + (f.minutes % 60 ? f.minutes % 60 + ' min' : '') : '';
  $('sheetBody').innerHTML = `<article class="sheet"><div class="cover">${picture(f)}</div>
<div class="head"><h2 id="sheetTitle" tabindex="-1">${esc(f.title)}</h2>
<p>${f.en !== f.title ? esc(f.en) + '<br>' : ''}${esc(f.genres.join(', '))}${time ? '<br>' + time : ''}<br>No cinema ${cinema(f) > now() ? 'a partir de' : 'desde'} ${day(cinema(f))}</p></div>
<div class="rest"><p class="out"><strong>${when(f)}</strong>${[guess(f), portugal(f)].filter(Boolean).map((x) => '<br>' + x).join('')}</p>
${places(f)}
${f.media != null ? `<p class="total"><b>${+f.media}</b> Média de 0 a 100${sites(f) > 1 ? `, com ${sites(f)} sites` : ', só com um site'}</p>` : ''}${marks.length ? `<dl class="scores">${marks.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : '<p>Ainda sem nota.</p>'}
${!texts ? '<p>A carregar o resumo…</p>' : t?.pt ? `<p>${esc(t.pt)}</p>${t.auto ? '<p class="note">Tradução automática.</p>' : ''}` : t?.en ? `<p lang="en">${esc(t.en)}</p>` : ''}
<div class="links"><a class="button main" href="${trailer}">Ver trailer</a>
<button type="button" id="shareShow">Partilhar</button><a class="button" href="https://www.imdb.com/title/${encodeURIComponent(f.imdb)}/">IMDb</a>${/^m\/[\w-]+$/.test(f.rt || '') ? `<a class="button" href="https://www.rottentomatoes.com/${f.rt}">Rotten Tomatoes</a>` : ''}${/^movie\/[\w-]+$/.test(f.mc || '') ? `<a class="button" href="https://www.metacritic.com/${f.mc}/">Metacritic</a>` : ''}</div></div>
<button type="button" class="close" aria-label="Fechar"><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M4 4l14 14M18 4L4 18" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/></svg></button></article>`;
  sheet.querySelector('.close').onclick = () => sheet.close();
  $('shareShow').onclick = () => share(f.title, `${f.title}: ${when(f).toLowerCase()}.`, '#' + id(f));
}
function route() {
  const f = find();
  if (!f) { if (sheet.open) sheet.close(); return; }
  fill(f);
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  $('sheetTitle').focus({ preventScroll: true });
  document.title = f.title + ' | ' + HOME;
}
sheet.addEventListener('close', () => {
  document.title = HOME;
  if (find()) history.replaceState(null, '', location.pathname + location.search);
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
$('share').onclick = () => share(HOME, 'Filmes que já dá para ver em casa e quantos dias faltam para os outros.', '');

// Escolhe entre os que estão à vista, de preferência com boa nota.
let last;
$('random').onclick = () => {
  const from = shown.length ? shown : lists[tab];
  const good = from.filter((f) => f.media >= 70 && sites(f) > 1);
  let pool = good.length > 1 ? good : from;
  if (pool.length > 1) pool = pool.filter((f) => f !== last);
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
  $('checked').textContent = `Filmes verificados ${ago(late)}.` + (late > 6 * 36e5 ? ' Pode já ter saído algum filme entretanto.' : '');
  $('checked').hidden = false;
}
async function readChecked() {
  try {
    const { workflow_runs: runs } = await (await fetch(RUNS)).json();
    for (const run of runs) {
      const { jobs } = await (await fetch(run.jobs_url)).json();
      const step = jobs.flatMap((j) => j.steps).find((s) => s.name === 'Filmes verificados' && s.conclusion === 'success');
      if (step) { checked = new Date(step.completed_at); break; }
    }
  } catch {}
  drawChecked();
}
setInterval(drawChecked, 6e4);

// ---------- Abas ----------
function show(name) {
  tab = name;
  $('tabReady').setAttribute('aria-pressed', name === 'ready');
  $('tabSoon').setAttribute('aria-pressed', name === 'soon');
  $('note').textContent = NOTE[name];
  $('sort').options[0].text = name === 'ready' ? 'Saíram há menos tempo' : 'Saem primeiro';
  const count = {}, chosen = $('genre').value;
  for (const f of lists[name]) for (const g of f.genres) count[g] = (count[g] || 0) + 1;
  $('genre').length = 1;
  for (const g of Object.keys(count).sort((a, b) => a.localeCompare(b, 'pt'))) $('genre').add(new Option(`${g} (${count[g]})`, g));
  $('genre').value = count[chosen] ? chosen : '';
  draw();
}
$('tabReady').onclick = () => show('ready');
$('tabSoon').onclick = () => show('soon');

(async () => {
  let data;
  try {
    const r = await fetch('filmes.json', { cache: 'no-cache' });
    if (!r.ok) throw Error(r.status);
    data = await r.json();
  } catch { $('count').textContent = 'Não consegui carregar os filmes. Recarrega a página.'; return; }
  lists = { ready: data.films.filter(ready), soon: data.films.filter((f) => !ready(f)) };
  $('tabReady').textContent = `Já disponíveis (${lists.ready.length})`;
  $('tabSoon').textContent = `Ainda por sair (${lists.soon.length})`;
  $('wall').innerHTML = data.films.filter((f) => image(f)).sort(desc('votes')).slice(0, 20).map((f) => picture(f, false, 185)).join('');
  const old = Math.floor((Date.now() - new Date(data.updated)) / DAY);
  $('updated').textContent = old > 3 ? `Atenção: esta lista já não muda há ${old} dias.` : '';
  $('random').disabled = false;
  show('ready');
  route();
  readChecked();
  // Os resumos vêm à parte para a lista aparecer mais depressa.
  texts = await fetch('filmes-resumos.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => ({}));
  if (sheet.open && find()) fill(find());
  setInterval(() => { if (!document.hidden) readChecked(); }, 10 * 60e3);
})();
}
