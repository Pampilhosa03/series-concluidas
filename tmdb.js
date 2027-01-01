// Pedidos ao TMDB e a lista de onde se vê cada título, por país (dados do JustWatch, através do TMDB).
// Usado por atualizar-filmes.js e atualizar-onde.js.
'use strict';
const fs = require('fs');
const TOKEN = (process.env.TMDB_TOKEN || '').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function tmdb(p, query = {}) {
  if (!TOKEN) throw new Error('falta a chave TMDB_TOKEN');
  for (let i = 0; ; i++) {
    const r = await fetch(`https://api.themoviedb.org/3${p}?${new URLSearchParams({ language: 'pt-PT', ...query })}`, { headers: { Authorization: 'Bearer ' + TOKEN }, signal: AbortSignal.timeout(20000) });
    if (r.ok) return r.json();
    if (![429, 500, 502, 503, 504].includes(r.status) || i >= 3) throw Object.assign(new Error(`${r.status} TMDB ${p}`), { status: r.status });
    await sleep(2000 * (i + 1));
  }
}

const service = (n) => n.replace(/ (Standard |Basic )?with Ads$| (Amazon|Apple TV|Roku Premium) Channel *$/i, '').trim(); // o mesmo serviço, vendido de outra forma

// O ficheiro tem os nomes uma só vez ("names"); cada país aponta para eles: [com subscrição, grátis, alugar ou comprar].
const same = (n) => n.toLowerCase().replace(/\+/g, 'plus').replace(/\s/g, ''); // "MGM+" e "MGM Plus"
function openBook(file) {
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { updated: null, names: [], titles: {} };
  const names = [...old.names];
  const index = new Map(names.map((n, i) => [same(n), i]));
  const list = (...lists) => [...new Set(lists.flat().filter((p) => p && p.provider_name !== 'CosmoGo') // a CosmoGo põe à venda meses antes
    .sort((a, b) => a.display_priority - b.display_priority || a.provider_id - b.provider_id)
    .map((p) => {
      const name = service(p.provider_name);
      if (!index.has(same(name))) index.set(same(name), names.push(name) - 1);
      return index.get(same(name));
    }))].slice(0, 12);
  return {
    old,
    pack(id, lands) {
      const out = { id };
      for (const land of Object.keys(lands).sort()) {
        const v = lands[land], l = [list(v.flatrate), list(v.free, v.ads), list(v.rent, v.buy)];
        if (l.flat().length) out[land] = l;
      }
      return out;
    },
    save(titles, updated) {
      const body = `"names":${JSON.stringify(names)},"titles":{\n${Object.keys(titles).sort().map((k) => `${JSON.stringify(k)}:${JSON.stringify(titles[k])}`).join(',\n')}\n}}\n`;
      const text = `{"updated":${JSON.stringify(updated)},${body}`;
      if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) fs.writeFileSync(file, text);
    },
  };
}
module.exports = { tmdb, openBook, service: (n) => same(service(n)) };
