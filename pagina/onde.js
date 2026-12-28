'use strict';
// "Onde ver", na ficha das séries e dos filmes: Portugal primeiro e os outros países à escolha.
{
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const lands = new Intl.DisplayNames('pt-PT', { type: 'region' });
const ABROAD = ['US', 'GB', 'IE', 'ES', 'FR', 'DE', 'IT', 'BR', 'CA', 'AU'];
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
    html += t.PT ? `<h4>Em Portugal</h4>${list('PT')}` : '<p>De momento, não aparece em Portugal.</p>';
    if (others.length) html += `<label for="land">Noutros países</label><select id="land">${t.PT ? `<option value="">Escolher país (${others.length})</option>` : ''}${others.map((c) => `<option value="${c}">${esc(lands.of(c))}</option>`).join('')}</select><div class="abroad" aria-live="polite"></div>`;
    html += '<p class="note">Informação do JustWatch.</p>';
  }
  box.innerHTML = html;
  const pick = box.querySelector('select');
  if (!pick) return;
  const show = () => { box.querySelector('.abroad').innerHTML = pick.value ? list(pick.value) : ''; };
  // Sem nada em Portugal, mostra logo um país onde se vê.
  if (!t.PT) pick.value = ABROAD.find((c) => others.includes(c)) || others[0];
  pick.onchange = show;
  show();
};
}
