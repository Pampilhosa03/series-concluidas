// Mantém em pagina/onde.json os sítios onde se vê cada série, em cada país.
// Uso: TMDB_TOKEN=... node atualizar-onde.js
// As séries novas são tratadas logo; as outras, todas de 12 em 12 horas.
'use strict';
const fs = require('fs');
const path = require('path');
const { each } = require('./atualizar-pagina.js');
const { tmdb, openBook } = require('./tmdb.js');
const DIR = path.join(__dirname, 'pagina');
const norm = (s) => (s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, '');

// Séries com outro nome ou outro ano no TMDB, confirmadas à mão.
const BY_HAND = {
  '/show/2023/the-swarm/': 211240,
  '/show/2022/dahmer-monster-the-jeffrey-dahmer-story/': 113988,
  '/show/2021/arthurs-law/': 82277,
  '/show/2021/beartown/': 110173,
  '/show/2021/life-in-color-with-david-attenborough/': 119815,
  '/show/2020/love-on-the-spectrum-australia/': 95730,
  '/show/2021/the-defeated/': 93781,
  '/show/2020/the-woods/': 103425,
  '/show/2018/100-code/': 62146,
  '/show/2016/ben-and-lauren-happily-ever-after/': 67829,
  '/show/2016/the-x-files/': 4087,
  '/show/2017/twin-peaks/': 1920,
};

// O código do IMDb diz qual é a série; só sem ele se procura pelo nome, que tem de ser igual e do mesmo ano.
async function identify(s) {
  if (s.tmdb) return s.tmdb;
  if (s.imdb) {
    const hit = (await tmdb('/find/' + s.imdb, { external_source: 'imdb_id' })).tv_results[0];
    if (hit) return hit.id;
  }
  const name = s.title.replace(/ \(\d{4}\)$/, '');
  const hits = (await tmdb('/search/tv', { query: name })).results.filter((r) => [r.name, r.original_name].some((n) => norm(n) === norm(name)) && Math.abs(parseInt(r.first_air_date, 10) - s.year) <= 1);
  return hits.length === 1 ? hits[0].id : null;
}

(async () => {
  const data = JSON.parse(fs.readFileSync(path.join(DIR, 'series.json'), 'utf8'));
  const series = [...data.series, ...data.ending];
  const book = openBook(path.join(DIR, 'onde.json'));
  const old = book.old.titles;
  const all = !book.old.updated || Date.now() - Date.parse(book.old.updated) > 12 * 3600e3;
  const todo = all ? series : series.filter((s) => !old[s.path]);
  if (!todo.length) return console.log('Sem alterações.');
  const titles = Object.fromEntries(series.filter((s) => old[s.path]).map((s) => [s.path, old[s.path]]));
  const failed = await each(todo, 12, 0, async (s) => {
    const id = BY_HAND[s.path] || s.tmdb || old[s.path]?.id || await identify(s);
    try { titles[s.path] = id ? book.pack(id, (await tmdb(`/tv/${id}/watch/providers`)).results) : { id: null }; }
    catch (e) { if (e.status !== 404) throw e; titles[s.path] = { id: null }; }
  });
  if (failed > todo.length / 4 && failed > 3) throw new Error(`${failed} de ${todo.length} séries falharam`);
  book.save(titles, all ? new Date().toISOString() : book.old.updated);
  const n = (test) => Object.values(titles).filter(test).length;
  console.log(`OK. ${todo.length} séries vistas: ${n((t) => t.PT)} em Portugal, ${n((t) => !t.PT && Object.keys(t).length > 1)} só lá fora, ${n((t) => t.id && Object.keys(t).length === 1)} em lado nenhum, ${n((t) => !t.id)} por identificar; ${failed} falhas.`);
})().catch((e) => {
  console.log('::warning::Onde ver: ' + e.message.replace(/\s+/g, ' '));
  process.exitCode = 1;
});
