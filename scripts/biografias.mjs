// Mini biografias e lacunas de pesquisa, a partir de src/data/tree.json:
//   docs/biografias.md  a biografia de cada pessoa: a da ficha (`bio`) ou, se não houver, um rascunho
//                       montado só com o que a árvore já tem
//   docs/lacunas.md     o que falta a cada biografia e que fontes o podem dar; e as biografias a rever,
//                       que deixaram de bater com os campos da ficha
//   docs/perguntas-familia.md  o que só a família sabe, por ramo, pronto a enviar
// Corre com:  npm run biografias   (ou node scripts/biografias.mjs)
// Não lê privado.json: profissões e moradas de vivos nunca entram aqui.
// As alterações feitas no site (KV `edits`) não estão no tree.json, por isso não aparecem.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Ano em que os nascimentos deixam de ser públicos (registo civil com menos de 100 anos). */
export const ANO_PUBLICO = new Date().getFullYear() - 100;

// ---- Arquivos por concelho ------------------------------------------------

/** Concelho → distrito (lista parcial: acrescenta os concelhos da tua árvore). */
const DISTRITO = {
  Coimbra: ['Coimbra', 'Condeixa-a-Nova', 'Condeixa', 'Miranda do Corvo', 'Lousã', 'Montemor-o-Velho', 'Vila Nova de Poiares', 'Penacova', 'Cantanhede', 'Figueira da Foz', 'Soure', 'Penela', 'Mira', 'Arganil', 'Góis', 'Oliveira do Hospital', 'Tábua', 'Pampilhosa da Serra'],
  Viseu: ['Viseu', 'Lamego', 'Tondela', 'Moimenta da Beira', 'Mangualde', 'Resende', 'Tarouca', 'Armamar', 'Nelas', 'São Pedro do Sul', 'Castro Daire', 'Sátão', 'Penalva do Castelo', 'Vouzela', 'Santa Comba Dão', 'Carregal do Sal', 'Oliveira de Frades', 'Sernancelhe', 'Tabuaço', 'São João da Pesqueira', 'Penedono', 'Vila Nova de Paiva', 'Cinfães', 'Mortágua'],
  Guarda: ['Guarda', 'Gouveia', 'Seia', 'Trancoso', 'Celorico da Beira', 'Fornos de Algodres', 'Aguiar da Beira', 'Pinhel', 'Sabugal', 'Manteigas', 'Mêda', 'Figueira de Castelo Rodrigo', 'Almeida', 'Vila Nova de Foz Côa'],
  Leiria: ['Leiria', 'Figueiró dos Vinhos', 'Pombal', 'Ansião', 'Alvaiázere', 'Castanheira de Pera', 'Pedrógão Grande'],
  Aveiro: ['Aveiro', 'Vagos', 'Ílhavo', 'Oliveira do Bairro', 'Anadia', 'Mealhada', 'Águeda'],
  Évora: ['Évora', 'Estremoz', 'Borba', 'Vila Viçosa'],
  Lisboa: ['Lisboa', 'Sintra', 'Cascais', 'Oeiras', 'Amadora', 'Loures'],
  Porto: ['Porto', 'Matosinhos', 'Vila Nova de Gaia', 'Maia', 'Gondomar'],
  Braga: ['Braga', 'Guimarães', 'Barcelos', 'Famalicão', 'Vila Nova de Famalicão', 'Fafe', 'Esposende'],
};
const CONCELHOS = Object.entries(DISTRITO).flatMap(([d, cs]) => cs.map(c => [c, d]))
  .sort((a, b) => b[0].length - a[0].length);

/** Onde se leem os livros paroquiais e civis de cada distrito. */
const ARQUIVO = {
  Coimbra: 'Arquivo da Universidade de Coimbra (pesquisa.auc.uc.pt)',
  Viseu: 'digitarq, Arquivo Distrital de Viseu',
  Guarda: 'digitarq, Arquivo Distrital da Guarda',
  Leiria: 'digitarq, Arquivo Distrital de Leiria',
  Aveiro: 'digitarq, Arquivo Distrital de Aveiro',
  Évora: 'digitarq, Arquivo Distrital de Évora',
  Lisboa: 'digitarq, Arquivo Distrital de Lisboa / Torre do Tombo',
  Porto: 'digitarq, Arquivo Distrital do Porto',
  Braga: 'Arquivo Distrital de Braga (Universidade do Minho)',
};

// ---- Utilidades ------------------------------------------------------------

const limpa = s => String(s ?? '').replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1').replace(/\s+/g, ' ').trim();
const ponto = s => (s = limpa(s)) && (/[.!?…]$/.test(s) ? s : s + '.');
const sem = s => limpa(s).replace(/[.;]+$/, '');
const min = s => (s = sem(s)) && s[0].toLowerCase() + s.slice(1);
/** Usa o texto como frase se ele já disser do que fala ("Pelo menos uma irmã…"); senão põe o rótulo. */
const frase = (rotulo, s, chave) => (chave.test(limpa(s).slice(0, 40)) ? ponto(s) : `${rotulo}: ${ponto(s)}`);
const lista = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs.at(-1);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** "1873-12-29" → "29 de dezembro de 1873". */
export function data(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  return m ? `${+m[3]} de ${MESES[+m[2] - 1]} de ${m[1]}` : limpa(s);
}
const ano = s => { const m = /\b(1[4-9]\d\d|20\d\d)\b/.exec(String(s ?? '')); return m ? +m[1] : null; };
const nome = p => p ? (p.n || p.ph || p.id) : '';
/** Feminino pelo campo `g` ou, sem ele, pela relação ("Tia", "Avó", "Mãe"…). */
export const fem = p => {
  if (p.g) return p.g === 'f';
  const w = String(p.rel || '').split(/[\s(]/)[0].split('-')[0];
  return /^(Mãe|Mulher)$/.test(w) || /[óãa]$/.test(w);
};
const gen = (p, m, f) => (fem(p) ? f : m);

/** Ligações da árvore: pais, cônjuges, filhos e datas de casamento. */
export function indice(tree) {
  const byId = new Map(tree.people.map(p => [p.id, p]));
  const pais = new Map(), uniao = new Map();
  for (const [a, b, filhos = []] of tree.couples || []) {
    for (const [x, y] of [[a, b], [b, a]]) {
      if (!uniao.has(x)) uniao.set(x, []);
      uniao.get(x).push({ conj: y, filhos });
    }
    for (const f of filhos) pais.set(f, [a, b]);
  }
  const cas = (a, b) => tree.cas?.[`${a}|${b}`] || tree.cas?.[`${b}|${a}`];
  const casn = (a, b) => tree.casn?.[`${a}|${b}`] || tree.casn?.[`${b}|${a}`];
  // Ano de nascimento por geração: reta ajustada às datas certas da árvore (~32 anos por geração).
  const pts = tree.people.map(p => [p.r, ano(p.b) || ano(p.bap)]).filter(([, y]) => y);
  let ger = r => 1832 + 32 * r;
  if (new Set(pts.map(([r]) => r)).size >= 2) {
    const n = pts.length, mr = pts.reduce((s, [r]) => s + r, 0) / n, my = pts.reduce((s, [, y]) => s + y, 0) / n;
    const k = pts.reduce((s, [r, y]) => s + (r - mr) * (y - my), 0) / pts.reduce((s, [r]) => s + (r - mr) ** 2, 0);
    ger = r => Math.round(my + k * (r - mr));
  }
  return { byId, pais, uniao, cas, casn, ger };
}

/** Ano de nascimento (certo ou estimado pelo óbito ou pela geração). */
export function anoNasc(p, ix) {
  const certo = ano(p.b) || ano(p.bap) || ano(p.cy) || ano(p.ca);
  if (certo) return { ano: certo, aprox: !p.b && !p.bap };
  if (p.d) return { ano: ano(p.d) - 60, aprox: true, como: 'pelo óbito' };
  return { ano: ix ? ix.ger(p.r) : 1832 + 32 * p.r, aprox: true, como: 'pela geração' };
}

const REGISTO = /familysearch\.org|digitarq|tombo\.pt|auc\.uc\.pt|geneall|geni\.com|myheritage|ancestry/i;
const IMAGEM = /digitarq|tombo\.pt|auc\.uc\.pt|familysearch\.org\/ark:\/61903\/3:1:/i;

/** Distrito da pessoa, pelo lugar de nascimento, residência ou batismo. */
export function distrito(p) {
  const txt = [p.pl, p.res, p.bapl, p.dl].filter(Boolean).join(' · ');
  for (const [c, d] of CONCELHOS) if (new RegExp(`(^|[ ,(·])${c}($|[ ,).;·])`).test(txt)) return d;
  return null;
}

// ---- Biografia --------------------------------------------------------------

/** Rascunho de biografia em português, só com o que está nos campos da pessoa. */
export function biografia(p, ix) {
  const { byId, pais, uniao, cas, casn } = ix;
  const n = nome(p), fr = [];
  // Nascimento e pais
  let nasc = n;
  if (p.alc) nasc += `, ${gen(p, 'conhecido', 'conhecida')} por "${limpa(p.alc)}",`;
  const quando = p.b ? `a ${data(p.b)}${p.bh ? `, às ${p.bh},` : ''}` : p.ca ? `${limpa(p.ca)}` : p.cy ? `por volta de ${p.cy}` : '';
  const [pa, ma] = (pais.get(p.id) || []).map(id => byId.get(id));
  const filiacao = pa || ma ? `, ${gen(p, 'filho', 'filha')} de ${lista([pa, ma].filter(Boolean).map(nome))}` : '';
  if (quando || p.pl) fr.push(`${nasc} nasceu ${[quando, p.pl ? `em ${limpa(p.pl)}` : ''].filter(Boolean).join(' ')}${filiacao}.`);
  else if (filiacao) fr.push(`${nasc} era ${filiacao.slice(2)}.`);
  else fr.push(`${nasc}.`);
  if (p.bap) fr.push(`Foi ${gen(p, 'batizado', 'batizada')} a ${data(p.bap)}${p.bapl ? ` em ${limpa(p.bapl)}` : ''}${p.pad ? `; padrinhos: ${sem(p.pad)}` : ''}.`);
  if (p.sib) fr.push(frase('Irmãos', p.sib, /irm[ãa]/i));
  // Casamentos e filhos
  for (const { conj, filhos } of uniao.get(p.id) || []) {
    const c = byId.get(conj);
    const dc = cas(p.id, conj), nc = casn(p.id, conj);
    let s = `Casou com ${nome(c)}${dc ? ` a ${data(dc)}` : ''}`;
    if (nc) s += ` (${min(nc)})`;
    const fs_ = filhos.map(id => byId.get(id)).filter(Boolean).map(f => f.sh || nome(f));
    if (fs_.length) s += `. ${fs_.length === 1 ? 'Filho na árvore' : 'Filhos na árvore'}: ${lista(fs_)}`;
    fr.push(s + '.');
  }
  if (p.ofil) fr.push(frase('Outros filhos', p.ofil, /filh/i));
  // Vida
  if (p.res) fr.push(`Viveu em ${sem(p.res)}.`);
  if (p.ofi?.length) fr.push(`Ofício${p.ofi.length > 1 ? 's' : ''}: ${lista(p.ofi.map(limpa))}.`);
  if (p.esc === true) fr.push('Sabia assinar o nome.');
  if (p.esc === false) fr.push(`Segundo os registos, não sabia escrever.`);
  // Morte
  const obDiz = p.ob && /^(morreu|faleceu)/i.test(limpa(p.ob)) && (!p.d || limpa(p.ob).includes(p.d.slice(0, 4)));
  if ((p.d || p.dl) && !obDiz) fr.push(`Morreu${p.d ? ` a ${data(p.d)}` : ''}${p.dl ? ` em ${limpa(p.dl)}` : ''}.`);
  if (p.ob) fr.push(ponto(p.ob));
  return fr.join(' ');
}

// ---- Lacunas e fontes --------------------------------------------------------

/**
 * O que falta à biografia da pessoa e onde procurar.
 * @returns {{falta: string[], fontes: string[], vivo: boolean, ano: number, aprox: boolean, como?: string}}
 */
export function lacunas(p, ix) {
  const { ano: y, aprox, como } = anoNasc(p, ix);
  const vivo = !p.d && !p.ob && y >= ANO_PUBLICO;
  const dist = distrito(p);
  const arq = (dist && ARQUIVO[dist]) || 'arquivo distrital da terra (digitarq) ou AUC, se for do distrito de Coimbra';
  const coimbra = dist === 'Coimbra';
  const urls = (p.src || []).map(s => s[1] || '');
  const falta = [], fontes = [];
  const add = (f, ...fs) => { falta.push(f); for (const x of fs) if (!fontes.includes(x)) fontes.push(x); };

  if (!p.n) add('nome', 'família (quem sabe o nome?)');
  if (!p.b && !p.bap && !p.ca && !p.cy) {
    if (y < 1911) add('nascimento', `batismo paroquial: índice no FamilySearch, imagem em ${arq}`);
    else if (y < ANO_PUBLICO) add('nascimento', `registo civil de nascimento (${coimbra ? 'AUC: nascimentos de Coimbra 1911–1921 online' : arq})`);
    else add('nascimento', 'família; nascimento com menos de 100 anos não é público');
  }
  if (!p.pl) add('terra de nascimento', y < ANO_PUBLICO ? 'o assento de batismo ou nascimento; o casamento diz a naturalidade dos noivos' : 'família');
  const casado = (ix.uniao.get(p.id) || []).length > 0;
  const temCas = (ix.uniao.get(p.id) || []).some(u => ix.cas(p.id, u.conj) || ix.casn(p.id, u.conj)) || /\bcas(ou|ad[oa])\b/i.test(p.note || '');
  if (casado && !temCas) {
    if (y < 1890) add('casamento', `casamento paroquial (na freguesia da noiva): FamilySearch e ${arq}`, 'Processos Matrimoniais / dispensas (FamilySearch), se houver parentesco');
    else if (!vivo) add('casamento', coimbra ? 'casamento civil: AUC, não está online (pedido de cópia, ver docs/pedido-auc.md)' : `casamento civil ou paroquial: FamilySearch e ${arq}`);
    else add('casamento', 'família');
  }
  if (!p.res) add('onde viveu', vivo ? 'família (só a terra, nunca a morada)' : 'assentos dos filhos (morada dos pais)', ...(y < 1880 && !vivo ? ['róis de confessados da paróquia, onde existirem (casa a casa, ano a ano)'] : []));
  if (!p.ofi?.length && !vivo) {
    add('ofício', 'assentos dos filhos e casamentos onde foi testemunha (dizem o ofício)');
    if (y >= 1840) fontes.push(...['Anuário Comercial de Portugal (Biblioteca Nacional Digital), se teve negócio', 'Diário do Governo / Diário da República (dre.pt), se foi funcionário'].filter(x => !fontes.includes(x)));
  }
  if (vivo && !p.ofi?.length) { /* profissão de vivos fica em privado.json */ }
  if (!vivo && !p.d && !p.ob) {
    const morte = y + 65;
    if (morte < 1911) add('óbito', `óbito paroquial: FamilySearch e ${arq}`);
    else if (morte < 2000) add('óbito', coimbra ? 'óbito civil: AUC, não está online (pedido de cópia); averbamento à margem do batismo' : `óbito civil (${arq}); averbamento à margem do batismo`);
    else add('óbito', 'necrologias de agências funerárias e jornais locais; averbamento à margem do nascimento');
  }
  const historia = p.alc || p.tip || p.disp?.length || p.soc?.length || urls.some(u => !REGISTO.test(u));
  if (!historia) {
    const fs_ = [];
    if (!vivo && y < 1900) fs_.push('testamentos, partilhas e escrituras (fundos notariais do arquivo distrital)');
    if (!fem(p) && y >= 1850 && y < 1930) fs_.push('livros de recenseamento militar (altura, ofício, se sabia ler)');
    if (!fem(p) && y >= 1885 && y <= 1898) fs_.push('Arquivo Histórico Militar: ficha do Corpo Expedicionário Português');
    if (y >= 1840 && y < 1960) fs_.push('passaportes do Governo Civil (digitarq / AUC) e cartões de imigração do Brasil (FamilySearch), se emigrou');
    if (y >= 1850) fs_.push('imprensa: Hemeroteca Digital e Biblioteca Nacional Digital (necrologias, notícias)');
    if (y >= 1900) fs_.push('família: histórias, alcunhas, fotografias');
    if (y >= 1950) fs_.push('notícias e perfis públicos na web (nascidos a partir de 1950)');
    add('história (alcunha, curiosidade, notícia)', ...fs_);
  }
  if (!vivo && urls.length && !urls.some(u => IMAGEM.test(u))) add('assento lido na imagem', `abrir a imagem do registo (${arq}): o índice não traz ofícios, testemunhas nem averbamentos`);
  if (!urls.length && !vivo) add('fontes', 'qualquer registo: ainda não há nenhuma fonte');
  return { falta, fontes, vivo, ano: y, aprox, como };
}

// ---- Biografias a rever -----------------------------------------------------------

const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const PARTICULA = new Set(['dos', 'das', 'del']);
const palavras = s => semAcento(s).split(/[^a-z]+/).filter(w => w.length >= 3 && !PARTICULA.has(w));
const DATA_TXT = String.raw`\b(\d{1,2}) de (\p{L}+) de (\d{4})`;
const RESSALVA = /por confirmar|prov[áa]vel|talvez|deve ser|deve ter|segundo a família|falta a prova|se for/i;

/**
 * Biografias que deixaram de bater com a ficha (quem mudou os campos não reviu a `bio`) e fichas
 * com nome que ainda não têm biografia.
 * @returns {{p: object, motivos: string[]}[]}
 */
export function biosARever(tree) {
  const ix = indice(tree), out = [];
  for (const p of tree.people) {
    if (!p.n) continue;
    const bio = p.bio, m = [];
    if (!bio) { out.push({ p, motivos: ['não tem biografia'] }); continue; }
    const falta = (rotulo, d) => { const y = ano(d); if (y && !bio.includes(String(y))) m.push(`${rotulo} (${y}) não aparece na biografia`); };
    falta('o ano de nascimento', p.b);
    falta('o ano do óbito', p.d);
    for (const { conj } of ix.uniao.get(p.id) || []) falta(`o ano do casamento com ${nome(ix.byId.get(conj))}`, ix.cas(p.id, conj));
    // Datas por extenso: a do nascimento na primeira frase, a do óbito numa frase começada por "Morreu".
    const completa = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
    const txt = x => `${x[1]} de ${x[2]} de ${x[3]}`;
    const n1 = new RegExp(`nasceu[^.]*?${DATA_TXT}`, 'u').exec(bio.split(/(?<=[.!?»]) /)[0]);
    if (n1 && completa(p.b) && txt(n1) !== data(p.b)) m.push(`a biografia diz que nasceu a ${txt(n1)}, a ficha diz ${data(p.b)}`);
    const o1 = new RegExp(`(?:^|[.!?»] )(?:Morreu|Faleceu)[^.]*?${DATA_TXT}`, 'u').exec(bio);
    if (o1 && completa(p.d) && txt(o1) !== data(p.d)) m.push(`a biografia diz que morreu a ${txt(o1)}, a ficha diz ${data(p.d)}`);
    // Nomes ligados: o texto de [[id|texto]] tem de ter pelo menos uma palavra do nome dessa pessoa.
    for (const [, id, texto] of bio.matchAll(/\[\[([^|\]]+)\|([^\]]+)\]\]/g)) {
      const q = ix.byId.get(id);
      if (!q) { m.push(`liga a uma ficha que não existe (${id})`); continue; }
      const nomes = new Set([q.n, q.sh, q.alc].flatMap(palavras));
      if (!palavras(texto).some(w => nomes.has(w))) m.push(`chama "${texto}" a ${nome(q)}`);
    }
    if (/ligação por confirmar/i.test(p.note || '') && !RESSALVA.test(bio)) m.push('a nota diz "Ligação por confirmar" e a biografia não leva a dúvida');
    if (m.length) out.push({ p, motivos: m });
  }
  return out;
}

// ---- Perguntas para a família --------------------------------------------------------

/** Até quantos anos atrás a família ainda se pode lembrar de alguém (avós e bisavós de quem é vivo). */
const MEMORIA = 150;

/**
 * O que perguntar à família sobre a pessoa: só o que a regra dos vivos e dos menores deixa escrever.
 * As dúvidas da pesquisa entram por `look`: cada frase começada por "Perguntar à família" passa a pergunta.
 * `feitos` guarda os casamentos já perguntados, para não se repetirem na ficha do outro cônjuge.
 */
export function perguntas(p, ix, l = lacunas(p, ix), feitos = new Set()) {
  const agora = new Date().getFullYear(), q = [];
  const tem = f => l.falta.includes(f);
  if (l.vivo || l.ano >= agora - MEMORIA) {
    if (!p.n) q.push('Como se chama?');
    const nasc = tem('nascimento'), terra = tem('terra de nascimento');
    if (agora - l.ano < 18) { if (nasc) q.push('Em que ano nasceu?'); }
    else {
      if (nasc || terra) q.push(nasc && terra ? 'Quando e em que terra nasceu?' : nasc ? 'Quando nasceu?' : 'Em que terra nasceu?');
      if (tem('casamento')) for (const { conj } of ix.uniao.get(p.id) || []) {
        const casal = [p.id, conj].sort().join('|'), c = ix.byId.get(conj);
        if (ix.cas(p.id, conj) || feitos.has(casal)) continue;
        feitos.add(casal);
        q.push(c?.n ? `Quando e onde casou com ${c.n}?` : 'Quando e onde casou?');
      }
      if (l.vivo && l.ano <= agora - 75) q.push(`Ainda é ${gen(p, 'vivo', 'viva')}? Se já morreu, quando e onde?`);
      if (!l.vivo) {
        const viveu = tem('onde viveu'), oficio = tem('ofício');
        if (viveu || oficio) q.push(viveu && oficio ? 'Em que terra viveu e que ofício tinha?' : viveu ? 'Em que terra viveu?' : 'Que ofício tinha?');
        if (tem('óbito')) q.push('Quando e onde morreu, e em que cemitério está?');
        if (tem('história (alcunha, curiosidade, notícia)')) q.push(`Tinha alcunha? Que histórias se contam ${gen(p, 'dele', 'dela')}? Há fotografias?`);
      }
    }
  }
  for (const pista of p.look || []) for (const [, f] of limpa(pista).matchAll(/Perguntar à família,? ([^.?!]*)[.?!]/g)) {
    const t = f.replace(/^se /, '');
    q.push(t[0].toUpperCase() + t.slice(1) + '?');
  }
  return q;
}

/** Texto de docs/perguntas-familia.md: o que só a família sabe, por ramo (cada casal mais antigo com os descendentes). */
export function docPerguntas(tree) {
  const ix = indice(tree), agora = new Date().getFullYear();
  const todos = new Map(), feitos = new Set();
  for (const p of [...tree.people].sort((a, b) => a.r - b.r || a.x - b.x)) {
    const l = lacunas(p, ix);
    if (!(l.vivo || l.ano >= agora - MEMORIA || (p.look || []).some(x => /Perguntar à família/.test(x)))) continue;
    todos.set(p.id, { p, q: perguntas(p, ix, l, feitos), vivo: l.vivo });
  }
  // Ramo: sobe pelos pais que estão na lista (primeiro o que também tem pais na lista) até ao casal mais antigo.
  const paisDe = id => (ix.pais.get(id) || []).filter(x => todos.has(x));
  const topo = (id, visto = new Set()) => {
    for (let cur = id; ;) {
      if (visto.has(cur)) return cur;
      visto.add(cur);
      const ps = paisDe(cur);
      if (ps.length) { cur = ps.find(x => paisDe(x).length) || ps[0]; continue; }
      // Sem pais na lista: quem casou para dentro de um ramo fica no ramo do cônjuge.
      const c = (ix.uniao.get(cur) || []).map(u => u.conj).find(x => todos.has(x) && paisDe(x).length && !visto.has(x));
      if (!c) return cur;
      cur = c;
    }
  };
  const ramos = new Map();
  for (const id of todos.keys()) {
    const t = topo(id), c = (ix.uniao.get(t) || []).map(u => u.conj).find(x => todos.has(x));
    const chave = [t, c].filter(Boolean).sort((a, b) => ix.byId.get(a).x - ix.byId.get(b).x || (a < b ? -1 : 1)).join('+');
    if (!ramos.has(chave)) ramos.set(chave, []);
    ramos.get(chave).push(todos.get(id));
  }
  const com = [...todos.values()].filter(x => x.q.length);
  const out = [cabecalho('Perguntas para a família', `O que falta às fichas das gerações de que a família ainda se lembra e que nenhum arquivo dá: ${com.length} pessoas, ${com.reduce((s, x) => s + x.q.length, 0)} perguntas, por ramo. De pessoas vivas pergunta-se só o nascimento (data e terra) e o casamento; de menores, só o ano; de quem já morreu, também onde viveu, o ofício, o óbito e as histórias. No fim de cada pessoa vêm as dúvidas da pesquisa (as frases "Perguntar à família…" das pistas da ficha). Não se escrevem moradas, telefones, emails, profissões nem saúde de pessoas vivas. As respostas entram na ficha com "(informação da família, ainda sem registo)" e a pergunta deixa de aparecer aqui.`)];
  const titulo = ids => ids.split('+').map(id => nome(ix.byId.get(id))).join(' e ');
  const lado = k => { const p = ix.byId.get(k.split('+')[0]); return p ? p.s : ''; };
  const chaves = [...ramos.keys()].sort((a, b) => 'pmk'.indexOf(lado(a)) - 'pmk'.indexOf(lado(b)) || ix.byId.get(a.split('+')[0]).r - ix.byId.get(b.split('+')[0]).r || ix.byId.get(a.split('+')[0]).x - ix.byId.get(b.split('+')[0]).x);
  for (const k of chaves) {
    const gente = ramos.get(k).filter(x => x.q.length).sort((a, b) => a.p.r - b.p.r || a.p.x - b.p.x);
    if (!gente.length) continue;
    out.push(`\n## Ramo de ${titulo(k)}${lados(tree)[lado(k)] ? ` (${lados(tree)[lado(k)]})` : ''}\n\n`);
    for (const { p, q, vivo } of gente) {
      out.push(`- **${nome(p)}** — ${limpa(p.rel)}${vivo ? '' : gen(p, ', já falecido', ', já falecida')}\n`);
      for (const x of q) out.push(`  - ${x}\n`);
    }
  }
  return out.join('');
}

// ---- Documentos ----------------------------------------------------------------

/** Títulos dos lados da árvore; `config.lados` no tree.json substitui-os. */
const LADO = { p: 'Lado p', m: 'Lado m', k: 'Filhos' };
const lados = tree => ({ ...LADO, ...tree.config?.lados });
const ordem = (a, b) => b.r - a.r || a.x - b.x;
const quando = l => `${l.aprox ? 'c. ' : ''}${l.ano}${l.como ? ` (${l.como})` : ''}`;
const cabecalho = (titulo, texto) => `# ${titulo}\n\n${texto}\n\nGerado por \`npm run biografias\` a partir de \`src/data/tree.json\`. Não editar à mão: corre o script outra vez depois de mudar a árvore.\n`;

/** Texto de docs/biografias.md. */
export function docBiografias(tree) {
  const ix = indice(tree);
  const out = [cabecalho('Mini biografias', 'Uma biografia por pessoa: a que está escrita na ficha (campo `bio`, a que a página mostra) ou, quando ainda não há, um rascunho montado só com os campos (datas, lugares, pais, casamentos, filhos, ofícios, óbito), marcado com "(rascunho)". A nota da ficha vem a seguir, tal como está. No fim de cada uma, o que ainda falta; o `docs/lacunas.md` diz onde procurar.')];
  for (const s of ['p', 'm', 'k']) {
    const ps = tree.people.filter(p => p.s === s).sort(ordem);
    if (!ps.length) continue;
    out.push(`\n## ${lados(tree)[s]}\n`);
    let r = null;
    for (const p of ps) {
      if (p.r !== r) out.push(`\n### Geração ${(r = p.r)}\n`);
      const l = lacunas(p, ix);
      out.push(`\n#### ${nome(p)} — ${limpa(p.rel)} (\`${p.id}\`)\n\n${p.bio ? limpa(p.bio) : biografia(p, ix) + ' _(rascunho)_'}\n`);
      const nota = limpa(p.note || p.tip);
      if (nota) out.push(`\n> ${nota}\n`);
      out.push(`\n_Falta: ${l.falta.length ? l.falta.join(', ') : 'nada de essencial'}._\n`);
    }
  }
  return out.join('');
}

/** Texto de docs/lacunas.md. */
export function docLacunas(tree) {
  const ix = indice(tree);
  const todos = tree.people.map(p => ({ p, l: lacunas(p, ix) }));
  const itens = [...new Set(todos.flatMap(t => t.l.falta))];
  const gens = [...new Set(tree.people.map(p => p.r))].sort((a, b) => b - a);
  const out = [cabecalho('Lacunas das biografias e onde procurar', `O que falta a cada pessoa para ter uma mini biografia (nascimento, terra, casamento, onde viveu, ofício, óbito e uma história), com as fontes que o podem dar, pela época e pelo distrito. Datas com "c." são estimadas (pelo óbito ou pela geração, a partir das datas certas da árvore). Pessoas nascidas depois de ${ANO_PUBLICO} sem óbito contam como vivas: não se lhes pede ofício (vai para \`privado.json\`) nem óbito.`)];
  out.push('\n## Resumo por geração\n\nQuantas pessoas de cada geração têm cada lacuna.\n\n');
  out.push(`| Geração | Pessoas | ${itens.join(' | ')} |\n|---|---|${itens.map(() => '---').join('|')}|\n`);
  for (const g of gens) {
    const t = todos.filter(x => x.p.r === g);
    out.push(`| ${g} | ${t.length} | ${itens.map(i => t.filter(x => x.l.falta.includes(i)).length || '').join(' | ')} |\n`);
  }
  const cont = new Map();
  for (const t of todos) for (const f of t.l.fontes) cont.set(f, (cont.get(f) || 0) + 1);
  out.push('\n## Fontes que mais adiantam\n\nQuantas pessoas cada fonte pode ajudar (pela época e pelo distrito).\n\n');
  for (const [f, c] of [...cont].sort((a, b) => b[1] - a[1]).slice(0, 25)) out.push(`- ${c} — ${f}\n`);
  const rever = biosARever(tree);
  out.push('\n## Biografias a rever\n\n');
  if (!rever.length) out.push('Nenhuma: todas as fichas com nome têm biografia e ela bate com os campos.\n');
  else {
    out.push('A biografia (`bio`) destas pessoas falta ou deixou de bater com a ficha. Revê-a antes do commit: há um teste que falha enquanto esta lista não estiver vazia.\n\n');
    for (const { p, motivos } of rever) out.push(`- **${nome(p)}** (\`${p.id}\`): ${motivos.join('; ')}.\n`);
  }
  for (const s of ['p', 'm', 'k']) {
    const t = todos.filter(x => x.p.s === s && x.l.falta.length).sort((a, b) => ordem(a.p, b.p));
    if (!t.length) continue;
    out.push(`\n## ${lados(tree)[s]}\n`);
    let r = null;
    for (const { p, l } of t) {
      if (p.r !== r) out.push(`\n### Geração ${(r = p.r)}\n\n`);
      out.push(`- **${nome(p)}** (\`${p.id}\`, ${limpa(p.rel)}, ${quando(l)}${l.vivo ? gen(p, ', vivo', ', viva') : ''}) — falta: ${l.falta.join(', ')}.\n`);
      if (l.fontes.length) out.push(`  - Onde: ${l.fontes.join('; ')}.\n`);
      const pista = (p.look || [])[0];
      if (pista) out.push(`  - Pista na ficha: ${limpa(pista)}\n`);
    }
  }
  return out.join('');
}

// ---- Linha de comandos ------------------------------------------------------------

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const tree = JSON.parse(fs.readFileSync(path.join(root, 'src/data/tree.json'), 'utf8'));
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(root, 'docs/biografias.md'), docBiografias(tree));
  fs.writeFileSync(path.join(root, 'docs/lacunas.md'), docLacunas(tree));
  fs.writeFileSync(path.join(root, 'docs/perguntas-familia.md'), docPerguntas(tree));
  const rever = biosARever(tree).length;
  console.log(`docs/biografias.md, docs/lacunas.md e docs/perguntas-familia.md: ${tree.people.length} pessoas${rever ? `; ${rever} biografias a rever (ver docs/lacunas.md)` : ''}.`);
}
