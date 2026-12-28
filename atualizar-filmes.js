// Mantém em pagina/filmes.json os filmes que passaram há pouco pelo cinema e a primeira data em que saem em digital,
// em qualquer país. Datas do TMDB; o que já está disponível vem do JustWatch, através do TMDB.
// Uso: TMDB_TOKEN=... node atualizar-filmes.js
// Se um filme passar a estar disponível e AVISO_FICHEIRO estiver definido, escreve lá o texto do aviso.
'use strict';
const fs = require('fs');
const path = require('path');
const { each, imdbScores, scores, average } = require('./atualizar-pagina.js');
const DATA = path.join(__dirname, 'pagina', 'filmes.json');
const TEXTS = path.join(__dirname, 'pagina', 'filmes-resumos.json');
const DAY = 864e5;
const WINDOW = 240; // dias que um filme fica na lista depois de estrear
const TOKEN = (process.env.TMDB_TOKEN || '').trim();

const iso = (d) => d.toLocaleDateString('sv'); // data local, AAAA-MM-DD
const today = iso(new Date());
const shift = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const read = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function tmdb(p, query = {}) {
  for (let i = 0; ; i++) {
    const r = await fetch(`https://api.themoviedb.org/3${p}?${new URLSearchParams({ language: 'pt-PT', ...query })}`, { headers: { Authorization: 'Bearer ' + TOKEN }, signal: AbortSignal.timeout(20000) });
    if (r.ok) return r.json();
    if (![429, 500, 502, 503, 504].includes(r.status) || i >= 3) throw new Error(`${r.status} TMDB ${p}`);
    await sleep(2000 * (i + 1));
  }
}

// Em exibição em Portugal e nos Estados Unidos, mais os mais populares que estrearam nos últimos meses.
async function candidates() {
  const ids = new Set();
  const add = async (p, query, pages) => {
    for (let page = 1, total = 1; page <= Math.min(pages, total); page++) {
      const d = await tmdb(p, { ...query, page });
      total = d.total_pages;
      for (const m of d.results) ids.add(m.id);
    }
  };
  await Promise.all([
    add('/movie/now_playing', { region: 'PT' }, 5),
    add('/movie/now_playing', { region: 'US' }, 3),
    add('/discover/movie', { sort_by: 'popularity.desc', with_release_type: '2|3', 'primary_release_date.gte': shift(today, -WINDOW), 'primary_release_date.lte': today }, 10),
  ]);
  return ids;
}

// O TMDB só dá o dia. As lojas abrem à meia-noite do país onde o filme sai; as plataformas americanas lançam
// para todo o mundo à meia-noite de Los Angeles. Daqui sai a hora provável, que a página mostra em hora de Portugal.
const ZONES = { US: 'America/New_York', CA: 'America/New_York', BR: 'America/Sao_Paulo', MX: 'America/Mexico_City', AU: 'Australia/Sydney', RU: 'Europe/Moscow', PT: 'Europe/Lisbon', ES: 'Europe/Madrid', DE: 'Europe/Berlin', AR: 'America/Argentina/Buenos_Aires', CL: 'America/Santiago', NZ: 'Pacific/Auckland', CN: 'Asia/Shanghai', ID: 'Asia/Jakarta', UA: 'Europe/Kyiv' };
const zone = (land) => ZONES[land] || new Intl.Locale('und', { region: land }).getTimeZones?.()?.[0] || 'UTC';
function midnight(day, tz) {
  const utc = Date.parse(day + 'T00:00:00Z');
  const offset = (t) => Date.parse(new Date(t).toLocaleString('sv', { timeZone: tz }).replace(' ', 'T') + 'Z') - t;
  return utc - offset(utc - offset(utc));
}
const opening = (r) => midnight(r.day, /netflix|disney|hbo|^max$|paramount|peacock/i.test(r.note) ? 'America/Los_Angeles' : zone(r.land));
const lisbon = (t) => new Date(t).toLocaleDateString('sv', { timeZone: 'Europe/Lisbon' });

// O TMDB guarda cada resposta até 8 horas, e um filme podia sair sem darmos por isso. Um pedido diferente traz dados
// frescos (não usamos as imagens, e o TMDB ignora parâmetros inventados): a cada atualização nos que estão a sair (são poucos), de hora a hora nos outros.
function fresh(f) {
  if (!f) return {};
  const near = !f.sure && f.at && Math.abs(Date.parse(f.at) - Date.now()) < 7 * DAY;
  return { include_image_language: 'x' + (near ? Date.now() : Math.floor(Date.now() / 36e5)) };
}

// Onde se vê: em Portugal ou, se cá ainda não houver, num só país lá fora. Um país que só vende pode estar em pré-venda.
const ABROAD = ['US', 'GB', 'IE', 'ES', 'FR', 'DE', 'IT', 'BR', 'CA', 'AU'];
const same = (n) => n.toLowerCase().replace(/\+/g, 'plus').replace(/\s/g, ''); // "MGM+" e "MGM Plus"
function where(lands) {
  const names = (...lists) => [...new Set(lists.flat().filter((p) => p && p.provider_name !== 'CosmoGo').sort((a, b) => a.display_priority - b.display_priority || a.provider_id - b.provider_id)
    .map((p) => p.provider_name.replace(/ (Standard |Basic )?with Ads$| (Amazon|Apple TV|Roku Premium) Channel *$/i, '').trim()))]
    .filter((n, i, all) => all.findIndex((x) => same(x) === same(n)) === i).slice(0, 8);
  const place = (land) => {
    const v = lands[land] || {};
    return { land, play: names(v.flatrate), free: names(v.free, v.ads), shop: names(v.rent, v.buy), sale: !v.flatrate && !v.free && !v.ads && !v.rent };
  };
  const some = ['PT', ...ABROAD, ...Object.keys(lands).filter((l) => l !== 'PT' && !ABROAD.includes(l)).sort()].map(place).filter((p) => p.play.length + p.free.length + p.shop.length);
  const best = some.find((p) => p.land === 'PT') || some.find((p) => !p.sale) || some[0];
  if (!best) return null;
  const { sale, ...rest } = best;
  return rest;
}

const latin = (t) => /^[\p{Script=Latin}\p{N}\p{P}\p{S}\p{Z}\p{M}]+$/u.test(t);
function build(d, old = {}) {
  const dates = d.release_dates.results.flatMap((c) => c.release_dates.map((r) => ({ land: c.iso_3166_1, type: r.type, note: r.note || '', day: r.release_date.slice(0, 10) }))).sort((a, b) => a.day.localeCompare(b.day));
  const first = (types, land) => dates.find((r) => types.includes(r.type) && (!land || r.land === land))?.day;
  const start = first([2, 3]);
  if (!start || start > today) return null;
  const here = first([2, 3], 'PT');
  const known = Boolean(old.tmdb);
  if (gap(start, today) > WINDOW && !(here && here <= today && gap(here, today) <= 90 && gap(start, here) < 730)) return null;
  if (!d.external_ids.imdb_id || !d.poster_path || d.adult) return null;
  if (!known && !here && d.vote_count < 20 && d.popularity < 12) return null;

  // Uma data digital muito antes da estreia é engano.
  const digital = dates.filter((r) => r.type === 4 && r.day >= shift(start, -30)).map((r) => ({ ...r, at: opening(r) })).sort((a, b) => a.at - b.at);
  const at = digital[0]?.at ?? null;
  const out = at && lisbon(at);
  const here4 = digital.find((r) => r.land === 'PT');
  const pt = here4 ? lisbon(here4.at) : null;
  // Só compra não conta antes da hora: costuma ser pré-venda (a CosmoGo põe-na meses antes).
  const offered = Object.values(d['watch/providers'].results).some((v) => v.flatrate || v.rent || v.free || v.ads
    || (at && at <= Date.now() && v.buy?.some((p) => p.provider_name !== 'CosmoGo')));
  const f = { ...old, tmdb: d.id, imdb: d.external_ids.imdb_id, year: +start.slice(0, 4), start, here: here ?? null, wide: first([3]) ?? null, out, at: at && new Date(at).toISOString(), pt };
  const english = d.translations.translations.find((t) => t.iso_639_1 === 'en' && t.data.title)?.data.title;
  f.en = d.original_language === 'en' ? d.original_title : english || d.original_title;
  f.title = latin(d.title) ? d.title : f.en;
  f.genres = d.genres.map((g) => g.name);
  f.minutes = d.runtime || null;
  f.poster = d.poster_path;
  const clips = d.videos.results.filter((v) => v.site === 'YouTube' && v.type === 'Trailer');
  f.trailer = (clips.find((v) => v.iso_639_1 === 'pt' && v.iso_3166_1 === 'PT') || clips.find((v) => v.official && v.iso_639_1 === 'en') || clips.find((v) => v.iso_639_1 === 'en') || clips[0])?.key ?? old.trailer ?? null;
  // Já se vê nalgum sítio, mas sem data conhecida: conta o dia em que deu por isso.
  // A data, sozinha, não chega: só saiu quando alguém o tem. Ao fim de uma semana sem confirmação, vale a data.
  // Depois de confirmado fica confirmado, e guarda-se quando: pode ter saído mais tarde do que o previsto.
  f.sure = Boolean(old.sure || offered);
  f.seen = old.seen ?? (f.sure && old.sure === false ? new Date().toISOString() : null);
  f.ready = f.sure || Boolean(at && Date.now() - at > 7 * DAY);
  // Se a primeira hora passou sem ninguém o ter, a seguinte (noutro país) é a próxima oportunidade.
  const later = !f.ready && at <= Date.now() && digital.find((r) => r.at > Date.now());
  f.next = later ? new Date(later.at).toISOString() : null;
  const seen = f.seen && lisbon(Date.parse(f.seen));
  f.since = !f.ready ? null : seen && !(out && out >= seen) ? seen : out && out <= today ? out : seen || old.since || null;
  f.where = f.ready ? where(d['watch/providers'].results) : null;
  f.big = Boolean(old.big || d.popularity >= 20); // os pequenos demoram tempos muito diferentes
  return f;
}

// Tempo entre o cinema e o digital em metade dos filmes conhecidos (sem o quarto mais rápido nem o mais lento).
// Só entram os estreados há mais de 90 dias, para os que ainda não saíram também contarem.
function usualWait(films) {
  const waits = films.filter((f) => f.votes >= 10000 && f.wide && gap(f.wide, today) >= 90 && gap(f.wide, today) <= WINDOW && (f.out || !f.ready))
    .map((f) => (f.out ? gap(f.wide, f.out) : Infinity)).filter((n) => n >= 14).sort((a, b) => a - b);
  const [low, high] = [1, 3].map((n) => waits[Math.floor(waits.length * n / 4)]);
  console.log(`Espera habitual: ${low} a ${high} dias, em ${waits.length} filmes.`);
  return waits.length >= 15 && Number.isFinite(high) ? [low, high] : null;
}

function notice(news) {
  const plain = (t) => t.replace(/[@#<>[\]`*_|\\]/g, ' ').replace(/\s+/g, ' ').trim();
  const top = [...news].sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0));
  const names = top.slice(0, 4).map((f) => plain(f.title)).join(', ') + (top.length > 4 ? ` e mais ${top.length - 4}` : '');
  const lines = top.map((f) => {
    const marks = [f.media != null && `média ${f.media}`, f.score != null && `IMDb ${f.score.toFixed(1).replace('.', ',')}`, f.critics != null && `Rotten Tomatoes ${f.critics}%`, f.meta != null && `Metascore ${f.meta}`].filter(Boolean);
    return `- **${plain(f.title)}** (${f.year}): ${marks.join(', ') || 'ainda sem nota'}`;
  });
  return `${top.length === 1 ? 'Já saiu em digital' : top.length + ' filmes já saíram em digital'}: ${names}\n${lines.join('\n')}\n`;
}

(async () => {
  if (!TOKEN) throw new Error('falta a chave TMDB_TOKEN');
  const old = read(DATA, null);
  const texts = read(TEXTS, {});
  const known = new Map((old?.films || []).map((f) => [f.tmdb, f]));
  const ids = await candidates();
  if (ids.size < 40) throw new Error(`o TMDB só devolveu ${ids.size} filmes`);
  for (const id of known.keys()) ids.add(id);

  const films = [];
  const failed = await each(ids, 8, 0, async (id) => {
    let d;
    try { d = await tmdb('/movie/' + id, { append_to_response: 'release_dates,external_ids,watch/providers,translations,videos', include_video_language: 'pt,en,null', ...fresh(known.get(id)) }); }
    catch (e) { if (known.has(id)) films.push(known.get(id)); throw e; }
    const f = build(d, known.get(id));
    if (!f) return;
    films.push(f);
    const english = d.translations.translations.find((t) => t.iso_639_1 === 'en')?.data.overview || (d.original_language === 'en' ? d.overview : '');
    if (d.overview.trim()) texts[id] = { pt: d.overview.trim() };
    else if (!texts[id]?.auto && english) texts[id] = { en: english.slice(0, 600) };
  });
  if (failed > ids.size / 4) throw new Error(`${failed} de ${ids.size} filmes falharam`);

  // Notas: todos os dias nos filmes recentes, uma vez por semana nos outros.
  const todo = films.filter((f) => !f.visto || gap(f.visto, today) >= (gap(f.start, today) < 120 ? 1 : 7));
  if (todo.length) {
    try { await imdbScores(todo); } catch (e) { console.warn('Aviso:', e.message); }
    await scores(todo, () => {}, true);
  }
  const wait = usualWait(films);
  for (const f of films) {
    f.media = average(f);
    const guess = !f.ready && !f.out && wait && f.wide && (f.big || f.votes >= 10000) ? wait.map((n) => shift(f.wide, n)) : null;
    f.guess = guess && guess[1] > shift(today, 3) ? guess : null;
  }

  // Avisa uma vez por filme, e nunca de noite. Os que já entram disponíveis não são novidade.
  const hour = new Date().getHours();
  const news = films.filter((f) => f.sure && !f.told && known.has(f.tmdb) && known.get(f.tmdb).told === false);
  const tell = news.length && hour >= 9 && hour < 23 && process.env.AVISO_FICHEIRO;
  for (const f of films) if (!news.includes(f) || tell) f.told = f.ready;
  if (tell) fs.writeFileSync(process.env.AVISO_FICHEIRO, notice(news));

  films.sort((a, b) => a.tmdb - b.tmdb);
  const body = films.map((f) => JSON.stringify(f)).join(',\n');
  const book = `{\n${films.filter((f) => texts[f.tmdb]).map((f) => `"${f.tmdb}":${JSON.stringify(texts[f.tmdb])}`).join(',\n')}\n}\n`;
  if (!fs.existsSync(TEXTS) || fs.readFileSync(TEXTS, 'utf8') !== book) fs.writeFileSync(TEXTS, book);
  if (body !== (old?.films || []).map((f) => JSON.stringify(f)).join(',\n')) fs.writeFileSync(DATA, `{"updated":"${new Date().toISOString()}","films":[\n${body}\n]}\n`);
  const n = (test) => films.filter(test).length;
  console.log(`OK. ${films.length} filmes: ${n((f) => f.ready)} disponíveis, ${n((f) => !f.ready && f.out)} com data (${n((f) => !f.ready && f.at && Date.parse(f.at) <= Date.now())} por confirmar), ${n((f) => f.guess)} com estimativa, ${n((f) => !f.ready && !f.out && !f.guess)} sem data; IMDb ${n((f) => f.score != null)}, média ${n((f) => f.media != null)}; ${failed} falhas. Avisos: ${tell ? news.length : 0}.`);
})().catch((e) => {
  console.log('::warning::Filmes: ' + e.message.replace(/\s+/g, ' '));
  process.exitCode = 1;
});
