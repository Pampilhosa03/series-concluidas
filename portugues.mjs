// Passa para português de Portugal o texto do tradutor automático, que sai com grafia e construções do Brasil.
// São regras simples: preferem deixar uma frase como está a estragá-la.
const WORDS = {
  'câncer': 'cancro', 'cânceres': 'cancros', time: 'equipa', times: 'equipas', equipe: 'equipa', equipes: 'equipas', trem: 'comboio', trens: 'comboios', ônibus: 'autocarro',
  celular: 'telemóvel', celulares: 'telemóveis', tela: 'ecrã', telas: 'ecrãs', mídia: 'comunicação social', mídias: 'redes', banheiro: 'casa de banho', garota: 'rapariga', garotas: 'raparigas',
  garoto: 'rapaz', garotos: 'rapazes', gangue: 'gangue', detetive: 'detetive', policial: 'polícia', policiais: 'polícias', esporte: 'desporto', esportes: 'desportos', esportivo: 'desportivo', esportiva: 'desportiva', esportivos: 'desportivos', esportivas: 'desportivas',
  time: 'equipa', registro: 'registo', registros: 'registos', fato: 'facto', fatos: 'factos', contato: 'contacto', contatos: 'contactos', impacto: 'impacto', controle: 'controlo', controles: 'controlos', gênero: 'género', gêneros: 'géneros',
  gênio: 'génio', gênios: 'génios', gêmeo: 'gémeo', gêmea: 'gémea', gêmeos: 'gémeos', gêmeas: 'gémeas', prêmio: 'prémio', prêmios: 'prémios', acadêmico: 'académico', acadêmica: 'académica', acadêmicos: 'académicos', acadêmicas: 'académicas',
  econômico: 'económico', econômica: 'económica', econômicos: 'económicos', econômicas: 'económicas', polêmico: 'polémico', polêmica: 'polémica', cômico: 'cómico', cômica: 'cómica', cômicos: 'cómicos', cômicas: 'cómicas', atômica: 'atómica', atômico: 'atómico', icônico: 'icónico', icônica: 'icónica', icônicos: 'icónicos', icônicas: 'icónicas',
  irônico: 'irónico', irônica: 'irónica', crônica: 'crónica', crônicas: 'crónicas', eletrônico: 'eletrónico', eletrônica: 'eletrónica', demônio: 'demónio', demônios: 'demónios', demoníaco: 'demoníaco', patrimônio: 'património', matrimônio: 'matrimónio', império: 'império', antônio: 'António', tônico: 'tónico',
  fenômeno: 'fenómeno', fenômenos: 'fenómenos', fenômenal: 'fenomenal', autônomo: 'autónomo', autônoma: 'autónoma', anônimo: 'anónimo', anônima: 'anónima', anônimos: 'anónimos', homônimo: 'homónimo', homônima: 'homónima', pandêmico: 'pandémico', pandêmica: 'pandémica', epidêmico: 'epidémico', oxigênio: 'oxigénio', hidrogênio: 'hidrogénio',
  milênio: 'milénio', milênios: 'milénios', bebê: 'bebé', bebês: 'bebés', cadê: 'onde está', metrô: 'metro', bônus: 'bónus', vênus: 'Vénus', amazônia: 'Amazónia', astronômico: 'astronómico', tecnologia: 'tecnologia', cinquenta: 'cinquenta', quatorze: 'catorze', dezesseis: 'dezasseis', dezessete: 'dezassete', dezenove: 'dezanove',
  usuário: 'utilizador', usuários: 'utilizadores', aeromoça: 'hospedeira', café: 'café', xícara: 'chávena', geladeira: 'frigorífico', terno: 'fato', calçada: 'passeio', pedestre: 'peão', caminhão: 'camião', caminhões: 'camiões', caminhonete: 'carrinha', aluguel: 'aluguer', dublagem: 'dobragem', roteirista: 'argumentista', roteiristas: 'argumentistas', roteiro: 'argumento', roteiros: 'argumentos',
  estrelado: 'protagonizado', estrelada: 'protagonizada', estrelando: 'com', estrelam: 'protagonizam', estrela: 'estrela', aposentado: 'reformado', aposentada: 'reformada', aposentados: 'reformados', aposentadoria: 'reforma', bilionário: 'multimilionário', bilionária: 'multimilionária', bilionários: 'multimilionários', bilhões: 'mil milhões', bilhão: 'mil milhões',
  prefeito: 'presidente da câmara', prefeita: 'presidente da câmara', delegacia: 'esquadra', promotor: 'procurador', promotora: 'procuradora', promotores: 'procuradores', sobrenome: 'apelido', planejar: 'planear', planeja: 'planeia', planejam: 'planeiam', planejado: 'planeado', planejamento: 'planeamento', planejando: 'planeando', gerenciar: 'gerir', gerencia: 'gere', gerenciam: 'gerem', compartilhar: 'partilhar', compartilha: 'partilha', compartilham: 'partilham', compartilhado: 'partilhado', compartilhada: 'partilhada', compartilhando: 'partilhando',
  show: 'programa', shows: 'programas', chance: 'oportunidade', chances: 'oportunidades', balé: 'ballet', seção: 'secção', seções: 'secções', assassinato: 'homicídio', assassinatos: 'homicídios', você: '', vocês: '', autônomos: 'autónomos', usar: 'usar', torcida: 'claque', nocaute: 'nocaute', grama: 'relva', favela: 'favela', esquisito: 'esquisito', bagunça: 'confusão', bagunçada: 'confusa', bagunçado: 'confuso', legal: 'legal', secundarista: 'aluno do secundário', vestibular: 'exame', diretoria: 'direção', moletom: 'camisola', maiô: 'fato de banho', sorvete: 'gelado', suco: 'sumo', açougue: 'talho', açougueiro: 'talhante', goleiro: 'guarda-redes', pênalti: 'penálti', técnico: 'técnico', faxineira: 'empregada de limpeza', faxineiro: 'empregado de limpeza', vitrine: 'montra', pôster: 'cartaz', recepção: 'receção', excepcional: 'excecional', excepcionais: 'excecionais', concepção: 'conceção', decepção: 'deceção', perspectiva: 'perspetiva', perspectivas: 'perspetivas', aspecto: 'aspeto', aspectos: 'aspetos', respectivo: 'respetivo', respectiva: 'respetiva', respectivos: 'respetivos', respectivas: 'respetivas', espectador: 'espectador', infecção: 'infeção', infecções: 'infeções', detectar: 'detetar', anistia: 'amnistia', subumano: 'sub-humano', berlim: 'Berlim', moscou: 'Moscovo', irã: 'Irão', vietnã: 'Vietname', havaí: 'Havai', teerã: 'Teerão', cingapura: 'Singapura', polônia: 'Polónia', romênia: 'Roménia', estônia: 'Estónia', letônia: 'Letónia', macedônia: 'Macedónia', eslovênia: 'Eslovénia', armênia: 'Arménia', bagdá: 'Bagdade', copenhague: 'Copenhaga', amsterdã: 'Amesterdão', groenlândia: 'Gronelândia', iugoslávia: 'Jugoslávia', palestino: 'palestiniano', canadense: 'canadiano', canadenses: 'canadianos', polonês: 'polaco', polonesa: 'polaca', tcheco: 'checo', iraniano: 'iraniano', israelense: 'israelita', israelenses: 'israelitas', holocausto: 'Holocausto', antártida: 'Antártida', nazista: 'nazi', nazistas: 'nazis', nazismo: 'nazismo', ancião: 'ancião', descolado: 'descontraído', descolada: 'descontraída', jóias: 'joias', jóia: 'joia', heróico: 'heroico', heróica: 'heroica', heróicos: 'heroicos', heróicas: 'heroicas', ideia: 'ideia', idéia: 'ideia', idéias: 'ideias', vôo: 'voo', vôos: 'voos', assistir: 'ver', reality: 'reality', suburbano: 'suburbano', acirrada: 'renhida', aeroporto: 'aeroporto', 'recém-chegado': 'recém-chegado', 'docusérie': 'série documental', 'docusséries': 'séries documentais', 'minissérie': 'minissérie', esfaqueamento: 'esfaqueamento', estuprada: 'violada', estuprado: 'violado', estupro: 'violação', estuprador: 'violador', maconha: 'canábis', 'cassino': 'casino', cassinos: 'casinos', cachorro: 'cão', cachorros: 'cães', cachorrinho: 'cachorrinho', carona: 'boleia', apelido: 'alcunha', apelidado: 'alcunhado', apelidada: 'alcunhada', namorico: 'namorico', parceria: 'parceria', acessar: 'aceder a', deletar: 'apagar', salvar: 'salvar', monitorar: 'vigiar', enfocar: 'focar', estressante: 'stressante', estresse: 'stress', estressado: 'stressado', câmera: 'câmara', câmeras: 'câmaras', quadrinhos: 'banda desenhada', torcer: 'torcer', treinador: 'treinador', chofer: 'motorista', veterinário: 'veterinário', umidade: 'humidade', úmido: 'húmido', cotidiano: 'quotidiano', cotidiana: 'quotidiana', cotidianos: 'quotidianos', cotidianas: 'quotidianas', oitenta: 'oitenta', bilíngue: 'bilingue', sequestro: 'sequestro', sequestrador: 'raptor', concreto: 'concreto', xerife: 'xerife', geleira: 'glaciar', geleiras: 'glaciares', maiores: 'maiores',
};
for (const [k, v] of Object.entries(WORDS)) if (k === v) delete WORDS[k];
// Palavras que mudam de género ao traduzir: o artigo antes delas também tem de mudar.
const SWAP = { time: 'f', times: 'f', trem: 'm', ônibus: 'm', tela: 'm', telas: 'm', banheiro: 'f', delegacia: 'f', câmera: 'f', mídia: 'f', maconha: 'f', quadrinhos: 'f1', gangue: 'm', geladeira: 'm', aposentadoria: 'f', geleira: 'm', geleiras: 'm' };
const TO_M = { a: 'o', as: 'os', uma: 'um', umas: 'uns', da: 'do', das: 'dos', na: 'no', nas: 'nos', à: 'ao', às: 'aos', pela: 'pelo', pelas: 'pelos', sua: 'seu', suas: 'seus', numa: 'num', nova: 'novo', novas: 'novos', pequena: 'pequeno', grande: 'grande', esta: 'este', essa: 'esse', cada: 'cada' };
const TO_F = Object.fromEntries(Object.entries(TO_M).map(([f, m]) => [m, f]));

const L = '\\p{L}', B = `(?<![${L}-])`, E = `(?![${L}-])`; // limites de palavra que entendem acentos
const like = (model, word) => (/^\p{Lu}/u.test(model) ? word[0].toUpperCase() + word.slice(1) : word);
const re = (s) => new RegExp(B + s + E, 'giu');

const VERB = { ando: 'ar', endo: 'er', indo: 'ir' };
const infinitive = (g) => ({ indo: 'ir', vindo: 'vir', pondo: 'pôr', sendo: 'ser', tendo: 'ter' })[g] || g.replace(/(ando|endo|indo)$/, (e) => VERB[e]);
const NOT_GERUND = new Set(['quando', 'mundo', 'comando', 'bando', 'contrabando', 'fernando', 'lindo', 'infindo', 'bem-vindo', 'dividendo', 'crescendo']);

export function paraPortugal(input) {
  let t = input.replace(/\bDr\. Dr\./g, 'Dr.')
    // Acentos: «gênero», «prêmio», «autônomo», «cômico».
    .replace(/ô(?=[mn][aeiouáéíóúâ])/gu, 'ó').replace(/ê(?=[mn][aeiouáéíóúâ])/gu, 'é').replace(/Ê(?=[mn][aeiou])/gu, 'É')
    .replace(re('ex-policial'), 'ex-polícia').replace(re('ex-policiais'), 'ex-polícias').replace(re('(?:dos|em|de|nos) quadrinhos'), 'da banda desenhada').replace(re('terapia intensiva'), 'cuidados intensivos');
  // Género trocado, com o artigo ou o possessivo imediatamente antes.
  for (const [w, g] of Object.entries(SWAP)) {
    const to = WORDS[w];
    if (!to || g === 'f1') continue;
    const map = g === 'f' ? TO_F : TO_M;
    t = t.replace(re(`((?:\\p{L}+ )?\\p{L}+) (${w})`), (m, before) => `${before.split(' ').map((x) => (map[x.toLowerCase()] ? like(x, map[x.toLowerCase()]) : x)).join(' ')} ${to}`);
  }
  t = t.replace(re('mídias? socia(?:l|is)'), 'redes sociais').replace(re('comunicação social social'), 'redes sociais')
    .replace(re('histórias? em quadrinhos'), 'banda desenhada').replace(re('ensino médio'), 'ensino secundário').replace(re('de fato'), 'de facto').replace(re('assassino serial|serial killer'), 'assassino em série')
    .replace(re('café da manhã'), 'pequeno-almoço').replace(re('parque de diversões'), 'parque de diversões').replace(re('na década de (\\d+)'), 'nos anos $1').replace(re('século 21'), 'século XXI').replace(re('século 20'), 'século XX').replace(re('século 19'), 'século XIX').replace(re('século 18'), 'século XVIII')
    .replace(re('fora da lei'), 'fora da lei').replace(re('ao redor do mundo'), 'em todo o mundo').replace(re('todo mundo'), 'toda a gente').replace(re('todos os dois'), 'ambos').replace(re('Nova York'), 'Nova Iorque').replace(re('Nova Jersey'), 'Nova Jérsia').replace(re('Nova Orleans'), 'Nova Orleães').replace(re('US ?\\$ ?([\\d.,]+)'), '$1 dólares').replace(/US ?\$ ?([\d.,]*\d)/g, '$1 dólares')
    .replace(re('para o seu'), 'para o seu').replace(re('assiste a'), 'vê');
  t = t.replace(new RegExp(`${B}[\\p{L}-]+${E}`, 'gu'), (w) => {
    const v = Object.hasOwn(WORDS, w.toLowerCase()) ? WORDS[w.toLowerCase()] : null;
    return v == null ? w : v && like(w, v);
  });
  t = t.replace(re('(talk|reality|game) programas?'), '$1 show').replace(re('(\\p{L}+a) canadiano'), '$1 canadiana').replace(re('(\\p{L}+as) canadianos'), '$1 canadianas').replace(re('O Poderoso Chefão'), 'O Padrinho');
  // Contrações.
  t = t.replace(re('em (uma?|umas|uns)'), (m, a) => like(m, 'n' + a.toLowerCase())).replace(re('em (outr[oa]s?|algum|alguma|alguns|algumas)'), (m, a) => like(m, 'n' + a.toLowerCase()))
    .replace(re('em (est[ea]s?|ess[ea]s?|aquel[ea]s?|el[ea]s?)'), (m, a) => like(m, 'n' + a.toLowerCase()));
  // Artigo antes do possessivo: «com sua família» passa a «com a sua família».
  const art = (p) => ({ meu: 'o', seu: 'o', sua: 'a', seus: 'os', suas: 'as', nosso: 'o', nossa: 'a', nossos: 'os', nossas: 'as' })[p.toLowerCase()];
  const own = '(seus?|suas?|nossos?|nossas?)';
  t = t.replace(re(`(de|em|por) ${own}`), (m, p, o) => like(p, { de: 'd', em: 'n', por: 'pel' }[p.toLowerCase()]) + art(o) + ' ' + o)
    .replace(re(`(com|para|sobre|entre|contra|até|sob|desde|após|e|que|enquanto|durante|como|perante|quando|se|ou|mas|onde|segundo|toda|todo|todos|todas) ${own}`), (m, p, o) => `${p} ${art(o)} ${o}`)
    // Depois de um verbo: «perdeu sua mulher».
    .replace(new RegExp(`${B}(\\p{Ll}{2,}(?:ar|er|ir|ou|eu|iu|am|em|ndo|a|e|á|ão))(?<!${B}(?:a|ela|ele|numa|uma|da|na|pela|cada|outra|alguma|nenhuma|toda|esta|essa|aquela|à)) ${own}${E}`, 'gu'), (m, v, o) => `${v} ${art(o)} ${o}`)
    .replace(/(^|[.!?…] |, |[–—:;-] )(Seus?|Suas?|seus?|suas?) (?=\p{Ll})/gu, (m, s, o) => (/^\p{Lu}/u.test(o) ? `${s}${art(o).toUpperCase()[0] + art(o).slice(1)} ${o.toLowerCase()} ` : `${s}${art(o)} ${o} `));
  // «está tentando» passa a «está a tentar».
  t = t.replace(re('((?:est(?:á|ão|ava|avam|ou|amos|ará|arão|aria|ariam|ar|ão|eja|ejam|iver|ando)|continu(?:a|am|ar|ou|ava)|fic(?:a|am|ar|ou)|anda|andam|andava)(?: (?:sempre|agora|também|ainda|constantemente|apenas|só|lentamente))?) (?:(se) )?(\\p{L}+(?:ando|endo|indo))'), (m, aux, se, g) =>
    NOT_GERUND.has(g.toLowerCase()) ? m : `${aux} a ${infinitive(g)}${se ? '-se' : ''}`);
  t = t.replace(re('(acab(?:a|am|ou|aram)|começ(?:a|am|ou|aram)|passa|passam|termina|terminam) (?:(se) )?(\\p{L}+(?:ando|endo|indo))'), (m, aux, se, g) => (NOT_GERUND.has(g.toLowerCase()) ? m : `${aux} ${/^acab/i.test(aux) ? 'por' : 'a'} ${infinitive(g)}${se ? '-se' : ''}`))
    .replace(re('a se (\\p{L}+[aei]r)'), 'a $1-se');
  // «Ela se junta» passa a «Ela junta-se», menos onde o português de Portugal também põe o «se» antes.
  const HOLD = re('(?:que|quem|não|nunca|jamais|já|também|ainda|sempre|só|apenas|quando|enquanto|onde|como|se|porque|embora|caso|conforme|mal|para|de|sem|por|a|ao|até|ninguém|nada|tudo|todos|todas|ambos|qual|quais|cuj[oa]s?|talvez|quanto|em|antes|depois)');
  t = t.replace(new RegExp(`([^.!?…:;,–—()"“”]*?)${B}se (\\p{Ll}+(?:a|e|am|em|ou|eu|iu|aram|eram|iram|õem|õe|ão|ém|êm))${E}`, 'gu'), (m, before, v) => {
    HOLD.lastIndex = 0;
    if (!before.trim() || HOLD.test(before)) return m;
    return `${before}${v}-se`;
  });
  return t.replace(/ {2,}/g, ' ').trim();
}
