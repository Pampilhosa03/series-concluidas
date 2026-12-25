// Mantém a lista de todas as séries concluídas do ismyshowcancelled.com em pagina/series.json, com as notas do
// IMDb, do Rotten Tomatoes e do Metacritic. Episódios, resumos (pagina/resumos.json) e capas (pagina/capas) vêm do TVmaze.
// Uso: node atualizar-pagina.js [--rapido]
// --rapido: vê só se a lista mudou e trata das séries novas; uma vez por dia faz tudo na mesma.
// Se houver séries acabadas há pouco e AVISO_FICHEIRO estiver definido, escreve lá o texto do aviso.
'use strict';
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { Readable } = require('stream');
const { createGunzip } = require('zlib');
const SITE = 'https://www.ismyshowcancelled.com';
const DIR = path.join(__dirname, 'pagina');
const DATA = path.join(DIR, 'series.json');
const TEXTS = path.join(DIR, 'resumos.json');
const COVERS = path.join(DIR, 'capas');
const STATE = path.join(__dirname, 'estado.json');
const FAST = process.argv.includes('--rapido');
const HOUR = 3600e3;
const DAY = 24 * HOUR;
const RECENT = 120; // dias em que as notas de uma série ainda mudam muito
const ROTATE = 60; // séries antigas cujas notas são renovadas por dia

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, missing) {
  for (let i = 0; ; i++) {
    // A Wikipédia pede identificação a quem faz pedidos automáticos.
    const headers = url.includes('.wikipedia.org/') ? { 'User-Agent': 'series-list-updater/1.0' } : {};
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
    if (r.ok) return r;
    // O Metacritic responde 301 sem destino nas páginas que deixou de ter.
    if (missing && [301, 404].includes(r.status)) return null;
    if (![429, 502, 503].includes(r.status) || i >= 3) throw new Error(r.status + ' ' + url);
    await sleep(5000 * (i + 1));
  }
}
// Trata de várias séries ao mesmo tempo, sem que o erro numa pare as outras.
async function each(list, workers, gap, work) {
  const queue = [...list];
  let failed = 0;
  await Promise.all(Array.from({ length: workers }, async () => {
    for (let s; (s = queue.shift());) {
      try { await work(s); } catch (e) { failed++; console.warn('Aviso:', s.title ?? s, e.message); }
      await sleep(gap);
    }
  }));
  return failed;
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
function pick(results, title, year, network, end) {
  const want = norm(title.replace(/ \(\d{4}\)$/, ''));
  const shows = results.map((r) => r.show);
  const gap = (s) => (yearOf(s) ? Math.abs(yearOf(s) - year) : Infinity);
  const channel = (s) => {
    const a = norm((s.network || s.webChannel)?.name || ''), b = norm(network || '');
    return Boolean(a && b && (a.includes(b) || b.includes(a)));
  };
  const best = shows.filter((s) => norm(s.name) === want).sort((a, b) => gap(a) - gap(b))[0];
  if (best && (gap(best) <= 1 || (gap(best) <= 3 && channel(best)))) return best;
  // Séries que estrearam noutro país uns anos antes: o nome é o mesmo e o ano em que acabaram também.
  const sameEnd = (s) => Boolean(s.ended) && +s.ended.slice(0, 4) === end;
  const abroad = shows.filter((s) => norm(s.name) === want && gap(s) <= 5 && sameEnd(s));
  if (abroad.length === 1) return abroad[0];
  const bare = (s) => s.replace(/^the /, '');
  const b = bare(want);
  const near = shows.find((s) => {
    const a = bare(norm(s.name));
    return gap(s) <= 1 && a && (a === b || ((a.startsWith(b + ' ') || b.startsWith(a + ' ') || a.endsWith(' ' + b)) && channel(s)));
  });
  // Um único resultado com o ano certo costuma ser a mesma série com o título original.
  if (near) return near;
  // Título traduzido: aceita-se se a estreia, o fim e o canal forem os mesmos e só houver uma assim.
  const translated = shows.filter((s) => gap(s) === 0 && sameEnd(s) && channel(s));
  if (translated.length === 1) return translated[0];
  return shows.find((s) => shows.length === 1 && gap(s) <= 1 && channel(s)) || null;
}

function cards(html) {
  return html.split('<div class="shows-item">').slice(1).map((c) => {
    const link = /href="https?:\/\/[^"/]+(\/show\/(\d{4})\/[^"]+)"/.exec(c);
    const name = /<h3>(.*?)<\/h3>/.exec(c);
    if (!link || !name) return null;
    const stat = (k) => text((new RegExp(`<span>${k}:[^<]*</span><span>(.*?)</span>`).exec(c) || [])[1]);
    return { path: link[1], year: +link[2], title: text(name[1]), years: stat('Years').replace(' - 0000', ''), network: stat('Network'), genre: stat('Genre') };
  }).filter(Boolean);
}
// Lista por ordem alfabética: o robots.txt do site não permite usar as versões ordenadas (?sort=).
const listPage = async (n) => cards(await (await get(`${SITE}/shows/concluded/page/${n}/`)).text());
const mark = (list) => list.map((c) => c.path).join(' ');

async function wholeList(guess) {
  const pages = new Map();
  const failed = await each(Array.from({ length: guess }, (_, i) => i + 1), 2, 400, async (n) => pages.set(n, await listPage(n)));
  if (failed) throw new Error(`${failed} páginas da lista falharam`);
  let last = guess;
  while (pages.get(last)?.length) { last++; await sleep(400); pages.set(last, await listPage(last)); }
  while (last > 1 && !pages.get(last)?.length) last--;
  const all = new Map();
  for (let n = 1; n <= last; n++) for (const c of pages.get(n)) all.set(c.path, c);
  if (!all.size) throw new Error('Não encontrei séries. O site pode ter mudado.');
  return { all, last, mark: mark(pages.get(last)) };
}

async function enrich(s, texts) {
  const t = pick(await tvmaze('/search/shows?q=' + encodeURIComponent(s.title.replace(/ \(\d{4}\)$/, ''))), s.title, s.year, s.network, +(/(\d{4})$/.exec(s.years) || [0, s.year])[1]);
  if (!t) return;
  if (s.tvmaze && s.tvmaze !== t.id) {
    for (const k of ['episodes', 'seasons', 'cover', 'imdb', 'score', 'votes', 'rt', 'critics', 'audience', 'mc', 'meta', 'tmdb']) delete s[k];
    delete texts[s.path];
  }
  s.tvmaze = t.id;
  s.ended = t.ended || null;
  if (/^tt\d+$/.test(t.externals?.imdb || '')) s.imdb = t.externals.imdb;
  const summary = text(t.summary).slice(0, 600);
  if (summary && !texts[s.path]) texts[s.path] = { en: summary };
  if (!s.episodes) {
    const eps = await tvmaze(`/shows/${t.id}/episodes`);
    if (eps.length) { s.episodes = eps.length; s.seasons = new Set(eps.map((e) => e.season)).size; }
  }
  if (!s.cover && t.image?.medium) {
    const img = Buffer.from(await (await get(t.image.medium)).arrayBuffer());
    const ext = img[0] === 0xff ? 'jpg' : img[0] === 0x89 ? 'png' : null;
    if (ext) {
      fs.writeFileSync(path.join(COVERS, `${t.id}.${ext}`), img);
      s.cover = `capas/${t.id}.${ext}`;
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

// O Wikidata liga o código do IMDb às páginas certas do Rotten Tomatoes e do Metacritic e ao código do TMDB, que o SeriesGraph usa.
async function links(series) {
  const found = new Map();
  const ids = series.filter((s) => s.imdb && !(s.rt && s.mc && s.tmdb)).map((s) => s.imdb);
  for (let i = 0; i < ids.length; i += 200) {
    const q = `SELECT ?i ?r ?m ?t WHERE { VALUES ?i { ${ids.slice(i, i + 200).map((x) => `"${x}"`).join(' ')} } ?x wdt:P345 ?i. OPTIONAL { ?x wdt:P1258 ?r } OPTIONAL { ?x wdt:P1712 ?m } OPTIONAL { ?x wdt:P4983 ?t } }`;
    const r = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST', body: new URLSearchParams({ query: q, format: 'json' }),
      headers: { 'User-Agent': 'series-list-updater/1.0', Accept: 'application/sparql-results+json' }, signal: AbortSignal.timeout(40000),
    });
    if (!r.ok) throw new Error(r.status + ' Wikidata');
    for (const b of (await r.json()).results.bindings) found.set(b.i.value, { rt: b.r?.value, mc: b.m?.value, tmdb: b.t?.value });
    await sleep(1000);
  }
  return found;
}

// Experimenta o endereço conhecido e depois os prováveis; nos prováveis confirma o nome e o ano.
async function tryPages(s, base, known, guesses, read) {
  const list = [...new Set([known, ...guesses])].filter((p) => /^(tv|m|movie)\/[\w-]+$/.test(p || ''));
  for (const p of list) {
    const r = await get(base + p, true);
    if (!r) { await sleep(300); continue; }
    const got = read(await r.text());
    if (p !== known && !(norm(got.name) === norm(s.en || s.title) && Math.abs(got.year - s.year) <= 1)) { await sleep(300); continue; }
    return { page: p, ...got };
  }
  return null;
}
const parse = (html, re) => { try { return JSON.parse(re.exec(html)[1]); } catch { return null; } };

// Só lê as páginas das séries: nenhum dos dois sites permite usar a pesquisa.
async function rotten(s, link, kind = 'tv') {
  const slug = norm((s.en || s.title).replace(/\./g, '')).replace(/[^a-z0-9]+/g, '_');
  const got = await tryPages(s, 'https://www.rottentomatoes.com/', s.rt || link, [`${kind}/${slug}_${s.year}`, `${kind}/${slug}`], (html) => {
    const info = parse(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    const card = parse(html, /id="media-scorecard-json"[^>]*>([\s\S]*?)<\/script>/);
    if (!info || !card) throw new Error('página do Rotten Tomatoes sem dados');
    const pct = (x) => { const n = parseInt(x?.scorePercent, 10); return Number.isNaN(n) ? null : n; };
    return { name: text(info.name).replace(/ \(\d{4}\)$/, ''), year: parseInt(info.dateCreated, 10), critics: pct(card.criticsScore), audience: pct(card.audienceScore) };
  });
  if (got) Object.assign(s, { rt: got.page, critics: got.critics, audience: got.audience });
}
async function metacritic(s, link, kind = 'tv') {
  const slug = norm(s.en || s.title).replace(/[^a-z0-9]+/g, '-');
  const got = await tryPages(s, 'https://www.metacritic.com/', s.mc || link, [`${kind}/${slug}`, `${kind}/${slug}-${s.year}`], (html) => {
    const info = parse(html, /<script[^>]*data-hid="product-json-ld"[^>]*>([\s\S]*?)<\/script>/);
    if (!info) throw new Error('página do Metacritic sem dados');
    const rating = info.aggregateRating;
    const n = rating?.name === 'Metascore' && rating.bestRating === 100 ? Math.round(+rating.ratingValue) : 0;
    return { name: text(info.name).replace(/ \(\d{4}\)$/, ''), year: parseInt(info.datePublished, 10), meta: n > 0 ? n : null };
  });
  if (got) Object.assign(s, { mc: got.page, meta: got.meta });
}

async function scores(list, save, film) {
  let found = new Map();
  try { found = await links(list); } catch (e) { console.warn('Aviso:', e.message); }
  for (const s of list) if (/^\d+$/.test(found.get(s.imdb)?.tmdb || '')) s.tmdb = +found.get(s.imdb).tmdb;
  let n = 0;
  const [a, b] = await Promise.all([
    each(list, 2, 500, async (s) => { await rotten(s, found.get(s.imdb)?.rt, film ? 'm' : 'tv'); }),
    each(list, 2, 700, async (s) => { s.visto = new Date().toISOString().slice(0, 10); if (++n % 100 === 0) { save(); console.log(`Notas: ${n}`); } await metacritic(s, found.get(s.imdb)?.mc, film ? 'movie' : 'tv'); }),
  ]);
  console.log(`Falhas: Rotten Tomatoes ${a}, Metacritic ${b}, em ${list.length} ${film ? 'filmes' : 'séries'}.`);
}

// Média de 0 a 100 em que cada site vale o mesmo. O Rotten Tomatoes conta com a média entre críticos e público.
const mean = (l) => { const x = l.filter((n) => n != null); return x.length ? x.reduce((a, b) => a + b) / x.length : null; };
function average(s) {
  const m = mean([s.score != null ? s.score * 10 : null, mean([s.critics, s.audience]), s.meta]);
  return m == null ? null : Math.round(m);
}

// Data do último episódio. Se o TVmaze não a tiver, ou não bater com o site, vale o fim do ano indicado no site.
function finalDate(s) {
  const year = +(/(\d{4})$/.exec(s.years) || [0, s.year])[1];
  return s.ended && Math.abs(+s.ended.slice(0, 4) - year) <= 1 ? s.ended : `${year}`;
}
const isRecent = (s, now, days) => { const f = finalDate(s); return f.length === 4 ? +f >= now.getFullYear() : now - new Date(f) < days * DAY; };

// Primeira linha: título. Resto: texto. Os nomes vêm de fora, por isso perdem os símbolos de formatação.
function notice(news) {
  const plain = (t) => t.replace(/[@#<>[\]`*_|\\]/g, ' ').replace(/\s+/g, ' ').trim();
  const top = [...news].sort((a, b) => (b.media ?? -1) - (a.media ?? -1));
  const names = top.slice(0, 4).map((s) => plain(s.title)).join(', ') + (top.length > 4 ? ` e mais ${top.length - 4}` : '');
  const lines = top.map((s) => {
    const marks = [s.media != null && `média ${s.media}`, s.score != null && `IMDb ${s.score.toFixed(1).replace('.', ',')}`, s.critics != null && `Rotten Tomatoes ${s.critics}%`, s.meta != null && `Metascore ${s.meta}`].filter(Boolean);
    return `- **${plain(s.title)}** (${plain([s.years, s.network].filter(Boolean).join(', '))}): ${marks.join(', ') || 'ainda sem nota'}`;
  });
  return `${top.length === 1 ? 'Série nova concluída' : top.length + ' séries novas concluídas'}: ${names}\n${lines.join('\n')}\n`;
}

// ---------- Séries na última temporada ----------
// O calendário de estreias do site marca as últimas temporadas que aí vêm.
async function calendar() {
  const html = await (await get(SITE + '/premieredates/')).text();
  return html.split('<div class="premiere-item">').slice(1).filter((c) => c.includes('(Final Season)'))
    .map((c) => /href="https?:\/\/[^"/]+(\/show\/\d{4}\/[^"]+)"/.exec(c)?.[1]).filter(Boolean);
}
// A Wikipédia completa com as que já começaram ou ainda não têm data.
async function announced() {
  const base = { action: 'query', format: 'json', formatversion: 2, generator: 'search', gsrlimit: 50, prop: 'extracts', exintro: 1, explaintext: 1, exlimit: 20, gsrsearch: 'insource:/last_aired *= *present/ "final season"' };
  const pages = new Map();
  for (let more = {}; more;) {
    const r = await (await get('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ ...base, ...more }))).json();
    if (r.error) throw new Error('Wikipédia: ' + r.error.info);
    for (const p of r.query?.pages || []) if (p.extract) pages.set(p.title, p.extract);
    more = r.continue?.excontinue ? r.continue : null;
    await sleep(500);
  }
  const found = [];
  for (const [title, extract] of pages) {
    const line = extract.split(/(?<=[.!?])\s+/).find((x) => /\w+(th|rd|nd|st) and final (season|series)|final season (premiered|is set|will)/i.test(x));
    if (!line) continue;
    const when = /(?:releas|premier|expect|set )[^.]*\b(20\d\d)/.exec(line);
    found.push({ title: title.replace(/ season \d+$/, '').replace(/ \([^)]*\)$/, ''), when: when ? +when[1] : null });
  }
  return found;
}
// Confirma no site que a série ainda está no ar e não foi cancelada nem dada como concluída.
async function onAir(p) {
  const r = await get(SITE + p, true);
  if (!r) return null;
  const html = await r.text();
  const name = /pg-title-bar"><h2>(.*?)<\/h2>/.exec(html);
  if (!name || !html.includes('class="status-onair"')) return null;
  const flat = text(html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ''));
  const m = / Network (.{2,40}?) Genre (.{2,60}?) (?:Seasons|Cast|\*|[A-Z]\w+ -)/.exec(flat);
  return { title: text(name[1]), network: m?.[1] || '', genre: m?.[2] || '' };
}
async function lastSeasons(old, done, texts, today) {
  const wanted = new Map(old.map((s) => [s.path, { when: s.when }]));
  for (const p of await calendar()) wanted.set(p, { ...wanted.get(p), calendar: true });
  // Se a Wikipédia falhar, continua com as já conhecidas e com o calendário.
  const more = await announced().catch((e) => { console.warn('Aviso:', e.message.slice(0, 60)); return []; });
  for (const { title, when } of more) {
    const same = [...wanted.keys()].find((p) => p.split('/')[3] === norm(title).replace(/ /g, '-'));
    if (same) { wanted.get(same).when = when; continue; }
    const hit = (await tvmaze('/search/shows?q=' + encodeURIComponent(title))).map((r) => r.show).find((x) => norm(x.name) === norm(title) && x.status !== 'Ended' && x.premiered);
    if (hit) wanted.set(`/show/${yearOf(hit)}/${norm(title).replace(/ /g, '-')}/`, { when });
  }
  const list = [];
  await each([...wanted], 1, 400, async ([p, { when, calendar: listed }]) => {
    if (done.has(p)) return;
    const info = await onAir(p);
    if (!info) return;
    const s = { ...old.find((x) => x.path === p), path: p, year: +p.split('/')[2], ...info, years: p.split('/')[2] + ' - ' };
    delete s.episodes; // cresce enquanto a temporada está a dar
    await enrich(s, texts);
    if (!s.tvmaze) return;
    const seasons = (await tvmaze(`/shows/${s.tvmaze}/seasons`)).filter((x) => x.number < 1000);
    const next = seasons.at(-1);
    const back = new Date(Date.now() - 90 * DAY).toISOString().slice(0, 10);
    // Só conta como última temporada a que ainda não acabou ou acabou há pouco; a anterior não serve.
    const good = next?.premiereDate && (next.endDate || next.premiereDate) >= back && (listed || !when || next.premiereDate.startsWith(String(when)) || next.premiereDate <= today) ? next : null;
    // O fim só é de fiar quando já se conhecem todos os episódios: no início só aparece o primeiro.
    if (good?.endDate) {
      const known = (await tvmaze(`/seasons/${good.id}/episodes`)).filter((e) => e.airdate).length;
      if (known < (good.episodeOrder || 6)) good.endDate = null;
    }
    // Se a data que existe for a da temporada anterior, já anunciada outra, fica só o ano previsto.
    const previous = good && when && +good.premiereDate.slice(0, 4) < when && (good.endDate || '') < today;
    Object.assign(s, { season: good && !previous ? good.number : null, starts: good && !previous ? good.premiereDate : null, ends: good && !previous ? good.endDate || null : null, when: when || null });
    delete s.ended;
    list.push(s);
  });
  await scores(list, () => {});
  try { await imdbScores(list); } catch (e) { console.warn('Aviso:', e.message); }
  for (const s of list) s.media = average(s);
  // Sem data de fim conhecida, conta com umas oito semanas de episódios.
  const key = (s) => s.ends || (s.starts && new Date(+new Date(s.starts) + 56 * DAY).toISOString().slice(0, 10)) || (s.when ? `${s.when}-99` : '9999');
  return list.sort((a, b) => key(a).localeCompare(key(b)) || a.title.localeCompare(b.title));
}

// Resultado em português simples na página de cada execução do GitHub.
function report(line) {
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, line + '\n');
}
const read = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
async function main() {
  fs.mkdirSync(COVERS, { recursive: true });
  const old = read(DATA, { series: [] });
  const state = read(STATE, null);
  const texts = read(TEXTS, {});
  const known = new Map(old.series.map((s) => [s.path, s]));
  const now = new Date();
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

  const daily = !FAST || !state || now - new Date(old.updated) > 23 * HOUR;
  // Uma série nova empurra as seguintes, por isso a última página da lista muda sempre que entra alguma.
  if (!daily && old.ending && mark(await listPage(state.last)) === state.mark) {
    console.log('Sem alterações.');
    report(`## Está atualizado\nA página tem as mesmas ${known.size} séries concluídas que o ismyshowcancelled.com.`);
    return;
  }

  const list = await wholeList(state?.last || 107);
  if (state && list.all.size < known.size * 0.9) throw new Error(`A lista encolheu de ${known.size} para ${list.all.size}; nada foi gravado.`);
  const series = [...list.all.values()].map((c) => ({ added: null, ...known.get(c.path), ...c }));

  let ending = (old.ending || []).filter((s) => !list.all.has(s.path));

  function save(done) {
    for (const s of series) s.media = average(s);
    series.sort((a, b) => finalDate(b).localeCompare(finalDate(a)) || a.title.localeCompare(b.title));
    const updated = done && daily ? now.toISOString() : old.updated || now.toISOString();
    fs.writeFileSync(TEXTS, `{\n${[...series, ...ending].filter((s) => texts[s.path]).map((s) => `${JSON.stringify(s.path)}:${JSON.stringify(texts[s.path])}`).join(',\n')}\n}\n`);
    fs.writeFileSync(DATA, `{"updated":"${updated}","ending":[\n${ending.map((s) => JSON.stringify(s)).join(',\n')}\n],"series":[\n${series.map((s) => JSON.stringify(s)).join(',\n')}\n]}\n`);
  }

  // Séries novas, as acabadas há pouco e, por dia, algumas das antigas que não são vistas há mais tempo.
  const fresh = series.filter((s) => !s.visto);
  const seen = series.filter((s) => s.visto);
  const recent = daily ? seen.filter((s) => isRecent(s, now, RECENT)) : [];
  const older = daily ? seen.filter((s) => !recent.includes(s)).sort((a, b) => a.visto.localeCompare(b.visto)).slice(0, ROTATE) : [];
  const todo = [...fresh, ...recent, ...older];

  let n = 0;
  const failed = await each(todo.filter((s) => !s.tvmaze || !older.includes(s)), 1, 0, async (s) => {
    if (++n % 100 === 0) { save(); console.log(`TVmaze: ${n}`); }
    await enrich(s, texts);
  });
  try { await imdbScores(daily ? series : todo); } catch (e) { console.warn('Aviso:', e.message); }
  await scores(todo, save);

  if (daily || !old.ending) {
    try { ending = await lastSeasons(ending, list.all, texts, today); } catch (e) { console.warn('Aviso:', e.message); }
    console.log(`Na última temporada: ${ending.length}`);
  }

  // Só avisa das que acabaram há pouco, não das antigas que o site acrescente à lista.
  const news = state ? fresh.filter((s) => !known.has(s.path) && isRecent(s, now, 180)) : [];
  for (const s of news) s.added = today;
  save(true);
  const keep = new Set([...series, ...ending].map((s) => s.cover));
  for (const f of fs.readdirSync(COVERS)) if (!keep.has('capas/' + f)) fs.unlinkSync(path.join(COVERS, f));
  fs.writeFileSync(STATE, JSON.stringify({ last: list.last, mark: list.mark }) + '\n');

  const count = (k) => series.filter((s) => s[k] != null).length;
  console.log(`OK. ${series.length} séries; IMDb ${count('score')}, críticos ${count('critics')}, público ${count('audience')}, Metascore ${count('meta')}, média ${count('media')}, capas ${count('cover')}; ${failed} falhas no TVmaze.`);
  if (news.length && process.env.AVISO_FICHEIRO) fs.writeFileSync(process.env.AVISO_FICHEIRO, notice(news));
  const added = series.filter((s) => !known.has(s.path)).map((s) => s.title.replace(/[<>[\]`*_|\\]/g, ' '));
  report(added.length ? `## Não estava atualizado, mas já está\nSéries que faltavam: ${added.join('; ')}. Aparecem na página dentro de um ou dois minutos.` : `## Está atualizado\nA página tem as mesmas ${series.length} séries concluídas que o ismyshowcancelled.com, e as notas foram renovadas.`);
  console.log(`Novas: ${news.length ? news.map((s) => s.title).join('; ') : 'nenhuma'}`);
}
if (require.main === module) main().catch((e) => {
  // Uma falha passageira não interessa: só conta como erro se já não atualizar há 2 dias.
  let recent = false;
  try { recent = FAST && Date.now() - new Date(JSON.parse(fs.readFileSync(DATA, 'utf8')).updated) < 48 * HOUR; } catch {}
  // A página não pode dizer que a lista foi verificada quando o site não respondeu.
  if (recent && process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'falhou=sim\n');
  if (recent) report('## Não consegui verificar\nO site não respondeu como devia. Fica para a próxima verificação.');
  if (recent) { console.log('::warning::' + e.message.replace(/\s+/g, ' ')); return; }
  console.error('ERRO:', e.message);
  process.exitCode = 1;
});

// A recolha dos filmes (atualizar-filmes.js) usa as mesmas notas.
module.exports = { get, each, imdbScores, scores, average };
