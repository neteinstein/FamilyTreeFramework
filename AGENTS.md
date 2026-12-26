# AGENTS.md — regras para quem pesquisa e acrescenta pessoas à árvore

Este repositório guarda uma árvore genealógica. O formato dos dados está no
`README.md` (secção "Campos de cada pessoa"). Aqui ficam as regras de trabalho para
agentes de IA (Claude, Codex, Copilot…) e para pessoas que fazem pesquisa
genealógica e atualizam `src/data/tree.json`.

A árvore que vem com o repositório é um **exemplo fictício** (a família da Ana e do
Rui). Quando a pessoa que te pede ajuda começar a sua árvore, troca o exemplo pelos
dados dela (ver "Começar uma árvore nova" no README).

## Antes de começar

- Lê o `README.md` e a ficha atual das pessoas do ramo em que vais trabalhar
  (`note`, `look`, `src`). As pistas em `look` dizem o que ainda falta.
- Pode haver outras sessões a trabalhar noutros ramos ao mesmo tempo. Trabalha só
  no ramo que te pediram (por exemplo, só um dos lados, `s: "m"`) e atualiza o
  ramo local antes de cada push.
- `src/data/privado.json` tem dados pessoais (emails, moradas, profissões de
  vivos): nunca copies nada daí para `tree.json`, commits ou mensagens.
- Vê em que modo o site está publicado (README, "Publicar"): no **modo aberto**
  (GitHub Pages) tudo o que está em `tree.json` é público.

## Regras para cada pessoa acrescentada

Valem para todas as pessoas novas e para cada facto novo de uma pessoa que já está na árvore.

1. **Prova ou confirmação.** Cada informação tem de ter uma evidência com link em `src`
   (registo, índice, imagem, notícia, necrologia…). Se não houver link, pergunta a quem te
   pediu se confirma a informação antes de a pôr na árvore. Quando confirmar, escreve na
   `note` "(informação da família, ainda sem registo)" e em `look` onde procurar a prova.
   Nunca acrescentes nada que não tenha nem link nem confirmação.
2. **Pesquisa para a biografia.** Depois de acrescentar a pessoa, pesquisa o que houver
   sobre ela: notícias, obituários e necrologias, testamentos, trabalhos e publicações,
   currículos, leis e despachos (Diário da República / Diário do Governo), processos,
   fichas militares ou qualquer outro documento ligado a ela.
   - Guarda cada documento em `src`, com a descrição a começar pelo tipo ("Notícia:",
     "Necrologia…", "Testamento…", "Currículo…", "Lei…").
   - Escreve ou revê a `bio` com o que encontraste, seguindo as regras da `bio` abaixo.
   - Regista a pesquisa em `look` com a data, tenha ou não dado resultado.
   - Respeita as regras das pessoas vivas (redes sociais só para nascidos a partir de
     1950, nada de `privado.json`, menores de fora).
3. **Árvore bem construída e com bom aspeto.** Confirma que a pessoa fica na geração
   certa (`r`), ligada aos pais e ao cônjuge, na ordem certa dentro da linha (`x`), com
   `rel` preenchido, e que os testes passam. Abre a página (`npm run dev`) e vê que o
   ramo não ficou com caixas sobrepostas, linhas cruzadas ou buracos.
4. **Curiosidades.** Sempre que encontrares alguma coisa relevante ou invulgar (ver a
   lista em "O que acrescentar"), põe-na em `tip` a começar por "Curiosidade:", para
   aparecer na tab "Curiosidades", e preenche os campos que a tab também usa (`alc`,
   `emi`, `mil`, `disp`).

## Informação dada pela família

Muita informação chega de viva voz ("a avó chamava-se Rosa", "morreu a 9 de
maio de 2019, o funeral foi na terra dela"):

- Acrescenta-a logo, com o que a pessoa disse (datas em `b`/`d`, lugares em `pl`,
  funeral e sepultura em `ob`, irmãos em `sib`).
- Escreve na `note` "(informação da família, ainda sem registo)": não há link para
  pôr em `src`, e assim fica claro o que ainda tem de ser confirmado.
- Se a família corrigir alguma coisa (por exemplo, um irmão que afinal é mais novo),
  corrige em todas as fichas onde aparece e no plano de pesquisa.
- Depois de acrescentares, pergunta se quer que procures os registos (ver
  "Pessoas novas: perguntar se se pesquisa mais").

## Como pesquisar

1. **Parte sempre do que é certo** (registo civil recente, registo com os avós
   nomeados) e sobe uma geração de cada vez. Cada assento de nascimento, batismo,
   casamento ou óbito costuma dar os pais e, muitas vezes, os avós: usa-os para
   a geração seguinte.
2. **Vê a imagem do registo** sempre que puderes: os índices têm erros de leitura
   e de catalogação (freguesia ou data errada). Se o índice estiver errado,
   diz isso na descrição da fonte.
3. **Grafias variam** (Thereza/Teresa, Manoel/Manuel, Ignácio/Inácio, Luiz/Luís).
   Pesquisa todas e regista na `note` a grafia que aparece em cada registo.
4. **Homónimos:** quando houver duas pessoas com o mesmo nome, não as juntes sem
   prova (pais, cônjuge, lugar e datas a bater). Deixa a dúvida escrita em `look`
   e a ligação como "Ligação por confirmar" na `note`.
5. **O que não encontraste também se regista:** escreve em `look` a fonte, os anos e
   a freguesia que já viste sem resultado, para ninguém repetir a mesma busca.

## Fontes e como as usamos

Por ordem de preferência. O `docs/plano-pesquisa.md` tem a estratégia por fases.

### Registos (a base de tudo)

- **FamilySearch** (<https://www.familysearch.org/>, grátis, com conta): índices e imagens dos registos paroquiais e
  civis portugueses. Link `https://www.familysearch.org/ark:/61903/1:1:…` para o
  índice e `…/3:1:…` para a imagem.
  - Nos índices do registo civil, o assento do neto costuma ter os avós: é a forma
    mais rápida de subir uma geração. Nomes truncados (apelidos sem nome próprio)
    também contam — abre o registo e vê as outras pessoas citadas.
  - Nos índices de algumas coleções paroquiais o lugar vem errado (outra cidade ou
    distrito). Abre o registo, vê o número DGS em "Document Information" e
    procura-o no catálogo (`/search/catalog/results?q.filmNumber=00XXXXXXX`) para
    saber a freguesia certa.
  - Algumas imagens só abrem num centro FamilySearch: nesse caso usa o arquivo
    distrital (digitarq).
  - Os **processos de dispensa matrimonial** ("Processos Matrimoniais") trazem
    muitas vezes a árvore de parentesco desenhada: são ótimos para subir gerações.
  - A árvore partilhada (`/tree/person/details/ID`) pode já ter gerações acima:
    usa-a só como pista e confirma nos registos.
- **Digitarq** (<https://digitarq.arquivos.pt/>, grátis): livros paroquiais e civis dos
  arquivos distritais, digitalizados.
  - Várias paróquias têm uma série "Índice de Baptismos": cada ano tem os nomes por
    ordem alfabética, com os pais e o número do assento. É a forma mais rápida de
    achar um batismo; depois abre o livro desse ano e procura o número.
  - No visualizador, escolhe "Imagem" no filtro; se o número da página não mudar a
    imagem, carrega na seta seguinte.
  - Os batismos têm muitas vezes à margem o casamento e o óbito (averbamentos).
  - `python3 scripts/digitarq.py` fala com a API pública do digitarq, sem browser: `ref`
    (código de referência → id), `kids` (séries de uma paróquia, livros de uma série),
    `busca` (pesquisa livre: passaportes, processos e inventários descritos por pessoa; com o
    código do arquivo no fim, por exemplo `ADVIS`, procura só nesse arquivo),
    `n` (número de imagens; 0 = não digitalizado) e `img` (descarrega uma imagem já sem a
    moldura preta, inteira ou em metades e quartos, para ler).
  - Nos livros da segunda metade do século XIX cada imagem são duas páginas abertas, com
    3 a 5 assentos; o número, o lugar e o nome de cada assento estão à margem e leem-se
    na imagem inteira: é assim que se percorre um livro de óbitos. Para ler um assento,
    pede as duas metades; para os averbamentos à margem, os quartos. Se os algarismos
    não forem claros, escreve a dúvida.
- **Arquivo da Universidade de Coimbra** (<https://pesquisa.auc.uc.pt/>): é o arquivo distrital de Coimbra, com
  catálogo próprio.
- **Civil Online** (`civilonline.mj.pt`, pago): certidões pedidas online. Nascimentos
  com menos de 100 anos só os pode pedir a família direta.
- Os registos de nascimento com menos de 100 anos não estão públicos: para essas
  pessoas, a informação vem dos registos dos irmãos mais velhos, dos pais, dos
  filhos (que nomeiam os avós) ou dos óbitos e casamentos já públicos.

### Profissões, vida e notícias

- **Arquivo Histórico Militar**: fichas do Corpo Expedicionário Português
  (1914–1918), com profissão, terra, pais e altura. Para homens nascidos entre
  cerca de 1885 e 1898.
- **Diário da República Eletrónico** (`dre.pt`): Diário do Governo e Diário da
  República, com pesquisa por texto (nomeações, louvores, licenças).
- **Hemeroteca Digital** (Lisboa) e **Biblioteca Nacional Digital**: jornais,
  revistas e anuários comerciais antigos (lojas e negócios por terra).
- **Alma Mater** (<https://almamater.uc.pt/republica>, Universidade de Coimbra): jornais de
  Coimbra digitalizados e com texto, do fim do século XIX a 1930 (necrologias, listas do
  cemitério, casamentos, movimento militar, tribunais e anúncios).
  - `python3 scripts/almamater.py` trabalha com eles sem browser: `jornais` (os títulos e o
    número de cada um), `lista` e `tomos` (os números e os PDF de um jornal), `corpus`
    (descarrega cada tomo e guarda só o texto), `procura` (expressões regulares no texto, sem
    acentos), `pag` (recorta a página à volta de uma expressão, para ler a notícia na imagem)
    e `guarda` (copia os recortes para uma pasta, em JPEG).
  - O OCR mistura as colunas e parte as palavras: o `procura` só diz onde olhar. Lê sempre a
    notícia no recorte e transcreve daí, com a grafia do jornal.
  - A data e o número leem-se no cabeçalho da primeira página do número (`pag … --cab`): o das
    páginas de dentro traz às vezes a data do número anterior. O link para a fonte é o do
    número (`https://almamater.uc.pt/republica/item/<id>`).
  - Com os homónimos, nunca atribuas pelo nome só: tem de bater o cônjuge, os pais, o ofício,
    a morada ou a idade.
- **Necrologias** de agências funerárias e jornais (óbitos depois de cerca de 2005):
  dão a data de nascimento, a naturalidade, o cônjuge, o funeral e o cemitério.
  Pesquisa o nome completo entre aspas com a terra e o ano. Algumas agências têm
  uma verificação anti-robô nas listas: se não conseguires ler, diz isso e pede o
  link a quem te pediu.
- **Geneall, Geni, MyHeritage, Ancestry**: só como pista; confirma no registo.
- **Redes sociais** (só para nascidos a partir de 1950, ver abaixo).

### Mapas

- A tab "Mapas" deixa escolher entre onde nasceram (`pl`), onde viveram (`res`), onde morreram
  (`dl`) ou todos os lugares. Escreve os três campos no mesmo formato ("Lugar, Freguesia,
  Concelho"); em `res`, se foram duas terras, "A; depois B". Em `dl` põe só o lugar (o "em casa"
  ou o hospital vão para `ob`).
- Quando acrescentares um lugar (`pl`, `res` ou `dl`) que ainda não está em
  `src/data/lugares.json`, corre `node scripts/mapas.mjs` (atrás de um proxy:
  `NODE_USE_ENV_PROXY=1 node scripts/mapas.mjs`): procura as coordenadas e o
  concelho no OpenStreetMap e mostra o que achou. Confirma o concelho; se o lugar
  não for encontrado, acrescenta-o à mão em `lugares.json` (`lat`, `lon`,
  `concelho`, e `aprox` a dizer o que se usou). Lugares sem coordenadas não
  aparecem na tab "Mapas", mas não partem nada.

### Biografias e lacunas

- `npm run biografias` gera `docs/biografias.md` (a biografia de cada pessoa: a da ficha
  ou, se ainda não houver, um rascunho só com o que a ficha tem), `docs/lacunas.md` (o que
  falta a cada uma e que fontes o podem dar, pela época e pelo distrito, e as biografias a
  rever) e `docs/perguntas-familia.md` (o que só a família sabe, por ramo, pronto a
  enviar). Usa-o para escolher o que pesquisar a seguir e corre-o outra vez depois de mudar
  a árvore. Os títulos dos lados vêm de `config.lados`; os concelhos e arquivos conhecidos
  estão no início do script.
- As perguntas à família respeitam a regra dos vivos: de vivos, só o nascimento e o
  casamento; de menores, só o ano; de quem já morreu, também onde viveu, o ofício, o óbito
  e as histórias. Uma dúvida que só a família resolve escreve-se em `look` numa frase
  começada por "Perguntar à família" e que se perceba sozinha ("Perguntar à família se a
  Beatriz é mais velha ou mais nova que o Carlos."): o documento apanha-a como pergunta.
  Quando a resposta chegar, tira a frase de `look`.
- `npm run prioridades` gera `docs/prioridades.md`: as pessoas por ordem da probabilidade de
  uma pesquisa online dar informação nova (época, quão distinto é o nome, terra e data, ofício
  com rasto público, emigração, o que já foi pesquisado), com a fonte mais provável e as
  pesquisas a fazer. Começa pelas gerações mais recentes e segue a ordem. Quando pesquisares
  alguém sem resultado, regista-o em `look` com a data ("Pesquisa na web pelo nome completo
  (23/12/2026): sem notícias nem referências que se possam atribuir com segurança."): é assim
  que o motor sabe e baixa essa pessoa na lista. Se a pesquisa deu resultado, regista-a
  também ("Pesquisa na web pelo nome completo (23/12/2026): o que apareceu está nas fontes e
  nas curiosidades."), para não se repetir logo a seguir. Menores ficam de fora.

## O que acrescentar — toda a informação possível

Para cada pessoa nova ou atualizada, preenche tudo o que os registos derem:

- Nome completo como aparece (`n`), nome curto (`sh`), género (`g`).
- `b`/`d` (datas), `bh` (hora), `pl` (lugar de nascimento: lugar, freguesia, concelho),
  `bap`/`bapl`/`pad` (batismo e padrinhos), `res` (onde viveu), `ofi` (ofícios:
  `"ofício (1890)"` ou, se aparece em vários anos, `"ofício (1885–1902)"`, do primeiro
  ao último; um registo por ofício), `esc` (sabia ou não assinar), `ob` (circunstâncias do óbito),
  `cm` (causa da morte), `sep` (enterro e sepultura), `mor` (moradas em cada ano),
  `fis` (descrição física), `emi` (emigração) e `mil` (serviço militar).
- `sib` (irmãos) e `ofil` (filhos que não estão na árvore).
- Casamentos em `cas` (data) e `casn` (local, idades, testemunhas, dispensas).
- `alc` para **alcunhas** ("o Velho", "o Ferrador"…), sempre que um registo,
  notícia ou a família as mencione.
- `disp` para **casamentos com dispensa** (consanguinidade ou afinidade).
- **Curiosidades** na `note` ou `tip`: gémeos, viuvezes e segundos casamentos,
  ofícios invulgares, emigração (Brasil, França…), mortes em epidemias ou
  guerras, filhos expostos/ilegítimos tratados com respeito, mudanças de apelido,
  idades muito longas, ligações a figuras ou lugares conhecidos.
- `bio`: a **mini biografia** da pessoa, um parágrafo de 1 a 5 frases (até 900 caracteres), em
  português de Portugal, a começar pelo nome próprio. Só factos que a ficha prova (campos,
  notas e fontes); o que é duvidoso leva a dúvida ("talvez", "segundo a família", "por
  confirmar"). Datas por extenso ("12 de março de 1901") e `[[id|Nome]]` para os parentes.
  Quando mudares os campos de alguém (uma data, um casamento, um óbito novo), revê a `bio`.
  Toda a ficha com nome tem de ter `bio`: quando acrescentares uma pessoa, escreve-a logo, e
  quando mudares um nome, revê as biografias que o citam. Há um teste que falha se faltar uma
  biografia, se o ano de `b`, `d` ou do casamento não aparecer nela, se a data por extenso não
  bater com a ficha, se um `[[id|Nome]]` já não tiver nada do nome dessa pessoa ou se a `note`
  disser "Ligação por confirmar" e a biografia não levar a dúvida. A lista fica em
  `docs/lacunas.md`, na secção "Biografias a rever" (`npm run biografias`).
  De pessoas vivas diz só o que é público e neutro (nascimento, pais, casamento, filhos, o
  que foi publicado); nunca profissão, morada, saúde nem nada de `privado.json`. Menores: só
  o nome próprio, o ano e os pais.
- `look`: o que falta e onde procurar a seguir (livro, freguesia, anos).
- `src`: **cada afirmação tem de ter fonte**, como par `[descrição, link https]`.
  Na descrição põe o tipo de registo, a pessoa, a freguesia e a data
  ("Batismo de Maria, filha de …, freguesia, 30/11/1726 — FamilySearch").
  A informação da família não tem link: fica escrita na `note`.
- Usa `[[id|texto]]` para ligar nomes nos textos quando a ligação automática
  não chega.

### Pessoas vivas, redes sociais e notícias

- **Redes sociais só para quem nasceu a partir de 1950** (`b` ≥ 1950, ou, sem data,
  quem pela geração seja claramente dessa altura ou mais novo).
- Só perfis públicos em que a identificação seja segura (nome, terra, família ou
  fotos a bater); em caso de dúvida, não ponhas. Vão em `soc` como
  `["Facebook", "https://…"]`.
- **Notícias:** notícias, entrevistas, obituários, prémios, teses ou referências
  publicadas sobre a pessoa vão em `src` com uma descrição ("Notícia: … — Jornal,
  2015"), e o que dizem numa curiosidade.
  Começa a descrição pelo tipo ("Notícia:", "Tese de doutoramento…", "Necrologia…",
  "Currículo…", "Ficha…", "Perfil…"): é assim que a tab "Publicações" agrupa os links.
- Não ponhas em `tree.json` moradas, telefones, emails, números de identificação
  nem dados de saúde de pessoas vivas. Profissões de pessoas vivas vão para
  `privado.json` (`profissoes`), não para `ofi`.

### Pessoas novas: perguntar se se pesquisa mais

- **Sempre que acrescentares uma pessoa nova** (dada pela família ou encontrada num
  registo), pergunta no fim a quem te pediu se quer que pesquises mais sobre ela
  nas fontes acima. Diz em uma ou duas linhas o que cada fonte pode dar para essa
  pessoa (por exemplo: "nasceu há mais de 100 anos, o assento pode estar no
  FamilySearch ou no arquivo distrital"; "homem nascido por volta de 1890, pode
  ter ficha do Corpo Expedicionário"; "morreu em 2020, deve haver necrologia").
- Não comeces essa pesquisa sem resposta: acrescenta a pessoa, faz o commit e pergunta.
- Se a resposta for sim, segue o plano (registos primeiro, depois profissões e
  notícias) e regista em `look` o que procuraste e não encontraste.

## Tab Curiosidades (código da página)

- **Um tema, uma caixa.** Cada curiosidade com o mesmo título junta-se numa só caixa: quando um ciclo encontra
  vários casos (casamentos em família, irmãos casados com irmãos…), junta-os numa lista e faz um só `out.push`.
  A página também junta os títulos repetidos, e um teste falha se aparecerem dois iguais.
- **Muita gente, uma linha por pessoa.** Quando uma curiosidade lista várias pessoas, casais ou grupos, usa
  `trL([...])` (lista com marcas, uma por linha) em vez de juntar com `;` ou `<br>`. Para grupos grandes (um mês,
  um ano, uma profissão), `trG(título, [...])` põe o grupo numa linha e as pessoas num abrir/fechar.
  Uma lista com mais de 12 linhas mostra as 8 primeiras e esconde o resto em "Mais N".

## Posição na árvore

- `r` é a geração (5 = o casal central, 6 = filhos, 4 = pais, 3 = avós, 0 =
  tetravós; mais antigas com números negativos). Um filho fica sempre em `r` =
  `r` dos pais + 1.
- `x` é a coluna, mas só dá a **ordem** dentro da linha: a posição no ecrã é calculada
  pela página (cada casal junto, cada filho por baixo dos pais). Mesmo assim, põe os pais
  de alguém por cima dele, lado a lado, com no máximo uma coluna vazia entre os dois
  membros do casal (há um teste). Um lado da família fica à esquerda da coluna 4
  (`s: "p"`) e o outro à direita (`s: "m"`); os filhos do casal central têm `s: "k"`.
- Não repitas a coluna de outra pessoa da mesma linha (há um teste): é essa ordem que
  decide quem fica à esquerda de quem. Se não houver espaço para os pais de alguém,
  afasta para fora todo o ramo de cima desse lado.
- Os ids são curtos (`[a-z0-9_]`, até 16 caracteres) e únicos: confirma que o id
  novo não existe antes de o usar.
- `rel` diz a relação com o casal central ("Avô paterno", "Tia do Rui"…).
- Quando uma ligação é só provável, cria a pessoa na mesma, mas escreve "Ligação
  por confirmar" na `note` e o que falta em `look`.

## Commits e publicação

- **Faz um commit sempre que encontrares alguma coisa** (um registo, uma pessoa,
  um casamento, uma rede social, uma notícia). Commits pequenos, um achado por
  commit.
- Antes de cada commit corre `npm test` (pelo menos `node --test tests/data.test.mjs`).
  Não faças commit com testes a falhar.
- Mensagem a dizer o que foi encontrado, com o tipo de registo, o lugar e a data:
  - `Encontrado: batismo de Fulano, freguesia, 12/03/1901`
  - `Casamento de X e Y (cidade, 1925) e os pais de ambos`
  - `Óbito de Fulana, 9/05/2019 (dados da família)`
- Escreve o `tree.json` com a mesma formatação (JSON com 2 espaços,
  caracteres acentuados sem escapes, linha final), para os diffs ficarem limpos.
- Publicar: ver README. No modo aberto, o GitHub Actions publica no Pages a cada
  push para o `main`. No modo fechado, `npm run typecheck && npm test` e depois
  `npx wrangler deploy`; confirma com `npx wrangler deployments list`.
