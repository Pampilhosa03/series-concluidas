// Traduz para português os resumos que faltam em pagina/resumos.json e pagina/filmes-resumos.json, com o Bergamot (o tradutor do Firefox).
// Corre todo aqui, sem chaves nem custos. Uso: node traduzir.mjs [--ver]
// --ver: só diz se falta traduzir alguma coisa (código 0 se faltar, 1 se não).
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { paraPortugal } from './portugues.mjs';

const books = ['resumos.json', 'filmes-resumos.json'].map((f) => new URL('pagina/' + f, import.meta.url)).filter((f) => fs.existsSync(f))
  .map((file) => ({ file, data: JSON.parse(fs.readFileSync(file, 'utf8')) }));
const todo = books.flatMap(({ data }) => Object.entries(data).filter(([, t]) => t.en && !t.pt).map(([key, t]) => [data, key, t]));
if (process.argv.includes('--ver')) process.exit(todo.length ? 0 : 1);
if (!todo.length) process.exit(0);

// O pacote diz que é todo ESM, mas esta parte é CommonJS e sem isto não arranca no Node.
const worker = new URL('worker/package.json', import.meta.resolve('@browsermt/bergamot-translator/translator.js'));
fs.writeFileSync(worker, '{"type":"commonjs"}');
const { BatchTranslator, TranslatorBacking } = await import('@browsermt/bergamot-translator/translator.js');
const RECORDS = 'https://firefox.settings.services.mozilla.com/v1/buckets/main/collections/translations-models/records';
const FILES = 'https://firefox-settings-attachments.cdn.mozilla.net/';

class Mozilla extends TranslatorBacking {
  async loadModelRegistery() {
    const r = await fetch(RECORDS, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(r.status + ' modelos da Mozilla');
    const all = (await r.json()).data.filter((m) => m.fromLang === 'en' && m.toLang === 'pt' && /^[12]\.\d+$/.test(m.version) && !m.filter_expression);
    const version = all.map((m) => m.version).sort((a, b) => b - a)[0];
    const files = {};
    for (const m of all) if (m.version === version) files[m.fileType] = { name: FILES + m.attachment.location, expectedSha256Hash: m.attachment.hash };
    if (!files.model || !files.lex || !files.vocab) throw new Error('modelo inglês-português incompleto');
    return [{ from: 'en', to: 'pt', files }];
  }
  // A biblioteca não confirma os ficheiros no Node, por isso confirma-se aqui.
  async fetch(url, checksum) {
    const r = await fetch(url, { signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error(r.status + ' ' + url);
    const buffer = await r.arrayBuffer();
    if (createHash('sha256').update(Buffer.from(buffer)).digest('hex') !== checksum) throw new Error('ficheiro do modelo com erro');
    return buffer;
  }
}

// Os resumos são cortados aos 600 caracteres: acaba na última frase completa.
const whole = (t) => (/[.!?…"”)]$/.test(t) ? t : t.replace(/^([\s\S]*[.!?…]["”)]?)\s[\s\S]*$/, '$1'));

const options = { workers: 2, batchSize: 8 };
const translator = new BatchTranslator(options, new Mozilla(options));
const limit = setTimeout(() => { console.error('A tradução demorou demasiado.'); process.exit(1); }, 170e3);
await Promise.all(todo.map(async ([data, key, t]) => {
  const { target } = await translator.translate({ from: 'en', to: 'pt', text: whole(t.en), html: false });
  if (target.text.trim()) data[key] = { pt: paraPortugal(target.text), auto: true };
}));
console.log(`Traduzidos: ${todo.length}`);
clearTimeout(limit);
for (const { file, data } of books) fs.writeFileSync(file, `{\n${Object.entries(data).map(([k, t]) => `${JSON.stringify(k)}:${JSON.stringify(t)}`).join(',\n')}\n}\n`);
process.exit(0);
