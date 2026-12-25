// Atualiza pagina/series.json e as imagens em pagina/capas com as séries concluídas do ismyshowcancelled.com
// e as notas do IMDb e do Rotten Tomatoes. Os episódios, resumos e capas vêm do TVmaze. Uso: node atualizar-pagina.js [--rapido]
// --rapido: vê só se a lista mudou e trata das séries novas; as notas todas são renovadas uma vez por dia.
// Se houver séries novas e AVISO_FICHEIRO estiver definido, escreve lá o texto do aviso.
'use strict';
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { Readable } = require('stream');
const { createGunzip } = require('zlib');
const SITE = 'https://www.ismyshowcancelled.com';
const DIR = path.join(__dirname, 'pagina');
const DATA = path.join(DIR, 'series.json');
const COVERS = path.join(DIR, 'capas');
const MAX = 100;
const FAST = process.argv.includes('--rapido');
const HOUR = 3600e3;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (r.ok) return r;
    if (r.status !== 429 || i >= 3) throw new Error(r.status + ' ' + url);
    await sleep(5000);
  }
}
// O TVmaze permite cerca de 20 pedidos por cada 10 segundos.
async function tvmaze(p) {
  await sleep(550);
  return (await get('https://api.tvmaze.com' + p)).json();
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const text = (h) => (h || '').replace(/<(br|\/p)[^>]*>/gi, ' ').replace(/<[^>]*>/g, '')
  .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));?/gi, (m, d, x, n) =>
    d ? String.fromCodePoint(+d) : x ? String.fromCodePoint(parseInt(x, 16)) : ENT[n] ?? m)
  .replace(/\s+/g, ' ').trim();
const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, ' and ')
  .replace(/['’‘`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const yearOf = (s) => (s.premiered ? +s.premiered.slice(0, 4) : null);

// Na dúvida prefere ficar sem nota a mostrar a nota errada: se o nome ou o ano não baterem certo, o canal tem de ser o mesmo.
function pick(results, title, year, network) {
  const want = norm(title);
  const shows = results.map((r) => r.show);
  const gap = (s) => (yearOf(s) ? Math.abs(yearOf(s) - year) : Infinity);
  const channel = (s) => {
    const a = norm((s.network || s.webChannel)?.name || ''), b = norm(network || '');
    return Boolean(a && b && (a.includes(b) || b.includes(a)));
  };
  const best = shows.filter((s) => norm(s.name) === want).sort((a, b) => gap(a) - gap(b))[0];
  if (best && (gap(best) <= 1 || (gap(best) <= 3 && channel(best)))) return best;
  const bare = (s) => s.replace(/^the /, '');
  const b = bare(want);
  const near = shows.find((s) => {
    const a = bare(norm(s.name));
    return gap(s) <= 1 && a && (a === b || a.startsWith(b + ' ') || b.startsWith(a + ' ') || a.endsWith(' ' + b));
  });
  // Um único resultado com o ano certo costuma ser a mesma série com o título original.
  return near || shows.find((s) => shows.length === 1 && gap(s) <= 1 && channel(s)) || null;
}

function cards(html) {
  return html.split('<div class="shows-item">').slice(1).map((c) => {
    const link = /href="https?:\/\/[^"/]+(\/show\/(\d{4})\/[^"]+)"/.exec(c);
    const name = /<h3>(.*?)<\/h3>/.exec(c);
    if (!link || !name) return null;
    const stat = (k) => text((new RegExp(`<span>${k}:[^<]*</span><span>(.*?)</span>`).exec(c) || [])[1]);
    return { path: link[1], year: +link[2], title: text(name[1]), years: stat('Years'), network: stat('Network'), genre: stat('Genre') };
  }).filter(Boolean);
}

async function enrich(s) {
  const t = pick(await tvmaze('/search/shows?q=' + encodeURIComponent(s.title)), s.title, s.year, s.network);
  if (!t) return;
  if (s.tvmaze !== t.id) { delete s.episodes; delete s.cover; delete s.resumo; delete s.auto; delete s.score; delete s.votes; }
  Object.assign(s, {
    tvmaze: t.id,
    imdb: /^tt\d+$/.test(t.externals?.imdb || '') ? t.externals.imdb : null,
    summary: text(t.summary).slice(0, 600),
  });
  if (!s.episodes) {
    const eps = await tvmaze(`/shows/${t.id}/episodes`);
    if (eps.length) { s.episodes = eps.length; s.seasons = new Set(eps.map((e) => e.season)).size; }
  }
  if (!s.cover && t.image?.medium) {
    const img = Buffer.from(await (await get(t.image.medium)).arrayBuffer());
    const ext = img[0] === 0xff ? 'jpg' : img[0] === 0x89 ? 'png' : null;
    if (ext) {
      const file = `${t.id}.${ext}`;
      fs.writeFileSync(path.join(COVERS, file), img);
      s.cover = 'capas/' + file;
    }
  }
}

// Notas oficiais do IMDb, publicadas todos os dias para uso pessoal: https://developer.imdb.com/non-commercial-datasets/
async function imdbScores(series) {
  const want = new Map(series.filter((s) => s.imdb).map((s) => [s.imdb, s]));
  if (!want.size) return;
  const r = await fetch('https://datasets.imdbws.com/title.ratings.tsv.gz', { signal: AbortSignal.timeout(90000) });
  if (!r.ok) throw new Error(r.status + ' IMDb');
  let rows = 0;
  for await (const line of readline.createInterface({ input: Readable.fromWeb(r.body).pipe(createGunzip()) })) {
    rows++;
    const [id, score, votes] = line.split('\t');
    const s = want.get(id);
    if (s && +score) { s.score = +score; s.votes = +votes; }
  }
  if (rows < 1e5) throw new Error('ficheiro de notas do IMDb incompleto');
}

// O Wikidata liga o código do IMDb à página certa do Rotten Tomatoes.
async function rtLinks(series) {
  const ids = series.filter((s) => s.imdb && !s.rt).map((s) => `"${s.imdb}"`);
  if (!ids.length) return new Map();
  const q = `SELECT ?i ?r WHERE { VALUES ?i { ${ids.join(' ')} } ?x wdt:P345 ?i; wdt:P1258 ?r }`;
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q),
    { headers: { 'User-Agent': 'series-list-updater/1.0' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(r.status + ' Wikidata');
  return new Map((await r.json()).results.bindings.map((b) => [b.i.value, b.r.value]));
}

// Só lê as páginas das séries: o robots.txt do Rotten Tomatoes não permite usar a pesquisa.
async function rotten(s, link) {
  const slug = norm(s.title.replace(/\./g, '')).replace(/[^a-z0-9]+/g, '_');
  const known = s.rt || link;
  const paths = [...new Set([known, `tv/${slug}_${s.year}`, `tv/${slug}`])].filter((p) => /^tv\/[\w-]+$/.test(p || ''));
  for (const p of paths) {
    await sleep(500);
    const r = await fetch('https://www.rottentomatoes.com/' + p, { signal: AbortSignal.timeout(20000) });
    if (r.status === 404) continue;
    if (!r.ok) throw new Error(r.status + ' Rotten Tomatoes');
    const html = await r.text();
    const json = (re) => { try { return JSON.parse(re.exec(html)[1]); } catch { return null; } };
    const info = json(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    const card = json(/id="media-scorecard-json"[^>]*>([\s\S]*?)<\/script>/);
    if (!info || !card) throw new Error('página do Rotten Tomatoes sem dados');
    const name = norm(text(info.name).replace(/ \(\d{4}\)$/, ''));
    const gap = Math.abs(parseInt(info.dateCreated, 10) - s.year);
    if (p !== known && !(name === norm(s.title) && gap <= 1)) continue;
    const pct = (x) => { const n = parseInt(x?.scorePercent, 10); return Number.isNaN(n) ? null : n; };
    Object.assign(s, { rt: p, critics: pct(card.criticsScore), audience: pct(card.audienceScore) });
    return;
  }
}

async function rottenAll(series) {
  let links = new Map(), failed = 0;
  try { links = await rtLinks(series); } catch (e) { console.warn('Aviso:', e.message); }
  const queue = [...series];
  await Promise.all([1, 2].map(async () => {
    for (let s; (s = queue.shift());) {
      try { await rotten(s, links.get(s.imdb)); } catch (e) { failed++; console.warn('Aviso:', s.title, e.message); }
    }
  }));
  return failed;
}

// Primeira linha: título. Resto: texto. Os nomes vêm de fora, por isso perdem os símbolos de formatação.
function notice(news) {
  const plain = (t) => t.replace(/[@#<>[\]`*_|\\]/g, ' ').replace(/\s+/g, ' ').trim();
  const top = [...news].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  const names = top.slice(0, 4).map((s) => plain(s.title)).join(', ') + (top.length > 4 ? ` e mais ${top.length - 4}` : '');
  const lines = top.map((s) => {
    const marks = [s.score != null && `IMDb ${s.score.toFixed(1).replace('.', ',')}`, s.critics != null && `críticos ${s.critics}%`, s.audience != null && `público ${s.audience}%`].filter(Boolean);
    return `- **${plain(s.title)}** (${plain([s.years, s.network].filter(Boolean).join(', '))}): ${marks.join(', ') || 'ainda sem nota'}`;
  });
  return `${top.length === 1 ? 'Série nova concluída' : top.length + ' séries novas concluídas'}: ${names}\n${lines.join('\n')}\n`;
}

(async () => {
  fs.mkdirSync(COVERS, { recursive: true });
  const first = !fs.existsSync(DATA);
  const old = first ? { series: [] } : JSON.parse(fs.readFileSync(DATA, 'utf8'));
  const known = new Map(old.series.map((s) => [s.path, s]));
  const now = new Date();
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

  const listed = new Map();
  for (let page = 1; page <= (first ? 5 : 10); page++) {
    const found = cards(await (await get(`${SITE}/shows/concluded/page/${page}/?sort=3`)).text());
    if (!found.length) { if (page === 1) throw new Error('Não encontrei séries. O site pode ter mudado.'); break; }
    const fresh = found.filter((c) => !known.has(c.path) && !listed.has(c.path)).length;
    for (const c of found) if (!listed.has(c.path)) listed.set(c.path, c);
    if (!first && page >= 3 && !fresh) break;
  }

  const added = [];
  const series = [...listed.values()].map((c) => {
    const k = known.get(c.path);
    if (!k && !first) added.push(c.title);
    return { ...k, ...c, added: k ? k.added : first ? null : today };
  });
  for (const s of old.series) if (!listed.has(s.path)) series.push(s);
  series.length = Math.min(series.length, MAX);

  const full = !FAST || first || now - new Date(old.updated) > 23 * HOUR;
  const key = (l) => JSON.stringify(l.map((s) => [s.path, s.title, s.years, s.network, s.genre]));
  if (!full && key(series) === key(old.series)) { console.log('Sem alterações.'); return; }
  const todo = full ? series : series.filter((s) => !known.has(s.path));

  let failed = 0;
  for (const s of todo) {
    try { await enrich(s); } catch (e) { failed++; console.warn('Aviso:', s.title, e.message); }
  }
  if (full && failed > series.length / 2) throw new Error('O TVmaze falhou em mais de metade das séries; nada foi gravado.');

  // Se o IMDb ou o Rotten Tomatoes falharem, ficam as notas da última vez.
  try { await imdbScores(todo); } catch (e) { console.warn('Aviso:', e.message); }
  const rtFailed = await rottenAll(todo);

  const keep = new Set(series.map((s) => s.cover));
  for (const f of fs.readdirSync(COVERS)) if (!keep.has('capas/' + f)) fs.unlinkSync(path.join(COVERS, f));
  const lines = series.map((s) => JSON.stringify(s)).join(',\n');
  fs.writeFileSync(DATA, `{"updated":"${full ? now.toISOString() : old.updated}","series":[\n${lines}\n]}\n`);
  console.log(`OK. ${series.length} séries, ${series.filter((s) => s.score != null).length} com nota do IMDb, ${series.filter((s) => s.cover).length} capas, ${failed} falhas.`);
  console.log(`Rotten Tomatoes: ${series.filter((s) => s.rt).length} encontradas, ${series.filter((s) => s.critics != null).length} com nota dos críticos, ${series.filter((s) => s.audience != null).length} com nota do público, ${rtFailed} falhas.`);
  const news = series.filter((s) => added.includes(s.title) && !known.has(s.path));
  if (news.length && process.env.AVISO_FICHEIRO) fs.writeFileSync(process.env.AVISO_FICHEIRO, notice(news));
  console.log(first ? 'Primeira recolha.' : `Novas: ${added.length ? added.join('; ') : 'nenhuma'}`);
})().catch((e) => {
  // De hora em hora uma falha passageira não interessa: só conta como erro se já não atualizar há 2 dias.
  let recent = false;
  try { recent = FAST && Date.now() - new Date(JSON.parse(fs.readFileSync(DATA, 'utf8')).updated) < 48 * HOUR; } catch {}
  if (recent) { console.log('::warning::' + e.message.replace(/\s+/g, ' ')); return; }
  console.error('ERRO:', e.message);
  process.exitCode = 1;
});
