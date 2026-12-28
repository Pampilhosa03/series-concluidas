'use strict';
// "Onde ver", na ficha das séries e dos filmes: Portugal já escolhido e os outros países na mesma lista.
{
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const lands = new Intl.DisplayNames('pt-PT', { type: 'region' });
const COMMON = ['ES', 'FR', 'GB', 'US', 'BR', 'DE']; // logo a seguir a Portugal, para não procurar numa lista de 130
const KINDS = ['Com subscrição', 'Grátis', 'Alugar ou comprar'];
let book;
const load = (file) => (book ??= fetch(file, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw r; return r.json(); }).catch(() => { book = null; return null; }));

// kind: "tv" ou "movie", para a página certa do TMDB.
window.onde = async (box, file, key, kind) => {
  const data = await load(file);
  if (!box.isConnected) return;
  const t = data?.titles[key];
  const others = Object.keys(t || {}).filter((c) => /^[A-Z]{2}$/.test(c) && c !== 'PT').sort((a, b) => lands.of(a).localeCompare(lands.of(b), 'pt'));
  const list = (land) => `<dl>${KINDS.map((k, i) => t[land][i].length ? `<div><dt>${k}</dt><dd>${t[land][i].map((n) => esc(data.names[n])).join(', ')}</dd></div>` : '').join('')}</dl>
<a class="button" href="https://www.themoviedb.org/${kind}/${+t.id}/watch?locale=${land}">Ver ${kind === 'tv' ? 'plataformas' : 'lojas'} e preços</a>`;
  let html = '<h3>Onde ver</h3>';
  if (!data) html += '<p>Não consegui carregar esta parte. Tenta outra vez daqui a pouco.</p>';
  else if (!t?.id) html += '<p>Ainda não sabemos onde se vê.</p>';
  else if (!t.PT && !others.length) html += '<p>De momento, não aparece em nenhuma loja ou plataforma.</p>';
  else {
    const options = (l) => l.map((c) => `<option value="${c}">${esc(lands.of(c))}</option>`).join('');
    const near = COMMON.filter((c) => others.includes(c)), rest = others.filter((c) => !near.includes(c));
    if (!t.PT) html += `<p class="none"><strong>Não há em Portugal.</strong> Mas há ${others.length === 1 ? 'noutro país' : `noutros ${others.length} países`}.</p>`;
    html += `<label for="land">${t.PT ? 'País' : 'Ver noutro país'}</label><select id="land">${t.PT ? options(['PT']) : '<option value="">Escolher país</option>'}${near.length && rest.length ? `<optgroup label="Mais procurados">${options(near)}</optgroup><optgroup label="Todos os outros">${options(rest)}</optgroup>` : options(others)}</select><div class="there" aria-live="polite"></div>`;
    html += '<p class="note">Informação do JustWatch.</p>';
  }
  box.innerHTML = html;
  const pick = box.querySelector('select');
  if (!pick) return;
  const show = () => { box.querySelector('.there').innerHTML = pick.value ? list(pick.value) : ''; };
  if (!t.PT && others.length === 1) pick.value = others[0];
  pick.onchange = show;
  show();
};
}
