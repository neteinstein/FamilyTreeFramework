// Motor de probabilidade: quem pesquisar primeiro na internet.
//   docs/prioridades.md  as pessoas por ordem da probabilidade de se achar informação nova online,
//                        com a fonte mais provável e as pesquisas a fazer
// Corre com:  npm run prioridades   (ou node scripts/probabilidade.mjs)
// Para cada pessoa estima, fonte a fonte, a probabilidade de uma pesquisa online dar alguma coisa
// que a ficha ainda não tem, e junta-as: P = 1 − Π(1 − pᵢ). Os pesos são estimativas à mão, aferidas
// com o que a árvore já regista: quem foi pesquisado sem resultado (pistas em `look`) e quem já tem
// notícias, teses ou perfis (links em `src` e `soc`).
// Não lê privado.json. Menores ficam de fora: não se pesquisam.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { indice, anoNasc, distrito, fem, ANO_PUBLICO } from './biografias.mjs';

const HOJE = new Date();
const ANO = HOJE.getFullYear();

// ---- Sinais ------------------------------------------------------------------

/** Nomes próprios e apelidos muito comuns em Portugal: sozinhos não distinguem ninguém numa pesquisa. */
const COMUNS = new Set(`maria ana joao jose antonio manuel manoel francisco joaquim pedro paulo luis carlos jorge rui fernando
 isabel rosa teresa joana catarina sofia ines marta helena sara rita beatriz mariana carolina diana patricia sandra fatima
 miguel nuno tiago ricardo bruno andre goncalo filipe david daniel hugo marco mario sergio vitor victor henrique tomas
 diniz afonso martim santiago simao guilherme benedita aurora juliana raquel filipa adriana marcia tania alice lidia
 conceicao jesus luisa margarida augusto alberto albertina emidio julio amelia olimpia gloria lucilia
 silva santos ferreira pereira oliveira costa rodrigues martins sousa fernandes goncalves gomes lopes marques alves almeida
 ribeiro pinto carvalho teixeira moreira correia mendes nunes soares vieira monteiro cardoso rocha neves coelho cruz cunha
 pires ramos reis simoes antunes matos fonseca machado araujo barbosa tavares lourenco castro figueiredo azevedo freitas
 henriques lima dias duarte campos nogueira miranda vicente morais pinheiro andrade domingues esteves batista baptista
 guerra lucas jorge moura`.split(/\s+/).filter(Boolean));
const PARTICULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', "d'", 'júnior', 'junior']);
const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const clamp = x => Math.max(0, Math.min(1, x));
const junta = ps => 1 - ps.reduce((a, p) => a * (1 - clamp(p)), 1);

/** Quanto o nome distingue a pessoa numa pesquisa (0 = "Rui Santos"; 1 = nome completo com apelidos raros). */
export function distincao(nome) {
  const t = String(nome || '').replace(/[(),.]/g, ' ').split(/\s+/).filter(w => w && !PARTICULAS.has(w.toLowerCase()));
  if (t.length < 2) return 0; // só o nome próprio: não se consegue pesquisar
  const raros = t.filter(w => !COMUNS.has(semAcento(w))).length;
  return clamp((t.length - 2) * 0.18 + raros * 0.3);
}

const REGISTO = /familysearch\.org|digitarq|tombo\.pt|auc\.uc\.pt|geneall|geni\.com|myheritage|ancestry/i;
const NOTAVEL = /advogad|notári|médic|padre|cónego|professor|jornalis|oficial|alferes|tenente|capitão|major|coronel|engenheir|vereador|presidente|deputad|juiz|farmac|escritor|pintor de|escultor|músic|comerciante|negociante|industrial|jesuíta|investigador|doutor/i;
const OFICIAL = /alferes|tenente|capitão|major|coronel|sargento/i;
const txt = p => [p.note, p.tip, p.ob, (p.ofi || []).join(' '), (p.emi || []).join(' '), (p.mil || []).join(' ')].filter(Boolean).join(' ');
/** Só o que a ficha diz da própria pessoa: os ofícios, o serviço militar e a nota de curiosidades (a `note` fala muito de terceiros). */
const proprio = p => [(p.ofi || []).join(' '), (p.mil || []).join(' '), p.tip].filter(Boolean).join(' ');
const dmy = s => { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; };
/** Data da última pesquisa na web sem resultado, se a ficha a regista em `look`. */
export function jaPesquisado(p, re = /pesquisa na web|procurad[oa] na web|necrologias? online pesquisad|necrologia de \d{4} procurada/i) {
  let ult = null;
  for (const l of p.look || []) if (re.test(l)) { const d = dmy(l) || new Date(ANO - 1, 0, 1); if (!ult || d > ult) ult = d; }
  return ult;
}
const meses = d => (HOJE - d) / (30.44 * 864e5);
/** Uma busca recente sem resultado baixa muito a probabilidade; com o tempo volta a subir (aparecem coisas novas). */
const desconto = d => (d ? clamp(0.1 + 0.9 * Math.min(1, meses(d) / 36)) : 1);

/** O que a árvore sabe de cada pessoa que interessa ao motor. */
export function sinais(p, ix) {
  const { ano, aprox } = anoNasc(p, ix);
  const idade = ANO - ano;
  const morto = !!(p.d || p.ob || p.dl) || ano < ANO - 100;
  const anoMorte = p.d ? +p.d.slice(0, 4) : null;
  const links = [...(p.src || []), ...(p.soc || [])].filter(s => !REGISTO.test(s[1] || ''));
  const casado = (ix.uniao.get(p.id) || []).length > 0;
  // Menor, ou talvez menor: sem data de nascimento, numa geração recente, só conta como adulto quem a
  // ficha mostra que o é (casou, tem filhos na árvore, ou já tem links de estudos ou trabalho).
  const menor = !morto && ((p.b && idade < 18) || (!p.b && ano > ANO - 40 && !casado && !links.length));
  const crianca = !!(p.d && anoMorte - ano < 16);
  const temCas = (ix.uniao.get(p.id) || []).some(u => ix.cas(p.id, u.conj));
  const t = txt(p);
  return {
    ano, aprox, idade, menor, morto, anoMorte, d: distincao(p.n), dist: distrito(p), lugar: !!(p.pl || p.res),
    links: links.length, necro: links.some(s => /necrologia|obitu|funer/i.test(s[0] + s[1])), notavel: NOTAVEL.test(proprio(p)),
    oficial: ano >= 1800 && OFICIAL.test([(p.ofi || []).join(' '), (p.mil || []).join(' ')].join(' ')), crianca,
    emigrou: !!p.emi || /emigr|Brasil|América|África|França|passaporte/i.test(t), casado, temCas,
    web: jaPesquisado(p), fem: fem(p), ligacaoIncerta: /ligação por confirmar/i.test(p.note || ''),
  };
}

// ---- Fontes --------------------------------------------------------------------

/**
 * Cada fonte: o que é, se um agente sem sessão iniciada a consegue consultar (`acesso`, de 0 a 1),
 * e a probabilidade de dar informação nova para uma pessoa (antes de contar com `acesso`).
 */
export const FONTES = [
  {
    id: 'web', nome: 'Notícias, teses, currículos e perfis públicos (pesquisa na web)', acesso: 1,
    p(p, s) {
      // Um nome curto e comum só se pesquisa com um ofício de rasto público e a terra para confirmar.
      if (s.d === 0 && !(s.notavel && s.lugar)) return [0, 'nome curto demais para uma pesquisa segura'];
      if (s.crianca) return [0, 'morreu em criança'];
      const base = s.ano >= 1950 ? 0.6 : s.ano >= 1930 ? 0.25 : s.ano >= 1900 ? 0.12 : s.ano >= 1850 ? 0.05 : 0.02;
      let v = base * (0.2 + 0.8 * s.d) * (s.lugar ? 1 : 0.85) * (p.b ? 1 : 0.9);
      const porque = [`nasceu ${s.aprox ? 'c. ' : 'em '}${s.ano}`, `nome ${s.d >= 0.75 ? 'muito distinto' : s.d >= 0.4 ? 'distinto' : 'comum'}`];
      if (s.notavel) { v = junta([v, s.ano >= 1850 ? 0.35 : 0.1]); porque.push('ofício ou cargo com rasto público'); }
      if (s.links) { v *= 0.6; porque.push(`já tem ${s.links} link${s.links > 1 ? 's' : ''} (o que falta é menos)`); }
      if (s.web) { v *= desconto(s.web); porque.push(`pesquisado sem resultado em ${s.web.toLocaleDateString('pt-PT')}`); }
      return [v, porque.join('; ')];
    },
    pesquisa(p, s) {
      const q = [`"${p.n}"${p.pl || p.res ? ' ' + (p.pl || p.res).split(',').pop().trim() : ''}`];
      if (p.alc && !/^[oa] /.test(p.alc)) q.push(`"${p.alc}" ${(p.n || '').split(' ').pop()}`);
      if (s.ano >= 1950) q.push(`"${p.n}" (cienciavitae OR orcid OR linkedin OR tese)`);
      return q;
    },
  },
  {
    id: 'necro', nome: 'Necrologias de agências funerárias e jornais locais', acesso: 1,
    p(p, s) {
      if (s.necro) return [0, 'já tem necrologia'];
      if (!s.morto && s.idade < 75) return [0, ''];
      if (s.d === 0) return [0, ''];
      let base = 0, porque;
      if (s.anoMorte) { base = s.anoMorte >= 2012 ? 0.5 : s.anoMorte >= 2005 ? 0.25 : s.anoMorte >= 1998 ? 0.05 : 0; porque = `morreu em ${s.anoMorte}`; }
      else if (s.ano >= ANO - 110 && s.ano <= ANO - 75) { base = 0.18; porque = `nasceu ${s.aprox ? 'c. ' : 'em '}${s.ano} e não se sabe a data do óbito: pode ter aviso online`; }
      if (!base) return [0, ''];
      let v = base * (0.35 + 0.65 * s.d) * (s.lugar ? 1 : 0.8);
      if (s.web) { v *= desconto(s.web); porque += `; procurado sem resultado em ${s.web.toLocaleDateString('pt-PT')}`; }
      return [v, porque];
    },
    pesquisa: p => [`"${p.n}" (faleceu OR necrologia OR funeral)${p.res || p.pl ? ' ' + (p.res || p.pl).split(',')[0].trim() : ''}`],
  },
  {
    id: 'passaportes', nome: 'Passaportes do Governo Civil (digitarq, pesquisa por nome) e cartões de imigração do Brasil', acesso: 0.8,
    p(p, s) {
      if (s.ano < 1820 || s.ano > 1940) return [0, ''];
      const temPassaporte = (p.emi || []).some(e => /passaporte|cartão/i.test(e));
      let base = s.dist === 'Viseu' || s.dist === 'Guarda' ? 0.14 : s.dist ? 0.07 : 0.03;
      const porque = [`nasceu ${s.aprox ? 'c. ' : 'em '}${s.ano}${s.dist ? ', distrito de ' + s.dist : ''}`];
      if (s.emigrou) { base = temPassaporte ? 0.08 : 0.45; porque.push(temPassaporte ? 'já tem passaporte na ficha' : 'a ficha fala de emigração e ainda não tem o passaporte'); }
      else if (s.fem) base *= 0.5;
      return [base * (0.4 + 0.6 * Math.max(s.d, 0.3)), porque.join('; ')];
    },
    pesquisa: p => [`digitarq: "${p.n}" passaporte`, `FamilySearch, "Brasil, Cartões de Imigração": ${p.n}`],
  },
  {
    id: 'militar', nome: 'Arquivo Histórico Militar (Corpo Expedicionário Português e processos individuais)', acesso: 0.5,
    p(p, s) {
      if (s.fem) return [0, ''];
      const cep = s.ano >= 1885 && s.ano <= 1898, oficial = s.oficial;
      if (!cep && !oficial) return [0, ''];
      if ((p.mil || []).some(m => /Corpo Expedicion|processo individual/i.test(m))) return [0, 'já tem a ficha militar'];
      return [oficial ? 0.5 : 0.12 * (s.aprox ? 0.6 : 1), oficial ? 'foi militar de carreira: deve ter processo individual' : `homem nascido ${s.aprox ? 'c. ' : 'em '}${s.ano}: idade de ir para a Grande Guerra`];
    },
    pesquisa: p => [`arqhist.exercito.pt: "${p.n}"`, `"${p.n}" (CEP OR "Corpo Expedicionário")`],
  },
  {
    id: 'imprensa', nome: 'Imprensa antiga e Diário do Governo (Hemeroteca Digital, BND, dre.pt)', acesso: 0.6,
    p(p, s) {
      if (s.ano < 1820 || s.ano > 1950 || !s.notavel) return [0, ''];
      return [0.3 * (0.4 + 0.6 * Math.max(s.d, 0.3)), 'ofício ou cargo que costuma vir nos jornais e no Diário do Governo'];
    },
    pesquisa: p => [`"${p.n}" (Diário do Governo OR nomeado OR faleceu)`, `Hemeroteca Digital / BND: "${p.n}"`],
  },
  {
    id: 'registos', nome: 'Registos paroquiais e civis indexados (FamilySearch, digitarq, AUC)', acesso: 0.25,
    p(p, s) {
      if (s.ano >= ANO_PUBLICO && !s.morto) return [0, ''];
      const falta = [];
      if (!p.b && !p.bap && s.ano < ANO_PUBLICO) falta.push('nascimento');
      if (s.casado && !s.temCas && s.ano < ANO_PUBLICO - 20) falta.push('casamento');
      if (!p.d && s.ano + 65 < ANO - 30) falta.push('óbito');
      if (!falta.length) return [0, ''];
      const cob = s.ano < 1560 ? 0.02 : s.ano < 1700 ? 0.12 : s.ano < 1911 ? 0.3 : 0.15;
      const um = cob * (s.lugar ? 1 : 0.3) * (s.dist ? 1 : 0.6) * (s.d === 0 ? 0.3 : 1);
      return [junta(falta.map(() => um)), `falta ${falta.join(', ')}${s.lugar ? '' : '; sem terra conhecida'}`];
    },
    pesquisa: (p, s) => [`FamilySearch (com conta): ${p.n}, ${s.aprox ? 'c. ' : ''}${s.ano}${p.pl || p.res ? ', ' + (p.pl || p.res) : ''}`],
  },
];

/** Probabilidades de uma pessoa: total e por fonte (já com o acesso), da mais provável para a menos. */
export function probabilidades(p, ix) {
  const s = sinais(p, ix);
  if (!p.n) return { s, total: 0, fontes: [], fora: 'sem nome' };
  if (s.menor) return { s, total: 0, fontes: [], fora: p.b ? 'menor: não se pesquisa' : 'idade por saber (pode ser menor): não se pesquisa' };
  const fontes = FONTES.map(f => { const [v, porque] = f.p(p, s); return { id: f.id, nome: f.nome, p: clamp(v) * f.acesso, porque, pesquisa: f.pesquisa(p, s) }; })
    .filter(f => f.p >= 0.005).sort((a, b) => b.p - a.p);
  return { s, total: junta(fontes.map(f => f.p)), fontes };
}

/** Todas as pessoas, da mais provável para a menos; em empate, a mais recente primeiro. */
export function ordenar(tree) {
  const ix = indice(tree);
  return tree.people.map(p => ({ p, ...probabilidades(p, ix) })).sort((a, b) => b.total - a.total || b.p.r - a.p.r || a.p.x - b.p.x);
}

/**
 * Aferição: compara a probabilidade da pesquisa na web (sem os descontos por já ter sido pesquisado)
 * com o que aconteceu a quem já foi pesquisado: 1 se a ficha tem links ou redes sociais, 0 se tem
 * uma pesquisa registada sem resultado.
 */
export function afericao(tree) {
  const ix = indice(tree), fontes = FONTES.filter(f => f.id === 'web' || f.id === 'necro');
  const casos = [];
  for (const p of tree.people) {
    const s = sinais(p, ix);
    if (!p.n || s.menor) continue;
    const achou = s.links > 0, falhou = !achou && !!s.web;
    if (!achou && !falhou) continue;
    // O que o motor diria antes da pesquisa: sem os links achados e sem a pesquisa registada.
    const antes = { ...s, links: 0, web: null, necro: false };
    casos.push({ p, prev: junta(fontes.map(f => f.p(p, antes)[0] * f.acesso)), real: achou ? 1 : 0 });
  }
  const media = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const faixas = [[0, 0.2], [0.2, 0.4], [0.4, 0.6], [0.6, 1.01]].map(([a, b]) => {
    const c = casos.filter(x => x.prev >= a && x.prev < b);
    return { de: a, ate: Math.min(b, 1), n: c.length, prev: media(c.map(x => x.prev)), real: media(c.map(x => x.real)) };
  });
  return { n: casos.length, prev: media(casos.map(x => x.prev)), real: media(casos.map(x => x.real)), brier: media(casos.map(x => (x.prev - x.real) ** 2)), faixas, casos };
}

// ---- Documento -------------------------------------------------------------------

const pc = x => Math.round(x * 100) + ' %';
const limpa = s => String(s ?? '').replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1').replace(/\s+/g, ' ').trim();
const GER = r => (r >= 0 ? ['Tetravós', 'Trisavós', 'Bisavós', 'Avós', 'Pais', 'Geração central', 'Filhos', 'Netos'][r] || `Geração ${r}` : `Geração ${r}`);

/** Texto de docs/prioridades.md. */
export function docPrioridades(tree, { top = 40 } = {}) {
  const todos = ordenar(tree), af = afericao(tree);
  const linha = x => {
    const f = x.fontes[0];
    return `| ${pc(x.total)} | **${limpa(x.p.n)}** (\`${x.p.id}\`) | ${limpa(x.p.rel)} | ${f.nome.split(' (')[0]} (${pc(f.p)})${x.fontes[1] ? `; ${x.fontes[1].nome.split(' (')[0].split(',')[0].toLowerCase()} (${pc(x.fontes[1].p)})` : ''} | ${f.porque} |\n`;
  };
  const cab = '| P | Pessoa | Relação | Fontes mais prováveis | Porquê |\n|---|---|---|---|---|\n';
  const out = [`# Prioridades de pesquisa na internet

Quem pesquisar primeiro: para cada pessoa, a probabilidade de uma pesquisa online dar informação que a ficha ainda não tem. Começa-se pelas gerações mais recentes e, dentro de cada uma, por quem tem a probabilidade mais alta.

Gerado por \`npm run prioridades\` a partir de \`src/data/tree.json\`. Não editar à mão: corre o script outra vez depois de cada leva de pesquisas (quem foi pesquisado sem resultado desce na lista).

## Como se calcula

Cada fonte dá uma probabilidade, e juntam-se todas: P = 1 − (1 − p₁)(1 − p₂)… Os sinais que contam:

- **Época.** Quem nasceu a partir de 1950 tem muito mais rasto na web (perfis, teses, notícias); quem morreu depois de 2005 pode ter necrologia online; homens nascidos entre 1885 e 1898 podem ter ficha do Corpo Expedicionário.
- **Nome.** Um nome completo com apelidos raros acha-se e confirma-se bem; "Rui Santos" não se consegue atribuir a ninguém. Só com o nome próprio não se pesquisa.
- **Terra e data.** Servem para confirmar que o resultado é da pessoa certa.
- **Ofício ou cargo com rasto público** (advogado, militar, professor, jornalista, padre…): jornais antigos e Diário do Governo.
- **Emigração** dita na ficha, sem passaporte: os livros de passaportes do Governo Civil pesquisam-se por nome no digitarq.
- **O que já se fez.** Uma pesquisa registada em \`look\` sem resultado baixa a probabilidade a um décimo, e ela volta a subir ao longo de três anos. Quem já tem links tem menos por achar.
- **Acesso.** Cada fonte tem um peso pelo que um agente consegue consultar sem sessão iniciada: a pesquisa na web e as necrologias contam por inteiro; o digitarq quase; o FamilySearch (que pede conta) conta um quarto.

Menores não entram: não se pesquisam. Redes sociais só para quem nasceu a partir de 1950.

| Fonte | Acesso |
|---|---|
${FONTES.map(f => `| ${f.nome} | ${pc(f.acesso)} |`).join('\n')}

## Aferição

O motor foi comparado com o que a árvore já regista da pesquisa na web: ${af.n} pessoas já pesquisadas, das quais ${af.casos.filter(c => c.real).length} têm links ou redes sociais e ${af.casos.filter(c => !c.real).length} têm uma pesquisa sem resultado. Probabilidade média prevista: ${pc(af.prev)}; proporção real: ${pc(af.real)} (erro de Brier: ${af.brier.toFixed(2).replace('.', ',')}; quem atira uma moeda ao ar tem 0,25). São poucos casos, e parte das redes sociais veio da família e não de uma pesquisa: as faixas servem para ordenar, não para confiar na percentagem ao ponto.

| Probabilidade prevista | Pessoas | Média prevista | Com resultado |
|---|---|---|---|
${af.faixas.filter(f => f.n).map(f => `| ${pc(f.de)} a ${pc(f.ate)} | ${f.n} | ${pc(f.prev)} | ${pc(f.real)} |`).join('\n')}
`];
  const vivos = todos.filter(x => x.total > 0);
  out.push(`\n## As ${Math.min(top, vivos.length)} primeiras\n\n${cab}`);
  for (const x of vivos.slice(0, top)) out.push(linha(x));
  out.push('\n## Por geração, da mais recente para a mais antiga\n\nDentro de cada geração, por probabilidade. Só quem tem pelo menos 5 %.\n');
  for (const r of [...new Set(tree.people.map(p => p.r))].sort((a, b) => b - a)) {
    const g = vivos.filter(x => x.p.r === r && x.total >= 0.05);
    if (!g.length) continue;
    out.push(`\n### ${GER(r)}\n\n`);
    for (const x of g) {
      out.push(`- **${pc(x.total)}** — **${limpa(x.p.n)}** (\`${x.p.id}\`, ${limpa(x.p.rel)})\n`);
      for (const f of x.fontes.filter(f => f.p >= 0.03).slice(0, 3)) out.push(`  - ${pc(f.p)} ${f.nome.split(' (')[0]}: ${f.porque}. Pesquisar: ${f.pesquisa.map(q => '`' + q + '`').join(' · ')}\n`);
    }
  }
  const fora = todos.filter(x => x.fora);
  out.push(`\n## Fora da lista\n\n${fora.filter(x => /^menor/.test(x.fora)).length} menores e ${fora.filter(x => /^idade/.test(x.fora)).length} pessoas de gerações recentes sem data de nascimento, que podem ser menores (não se pesquisam enquanto a ficha não mostrar que são adultas: ${fora.filter(x => /^idade/.test(x.fora)).map(x => limpa(x.p.n)).join(', ') || 'nenhuma'}), e ${fora.filter(x => /nome/.test(x.fora)).length} pessoas ainda sem nome. Mais ${todos.filter(x => !x.fora && x.total < 0.05).length} pessoas com menos de 5 %.\n`);
  return out.join('');
}

// ---- Linha de comandos ---------------------------------------------------------------

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const tree = JSON.parse(fs.readFileSync(path.join(root, 'src/data/tree.json'), 'utf8'));
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(root, 'docs/prioridades.md'), docPrioridades(tree));
  const t = ordenar(tree).filter(x => x.total > 0);
  console.log(`docs/prioridades.md: ${t.length} pessoas com probabilidade. Primeiras: ${t.slice(0, 5).map(x => `${x.p.n} (${pc(x.total)})`).join(', ')}.`);
}
