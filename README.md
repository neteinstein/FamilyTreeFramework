# FamilyTreeFramework

[![Site de exemplo](https://img.shields.io/badge/site-GitHub%20Pages-2F7A55)](https://neteinstein.github.io/FamilyTreeFramework/)
[![License: Sustainable Use 1.0](https://img.shields.io/badge/license-Sustainable%20Use%201.0-8B5CF6)](LICENSE)
[![Donate](https://img.shields.io/badge/donate-%E2%99%A5-EC4899)](https://www.pedrovicente.pt/donate)

Uma árvore genealógica interativa, numa só página, para fazeres **fork** e
preencheres com a tua família — à mão ou com a ajuda de um agente de IA (Claude
Code, Codex, Copilot…), que pesquisa nos arquivos, lê registos antigos e vai
acrescentando pessoas com as fontes.

[![Demonstração: a árvore, a ficha de uma pessoa, "Ver como", linha do tempo, mapas, aniversários e o trabalho com IA](docs/media/demo.gif)](docs/media/demo.mp4)

*Demonstração com a família fictícia de exemplo. [Ver o vídeo com som (MP4)](docs/media/demo.mp4). Feita com [/brag](https://github.com/latent-spaces/brag).*

O repositório vem com uma **árvore de exemplo** (a família fictícia da Ana e do
Rui). Todas as pessoas, datas e notas do exemplo são inventadas.

## O que faz

- **Árvore** dos dois lados da família, dos antepassados mais antigos aos filhos,
  com tios e primos. Parentescos calculados a partir de quem está a ver ("Ver como").
  As posições são calculadas pela página: cada casal junto, cada filho por baixo dos
  pais, caixas mais pequenas nas gerações antigas. Uma árvore grande abre recolhida
  nos bisavós, com um "+N" por cima de cada um para abrir esse ramo.
- **Esquema** (no topo da página): a árvore completa ou outra maneira de a desenhar a
  partir da pessoa central, sem linhas cruzadas: **Foco** (4 gerações que se abrem),
  **Leque** (todos os antepassados, de todas as gerações), **Corredores por ramo** e
  **Um ramo de cada vez**.
- **Fichas** com datas, lugares, batismo e padrinhos, ofícios, alcunhas, casamentos,
  irmãos, notas, fontes (com links para os registos) e "onde procurar a seguir".
- **Pesquisa** por nome, ramos que se fecham e abrem, link para cada vista.
- **Linha do tempo**, **Aniversários**, **Apelidos por ramo**, **Curiosidades**
  (nomes herdados dos avós, ofícios de antigamente, a vida mais longa…) e
  **Mapas** com os lugares de nascimento.
- **Continuar**: o que falta saber em cada pessoa, para orientar a pesquisa.
- **Exportar** um ramo para GEDCOM (FamilySearch, MyHeritage, Ancestry…) ou PDF.
- **Publicar noutros sites** (FamilySearch, Ancestry, MyHeritage, Geni…): um GEDCOM sem pessoas vivas e o link para a página de importação de cada um.
- No modo fechado: **login**, edição no site, fotografias, links partilhados com
  validade, e permissões por pessoa (moradas, emails, profissões).
- **Ligar árvores** (modo fechado): duas famílias com esta plataforma veem a árvore uma da outra,
  com as pessoas em comum realçadas, até uma delas cortar a ligação.

A página está em português (de Portugal), e as dicas de pesquisa são para registos
portugueses, mas o formato serve para qualquer família.

## Começar

1. **Cria o teu repositório a partir deste.**
   - Se a árvore vai ser **pública** (modo aberto), podes fazer *Fork*.
   - Se vai ter dados que não queres públicos, usa **Use this template → Create a
     new repository → Private** (um fork de um repositório público é sempre público).
2. Instala as dependências (precisa de Node 22):

   ```sh
   npm install
   npx playwright install chromium   # só para os testes com browser
   npm test
   ```

3. Abre a árvore sem servidor: `npm run build` e depois `dist/preview.html` no browser.

### Começar uma árvore nova

Tudo o que se vê está em `src/data/tree.json`:

- `config`: o título, a descrição, o nome do ficheiro exportado, as pessoas do
  menu "Ver como" (`egos`: as duas primeiras são o casal central) e os nomes dos
  dois lados (`lados`, `ramos`).
- `people`: as pessoas (campos mais abaixo). O casal central fica na linha `r: 5`,
  um à esquerda da coluna 4 (`s: "p"`) e o outro à direita (`s: "m"`). A coluna (`x`)
  só dá a ordem em cada linha: a posição no ecrã é a página que a calcula.
- `couples`: `[pai, mãe, [filhos]]`; `cas` e `casn`: datas e notas dos casamentos;
  `jump`: atalhos do menu "Ir para".

O mais fácil é pedir a um agente de IA (ver a secção seguinte): "Apaga a família
de exemplo e começa a minha árvore: eu sou a Joana Silva, nasci em 1990 em Braga,
os meus pais são…".

## Usar com IA

O ficheiro [`AGENTS.md`](AGENTS.md) tem as regras para agentes de IA: como
pesquisar, que fontes usar e por que ordem, como registar cada afirmação com a
fonte, o que nunca pôr na árvore (dados de pessoas vivas), como posicionar as
pessoas e como fazer commits pequenos, um achado de cada vez. O
[`docs/plano-pesquisa.md`](docs/plano-pesquisa.md) tem a estratégia por fases,
só com fontes gratuitas online.

Com o [Claude Code](https://claude.com/claude-code) (no terminal, no desktop ou na
web), abre o repositório e pede, por exemplo:

- "A minha avó chama-se Rosa Vaz Morais e nasceu a 2/05/1921.
  Acrescenta-a." — o agente acrescenta, marca como informação da família, faz o
  commit e pergunta se queres que procure os registos.
- "Procura o batismo do meu bisavô no FamilySearch e no digitarq."
- "Procura a necrologia da minha avó, que morreu em 2019."
- "Lê esta fotografia de um assento de 1880 e diz-me quem são os pais e os avós."
- "Faz merge e deploy."

Outros agentes (Codex, Copilot, Cursor…) também leem o `AGENTS.md`.

Dicas:

- Dá à IA o que a família sabe (nomes, datas, terras, alcunhas): é o ponto de
  partida mais seguro, e o agente regista-o como "informação da família".
- Pede sempre a fonte: cada afirmação vinda de um registo fica com o link em `src`.
- Em Portugal, só dá para pesquisar no FamilySearch online pessoas nascidas antes
  de 1910 (registos paroquiais). Para quem nasceu depois, a certidão tem de se
  pedir no registo civil (numa Conservatória ou no
  [Civil Online](https://civil.justica.gov.pt)).
- Para o agente pesquisar no [FamilySearch](https://www.familysearch.org/), no
  [digitarq](https://digitarq.arquivos.pt/) e no
  [Arquivo da Universidade de Coimbra](https://pesquisa.auc.uc.pt/), o mais fácil é
  dar-lhe acesso ao teu browser com um plugin, como o
  [Claude in Chrome](https://claude.com/claude-in-chrome): o FamilySearch precisa de sessão
  iniciada e estes sites costumam bloquear pedidos automáticos, por isso o agente
  usa o browser onde já entraste com a tua conta.
- Os testes (`npm test`) verificam os dados a cada alteração: datas, ligações,
  casais lado a lado, caixas sobrepostas, nenhum email na página.

## Publicar

Há dois modos. Escolhe um com a variável do repositório **`MODO`**
(*Settings → Secrets and variables → Actions → Variables*).

### Modo aberto: GitHub Pages (público, grátis)

A árvore fica num site público, só de leitura, sem login, edição, partilha nem ligação a outras árvores.
**Tudo o que está em `src/data/tree.json` fica público**: não ponhas datas de
nascimento nem outros dados de pessoas vivas que elas não queiram publicados.
`src/data/privado.json` nunca é publicado neste modo.

1. *Settings → Pages → Build and deployment → Source*: **GitHub Actions**.
2. *Settings → Secrets and variables → Actions → Variables*: cria `MODO` com o valor
   `aberto`.
3. Faz push para o `main` (ou corre o workflow **GitHub Pages** à mão). O site fica
   em `https://<o-teu-utilizador>.github.io/<repositório>/`.

O workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) corre
`npm run build:pages`, que gera `dist/site/index.html` (a mesma página de
`dist/preview.html`, com os dados embutidos) e um `robots.txt` que pede aos
motores de busca para não indexarem. Serve em qualquer alojamento estático.

### Modo fechado: Cloudflare Workers com autenticação

A árvore fica num domínio teu, protegido pelo **Cloudflare Access** (só entram os
emails que autorizares). Tem edição no site, fotografias, links partilhados com
validade e permissões por pessoa. Usa um **repositório privado**: o
`src/data/privado.json` vai ter emails e moradas.

1. **Conta e domínio**: uma conta Cloudflare (o plano grátis chega) com um domínio
   teu.
2. **KV** para guardar edições, fotos e links:

   ```sh
   npx wrangler login
   npx wrangler kv namespace create DATA
   ```

   Põe o `id` que aparece em `wrangler.toml` (`[[kv_namespaces]]`). Muda também o
   `name` do Worker, se quiseres.
3. **Cloudflare Access** (*Zero Trust → Access → Applications → Add → Self-hosted*):
   - Domínio: o da árvore (por exemplo `arvore.o-teu-dominio.pt`).
   - Política "Família": *Allow*, com os emails autorizados.
   - Uma segunda aplicação para `arvore.o-teu-dominio.pt/p/*` com a política
     *Bypass* (são os links partilhados e as ligações entre árvores, que funcionam sem login).
   - Copia o *Application Audience (AUD) Tag* e o nome da equipa
     (`https://<equipa>.cloudflareaccess.com`).
4. **`src/worker/config.ts`**: muda `HOST`, `ACCESS_TEAM` e `ACCESS_AUD`.
5. **`src/data/privado.json`**: o email do administrador (`admin`, ou uma lista com vários), quem tem acesso
   (`comAcesso`, os mesmos da política do Access), a pessoa da árvore de cada email
   (`pessoas`, para abrir centrado nela), e opcionalmente `moradas` e `profissoes`.
6. **Domínio do Worker**: em *Workers & Pages → o teu Worker → Settings → Domains &
   Routes*, acrescenta o domínio (ou uma rota `arvore.o-teu-dominio.pt/*`).
7. **Publicar**:

   ```sh
   npm run typecheck && npm test
   npx wrangler deploy
   npx wrangler deployments list
   ```

   "No targets deployed" é normal quando o domínio está configurado no painel.

Para publicar automaticamente a cada push, cria a variável `MODO` = `fechado` e os
segredos `CLOUDFLARE_API_TOKEN` (permissão "Edit Cloudflare Workers") e
`CLOUDFLARE_ACCOUNT_ID`: o workflow [`deploy.yml`](.github/workflows/deploy.yml)
corre os testes e faz `wrangler deploy`.

Para dar acesso a um email novo: acrescenta-o à política do Access **e** a
`comAcesso` em `privado.json` (e a `pessoas`). No site, os administradores têm
**Configurações → Acessos**, onde adicionam e removem pessoas, dão ou tiram permissões e veem os links partilhados.

## Estrutura

| Caminho | O quê |
|---|---|
| `src/data/tree.json` | Os dados da árvore: `config`, `people`, `couples`, `sibl`, `cas`, `casn` e `jump`. **É aqui que se acrescentam pessoas.** Vai para o browser. |
| `src/data/privado.json` | Só no modo fechado: emails (`pessoas`, `comAcesso`, `admin`), `moradas` e `profissoes`. Fica no Worker: chega à página apenas o que as permissões de cada pessoa deixam. |
| `src/data/lugares.json`, `mapas.json` | Tab "Mapas": coordenadas e concelho de cada lugar de nascimento (`pl`), de residência (`res`) e de óbito (`dl`), e os contornos de Portugal e dos concelhos. Gerados por `node scripts/mapas.mjs` (OpenStreetMap e Natural Earth), que só procura os lugares novos. |
| `src/page/` | A página (`index.html`, `style.css`, `app.js`). `scripts/build-page.mjs` junta-os em `dist/page.html` e `dist/preview.html`. |
| `src/worker/` | O Worker do modo fechado, em TypeScript, com [Hono](https://hono.dev): rotas, login do Cloudflare Access, permissões, KV. |
| `tests/` | Testes com `node:test` e Playwright: dados, Worker e browser. |
| `.github/workflows/` | `ci.yml` (testes), `pages.yml` (modo aberto), `deploy.yml` (modo fechado). |

### Campos de cada pessoa

Obrigatórios: `id`, `r` (geração: 5 = o casal central, 6 = os filhos, 0 = tetravós; as
gerações mais antigas usam números negativos, e a página acrescenta as linhas
sozinha), `x` (ordem na linha: a posição no ecrã é a página que a calcula), `s` (`p` um lado, `m` o outro lado, `k`
filhos do casal central) e `rel`. Com nome: `n` e `sh` (nome curto). `g` (`f`/`m`) indica o género;
sem `g`, conta como masculino. Sem nome, `ph` e `hint` mostram uma caixa por
preencher.

| Campo | O quê |
|---|---|
| `b`, `d` | Nascimento e falecimento (`AAAA-MM-DD`). `bd` para o aniversário sem ano; `ca`/`cy`/`cg` para um intervalo. |
| `alc` | Alcunha ("o Ferrador"). Aparece na ficha como "Conhecido por", na pesquisa, no GEDCOM e nas Curiosidades. |
| `pl` | Local de nascimento. |
| `bh` | Hora de nascimento (`HH:MM`), quando o registo a dá. |
| `bap`, `bapl` | Data (`AAAA-MM-DD`) e local do batismo. |
| `pad` | Padrinhos, como aparecem no registo (nome, estado, ofício, lugar). |
| `ofi` | Lista de ofícios segundo os registos. Cada um é `"ofício (ano)"` ou `"ofício (ano–ano)"` (do primeiro ao último ano em que aparece, com travessão), ou só `"ofício"`, sem data (o ano é sempre opcional): `["jornaleiro (1860)", "proprietário (1866–1881)"]`. Antes do ano pode vir `c. `, `antes de ` ou `depois de `; uma nota vai no fim, depois de `; `: `"jornaleiro (1881; no óbito do filho)"`. Um teste confirma o formato. A ficha mostra "jornaleiro — 1866 a 1881" e o GEDCOM leva `OCCU` com `DATE FROM … TO …`. É público; `pf` (profissão de pessoas vivas, mesmo formato, várias separadas por vírgulas) continua em `privado.json`. |
| `res` | Lugar onde vive ou viveu (a terra, nunca a morada de pessoas vivas). |
| `dl` | Lugar onde morreu. |
| `esc` | `true` se assinou um registo, `false` se o registo diz que não sabia escrever. |
| `ob` | Circunstâncias do óbito: hora, sacramentos, testamento, quem ficou. |
| `cm` | Causa da morte, como o registo a escreve ("febre tifoide", "de repente"). No GEDCOM vai em `DEAT`/`CAUS`. |
| `sep` | Sepultura: data do enterro e lugar (igreja, adro, cemitério, jazigo). No GEDCOM vai em `BURI`. |
| `fis` | Descrição física, dos passaportes, do recenseamento militar ou de bilhetes de identidade antigos: altura, cabelo, olhos, sinais. |
| `mor` | Moradas ao longo do tempo, uma por registo, com o ano: `["Lugar A (1858)", "Lugar B (1872)"]`. `res` continua a ser o lugar principal. |
| `emi` | Emigração: lista de textos a começar pelo ano, com o destino, o passaporte ou o cartão de imigração e quem foi junto. Aparece também nas Curiosidades. |
| `mil` | Serviço militar: lista de textos com o ano (recenseamento, sorteio, unidade, posto). Aparece também nas Curiosidades. |
| `rod` | `true` em quem foi abandonado em bebé (enjeitado, exposto da roda) e cujos pais não se conhecem. Na árvore e no Leque aparece um ✕ no lugar dos pais. Só com um registo que o diga; não se usa em quem tem pais na árvore. |
| `fim` | Porque é que a linha não anda mais para trás: os registos que não existem ou não dizem os pais ("os batismos só começam em 1630."), a começar por minúscula e a acabar em ponto. No lugar dos pais aparece uma caixa de pais a desfazer-se em pó, na árvore e nos esquemas, e a ficha diz o motivo. Só em quem não tem pais na árvore nem `rod`, e só quando os livros foram procurados: se ainda há livros por ler, usa-se `look`. |
| `hist` | Relevância histórica: um texto que diz que títulos ou cargos públicos a pessoa teve e o que eram, só com o que as fontes provam. Aparece na ficha e nas Curiosidades. Para um filho ou irmão que não está na árvore, começa por "O filho …". |
| `sib` | Irmãos (texto). |
| `ofil` | Filhos que não estão na árvore como caixas. |
| `note`, `tip` | Notas (apelidos e outras). |
| `bio` | Mini biografia: um parágrafo (até 900 caracteres) que conta a vida da pessoa só com o que a ficha prova. Aparece na ficha em "Biografia", no PDF e no GEDCOM. De pessoas vivas diz só o que é público e neutro (nunca profissão, morada ou saúde). |
| `look` | Lista de pistas para continuar a pesquisa ("Onde procurar"). |
| `src` | Fontes: lista de pares `[texto, link https]`. Os links que não são registos (tudo menos FamilySearch, arquivos distritais, tombo.pt, AUC, Geneall, Geni, MyHeritage e Ancestry) aparecem também na tab "Publicações", agrupados pelo início do texto: "Notícia"/"Fotogaleria"/"Entrevista", "Tese", "Necrologia", "Currículo"/"Ficha"/"Perfil"/"Autor"/"Página"; o resto fica em "Outros links". |
| `disp` | Casamentos com dispensa matrimonial (parentesco ou afinidade) que envolvem a pessoa ou os pais: lista de pares `[texto, link https]`, com o texto a começar pelo ano ("1847: …"). Aparecem na ficha em "Casamentos com dispensa" e juntos nas Curiosidades. |
| `soc` | Redes sociais: lista de pares `[rede, link https]`, como `["Facebook", "https://…"]`. Aparecem na ficha em "Redes sociais" e na tab "Publicações". |

`cas` e `casn` usam a chave `"id1|id2"`: `cas` tem a data do casamento e `casn`
um texto com o local, as idades e as testemunhas.

Nos textos (`note`, `tip`, `sib`, `ofil`, `pad`, `ob`, `cm`, `sep`, `fis`, `emi`, `mil`, `look`, `casn`), os nomes de
pessoas da árvore viram links automaticamente. Um nome curto ("Maria") liga à
pessoa que cumpre a relação escrita antes dele ("avô da Maria", "filhos: Maria").
Quando isso não chega, escreve `[[id|texto]]`, por exemplo `[[hel|a avó materna]]`:
liga sempre a essa pessoa e mostra só o texto. Um id que não exista fica só texto
(um teste avisa). O GEDCOM e o PDF levam só o texto.

### Como a página é montada

`app.js` começa com `const TREE=/*TREE*/null` e tem outros marcadores
(`/*API*/false`, `/*SHARE*/null`, `/*WHO*/""`, `/*ME*/""`, `/*EDITS*/null`,
`/*PERM*/null`, `/*CONTACT*/null`, listados em `src/worker/markers.js`). O
Worker preenche-os todos numa só passagem. O build falha se algum faltar ou
aparecer repetido, ou se a página tiver um email.

Os blocos `<!--PRIV-->…<!--/PRIV-->` e `<!--ADM-->…<!--/ADM-->` são removidos
para quem não tem permissão e nas páginas partilhadas. Nos links partilhados
(`/p/<token>`) o Worker só envia as pessoas do link e as ligações entre elas.

Para ver a página sem Worker, corre `npm run build` e abre `dist/preview.html`
no browser: funciona em modo só de leitura, sem login, edição, partilha nem
moradas.

### Como a árvore completa é desenhada

As posições são calculadas pela página (`arruma()` no `app.js`); do `tree.json` só vêm a
geração (`r`) e a ordem de partida em cada linha (`x`).

- Cada casal é um bloco. Em cada linha, a linha direta do casal central fica ao meio, pela
  ordem da árvore de costados (pai à esquerda, mãe à direita); tios, primos e famílias por
  casamento ficam por fora, pela ordem dos pais. Os dois lados nunca se misturam.
- Cada filho fica o mais possível por baixo do meio dos pais (mínimos quadrados, linha a
  linha). Dos bisavós para baixo as ligações pesam mais, para a família próxima ficar junta.
- As caixas têm três tamanhos: grandes dos avós para baixo, médias nos bisavós e trisavós,
  pequenas daí para cima. A altura entre duas gerações cresce com o número de linhas que lá passam.
- As linhas têm cantos redondos. A linha direta do casal central é mais grossa; dos avós
  para cima, a linha e a caixa de cada antepassado têm a cor do seu ramo (`--r0`…`--r7`,
  as mesmas dos esquemas).
- **Uma árvore grande abre recolhida nos bisavós.** Por cima de cada bisavô, um "+N" abre os
  antepassados desse ramo. "Expandir tudo" mostra toda a gente e "Recolher" volta ao início.
  Só acontece com `FOLDMIN` pessoas ou mais acima dos bisavós (a família de exemplo abre toda
  à vista), nunca nos links partilhados, e a impressão ignora-o. O que cada pessoa abriu fica
  guardado na sessão.
- Os nomes das gerações ficam numa coluna fixa à esquerda (`#gens`). Por baixo de cada nome vêm
  as décadas da linha, da década em que nasceu o mais velho à do mais novo ("1840–1880").
  O ano é o do nascimento ou do batismo (`b`, `bap`) ou o aproximado (`cy`, `ca`); quem não tem
  nenhum e casou antes de 1900 entra pelo primeiro casamento, 25 anos antes, e nesse caso o
  intervalo leva "c." se for essa estimativa a dar uma das pontas. Sem datas na linha, fica só
  o nome; com a árvore muito pequena, também.
- Controlos: uma só linha (pesquisa, "Ir para…", Árvore/Lista, menu "Ver", atalhos). O menu
  "Ver" tem "Realçar ligação", "Ajuda de cores", "Só incompletas" e "Árvore pequena". Os
  botões de tamanho, o mapa pequeno e as legendas ficam dentro da caixa da árvore; as
  legendas só aparecem enquanto se aplicam.
- **Ficha minimizável**: um botão de janela reduz a ficha a uma linha (nome e parentesco);
  um clique na linha volta a abri-la. A escolha fica guardada no browser.
- **No telemóvel** (ecrãs até 700 px):
  - Os controlos ficam em duas linhas e o botão dos atalhos de teclado desaparece nos ecrãs de toque.
  - Por cima do desenho ficam só os botões de tamanho e o de ecrã completo. "Ver como", a
    contagem de caixas realçadas e as legendas passam para uma faixa por baixo da árvore.
  - A coluna das gerações fica estreita, com os nomes ao alto e as décadas ao lado.
  - Dois dedos aumentam e diminuem a árvore (só a árvore, não a página).
  - A ficha começa minimizada e fica presa ao fundo do ecrã; um toque abre-a. Controlos,
    árvore, faixa e ficha cabem num ecrã.

**Cores.** Papel marfim, verde-floresta para um lado do casal central, bordeaux para o
outro e latão para o que está escolhido. Os ramos de um lado usam tons frios e os do outro
tons quentes. Os nomes usam Fraunces (com serifa) e o resto Inter. Está tudo nas variáveis
do início do `style.css`, com par claro/escuro.

### Estilo clássico

"Estilo → Clássico", no topo, põe o site todo a preto e branco, com ar de árvore impressa. É independente do esquema da árvore e
fica guardado em cada browser (`arvore-estilo`). É só CSS: a classe `classico` no `<html>` troca as variáveis de cor, num bloco próprio de `style.css`;
cores novas devem ser variáveis, para o estilo as apanhar. Os lados da família distinguem-se pela moldura e pelo traço, e não pela cor. A
"Ajuda de cores" (menu "Ver") continua a cores.

### Publicar noutros sites

No fundo das Configurações. A página gera um GEDCOM 5.5.1 e abre a página de importação de cada
site; **nunca envia nada**, quem carrega o ficheiro é a pessoa. Não aparece nos links partilhados.

- Usa o mesmo gerador do "Exportar" (`gedcom()`), mas cada ficha passa primeiro por `pubP()`, que só
  deixa seguir uma lista fechada de campos (nome, alcunha, datas, terras, ofícios dos registos). Um
  campo novo na árvore não sai para fora enquanto não for acrescentado a essa lista.
- `faleceu()` só dá por falecido quem tem óbito, quem nasceu há 110 anos ou mais (`VIDA`; sem data de
  nascimento, conta-se pelo casamento e pelos filhos) ou quem está em `falecidos` no `config` da
  árvore. Na dúvida, a pessoa conta como viva: fica de fora ou vai como "Pessoa viva".

O que cada site aceita, segundo a ajuda de cada um (visto a 23/12/2026):

| Site | Limite | Notas |
|---|---|---|
| FamilySearch | 300 MB | Fica em Genealogies; copiar para a árvore comum é pessoa a pessoa. |
| Ancestry | 500 MB | A árvore nasce pública. |
| MyHeritage | não indicado | Importação grátis. |
| Geni | não indicado | Começa por alguém nascido depois de 1800; não segue ramos de antes de 1600. |
| Geneanet | 250 MB | Pergunta a privacidade na primeira importação. |
| Findmypast | 140 MB e 120 000 pessoas | O endereço direto da importação não está na ajuda: o botão abre a entrada do site. |
| WikiTree | 5000 pessoas | Não importa: compara (GEDCOMpare) e cria perfis um a um. |

### Ligar árvores

Em Configurações → Ligar árvores (só o administrador), duas instalações desta plataforma podem ligar-se:

1. Uma cria um **convite**: um URL e uma password, com prazo (1 hora a 30 dias) ou permanente. A password é gerada, só
   aparece uma vez e no KV fica apenas o hash.
2. A outra põe o URL e a password em "Ligar a outra árvore". A ligação é logo dos dois lados: cada um vê a árvore
   do outro em `/ligada/<id>`, só de leitura.
3. As **pessoas em comum** ficam realçadas (contorno e ⇄; tracejado e ? quando há dúvida), com as razões. O administrador confirma ou
   recusa cada par. Nunca se juntam nem se alteram fichas. A comparação (`comuns.ts`) usa o nome, com as grafias antigas à
   moderna, e datas, pais, cônjuge, filhos e terra: só o nome não chega.
4. **Cortar** de qualquer dos lados acaba para os dois. Se o outro lado não responder, este corta logo e o outro descobre
   quando voltar a ler. Revogar um convite corta as ligações feitas com ele; o fim do prazo só acaba com o convite.

**O que sai** (`fora.ts`): por omissão só falecidos, pela mesma regra de "Publicar noutros sites", com nome, alcunha, datas,
terras e ofícios. Um vivo que liga dois ramos vai como "Nome reservado". O administrador pode juntar o nome e o ano dos adultos vivos,
ou partilhar só um lado da família. Nunca saem menores, emails, moradas, profissões, fotografias, notas, biografias nem os ids das fichas.
O outro lado guarda uma cópia para comparar, que apaga quando a ligação é cortada; ninguém pode garantir que não tirou outra.

**Quem vê** a árvore ligada: só o administrador, até marcar "Mostrar a toda a família". Quem tem ramos ocultos também não vê, na
árvore ligada, as pessoas em comum desses ramos; os parentes delas que só existem na outra árvore podem aparecer.

**Segurança** (`ligar.ts`): os pedidos são de Worker para Worker, em `/p/ligar/…`, que já está no *Bypass* do Access. Dez passwords erradas
bloqueiam o convite 15 minutos; depois de ligar, cada lado usa um segredo próprio. Só se fazem pedidos a domínios https públicos, sem seguir
redirecionamentos, com limite de tempo e de tamanho, e do que chega só passam os campos conhecidos (`limpa()`).

O modo aberto (GitHub Pages) não tem servidor: não cria convites nem se liga a outras árvores.

### Dados guardados no KV (`DATA`)

`edits` (alterações feitas no site), `foto:<id>`, `share:<token>`, `convite:<token>`,
`liga:<id>` e `retrato:<id>` (árvores ligadas), `acl`
(permissões por email, incluindo `tudo` = vê a árvore toda, `fechar` = ramos que começam fechados e `ocultar` = ramos que a
pessoa não vê, `admin`, `pessoa` = quem é na árvore e `fora` = removido) e `log`.

**Ramos ocultos** (Configurações → Acessos): o Worker (`src/worker/ocultos.ts`) tira da página, das
fotografias, da edição e dos links partilhados as pessoas do ramo e quem só se liga à árvore por elas.
Não mexe nos textos: um nome escrito na nota ou na biografia de outra pessoa continua a ver-se. O
administrador vê sempre tudo, e não se pode ocultar um ramo com a própria pessoa ou o casal central.

**Oferecer a árvore como prenda** (Configurações, `src/worker/prenda.ts`): um ficheiro HTML com a mesma página, só com a
pessoa escolhida (nascida até 1910) e os antepassados, os descendentes ou ambos. As fotografias vão lá dentro. Os vivos, os
emails, as moradas e quem a pessoa que exporta não pode ver ficam de fora.

**Administradores**: os de `admin` em `privado.json` (um email ou uma lista), que não se podem tirar no site, e
quem um administrador marcar em Configurações → Acessos. Têm sempre todas as permissões, e só eles veem e
mudam os acessos, o título, todos os links e as árvores ligadas.

**Adicionar e remover pessoas** (na mesma parte): quem é removido deixa logo de entrar, porque o Worker o
recusa. Para o site mudar também a regra de entrada no Cloudflare Access (`src/worker/entrada.ts`), é preciso
`ACCESS_REGRA` em `config.ts` e um segredo com um token da API que só tenha *Access: Apps and Policies → Edit*:
`npx wrangler secret put ACCESS_TOKEN`. Sem ele, um email novo só entra depois de acrescentado à regra à mão.

**Ver tudo** (Configurações → Acessos, permissão `tudo`): por omissão só a tem o casal central, além do
administrador. Quem não a tem vê só a família direta: a própria pessoa, os ascendentes, os descendentes e os
irmãos com os descendentes deles, e os cônjuges de uns e de outros. Não vê tios, primos nem a família do
cônjuge. É também o Worker que tira tudo o resto. Um email sem pessoa na árvore (`pessoas` em
`privado.json`) e sem esta permissão só vê o casal central.

## Desenvolver

```sh
npm install
npm test            # build + todos os testes (dados, Worker e browser)
npm run typecheck   # TypeScript
npm run dev         # modo fechado em http://localhost:8787 (wrangler dev)
npm run build       # dist/preview.html, para abrir no browser
npm run build:pages # dist/site/, para o modo aberto
npm run biografias  # docs/biografias.md, docs/lacunas.md e docs/perguntas-familia.md
npm run prioridades # docs/prioridades.md: quem pesquisar primeiro na internet
```

## Licença

[Sustainable Use License](LICENSE) (fair-code): podes usar, alterar e partilhar o código
de graça, para uso pessoal, não comercial ou interno; não podes vendê-lo nem
oferecê-lo como serviço pago.
