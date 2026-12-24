# Prioridades de pesquisa na internet

Quem pesquisar primeiro: para cada pessoa, a probabilidade de uma pesquisa online dar informação que a ficha ainda não tem. Começa-se pelas gerações mais recentes e, dentro de cada uma, por quem tem a probabilidade mais alta.

Gerado por `npm run prioridades` a partir de `src/data/tree.json`. Não editar à mão: corre o script outra vez depois de cada leva de pesquisas (quem já foi pesquisado desce na lista).

## Como se calcula

Cada fonte dá uma probabilidade, e juntam-se todas: P = 1 − (1 − p₁)(1 − p₂)… Os sinais que contam:

- **Época.** Quem nasceu a partir de 1950 tem muito mais rasto na web (perfis, teses, notícias); quem morreu depois de 2005 pode ter necrologia online; homens nascidos entre 1885 e 1898 podem ter ficha do Corpo Expedicionário.
- **Nome.** Um nome completo com apelidos raros acha-se e confirma-se bem; "Rui Santos" não se consegue atribuir a ninguém. Só com o nome próprio não se pesquisa.
- **Terra e data.** Servem para confirmar que o resultado é da pessoa certa.
- **Ofício ou cargo com rasto público** (advogado, militar, professor, jornalista, padre…): jornais antigos e Diário do Governo.
- **Emigração** dita na ficha, sem passaporte: os livros de passaportes do Governo Civil pesquisam-se por nome no digitarq.
- **O que já se fez.** Uma pesquisa registada em `look`, com ou sem resultado, baixa a probabilidade a um décimo, e ela volta a subir ao longo de três anos. Quem já tem links tem menos por achar.
- **Acesso.** Cada fonte tem um peso pelo que um agente consegue consultar sem sessão iniciada: a pesquisa na web e as necrologias contam por inteiro; o digitarq quase; o FamilySearch (que pede conta) conta um quarto.

Menores não entram: não se pesquisam. Redes sociais só para quem nasceu a partir de 1950.

| Fonte | Acesso |
|---|---|
| Notícias, teses, currículos e perfis públicos (pesquisa na web) | 100 % |
| Necrologias de agências funerárias e jornais locais | 100 % |
| Passaportes do Governo Civil (digitarq, pesquisa por nome) e cartões de imigração do Brasil | 80 % |
| Arquivo Histórico Militar (Corpo Expedicionário Português e processos individuais) | 50 % |
| Imprensa antiga e Diário do Governo (Hemeroteca Digital, BND, dre.pt) | 60 % |
| Registos paroquiais e civis indexados (FamilySearch, digitarq, AUC) | 25 % |

## Aferição

O motor foi comparado com o que a árvore já regista da pesquisa na web: 5 pessoas já pesquisadas, das quais 5 têm links ou redes sociais e 0 têm uma pesquisa sem resultado. Probabilidade média prevista: 24 %; proporção real: 100 % (erro de Brier: 0,61; quem atira uma moeda ao ar tem 0,25). São poucos casos, e parte das redes sociais veio da família e não de uma pesquisa: as faixas servem para ordenar, não para confiar na percentagem ao ponto.

| Probabilidade prevista | Pessoas | Média prevista | Com resultado |
|---|---|---|---|
| 0 % a 20 % | 2 | 7 % | 100 % |
| 20 % a 40 % | 2 | 28 % | 100 % |
| 40 % a 60 % | 1 | 49 % | 100 % |

## As 40 primeiras

| P | Pessoa | Relação | Fontes mais prováveis | Porquê |
|---|---|---|---|---|
| 60 % | **Sílvia Leal Pacheco** (`sil`) | Mãe | Notícias, teses, currículos e perfis públicos (60 %) | nasceu em 1961; nome muito distinto |
| 58 % | **Hugo Valente Pinto Lobo** (`hug`) | Marido da Marta | Notícias, teses, currículos e perfis públicos (58 %) | nasceu em 1990; nome muito distinto |
| 56 % | **Helena Brandão Leal** (`hel`) | Avó materna | Necrologias de agências funerárias e jornais locais (43 %); notícias (21 %) | morreu em 2020 |
| 56 % | **Lurdes Branco Batista** (`lur`) | Avó do Rui | Necrologias de agências funerárias e jornais locais (43 %); notícias (21 %) | morreu em 2018 |
| 49 % | **Duarte Magalhães Aguiar** (`dua`) | Primo | Notícias, teses, currículos e perfis públicos (49 %) | nasceu em 1982; nome muito distinto |
| 49 % | **Rita Magalhães Aguiar** (`rit`) | Prima | Notícias, teses, currículos e perfis públicos (49 %) | nasceu em 1985; nome muito distinto |
| 49 % | **Rogério Pinto Aguiar** (`rog`) | Tio (marido da Beatriz) | Notícias, teses, currículos e perfis públicos (49 %) | nasceu em 1955; nome muito distinto |
| 49 % | **Lourdes Seixas Freitas** (`lou`) | Mulher do Roberto | Notícias, teses, currículos e perfis públicos (49 %) | nasceu em 1962; nome muito distinto |
| 44 % | **Maria da Graça Coelho** (`gra`) | Avó paterna | Necrologias de agências funerárias e jornais locais (33 %); notícias (15 %) | morreu em 2015 |
| 35 % | **Joana Seixas Freitas** (`c1`) | Prima do Rui | Notícias, teses, currículos e perfis públicos (35 %) | nasceu em 1987; nome distinto |
| 35 % | **André Seixas Freitas** (`c2`) | Primo do Rui | Notícias, teses, currículos e perfis públicos (35 %) | nasceu em 1990; nome distinto |
| 35 % | **Miguel Seixas Freitas** (`c3`) | Primo do Rui | Notícias, teses, currículos e perfis públicos (35 %) | nasceu em 1994; nome distinto |
| 35 % | **Leonor Lima Freitas** (`pri`) | Prima do Rui | Notícias, teses, currículos e perfis públicos (35 %) | nasceu em 1997; nome distinto |
| 35 % | **Beatriz Coelho Magalhães** (`bea`) | Tia | Notícias, teses, currículos e perfis públicos (35 %) | nasceu em 1957; nome distinto |
| 35 % | **Clara Freitas Castro** (`cla`) | Tia do Rui | Notícias, teses, currículos e perfis públicos (35 %) | nasceu em 1963; nome distinto |
| 32 % | **Amadeu Morais Freitas** (`ama`) | Avô do Rui | Passaportes do Governo Civil (25 %); notícias (7 %) | nasceu em 1927, distrito de Lisboa; a ficha fala de emigração e ainda não tem o passaporte |
| 32 % | **Manuel Branco Batista** (`mbb`) | Tio-avô do Rui (irmão da avó Lurdes) | Necrologias de agências funerárias e jornais locais (17 %); notícias (15 %) | morreu em 2006 |
| 31 % | **Tiago Pacheco Correia** (`tia`) | Avô materno | Necrologias de agências funerárias e jornais locais (17 %); notícias (15 %) | morreu em 2009 |
| 30 % | **Adelaide Castro Freitas** (`ade`) | Avó do Rui | Necrologias de agências funerárias e jornais locais (17 %); notícias (15 %) | morreu em 2011 |
| 30 % | **Ana Pacheco Magalhães** (`ana`) | Tu | Notícias, teses, currículos e perfis públicos (30 %) | nasceu em 1988; nome muito distinto; já tem 1 link (o que falta é menos) |
| 26 % | **Roberto Freitas** (`rob`) | Tio do Rui | Notícias, teses, currículos e perfis públicos (26 %) | nasceu em 1960; nome comum |
| 26 % | **Irene Morais Freitas** (`ire`) | Tia-avó do Rui (irmã do avô Amadeu) | Notícias, teses, currículos e perfis públicos (15 %); necrologias de agências funerárias e jornais locais (12 %) | nasceu em 1936; nome distinto |
| 22 % | **Guilherme de Jesus Freitas** (`gui`) | Bisavô do Rui | Passaportes do Governo Civil (21 %); notícias (2 %) | nasceu em 1892, distrito de Lisboa; a ficha fala de emigração e ainda não tem o passaporte |
| 21 % | **Carlos Coelho Magalhães** (`car`) | Pai | Notícias, teses, currículos e perfis públicos (21 %) | nasceu em 1959; nome distinto; já tem 1 link (o que falta é menos) |
| 21 % | **Gonçalo Freitas Rocha** (`gon`) | Cunhado | Notícias, teses, currículos e perfis públicos (21 %) | nasceu em 1989; nome comum |
| 21 % | **Marta Freitas Rocha** (`marta`) | Cunhada | Notícias, teses, currículos e perfis públicos (21 %) | nasceu em 1991; nome comum |
| 21 % | **Luís Batista Rocha** (`luis`) | Sogro | Notícias, teses, currículos e perfis públicos (21 %) | nasceu em 1956; nome comum |
| 21 % | **Inês Freitas Rocha** (`ine`) | Sogra | Notícias, teses, currículos e perfis públicos (21 %) | nasceu em 1958; nome comum |
| 21 % | **Nuno Castro Freitas** (`nuno`) | Tio do Rui | Notícias, teses, currículos e perfis públicos (21 %) | nasceu em 1966; nome comum |
| 14 % | **Fernando Rocha Vaz** (`fer`) | Avô do Rui | Notícias, teses, currículos e perfis públicos (7 %); passaportes do governo civil (4 %) | nasceu em 1929; nome distinto |
| 12 % | **Rui Freitas Rocha** (`rui`) | Marido | Notícias, teses, currículos e perfis públicos (12 %) | nasceu em 1986; nome comum; já tem 1 link (o que falta é menos) |
| 11 % | **Manuel Tavares Magalhães** (`man`) | Avô paterno | Notícias, teses, currículos e perfis públicos (4 %); passaportes do governo civil (4 %) | nasceu em 1928; nome distinto; já tem 1 link (o que falta é menos) |
| 11 % | **Augusto de Jesus Freitas** (`aug`) | Bisavô do Rui | Arquivo Histórico Militar (6 %); passaportes do governo civil (3 %) | homem nascido em 1895: idade de ir para a Grande Guerra |
| 7 % | **Laura Castro** (`lau`) | Bisavó do Rui | Notícias, teses, currículos e perfis públicos (5 %); passaportes do governo civil (2 %) | nasceu em 1906; nome comum |
| 6 % | **Emília Duarte Magalhães** (`emi`) | Tia-bisavó | Notícias, teses, currículos e perfis públicos (4 %); passaportes do governo civil (2 %) | nasceu em 1873; nome muito distinto |
| 6 % | **Joaquim Duarte Magalhães** (`jqm`) | Bisavô | Passaportes do Governo Civil (4 %); notícias (2 %) | nasceu em 1876, distrito de Braga |
| 5 % | **Manuel Fernandes Magalhães** (`mfm`) | Trisavô | Passaportes do Governo Civil (4 %); notícias (1 %) | nasceu em 1848, distrito de Braga |
| 5 % | **José Tavares Carvalho** (`jtc`) | Tio-bisavô | Passaportes do Governo Civil (3 %); notícias (2 %) | nasceu em 1869, distrito de Braga |
| 5 % | **Rosa Tavares Carvalha** (`rtc`) | Bisavó | Notícias, teses, currículos e perfis públicos (3 %); passaportes do governo civil (2 %) | nasceu em 1884; nome distinto |
| 4 % | **António Tavares Carvalho** (`atc`) | Trisavô | Passaportes do Governo Civil (3 %); notícias (1 %) | nasceu em 1842, distrito de Braga |

## Por geração, da mais recente para a mais antiga

Dentro de cada geração, por probabilidade. Só quem tem pelo menos 5 %.

### Geração central

- **58 %** — **Hugo Valente Pinto Lobo** (`hug`, Marido da Marta)
  - 58 % Notícias, teses, currículos e perfis públicos: nasceu em 1990; nome muito distinto. Pesquisar: `"Hugo Valente Pinto Lobo" Lisboa` · `"Hugo Valente Pinto Lobo" (cienciavitae OR orcid OR linkedin OR tese)`
- **49 %** — **Duarte Magalhães Aguiar** (`dua`, Primo)
  - 49 % Notícias, teses, currículos e perfis públicos: nasceu em 1982; nome muito distinto. Pesquisar: `"Duarte Magalhães Aguiar" Braga` · `"Duarte Magalhães Aguiar" (cienciavitae OR orcid OR linkedin OR tese)`
- **49 %** — **Rita Magalhães Aguiar** (`rit`, Prima)
  - 49 % Notícias, teses, currículos e perfis públicos: nasceu em 1985; nome muito distinto. Pesquisar: `"Rita Magalhães Aguiar" Braga` · `"Rita Magalhães Aguiar" (cienciavitae OR orcid OR linkedin OR tese)`
- **35 %** — **Joana Seixas Freitas** (`c1`, Prima do Rui)
  - 35 % Notícias, teses, currículos e perfis públicos: nasceu em 1987; nome distinto. Pesquisar: `"Joana Seixas Freitas" Sintra` · `"Joana Seixas Freitas" (cienciavitae OR orcid OR linkedin OR tese)`
- **35 %** — **André Seixas Freitas** (`c2`, Primo do Rui)
  - 35 % Notícias, teses, currículos e perfis públicos: nasceu em 1990; nome distinto. Pesquisar: `"André Seixas Freitas" Sintra` · `"André Seixas Freitas" (cienciavitae OR orcid OR linkedin OR tese)`
- **35 %** — **Miguel Seixas Freitas** (`c3`, Primo do Rui)
  - 35 % Notícias, teses, currículos e perfis públicos: nasceu em 1994; nome distinto. Pesquisar: `"Miguel Seixas Freitas" Sintra` · `"Miguel Seixas Freitas" (cienciavitae OR orcid OR linkedin OR tese)`
- **35 %** — **Leonor Lima Freitas** (`pri`, Prima do Rui)
  - 35 % Notícias, teses, currículos e perfis públicos: nasceu em 1997; nome distinto. Pesquisar: `"Leonor Lima Freitas" Lisboa` · `"Leonor Lima Freitas" (cienciavitae OR orcid OR linkedin OR tese)`
- **30 %** — **Ana Pacheco Magalhães** (`ana`, Tu)
  - 30 % Notícias, teses, currículos e perfis públicos: nasceu em 1988; nome muito distinto; já tem 1 link (o que falta é menos). Pesquisar: `"Ana Pacheco Magalhães" Braga` · `"Ana Pacheco Magalhães" (cienciavitae OR orcid OR linkedin OR tese)`
- **21 %** — **Gonçalo Freitas Rocha** (`gon`, Cunhado)
  - 21 % Notícias, teses, currículos e perfis públicos: nasceu em 1989; nome comum. Pesquisar: `"Gonçalo Freitas Rocha" Évora` · `"Gonçalo Freitas Rocha" (cienciavitae OR orcid OR linkedin OR tese)`
- **21 %** — **Marta Freitas Rocha** (`marta`, Cunhada)
  - 21 % Notícias, teses, currículos e perfis públicos: nasceu em 1991; nome comum. Pesquisar: `"Marta Freitas Rocha" Évora` · `"Marta Freitas Rocha" (cienciavitae OR orcid OR linkedin OR tese)`
- **12 %** — **Rui Freitas Rocha** (`rui`, Marido)
  - 12 % Notícias, teses, currículos e perfis públicos: nasceu em 1986; nome comum; já tem 1 link (o que falta é menos). Pesquisar: `"Rui Freitas Rocha" Évora` · `"Rui Freitas Rocha" (cienciavitae OR orcid OR linkedin OR tese)`

### Pais

- **60 %** — **Sílvia Leal Pacheco** (`sil`, Mãe)
  - 60 % Notícias, teses, currículos e perfis públicos: nasceu em 1961; nome muito distinto. Pesquisar: `"Sílvia Leal Pacheco" Braga` · `"Sílvia Leal Pacheco" (cienciavitae OR orcid OR linkedin OR tese)`
- **49 %** — **Rogério Pinto Aguiar** (`rog`, Tio (marido da Beatriz))
  - 49 % Notícias, teses, currículos e perfis públicos: nasceu em 1955; nome muito distinto. Pesquisar: `"Rogério Pinto Aguiar" Braga` · `"Rogério Pinto Aguiar" (cienciavitae OR orcid OR linkedin OR tese)`
- **49 %** — **Lourdes Seixas Freitas** (`lou`, Mulher do Roberto)
  - 49 % Notícias, teses, currículos e perfis públicos: nasceu em 1962; nome muito distinto. Pesquisar: `"Lourdes Seixas Freitas" Sintra` · `"Lourdes Seixas Freitas" (cienciavitae OR orcid OR linkedin OR tese)`
- **35 %** — **Beatriz Coelho Magalhães** (`bea`, Tia)
  - 35 % Notícias, teses, currículos e perfis públicos: nasceu em 1957; nome distinto. Pesquisar: `"Beatriz Coelho Magalhães" Guimarães` · `"Beatriz Coelho Magalhães" (cienciavitae OR orcid OR linkedin OR tese)`
- **35 %** — **Clara Freitas Castro** (`cla`, Tia do Rui)
  - 35 % Notícias, teses, currículos e perfis públicos: nasceu em 1963; nome distinto. Pesquisar: `"Clara Freitas Castro" Lisboa` · `"Clara Freitas Castro" (cienciavitae OR orcid OR linkedin OR tese)`
- **26 %** — **Roberto Freitas** (`rob`, Tio do Rui)
  - 26 % Notícias, teses, currículos e perfis públicos: nasceu em 1960; nome comum. Pesquisar: `"Roberto Freitas" Lisboa` · `"Roberto Freitas" (cienciavitae OR orcid OR linkedin OR tese)`
- **21 %** — **Carlos Coelho Magalhães** (`car`, Pai)
  - 21 % Notícias, teses, currículos e perfis públicos: nasceu em 1959; nome distinto; já tem 1 link (o que falta é menos). Pesquisar: `"Carlos Coelho Magalhães" Guimarães` · `"Carlos Coelho Magalhães" (cienciavitae OR orcid OR linkedin OR tese)`
- **21 %** — **Luís Batista Rocha** (`luis`, Sogro)
  - 21 % Notícias, teses, currículos e perfis públicos: nasceu em 1956; nome comum. Pesquisar: `"Luís Batista Rocha" Évora` · `"Luís Batista Rocha" (cienciavitae OR orcid OR linkedin OR tese)`
- **21 %** — **Inês Freitas Rocha** (`ine`, Sogra)
  - 21 % Notícias, teses, currículos e perfis públicos: nasceu em 1958; nome comum. Pesquisar: `"Inês Freitas Rocha" Lisboa` · `"Inês Freitas Rocha" (cienciavitae OR orcid OR linkedin OR tese)`
- **21 %** — **Nuno Castro Freitas** (`nuno`, Tio do Rui)
  - 21 % Notícias, teses, currículos e perfis públicos: nasceu em 1966; nome comum. Pesquisar: `"Nuno Castro Freitas" Sintra` · `"Nuno Castro Freitas" (cienciavitae OR orcid OR linkedin OR tese)`

### Avós

- **56 %** — **Helena Brandão Leal** (`hel`, Avó materna)
  - 43 % Necrologias de agências funerárias e jornais locais: morreu em 2020. Pesquisar: `"Helena Brandão Leal" (faleceu OR necrologia OR funeral) Braga`
  - 21 % Notícias, teses, currículos e perfis públicos: nasceu em 1934; nome muito distinto. Pesquisar: `"Helena Brandão Leal" Vila Verde`
- **56 %** — **Lurdes Branco Batista** (`lur`, Avó do Rui)
  - 43 % Necrologias de agências funerárias e jornais locais: morreu em 2018. Pesquisar: `"Lurdes Branco Batista" (faleceu OR necrologia OR funeral) Évora`
  - 21 % Notícias, teses, currículos e perfis públicos: nasceu em 1932; nome muito distinto. Pesquisar: `"Lurdes Branco Batista" Estremoz`
- **44 %** — **Maria da Graça Coelho** (`gra`, Avó paterna)
  - 33 % Necrologias de agências funerárias e jornais locais: morreu em 2015. Pesquisar: `"Maria da Graça Coelho" (faleceu OR necrologia OR funeral) Guimarães`
  - 15 % Notícias, teses, currículos e perfis públicos: nasceu em 1931; nome distinto. Pesquisar: `"Maria da Graça Coelho" Barcelos`
- **32 %** — **Amadeu Morais Freitas** (`ama`, Avô do Rui)
  - 25 % Passaportes do Governo Civil: nasceu em 1927, distrito de Lisboa; a ficha fala de emigração e ainda não tem o passaporte. Pesquisar: `digitarq: "Amadeu Morais Freitas" passaporte` · `FamilySearch, "Brasil, Cartões de Imigração": Amadeu Morais Freitas`
  - 7 % Notícias, teses, currículos e perfis públicos: nasceu em 1927; nome distinto. Pesquisar: `"Amadeu Morais Freitas" Lisboa`
  - 3 % Necrologias de agências funerárias e jornais locais: morreu em 1999. Pesquisar: `"Amadeu Morais Freitas" (faleceu OR necrologia OR funeral) Lisboa`
- **32 %** — **Manuel Branco Batista** (`mbb`, Tio-avô do Rui (irmão da avó Lurdes))
  - 17 % Necrologias de agências funerárias e jornais locais: morreu em 2006. Pesquisar: `"Manuel Branco Batista" (faleceu OR necrologia OR funeral) Estremoz`
  - 15 % Notícias, teses, currículos e perfis públicos: nasceu em 1930; nome distinto. Pesquisar: `"Manuel Branco Batista" Estremoz`
  - 4 % Passaportes do Governo Civil: nasceu em 1930, distrito de Évora; já tem passaporte na ficha. Pesquisar: `digitarq: "Manuel Branco Batista" passaporte` · `FamilySearch, "Brasil, Cartões de Imigração": Manuel Branco Batista`
- **31 %** — **Tiago Pacheco Correia** (`tia`, Avô materno)
  - 17 % Necrologias de agências funerárias e jornais locais: morreu em 2009. Pesquisar: `"Tiago Pacheco Correia" (faleceu OR necrologia OR funeral) Braga`
  - 15 % Notícias, teses, currículos e perfis públicos: nasceu em 1930; nome distinto. Pesquisar: `"Tiago Pacheco Correia" Braga`
  - 4 % Passaportes do Governo Civil: nasceu em 1930, distrito de Braga. Pesquisar: `digitarq: "Tiago Pacheco Correia" passaporte` · `FamilySearch, "Brasil, Cartões de Imigração": Tiago Pacheco Correia`
- **30 %** — **Adelaide Castro Freitas** (`ade`, Avó do Rui)
  - 17 % Necrologias de agências funerárias e jornais locais: morreu em 2011. Pesquisar: `"Adelaide Castro Freitas" (faleceu OR necrologia OR funeral) Lisboa; depois Sintra`
  - 15 % Notícias, teses, currículos e perfis públicos: nasceu em 1933; nome distinto. Pesquisar: `"Adelaide Castro Freitas" Sintra`
- **26 %** — **Irene Morais Freitas** (`ire`, Tia-avó do Rui (irmã do avô Amadeu))
  - 15 % Notícias, teses, currículos e perfis públicos: nasceu em 1936; nome distinto. Pesquisar: `"Irene Morais Freitas" Lisboa`
  - 12 % Necrologias de agências funerárias e jornais locais: nasceu em 1936 e não se sabe a data do óbito: pode ter aviso online. Pesquisar: `"Irene Morais Freitas" (faleceu OR necrologia OR funeral) Lisboa`
- **14 %** — **Fernando Rocha Vaz** (`fer`, Avô do Rui)
  - 7 % Notícias, teses, currículos e perfis públicos: nasceu em 1929; nome distinto. Pesquisar: `"Fernando Rocha Vaz" Évora`
  - 4 % Passaportes do Governo Civil: nasceu em 1929, distrito de Évora. Pesquisar: `digitarq: "Fernando Rocha Vaz" passaporte` · `FamilySearch, "Brasil, Cartões de Imigração": Fernando Rocha Vaz`
  - 3 % Necrologias de agências funerárias e jornais locais: morreu em 2001. Pesquisar: `"Fernando Rocha Vaz" (faleceu OR necrologia OR funeral) Évora`
- **11 %** — **Manuel Tavares Magalhães** (`man`, Avô paterno)
  - 4 % Notícias, teses, currículos e perfis públicos: nasceu em 1928; nome distinto; já tem 1 link (o que falta é menos). Pesquisar: `"Manuel Tavares Magalhães" Guimarães`
  - 4 % Passaportes do Governo Civil: nasceu em 1928, distrito de Braga. Pesquisar: `digitarq: "Manuel Tavares Magalhães" passaporte` · `FamilySearch, "Brasil, Cartões de Imigração": Manuel Tavares Magalhães`
  - 3 % Necrologias de agências funerárias e jornais locais: morreu em 2004. Pesquisar: `"Manuel Tavares Magalhães" (faleceu OR necrologia OR funeral) Guimarães`

### Bisavós

- **22 %** — **Guilherme de Jesus Freitas** (`gui`, Bisavô do Rui)
  - 21 % Passaportes do Governo Civil: nasceu em 1892, distrito de Lisboa; a ficha fala de emigração e ainda não tem o passaporte. Pesquisar: `digitarq: "Guilherme de Jesus Freitas" passaporte` · `FamilySearch, "Brasil, Cartões de Imigração": Guilherme de Jesus Freitas`
- **11 %** — **Augusto de Jesus Freitas** (`aug`, Bisavô do Rui)
  - 6 % Arquivo Histórico Militar: homem nascido em 1895: idade de ir para a Grande Guerra. Pesquisar: `arqhist.exercito.pt: "Augusto de Jesus Freitas"` · `"Augusto de Jesus Freitas" (CEP OR "Corpo Expedicionário")`
  - 3 % Passaportes do Governo Civil: nasceu em 1895, distrito de Lisboa. Pesquisar: `digitarq: "Augusto de Jesus Freitas" passaporte` · `FamilySearch, "Brasil, Cartões de Imigração": Augusto de Jesus Freitas`
- **7 %** — **Laura Castro** (`lau`, Bisavó do Rui)
  - 5 % Notícias, teses, currículos e perfis públicos: nasceu em 1906; nome comum. Pesquisar: `"Laura Castro" Sintra`
- **6 %** — **Emília Duarte Magalhães** (`emi`, Tia-bisavó)
  - 4 % Notícias, teses, currículos e perfis públicos: nasceu em 1873; nome muito distinto. Pesquisar: `"Emília Duarte Magalhães" Guimarães`
- **6 %** — **Joaquim Duarte Magalhães** (`jqm`, Bisavô)
  - 4 % Passaportes do Governo Civil: nasceu em 1876, distrito de Braga. Pesquisar: `digitarq: "Joaquim Duarte Magalhães" passaporte` · `FamilySearch, "Brasil, Cartões de Imigração": Joaquim Duarte Magalhães`

## Fora da lista

5 menores e 0 pessoas de gerações recentes sem data de nascimento, que podem ser menores (não se pesquisam enquanto a ficha não mostrar que são adultas: nenhuma), e 1 pessoas ainda sem nome. Mais 10 pessoas com menos de 5 %.
