# SWeeP Interactive Book — Documento de Design (v3 · Refatoração Narrativa Integral)

*   **Author:** Thiago / UFPR Bioinfo Lab
*   **Status:** Proposed
*   **Date:** 2026-11-30
*   **Base:** commit `3cf9381` (v2). Documento anterior recuperável com `git show 3cf9381:docs/designs/sweep-interactive-book.md`.

--------------------------------------------------------------------------------

## Overview

O **SWeeP Interactive Book (v3)** refatora o documento em página única do repositório — hoje organizado na v2 em estágios e cartões de glossário/FAQ (`#d01`–`#d13`) com blocos prévios de nivelamento — para uma **edição-livro contínua e unificada em Português do Brasil (PT-BR)**. A narrativa acompanha a linha argumentativa e todas as **Equações 1–9** do artigo de De Pierri et al. (*"SWeeP: representing large biological sequences datasets in compact vectors"*, *Scientific Reports* 10:91, 2020, DOI `10.1038/s41598-019-55627-4`, licença **CC BY 4.0**), omitindo as árvores, a taxonomia e as análises por grupo dos dois estudos de caso (proteomas mitocondriais e bacterianos) e mantendo, na síntese final de resultados (Cap. 4.1), os números de manchete e as afirmações metodológicas.

Voltada ao *onboarding* de alunos e pesquisadores do laboratório de bioinformática da **UFPR** sem base matemática sólida, a v3 organiza a obra em **Partes e capítulos** (contagens na tabela [Inventário canônico](#tp-2-inventário-canônico)), com a entrada em `multiFASTA` posicionada depois do problema biológico e da visão geral do SWeeP. As erratas reais do PDF são corrigidas no texto principal e documentadas em notas recolhíveis (`<details data-details-kind="errata">`). Nivelamentos matemáticos (`#niv-*`) e aprofundamentos (`#aprf-*`) surgem recolhíveis no ponto exato de uso, governados por **um único controle segmentado sem estado persistente** (**Modo Iniciante** / **Modo Leitura Direta**) em `<aside class="book-sidebar">`. Todos os ativos interativos da v2 (`#lab-jl`, `#sim-sweep`, `#ext-mascara`, `#ext-mr-epsilon`, SVGs e alternadores) permanecem, reposicionados após o Método. Motores (`js/sweep-engine.js`, `js/jl-lab-engine.js`), testes unitários, mutação, paridade Python e provas Lean 4 ficam intactos.

--------------------------------------------------------------------------------

## The Problem

Embora a v2 já reúna Eq. 1–9, KaTeX offline, paridade Python e verificação em Lean 4, cinco problemas de leitura impedem que o HTML atual funcione como artigo-livro contínuo e autossuficiente:

1.  **Inversão causal na abertura:** o livro abre em `#d01` (`"O que é um arquivo multiFASTA?"`), tratando cabeçalhos `>`, barreiras e descarte de resíduos não-canônicos antes de apresentar o problema biológico, o conceito de proteoma, a virada *alignment-free* e o propósito do SWeeP.
2.  **Voz de glossário FAQ e duplicação:** títulos em forma de pergunta, selos `Conceito #01..#13` e numeração descontínua no sumário (`1, 2, 4, 6`). Há repetição entre as paredes prévias de nivelamento, a tabela estática das 5 máscaras em `#guia-mascara` (duplicando `#ext-mascara`), os Alertas, `#diagnostico-falhas` e a `Nota Matemática` da seção Python.
3.  **Quebras de pré-requisitos no meio das equações:**
    *   *Eq. 1–5:* faltam primitivas de conjuntos/sequências/$\sum$/$\prod$ antes da Eq. 1, base vigesimal antes da Eq. 3 e distinção inline entre $r$ e $\alpha, \beta, \gamma, k$ entre Eq. 2 e Eq. 5. A matriz 2D $(X,Y)$ deve ficar isolada da linearização coluna-primeiro (`order='F'`), que só entra depois da Eq. 8.
    *   *Eq. 6–8 ($M_r$, $M_b$):* falta explicar o passo inverso ($G^{\lambda/\varepsilon_{\text{primo}}}$) que recupera o produto de primos a partir da média geométrica fracionária, e antecipar que o padrão prático do artigo é $\varepsilon_{\text{primo}} = 0$ ($M_b$). A linearização de $M$ em $W$ (prosa que segue a Eq. 8) precisa do nivelamento *column-major* imediatamente antes.
    *   *Eq. 9 e Projeção (Cap. 2.4):* faltam vetores em $\mathbb{R}^D$, norma, distância euclidiana, produto escalar, transposta, identidade, ortonormalidade, soma de linhas ativas sobre o suporte $S$ e $\mathcal{N}(0,1)$ **antes** da concentração angular $\approx 90^\circ$ (vetores aleatórios independentes em dimensão alta tendem a ficar quase ortogonais), da SVD sobre $B_{u \times v}$ e do Lema JL; falta dizer que SVD sobre $B$ não é PCA dos proteomas.
    *   *Transição Lab JL → Simulador:* falta dizer com honestidade o papel de `v_sim = 8`: é escolha **didática** (as coordenadas de cada projeção cabem na tela), não uma garantia do Lema JL (que com `v = 8` não oferece garantia útil); o artigo usa `v = 600`, escolhido após validação manual da configuração (*Definition of parameters*), e afirma que a projeção conserva a comparabilidade com $s$ suficientemente grande. Contrato e critério verificável na [ponte `v_sim`](#contrato-da-ponte-v_sim-cap-31).
4.  **Colisão semântica de "Resultados":** no artigo, *Results* mistura a derivação (Eq. 1–9) com os dois estudos de caso (8.426 mitocôndrias e 10.324 bactérias). Chamar a parte final apenas de "Resultados" confundiria saídas didáticas do simulador, benchmarks publicados do artigo e guias operacionais em Python do laboratório.
5.  **Conformidade CC BY 4.0 e proveniência:** a licença (*Scientific Reports* 10:91, p. 10) exige crédito aos autores, referência à licença e **indicação de alterações**. Erratas só em `<details>` fechados, sem quadro visível nem selos de origem por trecho, impediriam distinguir declarações publicadas de acréscimos didáticos.

Os riscos técnicos de implementação (acoplamentos de `<details>`, `scrollspy`, `visual-check`, sidebar estreita) estão em [Risks & Mitigations](#risks--mitigations).

--------------------------------------------------------------------------------

## Goals

*   **G1 — Prosa contínua fiel ao artigo (CC BY 4.0):** reescrever o conteúdo conceitual, metodológico (Eq. 1–9) e de resultados/discussão gerais em voz editorial única em PT-BR, com ordem causal sem inversões e atribuição visível. Fidelidade verificável pela [Matriz de Rastreabilidade](#tp-6-matriz-de-rastreabilidade-artigo--livro) e pela tabela de [números citados](#tp-7-números-citados-do-artigo).
*   **G2 — Camadas com controle único:** separar a explicação essencial (sempre visível) de nivelamentos e aprofundamentos recolhíveis no ponto de uso, controlados por um seletor único sem persistência, cujo estado é derivado do DOM, em `<aside class="book-sidebar">`; erratas independentes e recolhidas por padrão, resumidas em Cap. 4.5. Contagens no [Inventário canônico](#tp-2-inventário-canônico).
*   **G3 — Preservar todos os ativos visuais e simuladores:** reposicionar SVGs, alternadores, `#lab-jl`, `#sim-sweep` e as abas `#ext-mascara`/`#ext-mr-epsilon` conforme o [Mapa v2 → v3](#tp-5-mapa-v2--v3-dos-ativos), com UPGMA (Cap. 2.5) e a escala `v_sim = 8` vs. `v = 600` (Cap. 3.1) explicadas antes do uso.
*   **G4 — Fechamento técnico sem redundância:** síntese dos benchmarks publicados, discussão/limites com tabela SWeeP vs. pLMs/LLMs, guia prático e diagnóstico enxutos, blocos Python verificáveis e quadro de atribuição/licença.
*   **G5 — Integridade de engenharia:** zero regressão nos motores JS, testes unitários, mutação (`>= 85%`), Lean 4, paridade Python e inspeção visual headless adaptada aos estados de leitura (viewports do [Inventário canônico](#tp-2-inventário-canônico)).

### Requisitos de origem

Pedidos do solicitante (pedido do autor de 2026-11-30), mantidos como requisitos legítimos dos Goals. As [Alternativas](#alternatives-considered) são rejeitadas apenas por trade-offs técnicos e de escopo, referenciando G1–G5.

| # | Requisito de origem | Efeito neste design |
| :-: | :--- | :--- |
| 1 | Prosa unificada em PT-BR, fiel ao artigo | G1, Alternativa B |
| 2 | Nivelamentos recolhíveis no ponto de uso | G2, camadas `<details>` |
| 3 | Controle único Iniciante / Leitura Direta | G2, §TP-10, Alternativas C1, D, E, H |
| 4 | Simuladores (Lab JL → Simulador) como demonstração prática logo após o Método (pedido do autor de 2026-11-30, item 2, citado abaixo) | G3, Parte III |
| 5 | Resultados por último, depois de Método e Simuladores; Python e demais depois dos resultados (citação literal abaixo) | G4, Parte IV, Cap. 4.1 |
| 6 | Erratas corrigidas no texto, com notas recolhíveis | G2, §TP-8 |
| 7 | Manter todos os artefatos existentes | G3, Alternativa C2 |
| 8 | Manter testes e rigor (unitários, mutação, paridade, Lean) | G5 |
| 9 | Questionário de avaliação adiado | Non-Goals, Future Improvements |

**Citação literal do autor (pedido de 2026-11-30, item 2):** "colocar Simuladores (Lab JL → Simulador SWeeP) como demonstração prática logo após o Método e fechar com Discussão, Limites e Comparação com LLMs (ou Uso Prático e Python ao final)".

**Citação literal do autor (pedido de 2026-11-30, trecho sobre a ordem dos capítulos):** "Resultados deve vir obrigatoriamente por último. Os simuladores devem vir depois que o conceito do sweep (método) já foi devidamente introduzido e explicado. Imagino que o JL venha antes e depois o Sweep porque o JL é pré-requisito do sweep. Depois pode vir implementação em Python e os demais."

**Interpretação adotada:** a Parte IV (resultados) vem depois de Método (Parte II) e Simuladores (Parte III); dentro dela, os resultados do artigo (4.1) precedem discussão, guia, Python e licença. O JL (Cap. 2.4) precede o SWeeP-simulador porque é pré-requisito dele. As duas citações do pedido do autor são consistentes com a ordem dos capítulos da Parte IV: Resultados (4.1), Discussão (4.2), Guia (4.3), Python (4.4), Licença (4.5).

--------------------------------------------------------------------------------

## Non-Goals

*   Reprodução interativa dos datasets completos dos Estudos 1 e 2 (De Pierri et al., 2020). **Omitem-se** as árvores, as análises taxonômicas e as análises por grupo (famílias, ordens, gêneros). **Permanecem** em Cap. 4.1 (requisito de origem 5, "resultados por último") os resultados quantitativos de manchete (tempos, Tabela 1, SVM, memória) e as afirmações metodológicas (Performance test, qual método de agrupamento cada estudo usou, heatmap de $M$, critérios de comparação, limite do Clustal Omega); NJ, UPGMA e Ward são **apresentados como métodos** em Cap. 2.5, e Cap. 4.1 apenas cita qual deles cada estudo usou. **Exceções declaradas (afirmações dos autores, sem reproduzir figuras):** `cmp-arvores-melhores` (árvores SWeeP "melhor organizadas"; Artiodactyla citado apenas como o exemplo dado pelos autores, em uma frase, sem árvore nem taxonomia) e `estudo2-pca-generos` (a PCA separa os três gêneros modelo do Estudo 2 — *Corynebacterium*, *Klebsiella* e *Escherichia* — sem reproduzir a Fig. 5 nem árvores/análises por grupo). Ver a [Matriz de Rastreabilidade](#tp-6-matriz-de-rastreabilidade-artigo--livro).
*   Compatibilidade retroativa com títulos em forma de pergunta, selos `Conceito #01..#13`, IDs legados `#d01..#d13`, `#nivelamento-*`, `#guia-mascara`, `#guia-v`, `#guia-npy`, `#guia-consumidores` e `#diagnostico-falhas` (preservando `#guia-pratico` como ID do Cap. 4.3); o mapa v2 → v3 registra o destino de cada um.
*   Persistência de preferências (`localStorage`, `sessionStorage`, *cookies*), telemetria, rede externa, `<canvas>`, Pyodide/WASM, *bundlers*, frameworks JS e edição de provas Lean 4 (`formal/`).
*   Remover artefatos interativos existentes ou construir agora o questionário empírico de avaliação com novos alunos (adiado pelo autor).
*   Polimentos fora do necessário para a v3 (ver [Future Improvements](#future-improvements) e o backlog do `README.md`).

--------------------------------------------------------------------------------

## Open Questions

Nenhuma questão arquitetural permanece em aberto. As decisões do autor (2026-11-30) estão registradas em [Requisitos de origem](#requisitos-de-origem), na seção Goals; não é necessário consultar nenhum material externo para a leitura.

Termos de processo (Goldfish, Ondas TDD, subonda, `tdd-refactor-critic`) estão no [Apêndice B](#apêndice-b--processo).

--------------------------------------------------------------------------------

## Critical User Journeys (CUJs)

### CUJ 1: Leitura Progressiva em Modo Iniciante vs. Modo Leitura Direta (`file://` e GitHub Pages)

*   **Given:** O leitor abre `index.html` via `file://` (sem *flags* permissivas) ou GitHub Pages em viewport desktop (`1024×768`–`1920×1080`) ou estreito (`390×844`, `768×1024`). Na carga inicial, **Modo Iniciante** está ativo (`aria-pressed="true"`, recalculado na inicialização), todos os `[data-details-kind="nivelamento"]` e `[data-details-kind="aprofundamento"]` estão abertos e os `[data-details-kind="errata"]` recolhidos com `<summary>` descritivo.
*   **When:** O leitor rola pelas Partes, aciona **Modo Leitura Direta**, retorna a **Modo Iniciante** ou abre/fecha manualmente qualquer `<details>` (clique, âncora ou Ctrl+F).
*   **Then:** KaTeX carrega offline sem erro de fontes. Em Leitura Direta todos os `nivelamento`/`aprofundamento` fecham e o marco visível se desloca no máximo 2 px quando `scrollY > 0` (rolagem `behavior: 'instant'`); em `scrollY = 0` não há salto. O estado do modo é **derivado do DOM** (§TP-10): após qualquer `toggle` ou ação em lote, todos os `nivelamento`/`aprofundamento` abertos → Iniciante `aria-pressed="true"`; todos fechados → Leitura Direta `aria-pressed="true"`; misto (abertura manual, âncora, Ctrl+F) → ambos `false`, sem texto novo e sem anúncio (o `textContent` da região `.reading-mode-status[aria-live="polite"]` não muda). A região começa vazia e só recebe texto em ação em lote que alterou algo (*"Modo Iniciante ativado: nivelamentos abertos"* / *"Modo Leitura Direta ativado: nivelamentos recolhidos"*); na barra compacta ela é visualmente oculta (`.sr-only`), mas presente. Erratas nunca entram no cálculo. Em `390×844`, após rolar até `#sec-projecao-jl`, os dois botões continuam dentro do viewport e clicáveis (barra compacta fixa). Zero `<svg>` colapsado e zero overflow horizontal em `390×844` em qualquer modo.

### CUJ 2: Aprendizado Causal do Método SWeeP (Parte I → Parte II)

*   **Given:** Um aluno sem base matemática prévia inicia em `#parte-1`.
*   **When:** Lê Cap. 1.1 (proteína, proteoma, custo do alinhamento), Cap. 1.2 (baixa identidade, matrizes de substituição, *alignment-free*, sintenia) e Cap. 1.3 (visão panorâmica do SWeeP e convenção `bit 1`/`bit 0`, antes de `multiFASTA`); em seguida Cap. 2.1 a 2.5, consultando os `#niv-*` abertos antes de cada equação e, se quiser, as erratas.
*   **Then:** Cada pré-requisito precede o passo que o consome, e a ordem é testada por `compareDocumentPosition` (§TP-11): `#niv-conjuntos` antes de `#eq-1`; `#niv-base20` antes de `#eq-3`; `#niv-primos-float64` antes de `#eq-6`; `#eq-8` antes de `#niv-column-major` e este antes do primeiro `[data-def="W"]` (definição de $W$ por linearização coluna-primeiro); `#niv-vetores-rd` antes de `#eq-9`; `#sec-upgma` antes de `#lab-jl`; `#sec-visao-sweep` antes de `#sec-entrada-multifasta`; `#sec-resultados-artigo` depois de `#sim-sweep` e antes de `#sec-python`. **Sem vazamento** (sondas dentro de `main`, excluindo `.chapter-card > h3` e descendentes de `[data-preview]`, inspecionando `textContent`, `data-tex`/`data-tex-block` e formas `<sub>` no `innerHTML` em Modo Iniciante): `order='F'`/`order="F"` não aparecem antes de `#eq-8`; `idx(X,Y)`, `\mathrm{idx}`, `W_r` e `W[` não aparecem antes de `<dfn data-def="W">` (em `#sec-matrizes-mr-mb`; sem bloquear `W` isolado em `data-tex`, pois Triptofano `W` ocorre legitimamente em `#eq-1`); `R_s` não aparece antes de `<dfn data-def="Rs">` (em `#sec-projecao-jl`); e `M_b`, `M_r`, `ε_primo` não aparecem antes do `<dfn data-def>` do próprio símbolo (em `#sec-matrizes-mr-mb`); agulhas exatas em §TP-11.

### CUJ 3: Experimentação nos Simuladores e Extensões (Parte III)

*   **Given:** Concluída a teoria até Eq. 9 e UPGMA, o leitor entra em `#parte-3`.
*   **When:** Explora `#lab-jl` (base ortonormal `Q`, parâmetros $u, v, N, \varepsilon_{\text{JL}}$, cenários `200,4`/`500,48`, ponte `v_sim = 8` vs. `v = 600`), percorre `#sim-sweep` (`SeqA..SeqD`, passos `0..12` da UI agrupados em blocos de narração (Inventário), saltos `[data-sweep-jump]` `0, 6, 7, 8, 9, 10`, decodificação $f^{-1}$ em $M_b$) e alterna as abas `[data-toggle-group="stage4-ext"]` (`#ext-mascara`, `#ext-mr-epsilon`).
*   **Then:** o clamp síncrono $v < u$ no Lab JL, a interrupção de `Reproduzir` nos saltos, a calculadora $O(1)$ de saturação $1 - e^{-n/u}$ e o experimento de quebra de sintenia com $\varepsilon_{\text{primo}} > 0$ (sem mutar o dendrograma principal) operam como na v2. Para a semente 42 e os 4 casos, a ordem de fusões UPGMA sobre $W_s$ coincide com a calculada sobre $W$ (verificado no `visual-check`).

### CUJ 4: Consolidação, Uso Prático, Python e CC BY 4.0 (Parte IV)

*   **Given:** Após os simuladores, o leitor chega a `#parte-4`.
*   **When:** Examina `#sec-resultados-artigo`, lê `#quadro-llm`, segue links internos de `#guia-pratico` (ex.: `#ext-mascara`, `#errata-eq3`, `#niv-column-major`), copia código de `#sec-python` em `file://` e rola até `#sec-licenca-ccby`.
*   **Then:** links internos abrem os contêineres necessários (`<details>` ou aba oculta) antes de rolar (contrato `openTargetContainers`); a cópia síncrona funciona offline; `#sec-licenca-ccby` exibe permanentemente crédito completo, URL da licença e sumário de modificações; o `scrollspy` destaca `#sec-licenca-ccby` ao fim da página.

### CUJ 5: Validação Contínua Multicamadas

*   **Given:** O mantenedor concluiu as subondas `Red`/`Green` (`2a–2e`) e a onda final `Critic`/`Audit` ([Apêndice B](#apêndice-b--processo)) de implementação.
*   **When:** Executa `npm run test:formal`, `npm test`, `uv run --with numpy --with scipy python3 verify_parity.py`, `npm run test:mutation` e `npm run test:visual`.
*   **Then:** os enunciados `*_stmt` e os testes unitários do [Inventário canônico](#tp-2-inventário-canônico) passam intactos; a paridade Python–JS (`<= 1e-6`) passa; a mutação mantém escore `>= 85%`; e `tests/visual-check.mjs` valida os estados de leitura, a hierarquia `h1..h5`, a cobertura do artigo, zero `<canvas>`/requisições externas e zero overflow em `390×844`–`1920×1080`.

--------------------------------------------------------------------------------

## Technical Plan (Architecture)

### §TP-0. Glossário

Os selos de origem são `[Artigo · CC BY 4.0]`, `[Artigo, corrigido]` e `[Guia UFPR]` (§TP-4).

| Termo | Definição (origem) |
| :--- | :--- |
| SRB | *SWeeP Random Base*: a base aleatória $R_s$ (o artigo a chama "quase-ortonormal"; ver a nota abaixo), que deve ser guardada para incluir novas sequências `[Artigo · CC BY 4.0]` |
| HDV | *High-Dimensional Vector*: o vetor de alta dimensão $W$, obtido por linearização de $M$ `[Artigo · CC BY 4.0]` |
| JL | lema de Johnson–Lindenstrauss (o artigo grafa "Lindestrauss"); garante, para $v$ suficientemente grande, projeções que quase preservam distâncias `[Artigo · CC BY 4.0]` |
| SVD / PCA | decomposição em valores singulares (o artigo grafa "Single"; ver `#errata-svd`) / análise de componentes principais; a SVD sobre $B_{u \times v}$ **não** é PCA dos proteomas `[Guia UFPR]` |
| SVM | *support vector machine*, classificador usado no Estudo 2 `[Artigo · CC BY 4.0]` |
| NJ / UPGMA / Ward | métodos de agrupamento hierárquico: *neighbor joining*, média de grupos não ponderada e variância mínima de Ward; apresentados em Cap. 2.5 `[Artigo · CC BY 4.0]` |
| pLM / ESM-2 | pLM = modelo de linguagem de proteínas; ESM-2 = exemplo de pLM usado na comparação de Cap. 4.2 `[Guia UFPR]` |
| Lab JL | widget interativo `#lab-jl` (Cap. 3.1) que mostra como a distorção das distâncias cai com $v$ `[Guia UFPR]` |
| $V$ | tabela que mapeia cada aminoácido a um inteiro de $1$ a $20$ (Eq. 3) `[Artigo · CC BY 4.0]` |
| $f$, $f^{-1}$ | codificação vigesimal reversível de uma subsequência em inteiro (Eq. 3) e sua inversa (Eq. 4) `[Artigo · CC BY 4.0]` |
| $S_q$, $r$ | $S_q$: $q$-ésimo aminoácido de uma subsequência contígua $S_k$ de comprimento $k$ (antes do espaçamento) na Eq. 3 do PDF; na `.math-card` de `#eq-3` do livro (`index.html`), usa-se $c_j$ ($j = 1 \dots r$, comprimento $r$) justamente para evitar colisão com $q$ (intervalo) e $k = \alpha + \beta + \gamma$ da Eq. 5; $r$: comprimento da subsequência contígua reconstruída por $f^{-1}(N, r)$ na Eq. 4 (igual ao comprimento usado na Eq. 3, ou a $\alpha$/$\beta$ ao decodificar $s_p$ e $s_q$ na Eq. 5) `[Artigo · CC BY 4.0]` |
| $S$, $S_i$ | em sequências (Eq. 1, 5, 7, 8): $S_i$ é a $i$-ésima sequência ou proteína concatenada; em vetores binários (Cap. 2.4–2.5 e A.4): $S$ (ou $S_i, S_j$) é o conjunto suporte dos índices ativos (`fortranIndex`) onde $W = 1$ (§TP-9) `[Artigo · CC BY 4.0]` / `[Guia UFPR]` |
| $N$ (sobrecarga) | inteiro codificado passado a $f^{-1}(N, r)$ na Eq. 4 `[Artigo · CC BY 4.0]`; também usado no Lab JL para a quantidade de vetores amostrados ($6 \le N \le 30$; presets `200,4` com $u=200, v=4$ e `500,48` com $u=500, v=48$) e em $O(N^2 L^2)$ para o total de sequências (§TP-9) `[Guia UFPR]` |
| $L$, $\bar{L}$, $n_{\text{seq}}$ | $L$: comprimento típico de cada sequência na glosa de complexidade $O(N^2 L^2)$; $\bar{L}$: comprimento médio das sequências e $n_{\text{seq}}$: quantidade de sequências na fórmula de saturação de `#ext-mascara` (equivalente a $N$ de sequências) `[Guia UFPR]` |
| $p$, $q$, $g$ e $s_p, s_q$ | $p, q, g$: intervalos da janela espaçada ($p$ e $q$ são os trechos lidos e $g$ a região entre eles na Eq. 5; a letra $q$ também é reutilizada como índice na Eq. 3, §TP-9); $s_p, s_q$: as duas subsequências contíguas extraídas pelos intervalos $p$ e $q$ em $S_i$, codificadas por $X = f(s_p)$ e $Y = f(s_q)$ na Eq. 5 `[Artigo · CC BY 4.0]` |
| $\alpha, \beta, \gamma$, $k$ | comprimentos de $p$, $q$ e $g$, e $k = \alpha + \beta + \gamma$ o comprimento da janela (ex.: `111000011`: $\alpha = 3$, $\beta = 2$, $\gamma = 4$, $k = 9$) `[Artigo · CC BY 4.0]` |
| $Z_i$ / $Z_J$ / $Z_j$ | no PDF: $Z_i$ é o conjunto de pares $(X,Y)$ de $S_i$ (Eq. 5 e 8), $Z_J$ o conjunto equivalente na Eq. 7 e $Z_j = (X', Y')$ um par específico na Eq. 6; o livro unifica em $Z_i$ para o conjunto e $(X,Y)$ para o par (`#errata-epsilon`) `[Artigo, corrigido]` |
| $G$, $\lambda$, $J(X,Y)$ | $G(X',Y') = \prod_{j \in J} P_j^{\varepsilon/\lambda}$ na Eq. 6 do PDF (no livro, $G(X,Y) = \prod_{m \in J(X,Y)} P_m^{\varepsilon_{\text{primo}}/\lambda}$): média geométrica dos primos $P_m$ associados ao conjunto $J(X,Y)$ das posições $m$ em que $(X,Y)$ ocorre, elevada a $\varepsilon$; $\lambda = \lvert J \rvert$ `[Artigo · CC BY 4.0]` |
| $\varepsilon$ | o $\varepsilon$ do artigo (expoente da Eq. 6) é o $\varepsilon_{\text{primo}}$ do livro, distinto de $\varepsilon_{\text{JL}}$ (tolerância do Lema JL) `[Artigo · CC BY 4.0]` |
| primorial | produto dos $n$ primeiros números primos (ver `#niv-primos-float64`) `[Guia UFPR]` |
| $M_r$, $M_b$ | matriz $400 \times 400$ (para `11011`; §TP-3, Cap. 2.2) reversível (produto de primos, Eq. 6–7) e matriz binária ($\varepsilon = 0$, Eq. 8) `[Artigo · CC BY 4.0]` |
| $W$, $W_r$ | vetor de $160.000$ coordenadas (para `11011`), linearização coluna-primeiro de $M$ (`order='F'`); $W_r$ designa especificamente a linearização coluna-primeiro de $M_r$ (`W_r[idx(X,Y)] = M_r(X,Y)`) `[Artigo · CC BY 4.0]` |
| $R_s$ | SRB: matriz $u \times v$ com colunas ortonormais, de modo que $W_s = W R_s$ (Eq. 9) `[Artigo, corrigido]` |
| $B_{u \times v}$ | matriz aleatória $\mathcal{N}(0,1)$ cuja SVD econômica gera $R_s$ `[Artigo, corrigido]` |
| $Q$ | base ortonormal do Lab JL, análoga a $R_s$ `[Guia UFPR]` |
| *replacement arrays* | termo do artigo (Introdução ¶3) para tabelas/vetores numéricos de substituição de aminoácidos (análogos às matrizes de substituição como BLOSUM/PAM), cujos vieses o SWeeP busca reduzir `[Artigo · CC BY 4.0]` |
| *Definition of parameters* | subseção final de *Implementation* no PDF (p. 9; seção iniciada na p. 8) onde o artigo justifica $\varepsilon$, `11011`, distância euclidiana e $v = 600$ `[Artigo · CC BY 4.0]` |
| clamp $v < u$ | limite síncrono do Lab JL: ao mudar $u$, o máximo de $v$ passa a `min(vMax, u - 1)` `[Guia UFPR]` |
| `SeqA..SeqD` | quatro proteomas curados do `#sim-sweep` (dois peptídeos cada): `SeqA` (referência, `MLAKVGR`/`FPTWYCD`), `SeqB` (`MLEKVGR`/`FPTWYCD`: mutação pontual `A→E` que cai no `bit 0` ignorado da primeira janela `MLAKV`/`MLEKV`, mas atinge posições `bit 1` das janelas deslizantes seguintes, gerando $\lvert S_A \triangle S_B \rvert = 4$ e $d_W = 2$), `SeqC` (sintenia invertida) e `SeqD` (*outgroup*) `[Guia UFPR]` |
| `#py-usage` e `[data-copy-target]` | `#py-usage` é o sexto card de código em Cap. 4.4 com exemplo de execução completa (`v = 600` e `v_sim = 8`), fora da extração de `verify_parity.py`; `[data-copy-target]` é o atributo do botão de cópia de cada card Python (`#py-block-1..5` e `#py-usage`), resolvendo o `<pre>` alvo via `execCommand('copy')` `[Guia UFPR]` |
| calculadora de saturação | `#ext-mascara`: calculadora $O(1)$ de $1 - e^{-n/u}$ (fração de coordenadas ocupadas) para as 5 máscaras, onde $n = n_{\text{janelas}} \approx n_{\text{seq}} \cdot \max(0, \bar{L} - k + 1)$ `[Guia UFPR]` |
| experimento de quebra de sintenia | `#ext-mr-epsilon`: com $\varepsilon_{\text{primo}} > 0$, $M_r$ passa a depender da ordem das proteínas `[Guia UFPR]` |
| saturação de $M_b$ em 4 símbolos | em DNA/RNA (alfabeto de 4 símbolos) a grade se aproxima da saturação (limite de Cap. 4.2) `[Guia UFPR]` |
| scrollspy | destaque do capítulo atual no `.chapter-nav` conforme a rolagem `[Guia UFPR]` |
| alternador | componente `[data-toggle-group]` com abas/botões `[data-state]` e painéis `[data-panel]` mutuamente exclusivos `[Guia UFPR]` |
| `visual-check` e sondas | `tests/visual-check.mjs`: teste headless CDP usando `coldLoad()` (abertura limpa do `index.html`), `svgContainmentProbe` (zero `<svg>` colapsado `0×0`), `fontAuditProbe` (`KaTeX_Main`/`KaTeX_Math`), `texCount` (contagem de `[data-tex], [data-tex-block]` igualada a `katexCount`), estados de leitura e orçamento `[Guia UFPR]` |
| `SWeePEngine` | API pura em `js/sweep-engine.js` (`CASES`, `extractSpacedCoords`, `activeCoords[].fortranIndex`, `getStepState(id, step).ws`, `computeDistanceMatrix`, `computeUpgma`, com `clusterId` interno por fusão) `[Guia UFPR]` |
| `paridade Python` | `verify_parity.py`: valida blocos `#py-block-1..5` contra `SWeePEngine`, incluindo `rejeição simétrica de f_inverse` (entrada inválida lança exceção em Python e JS) `[Guia UFPR]` |
| `harness formal` | `formal/`: provas em Lean 4 puro verificadas por `formal/scripts/audit-proof.sh`, envolvendo `Spec.lean` (enunciados formais), `Witnesses.lean` (testemunhas computacionais finitas), `Proofs.lean` e `Mutations.lean`, com exigência de `zero tokens proibidos` (ausência de `sorry` ou `axiom` extra fora do kernel) `[Guia UFPR]` |
| `openTargetContainers` | contrato que abre `<details>`/abas ocultas antes de rolar a uma âncora (10.4) `[Guia UFPR]` |
| `execCommand('copy')` | API legada de cópia, caminho primário sob `file://` (risco (g)) `[Guia UFPR]` |
| `V_MAP` | mapeia cada aminoácido da string `'ARNDCQEGHILKMFPSTWYV'` à sua posição 1-based (`1..20`); a tabela $V$ vem de `[Artigo · CC BY 4.0]`, enquanto o identificador `V_MAP` e a advertência didática de que a ordem é arbitrária (não A–Z) são `[Guia UFPR]` |
| $u$, $v$, $s$ | $u$: dimensão original ($160.000$); $v$: dimensão projetada ($600$ no artigo; `v_sim = 8` no simulador); $s$: notação do artigo na Eq. 9 para o mesmo parâmetro de projeção ($s = v$, mantido nos subscritos $R_s, W_s$; §TP-9) `[Artigo · CC BY 4.0]` |
| `bit 1` / `bit 0` | posição lida / ignorada da máscara `[Guia UFPR]` |
| Vocabulário v2 | termos legados removidos na v3: **Alerta #N** (aviso numerado dos cartões v2), **callout** (caixa de destaque v2), **"Ponte para o Estágio N"** (caixa de transição v2), **"Nota Matemática"** (caixa da seção Python v2) e **`#guia-mascara`** (tabela estática v2 de máscaras) `[Guia UFPR]` |

**Nota de notação (`[Guia UFPR]`; posição em §TP-9):** o artigo diz "quasi-orthonormal", mas $R_s$ obtida por SVD econômica tem colunas exatamente ortonormais (a menos de arredondamento); o livro usa "ortonormal" e explica a origem do termo (a condição "produto interno suficientemente pequeno, não necessariamente zero" do artigo).

---

### §TP-1. Topologia de Três Zonas e Isolamento de Domínios

O repositório mantém três zonas independentes, preservando intactos motores, suíte unitária, mutação e kernel Lean 4:

```text
Zona 1 — Runtime Estático do Navegador (file:// sem flags + GitHub Pages)
  ├── .nojekyll
  ├── index.html                  (prosa contínua; Eq. 1–9; nivelamentos, aprofundamentos, erratas; blocos Python)
  ├── css/styles.css              (.book-sidebar, banners de Parte, 72ch seletivo, <details>, .provenance-pill)
  ├── vendor/katex/               (JS + CSS locais, fontes .woff2 inline em Base64)
  └── js/
      ├── sweep-engine.js         [INTACTO]
      ├── jl-lab-engine.js        [INTACTO]
      └── book-ui.js              (renderMath, modo de leitura, openTargetContainers, scrollspy, labs)

Zona 2 — Harness Formal em Lean 4 Puro [INTACTO em código e provas]
  └── formal/                     (Spec.sha256, formal/scripts/audit-proof.sh, formal/SWeePFormal/{Spec,Witnesses,Proofs,Mutations}.lean)

Zona 3 — Qualidade, Paridade, Mutação e Documentação
  ├── verify_parity.py            [INTACTO]
  ├── tests/engines.test.js       [INTACTO]
  ├── stryker.config.json         [INTACTO]
  ├── tests/visual-check.mjs      (adaptado: constantes CANON, ARTICLE_COVERAGE, ARTICLE_OMITTED, NUMS; estados de leitura)
  └── README.md & docs/designs/sweep-interactive-book.md
```

```mermaid
flowchart TD
    ART["Artigo Original<br/>(De Pierri et al., 2020<br/>· CC BY 4.0)"] -->|"Prosa PT-BR + Eq. 1-9<br/>sem árvores dos Estudos 1-2"| HTML["index.html<br/>(Partes e Capítulos)"]
    HTML -->|"aside.book-sidebar"| CTRL["Modo Iniciante /<br/>Leitura Direta + Scrollspy<br/>(book-ui.js)"]
    HTML -->|"blocos pre com<br/>data-python-module sweep-ref"| PY["verify_parity.py"]
    ENG["sweep-engine.js<br/>+ jl-lab-engine.js<br/>(Intactos)"] --> PY
    ENG --> UT["tests/engines.test.js<br/>(Intactos)"] --> ST["StrykerJS >= 85%"]
    HTML -->|"file:// sem flags"| CDP["tests/visual-check.mjs<br/>(estados de leitura)"]
    L4["formal/<br/>(Lean 4 puro · Intacto)"] --> SH["npm run test:formal"]
```

---

### §TP-2. Inventário canônico

**Referência normativa congelada** das contagens da v3; **§TP-2 é a fonte normativa das contagens**; outras seções podem citá-las, sempre com remissão a §TP-2. A fonte única **executável** são as constantes `CANON` em `tests/visual-check.mjs`, validadas contra o DOM (inclusive paridade nav ↔ `.chapter-card` 1-para-1 **por id**); o README apenas aponta para o teste, sem repetir números. Qualquer divergência entre esta tabela e `CANON` é defeito do design. **Precedência (única exceção ao congelamento do design):** se `CANON` revelar erro de contagem durante a implementação, corrige-se `CANON` e registra-se uma "Errata do design" no PR; o design é atualizado após o merge.

| Item | Contagem | Seletor / observação |
| :--- | :-: | :--- |
| Partes | 4 | `section.stage-section#parte-1..4` |
| Capítulos | 15 | `section.chapter-card` (3 + 5 + 2 + 5), 1-para-1 com `.chapter-nav a` |
| Nivelamentos | 6 | `details[data-details-kind="nivelamento"]`, ids `#niv-*` |
| Aprofundamentos | 2 | `details[data-details-kind="aprofundamento"]`, ids `#aprf-*` |
| Erratas | 3 contêineres / 7 itens | `details[data-details-kind="errata"]`, ids `#errata-*` (itens na tabela §TP-8) |
| Blocos Python verificáveis | 5 | `#py-block-1..5` (+ `#py-usage` fora da extração) |
| Grupos de alternância | 4 | 3 da prosa (`multifasta-parse`, `mr-vs-mb`, `svd-passos`) + `stage4-ext` na Parte III |
| `<details>` aninhados | 0 | regra estrutural, com *assert* |
| Viewports | 6 | `390×844`, `768×1024`, `1024×768`, `1280×720`, `1440×900`, `1920×1080` (constante `VIEWPORTS`) |
| Simulador | 13 passos / 6 blocos de narração | passos `0..12` da UI agrupados em 6 blocos (10.6; tabela em A.4) |
| Testes unitários | 21 | `tests/engines.test.js`: 16 chamadas `test(` + 5 configurações de um laço = saída `ℹ tests 21` de `npm test` |
| Enunciados formais | 11 | `*_stmt : Prop` em `formal/SWeePFormal/Spec.lean` (§TP-11) |

---

### §TP-3. Arquitetura Narrativa e Mapa do Livro

Banners de Parte (`<header class="stage-banner stage-N"><h2>`) **não carimbam a proveniência da Parte inteira**: a origem é marcada por trecho (§TP-9). Cada afirmação do artigo é marcada por `data-claim="<token>"` (§TP-6). Classe CSS `.stage-banner.stage-5` (morta com as novas Partes) é removida.

| Parte (`<h2>`) | Capítulo (`<h3>` / nav) | Conteúdo e origem | `<details>` no ponto de uso |
| :--- | :--- | :--- | :--- |
| **I · Introdução e Contexto Biológico** | **1.1** `#sec-problema-biologico` | *Abstract* e *Introduction* ¶1 (p. 1): proteína (20 aminoácidos), proteoma, custo do alinhamento, BLAST, dependência de matrizes de substituição. Acréscimos didáticos selados `[Guia UFPR]` (§TP-9). Integra SVG de custo quadrático e glossa de heurísticas. | — |
| | **1.2** `#sec-alignment-free` | *Introduction* ¶1–2 (p. 1): baixa identidade, abordagens *alignment-free* e k-mers, representação vetorial; **sintenia apenas como conceito em prosa**, sem $M_b$/$M_r$ (o aprofundamento fica em 2.3). Integra os SVGs de baixa identidade e *Alignment vs. Alignment-Free*. | — |
| | **1.3** `#sec-visao-sweep` | *Introduction* ¶3–4 e Fig. 1 (pp. 1–2): proposta do SWeeP, *spaced words*, HDV, JL, redução de vieses de *replacement arrays*; Fig. 1 redesenhada em PT-BR (modificação listada em Cap. 4.5) com etapas e ordem idênticas às do artigo e rótulos traduzidos: Início; **Passo 1** Carregar FASTA → Indexar/mapear palavras espaçadas; **Passo 2** Matriz reversível \| Matriz binária → Visualização; **Passo 3** Criar vetor de alta dimensão (HDV) ("Criate" no original) em conjunto com o ramo paralelo Criar base aleatória ortonormal → base R; **Passo 4** Projeção do HDV; Fim. Convenção `bit 1`/`bit 0` definida **uma vez**, como convenção UFPR. Sem `multiFASTA` nem Eq. 1–9; menções prévias a $R_s$, $M_b$, $M_r$ ou $\varepsilon_{\text{primo}}$ apenas neste panorama (`data-preview`). | — |
| **II · O Método Passo a Passo** | **2.1** `#sec-entrada-multifasta` | *Results → SWeeP* ¶1 (p. 2): `multiFASTA`, concatenação por delimitadores ignorados. Alternador `multifasta-parse` (2 painéis). | — |
| | **2.2** `#sec-palavras-espacadas` (`#eq-1`..`#eq-5`) | Eq. 1–5 e tabela $V$ (pp. 2–3): máscara `11011`, distinção entre $r$ (comprimento da subsequência contígua reconstruída em $f^{-1}(N, r)$ na Eq. 4, igual a $\alpha$ ou $\beta$ ao decodificar $s_p$ e $s_q$ na Eq. 5) e $\alpha,\beta,\gamma,k$ ($k = \alpha + \beta + \gamma$ na janela espaçada; com $g$ = região e $\gamma$ = comprimento), exemplo do artigo `111000011` ($\alpha = 3$, $\beta = 2$, $\gamma = 4$, $k = 9$) `[Artigo · CC BY 4.0]`, matriz 2D $(X,Y)$ `400 × 400` sem `order='F'`, exemplo `MLAKV -> (213, 392)`, tabela $V$ / `V_MAP` (convenção posicional); **a grade `400 × 400` ($20^2 \times 20^2$) e $u = 160.000$ valem para $\alpha = \beta = 2$ (máscara `11011`)**: em geral $X \in [1, 20^\alpha]$, $Y \in [1, 20^\beta]$ e $u = 20^{\alpha+\beta}$ (ex.: `111000011`, $\alpha = 3$, $\beta = 2$: grade $8.000 \times 400$, $u = 3.200.000$). | `#niv-conjuntos` (antes da Eq. 1), `#niv-base20` (antes da Eq. 3), `#errata-eq3` |
| | **2.3** `#sec-matrizes-mr-mb` (`#eq-6`..`#eq-8`) | Prosa sempre visível com fatoração única em primos, conjunto ordenado $P$ e bijeção $m$-ésima posição ↔ $m$-ésimo primo (`eq-6-fatoracao-unica`, `[Artigo · CC BY 4.0]`), seguida pelas Eq. 6–8 e prosa seguinte (pp. 2–3): $M_r$ vs. $M_b$ (padrão prático $\varepsilon = 0$; quando $\varepsilon \to 0$, $M_r = M_b$; "quanto maior $\varepsilon$, maior o impacto das posições relativas"), alternador `mr-vs-mb` (inicia em `mr`; posicionado **após** `<dfn data-def="eps-primo">`, `<dfn data-def="Mr">`, `<dfn data-def="Mb">` e `#eq-6`–`#eq-8`, e com painel `mb` sem antecipar $W \cdot R_s$), estabilidade logarítmica de $M_r$ e limite de 53 bits (**seção dona**), quebra de sintenia por $\varepsilon_{\text{primo}} > 0$; `#eq-8` contém **somente** $M_b(X,Y) \in \{0,1\}$ (conforme o PDF), ficando o bloco de linearização coluna-primeiro (`idx(X,Y)` e `<dfn data-def="W">` + $W[\mathrm{idx}(X,Y)]$) **após** `#niv-column-major`. | `#niv-primos-float64` (abertura, antes de `eq-6-fatoracao-unica`), `#errata-epsilon`, `#aprf-sintenia` (depois de $M_b$/$M_r$, antes do contraponto de $\varepsilon_{\text{primo}} > 0$), `#niv-column-major` (depois da Eq. 8, antes da definição de $W$) |
| | **2.4** `#sec-projecao-jl` (`#eq-9`) | *Projection* ¶1–3 (p. 4): base (quase-)ortonormal, `<dfn data-def="Rs">` antes de `#eq-9` e antes do alternador `svd-passos`, $W_s = W R_s$ ($s = v$), SVD econômica sobre $B_{u \times v}$ (`u = 160.000`, `v = 600`), reuso da SRB, Lema JL, correlação de 0,98 com $W$ (p < 0,01; o artigo não nomeia o coeficiente), alternador `svd-passos`, invariância à permutação de `V_MAP`; a SVD sobre $B$ não é uma PCA dos proteomas `[Guia UFPR]`. | `#niv-vetores-rd` (abertura), `#errata-svd` |
| | **2.5** `#sec-upgma` | Matriz de distâncias, métricas de árvore e dendrograma (`fig4bc`), distância euclidiana (*Definition of parameters*, p. 9), diferença simétrica ↔ distância no caso binário; **apresentação genérica dos métodos de agrupamento NJ, UPGMA e Ward** em nível de ideia (sem mencionar estudos; Cap. 4.1 cita qual estudo usou cada um); ênfase em UPGMA antes do simulador. | `#niv-diferenca-simetrica` |
| **III · Demonstração Prática** | **3.1** `#lab-jl` | Prosa de `Q` análoga a $R_s$, widget completo do Lab JL ($N$ vetores aleatórios amostrados em $\mathbb{R}^u$, presets `200,4` e `500,48`) e ponte `v_sim = 8` vs. `v = 600` conforme o [contrato da ponte](#contrato-da-ponte-v_sim-cap-31) (escolha didática; sem garantia do Lema JL com $v = 8$) `[Guia UFPR]`. | `#aprf-gram-schmidt` |
| | **3.2** `#sim-sweep` | Simulador `SeqA..SeqD` (quatro proteomas curados de 2 peptídeos cada) com passos `0..12` agrupados em blocos de narração (Inventário; [10.6](#106-nomenclatura-do-simulador)) e `h4#parte3-extensoes` (renomeação de `h4#stage4-extensoes`, texto *"Extensões limitadas da Parte III (abas)"*), seguido do irmão `[data-toggle-group="stage4-ext"]` cuja `.toggle-bar` recebe `aria-label="Escolher extensão da Parte III"`, com painéis `#ext-mascara` (visível) e `#ext-mr-epsilon` (nasce `hidden` desde 2a) e `h5` internos sem `id`. | — |
| **IV · Resultados, Discussão e Prática** | **4.1** `#sec-resultados-artigo` | *Results* (Estudos 1–2): **resultados quantitativos de manchete e afirmações metodológicas** (requisito de origem 5), sem árvores, taxonomia nem análises por grupo; **itens obrigatórios (i)–(viii) detalhados em [Cap. 4.1 · Itens obrigatórios](#cap-41--itens-obrigatórios-sec-resultados-artigo)**. | — |
| | **4.2** `#quadro-llm` | *Discussion* (p. 8: pioneirismo, árvores mitocondriais "mais completas", "pode ser superior", "eficiente alternativa", limite do alinhamento em grandes volumes, alinhamento ainda preferido) e, por função didática, trechos do fim de *Results* (Estudo 1, após a Tabela 1, p. 6; o artigo **não** tem seção *Conclusion*): representação vetorial essencial, "10× mais rápido que ProtSpaM e BioVec e 100× que Kmacs", validação manual pela literatura; mais a afirmação metodológica do Estudo 1 de que sequências de nucleotídeos podem ser usadas de forma análoga `[Artigo · CC BY 4.0]`. Cada token traz a origem correta (`res-*` = *Results*; `disc-*` = *Discussion*); separadas de limites UFPR (saturação de $M_b$ em DNA/RNA, viés por tamanho de proteoma) e tabela SWeeP vs. pLMs (`ESM-2`) / LLMs, com remissão a `#sec-matrizes-mr-mb` para $2^{53}$. | — |
| | **4.3** `#guia-pratico` | Guia operacional enxuto (sem a tabela estática de máscaras; link abre `#ext-mascara`, sem menção a "Estágio 4"), `v = 600`, reuso de `R_s.npy`, consumidores (NJ, Ward, PCA, SVM) e tabela compacta de diagnóstico com links que abrem `<details>`/abas. | — |
| | **4.4** `#sec-python` | *Implementation* (MATLAB/Weka/Dendroscope, pp. 4, 8–9) vs. blocos Python (`#py-block-1..5`, `data-python-module="sweep-ref"`, `<span>` sintáticos preservados) e `#py-usage` (exemplo completo `v = 600` vs. `v_sim = 8`, fora de `verify_parity.py`). | — |
| | **4.5** `#sec-licenca-ccby` | Atribuição CC BY 4.0 completa — autores nominais: **Camilla Reginatto De Pierri, Ricardo Voyceik, Letícia Graziela Costa Santos de Mattos, Mariane Gonçalves Kulik, Josué Oliveira Camargo, Aryel Marlus Repula de Oliveira, Bruno Thiago de Lima Nichio, Jeroniza Nunes Marchaukoski, Antonio Camilo da Silva Filho, Dieval Guizelini, J. Miguel Ortega, Fabio O. Pedrosa e Roberto Tadeu Raittz** (*Scientific Reports* 10:91, 2020, DOI `10.1038/s41598-019-55627-4`), URL literal da licença `https://creativecommons.org/licenses/by/4.0/`, *Data availability* e sumário de modificações: (i) erratas E1–E7 item a item (§TP-8); (ii) correções ortográficas de nomes e rótulos ("Lindestrauss" → "Lindenstrauss"; "Criate" → "Criar"); (iii) Fig. 1 redesenhada em PT-BR (Cap. 1.3); (iv) lista de omissões `data-omitido` (§TP-6); (v) **lista completa de acréscimos `[Guia UFPR]` espelhando §TP-9 item a item**; (vi) declaração de não endosso: "Esta obra derivada não é endossada pelos autores nem pela Scientific Reports/Springer Nature" (a CC BY 4.0 proíbe sugerir endosso). Última âncora do `.chapter-nav`. | — |

#### Contrato da ponte `v_sim` (Cap. 3.1)

Texto com selo `[Guia UFPR]`; nada abaixo é afirmação do artigo.

*   **Escolha didática:** `v_sim = 8` existe para que todas as coordenadas de $W_s$ caibam na tela. O Lema JL **não** garante preservação de distâncias com $v = 8$ (a distorção relativa típica é da ordem de $\sqrt{2/v} \approx 0{,}5$); o livro não pode apresentar `v_sim = 8` como "funciona por JL".
*   **Fator $\sqrt{160.000/8} \approx 141{,}4$:** é uma **explicação didática nova (`[Guia UFPR]`) adicionada em Cap. 3.1** para justificar ao leitor por que os valores observados de $d_{W_s}$ (ex.: `0,015718`) são ~141× menores que $d_W$ (`2`, razão `0,0079`): é apenas o inverso do encolhimento esperado das normas sob projeção ortonormal ($\mathbb{E}\lVert x R_s \rVert^2 = (v/u)\lVert x \rVert^2$, ou seja, razão típica $\sqrt{v/u} \approx 0{,}00707 \approx 1/141{,}4$), **não** argumento de preservação.
*   **O que o simulador mostra:** o mecanismo da Eq. 9 (soma das linhas ativas de $R_s$; o simulador usa a **submatriz $14 \times 8$ de $R_s$**, isto é, as 14 linhas correspondentes às coordenadas ativas dos 4 casos recortadas de $R_s = U$, gerada por SVD econômica sobre $B_{160.000 \times 8} \sim \mathcal{N}(0,1)$ com semente 42) e, para esta semente (`42`) e estes 4 casos, que a topologia UPGMA sobre $W_s$ coincide com a de $W$. Medição com o motor (`SeqA..SeqD`; $d_W = \sqrt{\lvert S_i \triangle S_j \rvert}$ sobre os `fortranIndex` de `activeCoords`; $d_{W_s}$ de `getStepState(id, 12).ws`):

    | Par | $\lvert S_i \triangle S_j \rvert$ | $d_W$ | $d_{W_s}$ (`v_sim = 8`) |
    | :-: | :-: | :-: | :-: |
    | $d(A,B)$ | 4 | 2 | 0,015718 |
    | $d(A,C)$ | 0 | 0 | 0 |
    | $d(A,D)$ | 12 | $2\sqrt{3} \approx 3{,}4641$ | 0,038249 |
    | $d(B,C)$ | 4 | 2 | 0,015718 |
    | $d(B,D)$ | 12 | $2\sqrt{3} \approx 3{,}4641$ | 0,035492 |
    | $d(C,D)$ | 12 | $2\sqrt{3} \approx 3{,}4641$ | 0,038249 |

*   **Convenção de altura (lida em `computeUpgma`):** ligação média; a altura de cada fusão é a **distância média entre os clusters fundidos** (`height = bestDist`), sem divisão por 2. Fusões: em $W$, $A{+}C$ (0), $+B$ (2), $+D$ (3,4641 = média de 3 distâncias iguais); em $W_s$, $A{+}C$ (0), $+B$ (0,015718), $+D$ (0,037330 = média de 0,038249; 0,035492; 0,038249).
*   **Limite honesto:** a topologia coincide, mas a escala das alturas não é preservada (razão $W_s/W$ de 0,0079 em $+B$ e 0,0108 em $+D$); o texto não afirma preservação quantitativa.
*   **Critério verificável (teste de regressão do motor e da narrativa, *sem valor de evidência* sobre o Lema JL):** caso no `visual-check` (via `SWeePEngine` exposto na página) que monta a matriz $4 \times 4$ de $W$ por $\sqrt{\lvert S_i \triangle S_j \rvert}$ dos suportes (`extractSpacedCoords` → `activeCoords[].fortranIndex`), **sem vetores densos** de $160.000$ posições, e chama `SWeePEngine.computeUpgma`; para $W_s$, **reusa** `SWeePEngine.computeDistanceMatrix` sobre `getStepState(id, 12).ws` e chama `computeUpgma` (funções exportadas por `js/sweep-engine.js`). Compara a **sequência de conjuntos de membros fundidos** (não o `clusterId`) e as alturas: em $W$ `0`, `2` e `3,4641` (± 1e-4); em $W_s$ `0`, `0,015718` e `0,037330` (± 1e-6). Se divergir, o teste falha.
*   **Ponte real:** o Lab JL (`v` até 48) mostra a distorção caindo com $v$; a produção usa `v = 600` (artigo).

#### Cap. 4.1 · Itens obrigatórios (`#sec-resultados-artigo`)

*   **(i) Procedência e escala dos dados:** RefSeq para os `8.426` proteomas mitocondriais e NCBI para os `10.324` proteomas bacterianos, sem acessos individuais.
*   **(ii) *Performance test*:** 100–3.000 coordenadas, tempo de projeção cresce linearmente (`8 s` a `4,36 min`) e construção da árvore em `~10 s`.
*   **(iii) Comparação com Clustal Omega:** 41 mamíferos (`93 s` vs. `2 s`); afirmação dos autores de árvores SWeeP "melhor organizadas" (`cmp-arvores-melhores`, exceção declarada nos Non-Goals: Artiodactyla citado apenas como o exemplo dado pelos autores em uma frase, sem árvore); Clustal Omega não alinha os `8.426` proteomas; ordem idêntica das proteínas é exigida no alinhamento, não no SWeeP (remissão a `#sec-alignment-free` e `#aprf-sintenia`).
*   **(iv) Critérios de inclusão, métodos de árvore e Tabela 1:** critérios *(a)* publicamente disponível, *(b)* não útil apenas para filogenia, *(c)* aceita formato aminoácido e *(d)* publicado nos últimos 5 anos; árvores *alignment-free* consideradas "equivalentes"; Tabela 1 (colunas Y/N de representação vetorial e saída: SWeeP `Vector`/`Vetor`, BioVec matriz/rede neural/banco, Prot-SpaM e Kmacs matriz de distâncias); menção de que o Estudo 1 usou NJ/UPGMA e o Estudo 2 usou Ward.
*   **(v) Visualização, SVM, PCA e correlação:** heatmap de $M$ (Fig. 4a), SVM sem erros (`100%` sobre `1.001` organismos: `700` treino / `301` teste), PCA (as duas componentes principais separam os três gêneros modelo do Estudo 2 — *Corynebacterium*, *Klebsiella*, *Escherichia* — sem reproduzir a Fig. 5), correlação `0,98` (`p < 0,01`) entre projeções de `600` coordenadas e $W$, e memória (`~190 GB` → `0,027 GB`).
*   **(vi) Eficácia em grande volume:** o Estudo 2 mostrou eficácia computacional do SWeeP com muitos proteomas grandes.
*   **(vii) Saídas das ferramentas comparadas:** nenhuma entrega vetores nativamente (BioVec: matriz de distâncias, modelo e banco, com vetores obtidos pelos autores via *custom scripts* — nota `Y*`; Kmacs: conversão necessária para Phylip; Prot-SpaM: `.DMat`).
*   **(viii) Contexto de medição (somente o declarado no artigo):** Clustal Omega com `"standard parameters (online version)"` (legenda da Fig. 3); comparações *alignment-free* em `"ordinary computer"` (Intel Core i5, 16 GB de RAM, Biolinux 8.0) com parâmetros *default*; etapas dos Estudos 1–2 (*Definition of parameters*) em Intel Xeon de 40 núcleos, 256 GB de RAM, Ubuntu 16.04.1. O artigo **não** declara o hardware do *Performance test* nem do `93 s` vs. `2 s`, e o livro não os atribui.

---

### §TP-4. Inventário de IDs e rótulos

**Capítulos (nav e `<h3>`; rótulos em PT-BR):**

| Id | Rótulo do link no nav | Título `<h3>` |
| :--- | :--- | :--- |
| `#sec-problema-biologico` | 1.1 Gargalo da comparação | O Gargalo da Comparação de Proteomas em Larga Escala |
| `#sec-alignment-free` | 1.2 Virada alignment-free | Baixa Identidade e a Virada *Alignment-Free* |
| `#sec-visao-sweep` | 1.3 Visão geral do SWeeP | O Método SWeeP: Visão Panorâmica |
| `#sec-entrada-multifasta` | 2.1 Entrada multiFASTA | Entrada `multiFASTA` e Alfabeto Canônico |
| `#sec-palavras-espacadas` | 2.2 Palavras espaçadas | Janelas Espaçadas (`11011`) e Codificação Vigesimal |
| `#sec-matrizes-mr-mb` | 2.3 Matrizes Mr e Mb | Matrizes $M_r$ e $M_b$ e o Vetor $W$ |
| `#sec-projecao-jl` | 2.4 Projeção e Lema JL | Projeção em Base Ortonormal, SVD e Lema JL |
| `#sec-upgma` | 2.5 Distâncias e árvores | Distância Euclidiana e Árvores Filogenéticas |
| `#lab-jl` | 3.1 Laboratório JL | Laboratório JL: Ortogonalidade e Distâncias |
| `#sim-sweep` | 3.2 Simulador SWeeP | Simulador SWeeP Passo a Passo |
| `#sec-resultados-artigo` | 4.1 Resultados publicados | Síntese dos Resultados Publicados |
| `#quadro-llm` | 4.2 Discussão e limites | Discussão, Limites e Comparação com pLMs / LLMs |
| `#guia-pratico` | 4.3 Guia prático | Guia Prático e Diagnóstico em Laboratório |
| `#sec-python` | 4.4 Python | Pipeline Modular em Python 3 |
| `#sec-licenca-ccby` | 4.5 Atribuição e licença | Atribuição CC BY 4.0, Licença e Modificações |

Observações: `#lab-jl` e `#sim-sweep` são ids dos próprios `.chapter-card` (Cap. 3.1 e 3.2). `.nav-group-title` (um por Parte): *Parte I · Introdução*, *Parte II · O Método*, *Parte III · Simuladores*, *Parte IV · Resultados, Discussão e Prática*. No painel `mb` do alternador `mr-vs-mb`, **tanto o SVG quanto o `<figcaption>`** são editados na subonda 2a para remover `W · R_s` (passando a referenciar "a projeção seguinte").

**`<details>` (id · kind · texto exato do `<summary>`):**

| Id | Kind | `<summary>` |
| :--- | :--- | :--- |
| `#niv-conjuntos` | nivelamento | Nivelamento: sequências, conjuntos, somatório e produtório |
| `#niv-base20` | nivelamento | Nivelamento: base 20 e divisão com resto |
| `#niv-primos-float64` | nivelamento | Nivelamento: primos, média geométrica e Float64 |
| `#niv-column-major` | nivelamento | Nivelamento: grade 2D e leitura coluna-primeiro |
| `#niv-vetores-rd` | nivelamento | Nivelamento: vetores, distância e ortonormalidade |
| `#niv-diferenca-simetrica` | nivelamento | Nivelamento: diferença simétrica de conjuntos |
| `#aprf-sintenia` | aprofundamento | Aprofundamento: sintenia e ordem das proteínas |
| `#aprf-gram-schmidt` | aprofundamento | Aprofundamento: Gram–Schmidt e SVD econômica |
| `#errata-eq3` | errata | Errata do artigo: Equação 3 |
| `#errata-epsilon` | errata | Errata do artigo: ε e índices das Equações 6–8 |
| `#errata-svd` | errata | Errata do artigo: projeção e SVD |

**Pílulas de proveniência** (`.provenance-pill`): `[Artigo · CC BY 4.0]` (paráfrase/tradução de trecho publicado), `[Guia UFPR]` (acréscimo didático ou operacional), `[Artigo, corrigido]` (trecho publicado com correção listada em §TP-8).

#### Itens obrigatórios por bloco e ordem por capítulo

A **qualidade do texto é delegada ao autor**: o design fixa apenas os itens de conteúdo obrigatórios (verificados na revisão humana ao fim das subondas 2c e 2d, risco (a); [Apêndice B](#apêndice-b--processo)); redação, exemplos extras e tom ficam livres. Para delegações específicas de arquivo em CSS e `README.md`, ver [Target Files](#target-files-to-createmodify).

**Delegação editorial explícita de conteúdo (`index.html`, com restrições):** (i) Cap. 4.3: quais linhas do guia e do diagnóstico v2 permanecem, mantendo **pelo menos** as linhas de diagnóstico ligadas aos Alertas v2 #1–#4; (ii) texto do quadro de atribuição (com os elementos de §TP-3, Cap. 4.5).

| Bloco | Itens obrigatórios |
| :--- | :--- |
| `#niv-conjuntos` | notação de sequência/subsequência; conjunto e pertinência; $\sum$ com $\sum_{j=1}^{3} 2^{j-1} = 7$; $\prod$ com $\prod_{m=1}^{3} p_m = 30$ |
| `#niv-base20` | conversão `ML` → 213; divisão com resto (quociente e resto na base 20); subtração de 1 do valor $V$ (prepara a leitura posicional da Eq. 3) |
| `#niv-primos-float64` | $2^{53}$; primorial (produto dos 13 primeiros primos $< 2^{53} <$ produto dos 14 primeiros); média geométrica de fatores genéricos $a_1, \dots, a_n$ e forma `exp`/`ln`; passo inverso em termos genéricos (recuperar o produto dos $n$ fatores a partir da média geométrica elevada a um expoente $e$, conhecendo-se $e$ e a multiplicidade $n$); caso de expoente $0$ ("na prática usa-se expoente 0"). O enunciado do artigo (`eq-6-fatoracao-unica`: teorema fundamental da aritmética, $P$ e $m$-ésima posição ↔ $m$-ésimo primo) fica na **prosa sempre visível** de Cap. 2.3; **sem símbolos de Eq. 6–8 ainda não definidos** dentro deste `<details>` |
| `#niv-column-major` | grade 2D → vetor; índice na forma geral $(Y-1) \cdot 20^{\alpha} + (X-1)$ (0-based), com $(Y-1) \cdot 400 + (X-1)$ como o caso `11011` ($\alpha = 2$); por que linha/coluna importam |
| `#niv-vetores-rd` | vetores em $\mathbb{R}^D$; norma e distância euclidiana; produto escalar, transposta e identidade; ortonormalidade; "multiplicar um vetor binário esparso por uma matriz = somar as linhas da matriz nos índices ativos" (suporte $S$), **sem citar $W$/$R_s$**; $\mathcal{N}(0,1)$. A ligação com $W$/$R_s$ fica na prosa logo após a Eq. 9 |
| `#niv-diferenca-simetrica` | definição de $A \triangle B$; $d^2 = \lvert A \triangle B \rvert$ no caso binário; exemplo $d^2(A,B) = 4$ e $d^2(A,D) = 12$ |
| `#aprf-sintenia` | definição de sintenia; $M_b$ invariante à ordem das proteínas; contraponto $M_r$ com $\varepsilon_{\text{primo}} > 0$ (`#ext-mr-epsilon`) |
| `#aprf-gram-schmidt` | passos de Gram–Schmidt; SVD econômica; $B$ não é PCA dos proteomas |

**Regra de ordem (sem exceções):** cada `#niv-*` aparece imediatamente antes do primeiro uso formal (símbolo ou equação) que prepara; cada `#aprf-*` aparece no primeiro ponto em que o ferramental necessário já foi apresentado (ex.: sintenia é conceito em prosa em 1.2; seu aprofundamento com $M_b$/$M_r$ fica em 2.3); erratas logo após a equação que corrigem; figuras e alternadores após a prosa que os introduz e **após** o `<dfn data-def>` dos símbolos que exibem (`<dfn data-def="eps-primo">`, `<dfn data-def="Mr">` e `<dfn data-def="Mb">` em Cap. 2.3 antes de `#eq-6`–`#eq-8` e de `mr-vs-mb`; `<dfn data-def="Rs">` em Cap. 2.4 antes de `#eq-9` e de `svd-passos`).

---

### §TP-5. Mapa v2 → v3 dos ativos

| v2 | Ativos | Destino v3 (capítulo) |
| :--- | :--- | :--- |
| `#d01` | alternador `d01` (2 SVGs), Alerta #1 | 2.1: alternador renomeado `multifasta-parse`; Alerta #1 vira prosa (lista de não-canônicos selada `[Guia UFPR]`) |
| `#d02`, `#d03` | SVG de custo quadrático; glossa de heurísticas | 1.1 |
| `#d04`, `#d05` | SVG de baixa identidade; glossa de *replacement arrays* | 1.2 |
| `#d06` | SVG *Alignment vs. Alignment-Free*; callouts | SVG em 1.2; callout "Palavras espaçadas" em 2.2; "Ponte para o Estágio 2" removida |
| `#nivelamento-aritmetico` | nivelamento aritmético | redistribuído em `#niv-conjuntos`, `#niv-base20`, `#niv-primos-float64`, `#niv-column-major` |
| `#d07` | Eq. 1–5, SVG `MLAKV` (**ativo editado na 2a**), Alerta #2 | 2.2; Alerta #2 → `#errata-eq3` e notas de notação (§TP-9). No SVG `MLAKV` (`index.html`, bloco de `#d07`), reescreve-se o título `<text x="320" y="34">` (`"Exemplo real do artigo (p. 3): janela MLAKV com máscara 11011"`) para `"Exemplo didático com máscara 11011 (usando f(ML) = 213 da p. 3): janela MLAKV"`, removem-se os rótulos "Matriz M_b (400 × 400 = 160.000 células)", "M_b(213, 392) = 1" e o `<text>` de linearização (`y="188"`, `order='F' → W[(392−1)·400 + (213−1)] = 1`) (símbolos e `order='F'` ainda não introduzidos) e entram "Matriz M (400 × 400)" e "célula (213, 392) marcada"; a linearização vai para a prosa (ou SVG próprio) logo após `#eq-8` |
| `#d08` | alternador `d08` (**painel `mb` editado na 2a**), Eq. 6–8 (**`#eq-8` dividida na 2a**), Alerta #3 | 2.3: `<h4 id="eq-8">` passa ao HTML literal `"Equação 8 · A matriz binária <em>M<sub>b</sub></em> (<em>ε<sub>primo</sub></em> = 0)"` (padrão HTML puro dos `<h4>` de equações em `index.html`, sem `$...$`, pois `renderMath()` processa somente `[data-tex]`/`[data-tex-block]`) e retém em `data-tex-block` apenas a definição por casos de $M_b(X,Y) \in \{0,1\}$ com $Z_i$ (conforme o PDF), enquanto o bloco de `idx(X,Y)` e $W[\mathrm{idx}(X,Y)]$ move-se para após `#niv-column-major` e `<dfn data-def="W">`; alternador `mr-vs-mb` posicionado **após** `<dfn data-def>` e `#eq-6`–`#eq-8`; no painel `mb`, SVG e `<figcaption>` removem `W · R_s` ("projeção seguinte"); Alerta #3 → `#errata-epsilon`; "Ponte para o Estágio 3" removida |
| `#nivelamento-geometrico` | nivelamento geométrico | `#niv-vetores-rd` (2.4) e `#niv-diferenca-simetrica` (2.5) |
| `#d09`, `#d10` | SVG de ângulos; base quase-ortonormal; callouts | 2.4; callout Gram–Schmidt → `#aprf-gram-schmidt` (3.1); callout `V_MAP` → prosa de 2.4 |
| `#d11` | alternador `d11` (3 SVGs), Alerta #4 | 2.4 (posicionado **após** `<dfn data-def="Rs">`): alternador `svd-passos`; Alerta #4 → `#errata-svd` |
| `#d12` | Eq. 9 | 2.4 |
| `#lab-jl` | Lab JL (2 SVGs dinâmicos), "Ponte para o Estágio 4" | 3.1; ponte substituída pela ponte `v_sim` |
| `#d13` | árvore filogenética / UPGMA | 2.5 |
| `#sim-sweep`, `h4#stage4-extensoes` | simulador (3 SVGs dinâmicos), abas | 3.2; `h4#parte3-extensoes` (renomeação; texto *"Extensões limitadas da Parte III (abas)"*), seguido do irmão `[data-toggle-group="stage4-ext"]` com `.toggle-bar[aria-label="Escolher extensão da Parte III"]` (sem `"Estágio 4"`); "Ponte para o Estágio 5" removida |
| `#guia-pratico` (`#guia-mascara`, `#guia-v`, `#guia-npy`, `#guia-consumidores`) | guia, tabela estática de 5 máscaras | 4.3; tabela estática removida: duplicata de `#ext-mascara`; removida menção a `"Estágio 4"`; callout "Fora do escopo: os dois estudos" → nota em 4.1 |
| `#diagnostico-falhas` | tabela de diagnóstico | 4.3 (tabela compacta) |
| `#metade-2-python` | `#py-block-1..5`, `#py-usage`, Nota Matemática | 4.4; Nota Matemática removida: duplicata de 2.3 (link) |
| `#quadro-llm` | tabela SWeeP vs. pLMs/LLMs | 4.2 |

---

### §TP-6. Matriz de Rastreabilidade Artigo → Livro

Cobertura do PDF de ponta a ponta, na ordem do artigo, por **afirmação** (um token por afirmação, não por parágrafo). **Contrato de cobertura:**

*   Cada afirmação é marcada no HTML por `[data-claim="<token>"]` (um atributo por afirmação em cada capítulo declarante; se mais de uma afirmação compartilhar o mesmo parágrafo ou item de lista, envolver cada trecho em um `<span>` próprio com `data-claim`, sem lista de tokens separados por espaço no mesmo atributo).
*   `ARTICLE_COVERAGE` (constante em `tests/visual-check.mjs`, espelho da tabela) lista cada token com seu(s) capítulo(s). O teste exige que todo token esteja presente **exatamente onde declarado**.
*   Não há token "parcial": o que o livro omite vai para a lista `data-omitido="<token>"` em `#sec-licenca-ccby` (Cap. 4.5), e `ARTICLE_OMITTED` espelha as linhas "omitido".
*   Os testes provam **presença e localização**, não fidelidade. O critério de fidelidade são os **portões humanos**: ao fim da 2c (Eq. 1–9 e itens das Partes I–II) e ao fim da 2d (Partes III–IV); o autor confere a lista de afirmações lado a lado com o PDF e registra o resultado no PR (risco (a)).
*   Existência obrigatória de `#eq-1`..`#eq-9` com KaTeX renderizado, em ordem crescente no DOM.
*   **Tokens atômicos (aceito, não reabrir):** os tokens são atômicos (um por afirmação; `abstract`, `intro-p*`, `proj-p*`, `discussion` e `def-params` foram divididos). O custo de manutenção é aceito e registrado no risco (q); a prioridade é o rigor científico pedido pelo autor.
*   `res-sweep-m-formatos` em 2.1 é cumprido em palavras ("a matriz pode ser construída de forma reversível ou binária"), sem os símbolos $M_b$/$M_r$, em conformidade com a sonda de vazamento (§TP-11).
*   **Tokens multi-Parte:** na subonda 2c o teste verifica de cada token apenas os capítulos **já existentes** (Partes I–II); na 2d a verificação passa a ser completa (todos os capítulos declarados).

| Trecho do PDF | Token | Capítulo(s) |
| :--- | :--- | :--- |
| *Abstract*: alinhamento por heurísticas falha em grandes conjuntos | `abstract-problema` | 1.1 |
| *Abstract*: proposta (spaced words, HDV, projeção em base ortonormal aleatória) | `abstract-proposta` | 1.3 |
| *Abstract*: árvores completas e acuradas, construídas rapidamente | `abstract-arvores` | 1.3 |
| *Abstract*: 10 a 100 vezes mais rápido que outras técnicas *alignment-free* | `abstract-10-100x` | 1.3 |
| *Introduction* ¶1 (alinhamento, BLAST, custo excessivo em grandes conjuntos e genomas) | `intro-p1-custo` | 1.1 |
| *Introduction* ¶1 (baixa identidade e matrizes de substituição) | `intro-p1-identidade` | 1.1, 1.2 |
| *Introduction* ¶2 (alternativas *alignment-free* e necessidade de investigá-las) | `intro-p2-alternativas` | 1.2 |
| *Introduction* ¶2 (k-mers em espaços vetoriais; vetores facilitam mineração de dados) | `intro-p2-kmers` | 1.2 |
| *Introduction* ¶3 (proposta: projeção de k-mers em base quase-ortonormal aleatória) | `intro-p3-proposta` | 1.3 |
| *Introduction* ¶3 (*spaced words*, HDV, redução de dimensão e JL) | `intro-p3-hdv-jl` | 1.3 |
| *Introduction* ¶3 (potencial de reduzir vieses de *replacement arrays*) | `intro-p3-vies` | 1.3 |
| *Introduction* ¶4 (dois estudos de caso) | `intro-p4` | 1.3, 4.1 |
| Fig. 1 (fluxo do SWeeP) | `fig1` | 1.3 |
| *Results → SWeeP* ¶1 (entrada multiFASTA; proteínas concatenadas por delimitadores ignorados) | `res-sweep-entrada` | 2.1 |
| *Results → SWeeP* ¶1 ($M$ construída de forma reversível ou binária; a forma binária foi usada nos estudos) | `res-sweep-m-formatos` | 2.1, 2.3 |
| *Results → SWeeP* ¶2 ($M$ linearizada = HDV; JL) | `res-sweep-p2` | 2.3, 2.4 |
| Eq. 1: sequência de aminoácidos $(S_i)$ no alfabeto canônico de 20 aminoácidos | `eq-1` | 2.2 |
| Eq. 2–4: existência da função indexadora reversível $N = f((S_k)_{k \le n})$ (Eq. 2), fórmula vigesimal (Eq. 3) e inversa $f^{-1}$ (Eq. 4) | `eq-2-4-f-reversivel` | 2.2 |
| Eq. 3: enumeração dos aminoácidos a partir de 1 | `eq-3-enumeracao` | 2.2 |
| Eq. 3: $V$ sem significado biológico, apenas aponta "caixas" (a ordem de $V$ não altera a geometria) | `eq-3-v-caixas` | 2.2 |
| Eq. 5: janela espaçada controlada por máscara com posições *take* (1) e *don't care* (0) | `eq-5-janela` | 2.2 |
| Eq. 5: exemplo `111000011` ($\alpha = 3$, $\beta = 2$, $\gamma = 4$, $k = 9$; $g$ = região, $\gamma$ = comprimento) | `eq5-exemplo` | 2.2 |
| Eq. 6 (prosa): unicidade da fatoração em primos (teorema fundamental da aritmética); $P$ = subconjunto ordenado de primos consecutivos; $m$-ésima posição ↔ $m$-ésimo primo (base da reversibilidade) | `eq-6-fatoracao-unica` | 2.3 |
| Eq. 6: média geométrica dos primos das posições de $J$ com expoente racional $\varepsilon/\lambda$ | `eq-6-media-geometrica` | 2.3 |
| Eq. 6: domínio $0 < \varepsilon \le 1$ | `eq-6-dominio-eps` | 2.3 |
| Eq. 7: $M_r$, matriz reversível | `eq-7-mr` | 2.3 |
| Eq. 8 ($M_b$, $\varepsilon = 0$) | `eq-8` | 2.3 |
| "Quando $\varepsilon \to 0$, $M_r = M_b$": existe HDV reversível de $M_r$ muito próximo do binário de $M_b$ | `eps-zero` | 2.3 |
| "Quanto maior $\varepsilon$, maior o impacto das posições relativas dos k-mers na representação vetorial" | `eps-posicoes` | 2.3 |
| *Projection* ¶1 (base ortonormal; projeção como produto de matrizes) | `proj-p1-base` | 2.4 |
| *Projection* ¶1 (base quase-ortonormal: produto interno pequeno, não necessariamente zero; usada no estudo) | `proj-p1-quase` | 2.4 |
| *Projection* ¶2 (Eq. 9: $W_s = W R_s$; SRB; subscrito $s$) | `eq-9` | 2.4 |
| *Projection* ¶2 (SVD econômica sobre $B_{u \times v}$; $v \ll u$, $u = 160.000$, $v = 600$; SVD de $B$ mais simples que sobre o conjunto de vetores $W$) | `proj-svd` | 2.4 |
| *Projection* ¶3 (com $s$ suficientemente grande, a projeção conserva a comparabilidade espacial) | `proj-conserva` | 2.4 |
| *Projection* ¶3 (SRB guardada para novas sequências; SRBs em MATLAB) | `proj-p3` | 2.4, 4.3 |
| Estudo 1: métodos NJ/UPGMA | `estudo1-arvore-metodo` | 4.1 |
| Estudo 1 ¶1: "sequências de nucleotídeos podem ser usadas de forma análoga" | `estudo1-nucleotideos` | 4.2 |
| Estudo 1: árvores de Primatas, Fig. 2, taxonomia | `estudo1-taxonomia` | omitido |
| *Test set* (procedência: RefSeq, NCBI; 8.426 mitocondriais, 10.324 bacterianos) | `test-set-procedencia` | 4.1 |
| *Test set* (acessos individuais) | `test-set-acessos` | omitido |
| *Performance test* (100–3000 coordenadas, crescimento linear, 8 s a 4,36 min, árvore ~10 s) | `perf-test` | 4.1 |
| Comparação com Clustal Omega (41 mamíferos, 93 s vs. 2 s) e contexto de medição (versão *online*, parâmetros padrão) | `cmp-alinhamento` | 4.1 |
| Árvores SWeeP "melhor organizadas" que as do Clustal Omega; caso Artiodactyla (divisão do ramo no Clustal Omega; distribuição taxonomicamente correta no SWeeP), como **afirmação dos autores, sem árvore** | `cmp-arvores-melhores` | 4.1 |
| Fig. 3 (árvores de 41 mamíferos) | `fig3-arvores` | omitido |
| Clustal Omega não alinha os 8.426 proteomas; ordem idêntica exigida no alinhamento, "not necessary for SWeeP" (`data-claim` exclusivo em `4.1`; remissão apenas textual a 1.2 e `#aprf-sintenia` em 2.3) | `cmp-clustal-limite` | 4.1 |
| Critérios de inclusão (a: publicamente disponível; b: não útil apenas para filogenia; c: aceita entrada em aminoácidos; d: publicado nos últimos 5 anos) e comparação com métodos *alignment-free* (parâmetros *default*; hardware i5/16 GB) | `cmp-alignfree` | 4.1 |
| Saídas das ferramentas: nenhuma entrega vetores; BioVec (matriz de distâncias, modelo, banco; vetores por *script* dos autores); Kmacs (conversão Phylip); Prot-SpaM (`.DMat`) | `cmp-saidas` | 4.1 |
| Etapas dos Estudos 1–2 executadas em Intel Xeon de 40 núcleos, 256 GB de RAM, Ubuntu 16.04.1 | `hw-estudos` | 4.1 |
| Árvores SWeeP, BioVec, Prot-SpaM e Kmacs "consideradas equivalentes"; comparação detalhada fora do escopo | `alignfree-equivalentes` | 4.1 |
| Tabela 1 (tempos; colunas Y/N de representação vetorial; saída: SWeeP `Vector`/`Vetor`, BioVec matriz/rede/banco, demais matriz; nota `Y*`) | `tabela-1` | 4.1 |
| Estudo 2: método de Ward | `estudo2-ward` | 4.1 |
| Estudo 2: o SWeeP mostrou-se computacionalmente eficaz em grande número de proteomas de tamanho considerável | `estudo2-eficacia` | 4.1 |
| Estudo 2 (SVM e PCA): objetivo de visualização/comparação dos três gêneros modelo (*Corynebacterium*, *Klebsiella*, *Escherichia*) e a PCA (duas componentes principais) separa os gêneros de forma consistente (Fig. 5, **sem reproduzir a figura**) | `estudo2-pca-generos` | 4.1 |
| Estudo 2: árvore bacteriana analisada manualmente, consistência com a literatura e gêneros | `estudo2-taxonomia` | omitido |
| Fig. 4a (heatmap de $M$; relação com o mapa de $M_b$ de `#sim-sweep`) | `heatmap-m` | 4.1 |
| Fig. 4b–c (matriz de distâncias e dendrograma: a ideia) | `fig4bc` | 2.5 |
| Fig. 4b–c (organismos específicos) | `fig4bc-organismos` | omitido |
| SVM (1.001 organismos; 700/301) | `svm` | 4.1 |
| PCA, Fig. 5, memória (~190 GB → 0,027 GB) | `pca-memoria` | 4.1 |
| *Results* (Estudo 1, após a Tabela 1, p. 6): representação vetorial é essencial para análise matemática, estatística e aprendizado de máquina; a matriz de distâncias é fundamental | `res-vetor` | 4.2 |
| *Results* (p. 6): SWeeP 10× mais rápido que ProtSpaM e BioVec e 100× que Kmacs | `res-velocidade` | 4.2 |
| *Results* (p. 6): aplicável a mineração de dados e comparação; árvores como exemplo, validadas manualmente pela literatura | `res-validacao` | 4.2 |
| *Discussion* (p. 8, ¶1): técnicas de alinhamento são adequadas para comparar proteínas, mas limitadas na análise de grandes volumes de dados | `disc-alinhamento-limitado` | 4.2 |
| *Discussion* (p. 8, ¶1): primeira construção automática de árvores filogenéticas de proteomas mitocondriais e bacterianos completos ("for the first time"; afirmação dos autores) | `disc-inedito` | 4.2 |
| *Discussion* (p. 8, ¶2): árvores de proteomas mitocondriais SWeeP são "as mais completas disponíveis", incluindo as supertrees (afirmação dos autores) | `disc-arvores-completas` | 4.2 |
| *Discussion* (p. 8, ¶2): abordagens como o SWeeP "podem ser superiores" às baseadas em alinhamento (afirmação dos autores) | `disc-superior` | 4.2 |
| *Discussion* (p. 8, ¶2): o SWeeP é uma "eficiente alternativa" à comparação de sequências em grandes conjuntos (afirmação dos autores) | `disc-alternativa-eficiente` | 4.2 |
| *Discussion* (p. 8, ¶2, fim): "alinhamento ainda é o método preferido; o SWeeP poderia substituí-lo" (o artigo **não** tem seção *Conclusion*) | `alinhamento-preferido` | 4.2 |
| *Implementation* (MATLAB, Weka, Dendroscope, hardware) | `implementation` | 4.4 |
| *Definition of parameters*: $\varepsilon = 1$ (reversível) e $\varepsilon \to 0$ (binária) | `def-eps` | 2.3 |
| *Definition of parameters*: $W$ obtido de matriz binária em todos os exemplos e estudos (viabilidade computacional; a projeção de 600 coordenadas $W_s$ mantém correlação 0,98 com $W$, p < 0,01) | `def-w-binaria` | 2.3, 2.4 |
| *Definition of parameters*: máscara `11011` sugerida pela literatura para proteínas; método ajustável com outras máscaras; k maior aumenta a dificuldade computacional | `def-mascara` | 2.2 |
| *Definition of parameters*: distância euclidiana (a melhor para proteomas mitocondriais) e 600 coordenadas escolhidas após validação manual | `def-euclidiana` | 2.4, 2.5 |
| *Data availability* | `data-avail` | 4.5 |
| Agradecimentos, contribuições, conflitos: crédito de autoria | `creditos` | 4.5 |
| Agradecimentos, contribuições, conflitos: demais | `creditos-demais` | omitido |
| Licença CC BY 4.0 | `licenca` | 4.5 |
| Material suplementar (Supp. Figs. S1–S5, Tabelas S1–S5; a ideia de S1 é reexplicada em 2.1 com SVG próprio) | `suplementar` | omitido |

---

### §TP-7. Números citados do artigo

Cada número listado vive em um `<span data-num="<chave>">` **fora do KaTeX** (verificado pela constante `NUMS` em `tests/visual-check.mjs`), uma chave **por ocorrência listada**. **Regra:** só as ocorrências da tabela abaixo são marcadas; outras ocorrências do mesmo número no texto são permitidas sem marcação; o `textContent` normalizado (NBSP → espaço, `trim`) é **igual** ao valor esperado, escrito exatamente como na tabela (separador de milhar `.`, decimal `,`); não há busca por substring solta. O elemento deve estar no capítulo indicado.

| Valor esperado | Chave `data-num` | Contexto | Cap. |
| :--- | :--- | :--- | :-: |
| `2 s` / `93 s` | `t-sweep-41` / `t-clustal-41` | SWeeP vs. Clustal Omega, 41 mamíferos | 4.1 |
| `6,4` / `60,4` / `60,6` / `564,3` (min) | `t1-sweep` / `t1-biovec` / `t1-protspam` / `t1-kmacs` | Tabela 1: SWeeP / BioVec / Prot-SpaM / Kmacs (`textContent` normalizado de cada `[data-num]`: `'6,4'`, `'60,4'`, `'60,6'`, `'564,3'`, sem a unidade `'min'`) | 4.1 |
| `Y` / `Y*` / `N` / `N` | `t1-vec-sweep` / `t1-vec-biovec` / `t1-vec-protspam` / `t1-vec-kmacs` | Tabela 1, coluna "representação vetorial (Y/N)" | 4.1 |
| `0,98` e `p < 0,01` | `corr-098-cap24`, `corr-098-cap41` / `corr-p-cap24`, `corr-p-cap41` | correlação entre a projeção de 600 coordenadas e $W$; `corr-p-*` (`corr-p-cap24`, `corr-p-cap41`) têm `textContent` exato `p < 0,01` (uma chave por capítulo) | 2.4, 4.1 |
| `100%` | `svm-acerto` | SVM sem erros de classificação | 4.1 |
| `700` / `301` / `1.001` | `svm-treino` / `svm-teste` / `svm-total` | treino / teste / total do SVM | 4.1 |
| `8 s` / `4,36 min` / `~10 s` | `perf-min` / `perf-max` / `perf-arvore` | *Performance test* (tempo cresce linearmente); árvore a partir das projeções | 4.1 |
| `160.000` | `dim-u-cap22` / `dim-u-cap24` / `dim-u-cap31` | $u$ do artigo (máscara `11011`) | 2.2, 2.4, 3.1 |
| `600` | `dim-v-cap24` / `dim-v-cap31` / `dim-v-cap41` / `dim-v-cap43` | $v$ do artigo (distinto de `v_sim = 8`) | 2.4, 3.1, 4.1, 4.3 |
| `8.426` / `10.324` | `n-mito` / `n-bact` | proteomas mitocondriais (não alinháveis no Clustal Omega) / bacterianos | 4.1 |
| `~190 GB` / `0,027 GB` | `pca-sem` / `pca-com` | PCA sem/com projeção (rótulos literais do artigo; o texto diz "at least $2 \times 10^{11}$ bytes", que em IEC equivale a `~186,3 GiB`) | 4.1 |
| `10×` / `100×` | `res-protspam-biovec` / `res-kmacs` | *Results* (p. 6, após a Tabela 1): SWeeP vs. ProtSpaM e BioVec / vs. Kmacs | 4.2 |
| `10 a 100×` | `10-100x` | *Abstract*: SWeeP de 10 a 100 vezes mais rápido que as demais técnicas *alignment-free* | 1.3 |
| `111000011`, `3`, `2`, `4`, `9` | `ex-mask`, `ex-alpha`, `ex-beta`, `ex-gamma`, `ex-k` | exemplo do artigo ($\alpha$, $\beta$, $\gamma$, $k$) | 2.2 |

---

### §TP-8. Erratas itemizadas

**Critério único:** errata = inconsistência ou erro **verificável no texto do PDF** que afeta notação, matemática ou terminologia técnica. Os contêineres recolhíveis do Inventário agrupam os 7 itens abaixo (E1–E7; o contêiner `#errata-svd` cobre E4–E7); Cap. 4.5 os espelha item a item. Não são erratas: grafias de nomes e rótulos ("Lindestrauss" → "Lindenstrauss"; "Criate" → "Criar" na Fig. 1), que vão para a lista "correções ortográficas" de Cap. 4.5, e as notas de notação do livro (§TP-9: $g$ vs. $\gamma$, reuso de $q$, homônimo $\varepsilon_{\text{primo}}$ / $\varepsilon_{\text{JL}}$, mapeamento linha/coluna de $(X,Y)$, $W$ como vetor-linha).

| Id | Local no PDF | Texto original | Correção | Contêiner |
| :-: | :--- | :--- | :--- | :--- |
| E1 | Eq. 3 (p. 3) | $V(S_q - 1)$ | $V(S_q) - 1$ (no livro, grafado com $V(c_j) - 1$ e limite $r$ em `#eq-3`), como o próprio exemplo $f(\mathrm{ML})$ usa | `#errata-eq3` |
| E2 | Eq. 6 vs. Eq. 8 e *Definition of parameters* | $0 < \varepsilon \le 1$ vs. $\varepsilon = 0$ (Eq. 8) e $\varepsilon \to 0$ | tratar $\varepsilon = 0$ como limite/convenção do caso binário | `#errata-epsilon` |
| E3 | Eq. 6–7 vs. Eq. 8 | $G(Z_j) = G(X', Y')$ (Eq. 6), $Z_J$ (Eq. 7) vs. $Z_i$ (Eq. 8) | usar notação unificada ($Z_i$ em Eq. 7–8 e $G(X,Y)$ sobre $J(X,Y)$ na Eq. 6) | `#errata-epsilon` |
| E4 | *Projection* (p. 4) | "Single Value Decomposition" | *Singular* Value Decomposition | `#errata-svd` |
| E5 | *Projection* (p. 4) | "random vector B of lengths u × v" | $B$ é uma **matriz** aleatória $u \times v$ ($B_{u \times v}$) | `#errata-svd` |
| E6 | *Projection* (p. 4) | "we obtained R" vs. $R_s$ | usar $R_s$ (a base com $s$ coordenadas) | `#errata-svd` |
| E7 | *Projection* ¶1 (p. 4) | "An orthonormal base is a set of orthogonal vectors" (omite a norma unitária) | base ortonormal = vetores ortogonais dois a dois **e de norma 1** | `#errata-svd` |

---

### §TP-9. Proveniência por trecho (CC BY 4.0)

Selos `.provenance-pill` são aplicados **por parágrafo/bloco**, nunca por Parte. Os itens abaixo **não constam** do PDF e recebem `[Guia UFPR]`; Cap. 4.5 os lista como modificações:

| Acréscimo `[Guia UFPR]` | Observação |
| :--- | :--- |
| *Twilight zone* (`0%–25%`) | o artigo trata apenas de "baixa identidade" |
| Notação `O(·)` e custo $N^2 L^2$ | glossa didática de complexidade |
| MUSCLE; menções a Clustal fora de 4.1 | o artigo cita BLAST (intro) e Clustal Omega (Resultados) |
| BLOSUM / PAM | o artigo diz apenas "substitution matrices" e "replacement arrays" |
| Sintenia e convenção `V_MAP` | conceito didático de sintenia (`#aprf-sintenia`), identificador `V_MAP` em código e advertência didática contra ordenação A–Z (a tabela $V$ em si vem de `[Artigo · CC BY 4.0]`) |
| Lista de não-canônicos (`X, B, Z, *, U, O`) e descarte inclusive em posição ignorada | o artigo só diz que delimitadores são ignorados |
| Terminologia `bit 1` / `bit 0` | convenção UFPR, definida uma vez em 1.3 |
| Precisão `Float64` (53 bits), primorial e estabilidade logarítmica | limite de reversibilidade de $M_r$ (produto dos 13 vs. 14 primeiros primos) e forma `exp`/`ln` |
| Gram–Schmidt e SVD $\ne$ PCA | aprofundamento `#aprf-gram-schmidt` e distinção entre SVD sobre $B$ e PCA dos proteomas |
| Saturação $1 - e^{-n/u}$, limites em DNA/RNA e tabela pLMs/LLMs | extensão analítica `#ext-mascara` e tabela comparativa/limites UFPR de Cap. 4.2 |
| Fator $\sqrt{2/v}$ e ponte `v_sim` | escolha didática `v_sim = 8` (Cap. 3.1) e fator de reescala $\sqrt{u/v}$ |
| Nivelamentos, simuladores, guia, diagnóstico e Python | extensões UFPR: `#niv-*`, `#lab-jl`, `#sim-sweep`, `#guia-pratico` e blocos Python |

Registro de fidelidade: onde a v2 dizia "r de Pearson = 0,98", a v3 diz "correlação de 0,98 com $W$ (p < 0,01)", pois o artigo não nomeia o coeficiente.

**Notas de notação do livro** `[Guia UFPR]` (não são erratas; o PDF é internamente consistente nestes pontos):

| Nota | Posição no livro | Esclarecimento |
| :--- | :--- | :--- |
| $g$ vs. $\gamma$ | Cap. 2.2, após a Eq. 5 | no artigo, $g$ é a **região** entre $p$ e $q$ e $\gamma$ seu **comprimento** ($\alpha, \beta, \gamma$ são os comprimentos de $p$, $q$, $g$); o livro mantém a distinção |
| $q$ | Cap. 2.2, após a Eq. 5 | no PDF original, $q$ é reutilizado como índice na Eq. 3 e como intervalo na Eq. 5; no livro, `#eq-3` adota $c_j$ ($j = 1 \dots r$) para evitar a colisão com o intervalo $q$ e o comprimento $k$ da Eq. 5, e a prosa avisa essa correspondência com o PDF |
| $\varepsilon_{\text{primo}}$ vs. $\varepsilon_{\text{JL}}$ | Cap. 2.4, antes do Lema JL | homônimos (expoente da média geométrica vs. distorção do Lema JL); o livro usa subscritos distintos |
| $(X,Y)$ e $W$ | Cap. 2.3, após `#niv-column-major` | $X$ indexa a linha e $Y$ a coluna de $M$ (índice coluna-primeiro $(Y-1) \cdot 20^{\alpha} + (X-1)$; $(Y-1) \cdot 400 + (X-1)$ no caso `11011`); $W$ é tratado como vetor-linha |
| $s$ vs. $v$ | Cap. 2.4, junto à Eq. 9 | o artigo usa $s$ como subscrito de $R_s$ e $W_s$ para o número de coordenadas da projeção, e $v$ nas dimensões ($u \times v$, $v = 600$); $s$ e $v$ designam o mesmo parâmetro ($s = v$) |
| $S$ / $S_i$ (sobrecarga) | Cap. 2.3–2.5 | denota a $i$-ésima sequência no artigo (Eq. 1, 5, 7, 8) e também o conjunto suporte de índices ativos (`fortranIndex`) no cálculo de $W \cdot R_s$ e de $\lvert S_i \triangle S_j \rvert$ |
| $N$ (sobrecarga) | Cap. 2.2 e Cap. 3.1 | denota o código inteiro em $f^{-1}(N, r)$ (Eq. 4), o número de sequências em $O(N^2 L^2)$ e a contagem de vetores amostrados no `#lab-jl`; na calculadora de saturação de `#ext-mascara`, o total de sequências é grafado como $n_{\text{seq}}$ |
| "quasi-orthonormal" | Cap. 2.4, após a Eq. 9 | o artigo usa "quase-ortonormal"; $R_s$ por SVD econômica é ortonormal (nota do Glossário); o livro explica a origem do termo e usa "ortonormal" |

---

### §TP-10. Camadas (`<details>`), Controle Único e Controlador UI

Esta seção traz contratos e invariantes; declarações CSS literais, algoritmo de compensação, regras de anúncio e a máquina do simulador estão no [Apêndice A](#apêndice-a--detalhes-de-implementação).

#### 10.1 `.book-sidebar` e seletor único

*   `.book-shell` recebe `<aside class="book-sidebar">` como primeiro filho (coluna de 270 px; 235 px abaixo de `1120px`, e o seletor cabe nela). **Estrutura:** o aside contém, nesta ordem, `.reading-mode-box` e `<nav class="chapter-nav">` (o nav passa a ser filho do aside, não mais de `.book-shell`). **Estado atual do CSS (verificado em `css/styles.css`):** `.chapter-nav` é hoje o próprio elemento `sticky`, filho direto de `.book-shell`, e em `max-width: 1023px` o grid vira coluna única e `.chapter-nav` fica estática; não existe `.book-sidebar`.
*   No topo (fora de `<nav>`): o próprio `<div class="reading-mode-box" role="group" aria-label="Modo de leitura">` contém `<button type="button" class="pill-btn" data-reading-mode="iniciante" aria-pressed="true">Modo Iniciante</button>`, `<button type="button" class="pill-btn" data-reading-mode="direta" aria-pressed="false">Modo Leitura Direta</button>` (reutilizando a classe base `.pill-btn` de `css/styles.css`) e **uma única** região `.reading-mode-status[aria-live="polite"]` (seletor por classe; sem `[data-reading-mode-status]`).
*   `<nav class="chapter-nav">` fica estrutural e mantém o `.nav-heading` **dentro** do `<nav>`. `initScrollspy()` detecta `isSticky` por `getComputedStyle(nav.closest('.book-sidebar') || nav).position === 'sticky'` e elege a última `.chapter-card` com `rect.top <= 0.28 * innerHeight` (ou `#sec-licenca-ccby` quando `scrollY + innerHeight >= scrollHeight - 4`, contrato preservado de `js/book-ui.js`).
*   **Abaixo de `1024px`:** um elemento `sticky` fica limitado ao bloco do pai, e uma sidebar estática levaria a barra para fora da tela. Contrato: `.book-sidebar` vira `display: contents; position: static` (o `position: static` é necessário porque `isSticky` lê `position` de `.book-sidebar`, que assim é falso nesta faixa), de modo que `.reading-mode-box` e `.chapter-nav` sejam itens diretos do grid de `.book-shell` (que também contém `<main>`); `.book-shell` declara `grid-template-rows: minmax(var(--mode-bar-h), auto) auto 1fr;` para reservar explicitamente a altura da linha 1 acima de `.chapter-nav`; `.reading-mode-box` fica `position: sticky; top: 5px` (abaixo da `.reading-progress` fixa de 5 px; fundo opaco), ocupando a coluna 1 (`grid-column: 1; grid-row: 1 / span 3; align-self: start`), enquanto `.chapter-nav` (`grid-column: 1; grid-row: 2;`) e `main` (`grid-column: 1; grid-row: 3;`) fixam explicitamente `grid-column: 1` para evitar auto-posicionamento em coluna 2 implícita. A barra tem altura mínima `--mode-bar-h: 3rem` com botões em linha única (`white-space: nowrap`) cabendo em `390×844` sem recorte nem sobreposição a `.chapter-nav` em `scrollY = 0`. A barra cobre âncoras: dentro da media query, uma regra universal `:root [id] { scroll-margin-top: calc(var(--mode-bar-h) + 5px + 0.75rem); }` substitui as regras específicas (`:root` eleva a especificidade acima de `h4[id]`/`details[id]`; a media query vem depois das regras-base); acima da faixa vale `1.5rem` (risco (k)). Na barra compacta, a região de status é visualmente oculta (`.sr-only`), mas presente.

#### 10.2 Modo: estado derivado do DOM (sem persistência)

*   Nenhum `localStorage`/`sessionStorage`/cookie. **Estado inicial:** no HTML, todo `<details>` `nivelamento`/`aprofundamento` tem o atributo `open` e os `errata` não; o controlador recalcula `aria-pressed` na inicialização (Iniciante `true`). Todo `<details>` tem `data-details-kind="nivelamento" | "aprofundamento" | "errata"`.
*   Ação em lote: `iniciante` abre todos os `nivelamento`/`aprofundamento`; `direta` fecha todos. Erratas nascem fechadas e **nunca** são tocadas nem consideradas.
*   Após qualquer `toggle` (listener capturado no `document`) ou ação em lote, o controlador **recalcula lendo o DOM**: todos abertos → Iniciante `aria-pressed="true"`; todos fechados → Leitura Direta `aria-pressed="true"`; **misto** → ambos `false`, sem texto novo e **sem alteração** da região `aria-live`. O cálculo é idempotente, portanto não há corrida entre `click` e `toggle`. O mesmo listener chama `refreshProgress()` e `refreshSpy()`.
*   A região `aria-live` começa vazia e só recebe texto em ação em lote que alterou algo; reclique no botão ativo reaplica o lote sem novo anúncio. Textos em A.2.
*   Ctrl+F e abertura por âncora não são simuláveis em headless; ficam cobertos pelo caso "Estado misto" (A.3).

#### 10.3 Compensação de rolagem (troca em lote com `scrollY > 0`)

*   O marco visível (primeiro marco visível fora de `<details>` e fora de `[hidden]` no viewport) deve se deslocar **no máximo 2 px**; com `scrollY = 0` não há salto; no fim da página aceita-se o clamp do navegador. Necessária porque fechar blocos acima do leitor desloca o conteúdo. Algoritmo em A.2.

#### 10.4 Contrato `openTargetContainers(target)` e ordem no `DOMContentLoaded`

*   *(i) Gatilhos e ordem:* `click` em `a[href^="#"]` (síncrono, sem `preventDefault`, antes da rolagem nativa), `hashchange` e tratamento de `window.location.hash` inicial **após** `renderMath()`, `initToggleGroups()` e `initReadingMode()` (de modo que os listeners de abas e o estado inicial já estejam registrados; ao fim do `DOMContentLoaded`, chamam-se `refreshProgress()` e `refreshSpy()`), idempotente.
*   *(ii) Resolução segura:* decodificar o hash em `try/catch` (`decodeURIComponent(href.slice(1))`, tratando `URIError` como no-op) e resolver via `document.getElementById(...)` (nunca `querySelector(href)`, evitando `SyntaxError` em `href="#"`); alvo vazio, inexistente ou `null` é no-op sem erro de console.
*   *(iii) Abertura e sincronização:* alvo em `<details>` fechado define `details.open = true`; alvo em `[data-panel][hidden]` aciona o botão `[data-state="<panel.dataset.panel>"]` do mesmo `[data-toggle-group]`. Em **ambos** os casos (abertura de `<details>` ou ativação de aba oculta), executam-se de forma síncrona a sincronização do modo de leitura, `refreshProgress()` e `refreshSpy()`.
*   *(iv) Rolagem e não-aninhamento:* em `hashchange` e no hash inicial a rolagem é `target.scrollIntoView({ block: 'start', behavior: 'instant' })`, **seguida da rechamada síncrona** de `refreshProgress()` e `refreshSpy()` após o reposicionamento do viewport; no clique é a nativa. Sem `<details>` aninhados, basta abrir `target.closest('details')`.

#### 10.5 Regras de contêiner

*   Dentro de `<details>`/`<summary>`: zero `<svg>` ilustrativo (excluindo `<svg>` gerados pelo KaTeX dentro de `.katex`) e zero `<h1>..<h6>` (títulos internos usam `<p><strong>`). Na página, prosa com `max-inline-size: 72ch`. Hierarquia contínua `h1 -> h2 -> h3 -> h4 -> h5` (zero `h6`). `scroll-margin-top` em todos os alvos ancoráveis (incluindo `.stage-section[id]` e `pre[id]`).

#### 10.6 Nomenclatura do simulador

*   O rótulo `"Estágio X/6"` passa a **"Bloco X/6"** (**rótulo final**: "passo" designa os passos `0..12` da UI, e "Bloco" evita colisão com os Passos 1–4 da Fig. 1 e com o termo "Estágio", extinto). "Salto" = botão `[data-sweep-jump=N]` que vai direto ao passo `N` e interrompe a reprodução; os passos 11 e 12 só são alcançados por avançar/reproduzir. Contagens em §TP-2; tabela dos blocos em A.4. Os identificadores `stage4-ext` e `initStage4Extensions()` são **legados intencionais** e não são renomeados; toda string visível/`aria-label` com `"Estágio"` em `index.html` e `book-ui.js`, bem como comentários em `book-ui.js`, `styles.css` e `visual-check.mjs`, são atualizados.

---

### §TP-11. Contratos de Verificação, Paridade, Mutação e Mapeamento Formal

*   **Paridade Python e motores:** sem alteração de código nem redução de rigor; `#py-block-1..5` permanecem fora de `<details>`, em ordem, como únicos donos de `data-python-module="sweep-ref"`.
*   **Mutação (`npm run test:mutation`):** mantém `>= 85%` sobre os dois motores. O valor `92,77%` foi **medido localmente em `3cf9381`** (2026-11-28); o relatório não é versionado, e o contrato é o limiar de 85%.
*   **`tests/visual-check.mjs`:** valida o [Inventário canônico](#tp-2-inventário-canônico) via `CANON`, grupos de alternância, último item do nav `#sec-licenca-ccby`, `ARTICLE_COVERAGE`/`ARTICLE_OMITTED` (§TP-6), números (§TP-7), `svgContainmentProbe` filtrando `details:not([open])`, ausência de `h1..h6` e de `<svg>` não-KaTeX em `<details>` (`details svg:not(.katex svg)`) e o plano de testes de [A.3 Plano de testes](#a3-plano-de-testes-caso--ação--asserção).
*   **Sondas de ordem e vazamento:** passo fixo: clicar Modo Iniciante, abrir programaticamente as 3 erratas e então sondar dentro de `main` (nunca em `.book-sidebar`/`<nav>`), **excluindo** `.chapter-card > h3` (para que títulos de capítulo como `2.3 Matrizes $M_r$ e $M_b$...` não disparem falso positivo antes de `#niv-primos-float64`) e os descendentes de `[data-preview]` (panorama de Cap. 1.3), e aplicando em **todas** as sondas a regra de exclusão de ancestrais do marco alvo (`!el.contains(alvo) && !alvo.contains(el)` nas sondas de bloco para `data-tex`/`data-tex-block` e para `textContent` fora do bloco pai direto — ou inspecionando via `Range` o prefixo de `textContent` anterior a `alvo` quando `el` contiver `alvo`, evitando falsos negativos intra-parágrafo — e no próprio nó `<sub>` nas sondas de `innerHTML` abaixo). **Agulhas exatas:**
    *   *Antes de `#eq-8`* (`order='F'`): literais `order='F'` e `order="F"` no `textContent` e em `data-tex`/`data-tex-block`.
    *   *Antes do `<dfn data-def="W">`*: literais `idx(X,Y)`, `W[` no `textContent`, e `\mathrm{idx}`, `W_r` ou `W[` em `data-tex`/`data-tex-block`.
    *   *Antes do `<dfn data-def>` do próprio símbolo* (`Mb`, `Mr`, `eps-primo`, `Rs`): em `data-tex`/`data-tex-block`: `M_b`, `M_{b}`, `M_r`, `M_{r}`, `\varepsilon_{\text{primo}}`, `R_s`, `R_{s}`; em `textContent`: `M_b`, `M_r`, `ε_primo`, `R_s`; em `innerHTML` do trecho anterior a `alvo` em `sub.parentElement` (sondando cada nó `<sub>` em `main` que satisfaça `compareDocumentPosition(alvo) & FOLLOWING` e `!alvo.contains(sub)` — excluindo `.chapter-card > h3` e `[data-preview]` — e inspecionando, quando `sub.parentElement` ou seu bloco pai também contiver `alvo`, o prefixo de `innerHTML` que precede `alvo`, aceitando inclusive `<em>M</em><sub>b</sub>`): padrões `/M(?:\s*<\/em>)?\s*<sub>\s*b\s*<\/sub>/i`, `/M(?:\s*<\/em>)?\s*<sub>\s*r\s*<\/sub>/i`, `/R(?:\s*<\/em>)?\s*<sub>\s*s\s*<\/sub>/i` e `/(?:ε|&epsilon;|&#949;)(?:\s*<\/em>)?\s*<sub>\s*primo\s*<\/sub>/i`. O `innerText` não serve (perde o literal após o KaTeX). Os nivelamentos (`#niv-*`) não usam símbolos ainda não definidos. `[data-def="W"]` (idem `"Mb"`, `"Mr"`, `"Rs"`, `"eps-primo"`) é um atributo em um `<dfn>` único, no ponto onde o símbolo é definido; `[data-preview]` marca os parágrafos do panorama de Cap. 1.3.
*   **Rolagens programáticas** (`scrollIntoView`, `scrollTo`) usam `behavior: 'instant'` para não herdar `scroll-behavior: smooth`; os testes medem de forma síncrona. **Determinismo da rolagem nativa (âncoras):** nos casos de âncora, scrollspy e alcance estreito o harness emula `prefers-reduced-motion: reduce` (`Emulation.setEmulatedMedia`), sob o qual o CSS existente já desliga `scroll-behavior: smooth` (`html { scroll-behavior: auto }`; verificado em `css/styles.css`); o caso da barra de progresso continua com `no-preference`.
*   **Grupos de alternância** (estados na ordem do DOM; o teste exige estas listas):

| Grupo (`data-toggle-group`) | Estados (o primeiro de `mr-vs-mb` é o ativo na carga) |
| :--- | :--- |
| `multifasta-parse` | `bruto`, `fatiado` |
| `mr-vs-mb` | `mr`, `mb` |
| `svd-passos` | `passo1`, `passo2`, `passo3` |
| `stage4-ext` | `mascara`, `mr-epsilon` |

*   **Rastreabilidade documental de `formal/`** (zero alterações nos `.lean` e em `Spec.sha256`): os enunciados `*_stmt : Prop` em `formal/SWeePFormal/Spec.lean`, provados em `Proofs.lean`; refutações em `Mutations.lean` (verificadas por `audit-proof.sh`).

| Bloco formal | Enunciados `_stmt` | Vínculo na v3 |
| :-: | :--- | :--- |
| 1 | `vigesimal_bijection`, `ml_eq_213` | `#sec-palavras-espacadas` (`#eq-2`..`#eq-4`), `#errata-eq3` |
| 2 | `fortran_index_bijection`, `mask_cardinalities` | `#sec-matrizes-mr-mb` (linearização de $W$ após `#eq-8`, `#niv-column-major`), `#ext-mascara` |
| 3 | `binary_sq_dist_eq_symm_diff`, `seq_abcd_sq_dists` | `#sec-upgma` (`#niv-diferenca-simetrica`), `#sim-sweep`; `seq_abcd_sq_dists` cobre **apenas** $\lvert A \triangle B \rvert = 4$, $\lvert A \triangle C \rvert = 0$ e $\lvert A \triangle D \rvert = 12$; os pares B–C, B–D e C–D da tabela da ponte `v_sim` vêm da **medição do motor**, não de enunciado formal |
| 4 | `mb_synteny_invariance` | `#sec-alignment-free`, `#sec-matrizes-mr-mb` |
| 5 | `mr_breaks_synteny_counterexample` | `#sec-matrizes-mr-mb` (`#eq-6`, `#eq-7`), `#ext-mr-epsilon` |
| 6 | `vmap_permutation_preserves_w_dist` | `#sec-palavras-espacadas`, `#sec-projecao-jl` |
| 7 | `float64_53bit_prime_threshold` | `#sec-matrizes-mr-mb` (`#niv-primos-float64`) |
| 8 | `binary_row_sum_projection_exact` | `#sec-projecao-jl` (`#eq-9`, `#niv-vetores-rd`), `#sim-sweep` |

--------------------------------------------------------------------------------

## Alternatives Considered

### Alternativa A: Manter os cartões `#d01..#d13` e só alterar títulos e adicionar caixas de ponte

*   **Pros:** edições pontuais menores em `index.html`; dispensa atualizar seletores no `visual-check`.
*   **Cons:** custo concreto: preserva o sumário descontínuo (`1, 2, 4, 6`) e as paredes prévias de nivelamento, de modo que o leitor salta entre dois blocos distantes a cada equação, e mantém a inversão causal na abertura (`multiFASTA` antes do problema biológico).
*   **Reason for Rejection:** viola G1 (ordem causal sem inversões) e G2 (nivelamento no ponto de uso).

### Alternativa B: Tradução literal frase-a-frase do PDF intercalada com caixas didáticas

*   **Pros:** preserva a segmentação parágrafo-a-parágrafo do original e minimiza risco de distorção.
*   **Cons:** mistura duas vozes (prosa telegráfica do artigo com pausas didáticas extensas), expõe as notações conflitantes (ε, $Z_J$/$Z_i$) sem correção no fluxo principal e deixa referências mortas às *Supplementary Figs.* S1–S5, que não são reproduzidas.
*   **Reason for Rejection:** viola G1: voz única e correção de notação no texto principal só são alcançadas com prosa unificada. O risco de infidelidade é tratado por rastreabilidade (§TP-6 e §TP-7), não pela tradução literal.

### Alternativa C1: Só `<details>` nativos, sem controle global

*   **Pros:** menos código em `js/book-ui.js` e menos casos em `tests/visual-check.mjs`.
*   **Cons:** exige um clique por bloco (um por nivelamento/aprofundamento do Inventário) para abrir ou fechar tudo e não oferece leitura direta de uma só ação para quem já domina a matemática.
*   **Reason for Rejection:** não atende G2 (camadas com controle único); o custo de N cliques recai sobre o leitor.

### Alternativa C2: Remover artefatos interativos (`#ext-mr-epsilon`, `#lab-jl`, alternadores)

*   **Pros:** simplifica JS, CSS e testes.
*   **Cons:** perde as únicas demonstrações executáveis da preservação de distâncias do JL (Lab JL) e da quebra de sintenia em $M_r$ com $\varepsilon_{\text{primo}} > 0$; o texto estático não reproduz o efeito, e a v2 já entrega esses ativos com testes.
*   **Reason for Rejection:** viola G3 (preservar ativos visuais e simuladores); o valor didático é insubstituível por texto.

### Alternativa D: Incluir erratas na alternância do Modo Iniciante

*   **Pros:** o botão abrangeria literalmente todos os `<details>`.
*   **Cons:** cria dois estados de DOM sob o mesmo botão ativo (carga com erratas fechadas vs. retorno com erratas abertas) ou obriga o iniciante a ver erratas tipográficas já na primeira leitura.
*   **Reason for Rejection:** restringir o controle a `nivelamento`/`aprofundamento` mantém simetria carga ↔ retorno (G2); erratas ficam independentes e resumidas em Cap. 4.5.

### Alternativa E: Duplicar o controle em `.book-header` e `.chapter-nav`, ou iniciar com nivelamentos fechados

*   **Pros:** botão acima da dobra no desktop; menor altura vertical inicial.
*   **Cons:** dois controles idênticos empilhados em `390×844`, sincronização dupla em JS, botões de estado dentro de `<nav>`; nivelamentos fechados escondem pré-requisitos no primeiro contato.
*   **Reason for Rejection:** viola G2 e aumenta a superfície de teste; uma única instância em `<aside class="book-sidebar">`, iniciando em **Modo Iniciante**, atende desktop, mobile e iniciantes.

### Alternativa F: Livro multipágina (uma página por Parte)

*   **Pros:** páginas menores; menos DOM por carga.
*   **Cons:** quebra as âncoras cruzadas (ex.: `#guia-pratico` → `#errata-eq3`), o `scrollspy` e a busca Ctrl+F no livro inteiro, e exige navegação extra sob `file://`.
*   **Reason for Rejection:** viola G1 (leitura contínua) e G5 (abertura dual sem servidor).

### Alternativa G: Nivelamentos como glossário lateral ou página separada

*   **Pros:** texto principal mais curto; nivelamentos reutilizáveis.
*   **Cons:** reintroduz a alternância entre fontes que motivou a v3 e afasta o pré-requisito do passo que o consome.
*   **Reason for Rejection:** viola G2 (nivelamento no ponto de uso).

### Alternativa H: Estado persistente do modo (`localStorage`)

*   **Pros:** o leitor recorrente reencontra a preferência.
*   **Cons:** o armazenamento pode falhar sob `file://`, cria divergência entre leitores e o estado derivado do DOM já cobre o caso; o benefício é baixo, pois a troca custa 2 cliques.
*   **Reason for Rejection:** complexidade e falhas sob `file://` sem benefício proporcional (G5).

### Alternativa I: Selo de proveniência por Parte, em vez de por trecho

*   **Pros:** um selo por banner; menos marcação no HTML.
*   **Cons:** a Parte I mistura trechos do artigo e acréscimos do guia, e o selo único apagaria a distinção exigida pela CC BY 4.0.
*   **Reason for Rejection:** viola G1 (atribuição visível); mantém-se o selo por trecho (§TP-9).

### Alternativa J: Cobertura por revisão humana apenas, sem tokens por afirmação

*   **Pros:** menos constantes e menos casos em `tests/visual-check.mjs`.
*   **Cons:** sem regressão automática: uma afirmação pode sumir em edições futuras sem que nenhum teste falhe.
*   **Reason for Rejection:** viola G1 e G5; adota-se tokens por afirmação **mais** portão humano, pois os testes provam presença e a revisão prova fidelidade.

### Alternativa K: Estado explícito do modo, sincronizado com o DOM

*   **Pros:** a variável de estado permite lógica de UI mais direta.
*   **Cons:** introduz corrida entre `click` e `toggle` e dois lugares para divergir.
*   **Reason for Rejection:** o estado derivado do DOM é idempotente e barato (G2, G5).

### Alternativa L: Simuladores depois dos resultados

*   **Pros:** todo o conteúdo do artigo antes do material do laboratório.
*   **Cons:** trade-off pedagógico: o leitor chegaria aos resultados publicados sem ter manipulado $M$, $W$ e a projeção JL, que os simuladores tornam concretos antes dos números.
*   **Reason for Rejection:** perde o ganho de ter o método concreto antes dos resultados e dilui o G3 (simuladores como demonstração prática do Método).

### Alternativa M: Barra de modo como irmã de `.book-shell`, fora do grid no mobile

*   **Pros:** a barra sticky não depende da área de grid nem de `display: contents`.
*   **Cons:** exige o mesmo elemento em dois lugares do DOM (duplicação, como na Alternativa E) ou movê-lo via JS no `resize` (estado frágil).
*   **Reason for Rejection:** `display: contents` mantém um único elemento (G2, G5).

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **Segurança, privacidade e `file://`:** abertura direta sem *flags* permissivas e GitHub Pages (`.nojekyll`); zero requisições externas; zero gravação em `localStorage`/`sessionStorage`/cookies (estado derivado do DOM); cópia por `document.execCommand('copy')` como **caminho primário sob `file://`** (ou sem clipboard/contexto seguro), com fallback no `catch` de `navigator.clipboard.writeText`; exclusão de `node_modules/`, `reports/`, `formal/.lake/` e `tmp/` do pacote.
*   **Performance:** KaTeX local com fontes `.woff2` em Base64, executado de forma síncrona antes de `initReadingProgress()`/`initScrollspy()`; `#ext-mascara` em $O(1)$; Lab JL limitado a $u \le 500, v \le 48, N \le 30$; troca de modo em frame único com `behavior: 'instant'`; orçamento de peso derivado da base: v2 = 130,5 KiB (`133.615` bytes medidos em `3cf9381`), teto v3 `index.html <= 300 KiB` (≈ 2,3×, pela prosa integral do artigo); tempo de `renderMath()` + init `<= 1500 ms` em `390×844` (teto absoluto autossuficiente no `visual-check`, com valores de referência registrados no PR).
*   **Contenção visual e acessibilidade:** zero `<canvas>`; zero overflow horizontal (`scrollWidth <= innerWidth`) nos viewports do Inventário em ambos os modos e com erratas abertas; `max-inline-size: 72ch` seletivo; `:focus-visible` em `<summary>`; hierarquia `h1 -> h5` sem títulos nem SVGs dentro de `<details>`.

--------------------------------------------------------------------------------

## Risks & Mitigations

| Risco | Mitigação | Verificação |
| :--- | :--- | :--- |
| (a) Erro científico ou infidelidade na reescrita | Matriz de rastreabilidade (§TP-6), números (§TP-7) e erratas (§TP-8); qualidade do texto delegada ao autor, com **portões humanos ao fim da 2c (Eq. 1–9 e Partes I–II) e da 2d (Partes III–IV)** (conferência lado a lado com o PDF). **Limite aceito:** revisor único (o autor); recomendado segundo revisor (orientador) quando disponível | `ARTICLE_COVERAGE`/`ARTICLE_OMITTED` e `[data-num]` no `visual-check` (presença, não fidelidade); revisão manual registrada no PR |
| (b) Atribuição CC BY incompleta | Cap. 4.5 espelha as erratas (§TP-8) e os acréscimos (§TP-9) item a item; selos por trecho | *assert* visual de `#sec-licenca-ccby` (URL da licença, créditos, lista de modificações) |
| (c) Elementos em `<details>` fechado medem `0 × 0`; SVG colapsado | Zero `<svg>` dentro de `<details>`; sondas ignoram `details:not([open])` | `svgContainmentProbe` e estrutura |
| (d) Acoplamento do `visual-check` a contagens fixas e ids legados | Contagens executáveis em `CANON` (Inventário normativo congelado); paridade por id | caso "Paridade nav" e "Contagens estruturais" |
| (e) Acessibilidade de `<details>` e `aria-live` | `<summary>` descritivo, `:focus-visible`, anúncio só em ação em lote que mudou algo | casos "Estado misto", "Reclique idempotente" e "Leitura Direta" |
| (f) Quebra de paridade Python ao mover `<pre>` | `#py-block-1..5` fora de `<details>`, em ordem | `verify_parity.py` no portão de cada subonda |
| (g) `execCommand('copy')` é API legada | caminho primário sob `file://` (origem `null`), fallback no `catch` do clipboard | teste de cópia em `file://` |
| (h) Necessidade de reverter | v2 recuperável no commit `3cf9381` | `git show 3cf9381:...` e `git revert` |
| (i) Scrollspy com sidebar sticky (desktop) vs. estática (estreito) | `isSticky` calculado do estilo computado de `.book-sidebar` | caso "Scrollspy" em todos os viewports |
| (j) Acoplamento `<details>` ↔ âncoras | contrato `openTargetContainers` idempotente, sem aninhamento | casos "Âncoras" e "Hash inexistente" |
| (k) Barra compacta cobre âncoras; compensação sem marco | `scroll-margin-top` maior ou igual a `--mode-bar-h` + 5 px + folga (regra universal na media query); sem marco, sem compensação; exceção de fim de página | casos "Alcance estreito", "Compensação" e "Fim de página" |
| (l) Ctrl+F depende do navegador | estado derivado do DOM recalculado em `toggle` | caso "Estado misto" |
| (m) Leitor ignora erratas | o texto principal já traz a forma corrigida; erratas só documentam | revisão do autor (risco (a)) |
| (n) Peso e tempo de render do `index.html` | orçamento `<= 300 KiB` (base v2: 130,5 KiB) e `renderMath() + init <= 1500 ms` em `390×844` | caso "Orçamento" (medido e reportado; falha só acima do teto) |
| (o) `display: contents` em `.book-sidebar` pode remover o landmark `<aside>` da árvore de acessibilidade em alguns navegadores | `.reading-mode-box` mantém `role="group"` e `aria-label`, e o sumário segue em `<nav aria-label>`; nenhum dos dois depende do `<aside>` | caso "Alcance estreito" (botões acessíveis); risco aceito |
| (p) Sticky em item de grid fica limitado à área do próprio item | `.reading-mode-box` ocupa linhas do grid até o fim de `<main>` com `align-self: start` (A.1) | caso "Alcance estreito": barra visível após rolar até `#sec-projecao-jl` |
| (q) Custo de manutenção dos tokens `data-claim` atômicos (§TP-6): cada edição de prosa pode exigir ajustar `ARTICLE_COVERAGE` | custo **aceito** em favor do rigor científico pedido pelo autor; tokens atômicos dão regressão automática de cobertura (Alternativa J); não reabrir | casos "Cobertura" (A.3) |
| (r) Segurança | zero rede externa, `execCommand('copy')` só sob `file://` (ou sem clipboard), zero `localStorage`/`sessionStorage`/cookies; ver a primeira linha de [Non-Functional Requirements](#non-functional-requirements) | zero requisições externas e ausência de armazenamento no `visual-check`; teste de cópia em `file://` |
| (s) Limites de escala | orçamento de peso (`index.html <= 300 KiB`) e de render (`<= 1500 ms`); ver Performance em [Non-Functional Requirements](#non-functional-requirements) | caso "Orçamento" |

--------------------------------------------------------------------------------

## Detailed Implementation Plan

### Subondas e portões

O processo (Ondas TDD, Goldfish, `tdd-refactor-critic`) está no [Apêndice B](#apêndice-b--processo). Cada subonda commita código **e** os casos de teste que ela introduz, e termina com `npm test`, `npm run test:formal`, `verify_parity.py` e `npm run test:visual` (completo) verdes:

*   **2a** esqueleto das 4 Partes e 15 capítulos (§TP-2) **com `<aside class="book-sidebar">` (contendo `.reading-mode-box` com os dois `.pill-btn` e `.reading-mode-status`), os `<details>` vazios** (ids, kind, `<summary>` finais, `nivelamento` e `aprofundamento` com `open` inicial e erratas fechadas) e **ativos v2 movidos** (`<h4 id="eq-1..9">` com suas `.math-card`, **dividindo `#eq-8`** conforme §TP-5 para trocar `<h4 id="eq-8">` pelo HTML literal `"Equação 8 · A matriz binária <em>M<sub>b</sub></em> (<em>ε<sub>primo</sub></em> = 0)"`, reter apenas $M_b(X,Y)$ em `#eq-8` e mover `idx(X,Y)`/$W[\mathrm{idx}(X,Y)]$ para depois de `#niv-column-major`; `<header class="stage-banner stage-2">` unificado **sem** herdar o texto `"a base aleatória R_s via SVD"` do antigo Estágio 3; SVGs, exceto o `MLAKV` — cujo título `<text x="320" y="34">` é reescrito conforme `#d07` junto com as remoções de rótulos/`y="188"` — e o painel `mb` — SVG **e `<figcaption>`** — do alternador `mr-vs-mb`, editados na 2a; `mr-vs-mb` após `#eq-6`–`#eq-8` e `svd-passos` após `#eq-9`; alternadores renomeados, `#lab-jl`, `#sim-sweep`, `#parte3-extensoes` e `[data-toggle-group="stage4-ext"] .toggle-bar` (`aria-label`) já sem `"Estágio 4"`, `#py-block-1..5`, `#py-usage`, `#quadro-llm`), garantindo desde a 2a KaTeX (`katexCount >= 5` + `fontAuditProbe`), `#eq-9`, `verify_parity.py`, Lab, Simulador e a ponte `v_sim`; CSS da sidebar, `isSticky` em `initScrollspy` e reescrita do `visual-check` (§TP-11);
*   **2b** `js/book-ui.js`: modo derivado do DOM, âncoras (com ordem no `DOMContentLoaded` + `performance.mark`/`measure`), compensação, narração (`"Estágio X/6"` → `"Bloco X/6"`, zerando `"Estágio"` em `#parte-3`);
*   **2c** só prosa ao redor dos ativos já movidos, Partes I–II, `#niv-*`, `#aprf-sintenia` e erratas, com **portão humano intermediário** ao fim da subonda: o autor confere lado a lado as Eq. 1–9 e os itens das Partes I–II com o PDF (checklist registrada no PR);
*   **2d** só prosa ao redor dos ativos, Partes III–IV e Cap. 4.5, com o portão humano final do autor, que cobre as Partes III–IV (risco (a));
*   **2e** `README.md`.

**Allowlist** (únicos arquivos modificáveis): `index.html`, `css/styles.css`, `js/book-ui.js`, `tests/visual-check.mjs`, `README.md`. **Denylist** (intactos): `js/sweep-engine.js`, `js/jl-lab-engine.js`, `tests/engines.test.js`, `verify_parity.py`, `stryker.config.json`, `package.json`, `vendor/**`, `formal/**`. Este design doc é **commitado como commit-base ANTES da subonda 2a** e, a partir daí, fica **congelado** durante a implementação (exceção: precedência de `CANON`, §TP-2). **Portão git:** nenhum arquivo modificado ou não rastreado fora da allowlist, e nenhum de `node_modules/`, `reports/`, `formal/.lake/`, `tmp/`.

### Target Files to Create/Modify

#### Arquivo 1 · `index.html` *(Modify)*

*   **Rationale:** substituir os cartões FAQ por prosa editorial unificada, integrando nivelamentos, erratas, simuladores, resultados, Python, controles e contratos de verificação conforme §TP-3 a §TP-11.
*   **Proposed Changes:**
    *   Preservar o `<head>` (`vendor/katex/katex.min.css` antes de `css/styles.css`; `defer vendor/katex/katex.min.js` antes de `js/*`) e `.reading-progress` com `aria-hidden="true"`.
    *   Atualizar as pílulas do `.book-header` (Partes, Eq. 1–9 e 2 Labs; base De Pierri et al., *Scientific Reports* 10:91, CC BY 4.0).
    *   Substituir o primeiro filho de `.book-shell` por `<aside class="book-sidebar">` ([10.1](#101-book-sidebar-e-seletor-único)), contendo `.reading-mode-box` e, depois, `<nav class="chapter-nav" aria-label="Sumário do livro">` (o nav vira filho do aside), com os grupos e rótulos de §TP-4.
    *   Reescrever `<main>` nas Partes e capítulos de §TP-3 e §TP-4, com `[data-claim]` único por afirmação (§TP-6), `data-def`/`data-preview` (§TP-11) e a lista `data-omitido` em 4.5, obedecendo: hierarquia `h1 -> h5`; zero `<svg>` não-KaTeX e zero `h1..h6` em `<details>`; `<header class="stage-banner stage-2">` sem menção antecipada a $R_s$; alternadores renomeados (`multifasta-parse`, `mr-vs-mb` com `<figcaption>` e SVG de `mb` atualizados e posicionado após `#eq-6`–`#eq-8`, `svd-passos` após `#eq-9`); dividir `#eq-8` trocando `<h4 id="eq-8">` pelo HTML literal `"Equação 8 · A matriz binária <em>M<sub>b</sub></em> (<em>ε<sub>primo</sub></em> = 0)"`, mantendo apenas $M_b(X,Y)$ em `#eq-8` e movendo `idx(X,Y)`/$W[\mathrm{idx}(X,Y)]$ para após `#niv-column-major` e `<dfn data-def="W">`; manter `eq-6-fatoracao-unica` na prosa visível de Cap. 2.3 antes da Eq. 6; `h4#parte3-extensoes` (**renomeação** de `h4#stage4-extensoes`) e irmão `[data-toggle-group="stage4-ext"] .toggle-bar` (`aria-label`) sem `"Estágio 4"`, mantendo `[data-toggle-group="stage4-ext"]`, `#ext-mascara` e `#ext-mr-epsilon[hidden]`; padronizar `0%–25%` apenas onde `[Guia UFPR]`; isolar o exemplo `MLAKV` 2D em Cap. 2.2 (reescrevendo `<text x="320" y="34">` e removendo os rótulos/$M_b$/`<text y="188">` no SVG conforme `#d07`); centralizar `Float64`/53 bits em Cap. 2.3; explicitar `Q` em Cap. 3.1; `#py-block-1..5` exclusivos com `data-python-module="sweep-ref"`; números de §TP-7 em `[data-num]`; itens obrigatórios por bloco (§TP-4); quadro de atribuição completo em `#sec-licenca-ccby` (§TP-3 Cap. 4.5: todos os 13 coautores nominais, DOI `10.1038/s41598-019-55627-4`, `https://creativecommons.org/licenses/by/4.0/`, não endosso e modificações) e no `.book-footer` (De Pierri et al., DOI, `https://creativecommons.org/licenses/by/4.0/` e link para `#sec-licenca-ccby`).

#### Arquivo 2 · `css/styles.css` *(Modify)*

*   **Rationale:** suportar as Partes, `<aside class="book-sidebar">`, `<details>` acessíveis e prosa contínua (`72ch`) sem quebrar simuladores nem viewports `< 1024px`.
*   **Proposed Changes:** manter tokens, `.reading-progress`, `.table-wrapper`, `.katex-display`, `.pill-btn` e os 4 gradientes existentes das Partes (`.stage-banner` e `.stage-banner.stage-2..4`; **remover** `.stage-banner.stage-5`); criar `.book-sidebar` (sticky no desktop, `display: contents` abaixo de `1024px`, [10.1](#101-book-sidebar-e-seletor-único)); estilizar `.reading-mode-box` (barra sticky com fundo opaco, altura mínima `--mode-bar-h` abaixo de `1024px` e `grid-template-rows: minmax(var(--mode-bar-h), auto) auto 1fr`), `.reading-mode-box .pill-btn` (em linha única cabendo em `390×844`), `.reading-mode-status`, `.sr-only`, `details[data-details-kind]` (variantes explícitas para `nivelamento`, `aprofundamento` e `errata`), `summary` com `:focus-visible` e `.provenance-pill[data-provenance]` (três variantes usando os tokens existentes `--accent`, `--amber` e `--blue`); `max-inline-size: 72ch` seletivo; `scroll-margin-top` conforme [10.5](#105-regras-de-contêiner) (incluindo `.stage-section[id]` e `pre[id]`); atualizar comentários que citam "Estágio". Declarações literais em A.1.

#### Arquivo 3 · `js/book-ui.js` *(Modify)*

*   **Rationale:** modo de leitura derivado do DOM, compensação de rolagem, auto-abertura de âncoras e medição determinística de boot.
*   **Proposed Changes:**
    *   Preservar `renderMath()`, `initReadingProgress()`, `initToggleGroups()`, `initJLLab()`, `initStage4Extensions()` (identificador legado intencional) e `initCopyButtons()`.
    *   `initScrollspy()`: `isSticky` via `getComputedStyle(nav.closest('.book-sidebar') || nav).position === 'sticky'`, preservando o limiar `0.28 * innerHeight` para eleger o capítulo ativo.
    *   Modo de leitura: ações em lote e estado derivado conforme [10.2](#102-modo-estado-derivado-do-dom-sem-persistência) e compensação conforme [10.3](#103-compensação-de-rolagem-troca-em-lote-com-scrolly--0).
    *   Contrato `openTargetContainers` e ordem no `DOMContentLoaded` conforme [10.4](#104-contrato-opentargetcontainerstarget-e-ordem-no-domcontentloaded), encapsulando a rotina completa de boot em `performance.mark('sweep:init-start')` / `performance.mark('sweep:init-end')` / `performance.measure('sweep:init', 'sweep:init-start', 'sweep:init-end')`.
    *   `initSweepSimulator()`: em `buildNarration()`, renomear "Estágio X/6" para "Bloco X/6" ([10.6](#106-nomenclatura-do-simulador)) e no bloco `project` (`js/book-ui.js`, linhas ~603–605), trocar a frase final "A dimensão cai 20.000× mantendo a assinatura geométrica." por "A dimensão cai 20.000× (160.000 → 8); com v = 8 a geometria é preservada só aproximadamente — veja o Cap. 3.1.", "base quase-ortonormal R_s" por "base ortonormal R_s" e o *badge* "Projeção Ortogonal" por "Projeção ortonormal"; atualizar comentários com "Estágio" e o comentário de mapeamento de `#quadro-llm` para `#sec-licenca-ccby` em `js/book-ui.js`.

#### Arquivo 4 · `tests/visual-check.mjs` *(Modify)*

*   **Rationale:** validar a estrutura contra `CANON`, a cobertura do artigo e os estados de leitura.
*   **Proposed Changes:** `VIEWPORTS` **já existe** (Modify, sem recriar); `CANON`, `ARTICLE_COVERAGE`, `ARTICLE_OMITTED` e `NUMS` são **novos**; casos do plano A.3, cada um introduzido na subonda indicada; `svgContainmentProbe` ignora `svg.closest('[hidden], .katex, details:not([open])')`; estados: (1) carga inicial em todos os viewports do Inventário; (2) Leitura Direta com `scrollWidth <= innerWidth` em **todos os viewports do Inventário**; (3) Iniciante restaurado + erratas abertas com `scrollWidth <= innerWidth`, `fontAuditProbe` (`KaTeX_Main`/`KaTeX_Math`, `0` erros), `katexCount === texCount` e `innerText` sem escapes LaTeX; Lab JL, Simulador, cópia Python em `file://`, rodapé ativando `#sec-licenca-ccby`, medição de orçamento (`index.html <= 300 KiB` e `performance.getEntriesByName('sweep:init')[0].duration <= 1500 ms`) e a ponte `v_sim`; atualizar comentários com "Estágio" e o comentário de cabeçalho sobre "4 resoluções desktop" para "viewports do Inventário".

#### Arquivo 5 · `README.md` *(Modify)*

*   **Rationale:** sincronizar a jornada do livro, os modos de leitura, a licença e o backlog com a v3.
*   **Proposed Changes:** atualizar a tabela de estrutura **apontando para `CANON` em `tests/visual-check.mjs`, sem repetir contagens** e **sem** usar as palavras `"Estágio"` ou `"Alerta"` (verificação em A.3), documentar o seletor de modo, a atribuição CC BY 4.0, a abertura dual (`file://` e GitHub Pages), os scripts de verificação e manter o backlog completo em *Melhorias Futuras* (superconjunto dos itens de Future Improvements deste documento).

### Verification Plan

*   **Provas formais (`npm run test:formal`):** saída `0` com `Spec.sha256` inalterado, `lake build` limpo, zero tokens proibidos e `#check`/`#print axioms` aprovados para os enunciados do Inventário e as refutações de `Mutations.lean`.
*   **Testes unitários (`npm test`):** contagem do Inventário aprovada (`ℹ tests N`), sem ignorados.
*   **Paridade (`uv run --with numpy --with scipy python3 verify_parity.py`):** saída `0`, concordância `<= 1.0e-06` em `M_b`, `M_r` (`0.5`), `["MLAKVMLAKV"]` e rejeição simétrica de `f_inverse`, nos blocos de Cap. 4.4.
*   **Mutação (`npm run test:mutation`):** escore global `>= 85%` com `thresholds.break = 85` preservado (referência: 92,77% medido localmente em `3cf9381`, relatório não versionado).
*   **Visual (`npm run test:visual`):** aprovação integral, sem `--allow-file-access-from-files`, zero requisições externas, fontes KaTeX carregadas e todos os casos de A.3.
*   **Repositório limpo:** portão git da allowlist/denylist acima.
*   **Critério de sucesso não automatizado (checklist de aceite do autor):** um leitor em onboarding (e o autor na revisão de aceite) lê o livro em Modo Iniciante **sem abrir o PDF** e consegue explicar: (1) por que *alignment-free*; (2) como `11011` vira $(X,Y)$; (3) $M_b$ vs. $M_r$; (4) por que $W \cdot R_s$ preserva distâncias (com o Lema JL e sem tomar `v_sim = 8` como garantia); (5) quando o SWeeP não se aplica. O resultado é registrado no PR.

--------------------------------------------------------------------------------

## Additional Resources

*   **Artigo original (CC BY 4.0):** De Pierri et al., *Scientific Reports* 10:91, 2020, DOI [`10.1038/s41598-019-55627-4`](https://doi.org/10.1038/s41598-019-55627-4). Cópia local do autor (fora do repositório): `s41598-019-55627-4-sweep-ufpr.pdf`.
*   **Documento de design anterior (v2):** `git show 3cf9381:docs/designs/sweep-interactive-book.md`.
*   **Registro externo de trabalho (não necessário para a leitura):** brief de conceitos mantido fora do repositório pelo autor.

--------------------------------------------------------------------------------

## Future Improvements

*(Backlog de alto nível; o backlog completo, com polimentos e métricas alternativas, vive no `README.md`.)*

*   Avaliação empírica com questionário estruturado aplicada a novos alunos do laboratório após leitura autossuficiente da v3.
*   Reprodução interativa opcional dos dois estudos de caso completos (árvores, taxonomia e análises por grupo).
*   Extensão opcional de `formal/` com Mathlib4 (concentração esférica, existência da SVD real, cotas probabilísticas do Lema JL).

--------------------------------------------------------------------------------

## Apêndice A — Detalhes de implementação

Detalhes movidos do corpo do Technical Plan; o corpo mantém os contratos e invariantes.

### A.1 Declarações CSS literais

*   **Grade desktop em 3 colunas (simuladores sem rolagem em `>= 1280×720`):** `.book-shell` passa a acomodar `[.book-sidebar] | [<main>] | [.sim-controls-rail]` em `>= 1280px`: `max-inline-size: 1560px; grid-template-columns: 250px minmax(0, 1fr) 265px; gap: 1.5rem;` em `>= 1440px`, e `max-inline-size: 100%; grid-template-columns: 215px minmax(0, 1fr) 240px; gap: 1rem;` em `1280px..1439px`. A 3ª coluna `.sim-controls-rail` (`position: sticky; inset-block-start: 1.25rem; max-block-size: calc(100vh - 2.5rem);`) permanece reservada no grid para evitar *layout shift*, ficando oculta (`opacity: 0; visibility: hidden; pointer-events: none;`) sempre que `data-active-sim=""` e visível apenas enquanto `[data-widget="jl-lab"]` ou `[data-widget="sweep-sim"]` estiver no viewport. Em `<= 1279px`, `.book-shell` retorna a 2 colunas (`225px minmax(0, 1fr)`), `.sim-controls-rail` recebe `display: none` e os controles reocupam `[data-sim-slot]` inline. Apenas em `<= 1023px` `.charts-grid` e `.sim-grid-2` colapsam para 1 coluna (mantendo 2 colunas em `1024×768`).
*   **Orçamento de altura dos simuladores (`>= 1280×720`):** em `[data-widget="sweep-sim"]`, os peptídeos `Pep 1` e `Pep 2` ficam lado a lado em `.pep-strips-row`, e todos os 5 painéis visuais (Peptídeos, `M_b`, `W_s`, Matriz `4×4`, UPGMA) compartilham alturas máximas proporcionais via `clamp(...)` para caberem integralmente em `<= 720 px` sem rolagem vertical nem horizontal enquanto controles e `.sim-narration` ficam na `.sim-controls-rail`. O mesmo vale para `[data-widget="jl-lab"]` (KPIs + 2 gráficos SVG no centro; 4 sliders + presets no trilho direito).
*   `.book-sidebar` (desktop): `position: sticky; inset-block-start: 1.25rem; max-block-size: calc(100vh - 2.5rem); display: flex; flex-direction: column; gap: 0.75rem; min-inline-size: 0;`.
*   `.chapter-nav` (desktop): `position: static; max-block-size: none; min-block-size: 0; flex: 1 1 auto; overflow-y: auto;`.
*   `.sr-only`: `position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;`.
*   `.stage-banner`: manter `.stage-banner` (Stage 1) e `.stage-banner.stage-2..4` já definidos em `css/styles.css:245-264`, removendo apenas `.stage-banner.stage-5`.
*   `.reading-mode-box` (base/desktop, reutilizando `.pill-btn` existente): `background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 0.75rem; box-shadow: var(--shadow); display: flex; flex-wrap: wrap; gap: 0.45rem;`. `.reading-mode-box .pill-btn`: `flex: 1 1 auto; font-size: 0.78rem; padding: 0.32rem 0.6rem;`. `.reading-mode-status`: `flex: 1 0 100%; font-size: 0.76rem; color: var(--ink-muted);`.
*   `details[data-details-kind]` (variantes explícitas): `border: 1px solid var(--border); border-radius: var(--radius); padding: 0.75rem 1rem; margin-block: 0.9rem; background: var(--bg-soft);`; `details[data-details-kind="aprofundamento"]`: `border-color: var(--blue); background: var(--blue-soft);`; `details[data-details-kind="errata"]`: `border-color: var(--amber); background: var(--amber-soft);`; `details[data-details-kind] > summary`: `cursor: pointer; font-weight: 700; list-style: revert;`; `details[data-details-kind] > summary:focus-visible`: `outline: 2px solid var(--accent); outline-offset: 2px;`.
*   `.provenance-pill`: `display: inline-flex; align-items: center; font-size: 0.72rem; font-weight: 700; padding: 0.12rem 0.5rem; border-radius: 999px; border: 1px solid var(--border); margin-inline-end: 0.4rem;`; `.provenance-pill[data-provenance="artigo"]`: `background: var(--accent-soft); color: var(--accent); border-color: var(--accent);`; `.provenance-pill[data-provenance="corrigido"]`: `background: var(--amber-soft); color: var(--amber); border-color: var(--amber);`; `.provenance-pill[data-provenance="guia"]`: `background: var(--blue-soft); color: var(--blue); border-color: var(--blue);`.
*   `:root { --mode-bar-h: 3rem; }`. Em `@media (max-width: 1023px)` (declarada **depois** das regras-base): `.book-sidebar { display: contents; position: static; }`; `.chapter-nav { position: static; max-block-size: none; overflow-y: visible; grid-column: 1; grid-row: 2; }`; `main { grid-column: 1; grid-row: 3; }`; `.reading-mode-box { position: sticky; top: 5px; z-index: 20; grid-column: 1; grid-row: 1 / span 3; min-block-size: var(--mode-bar-h); align-self: start; flex-wrap: nowrap; align-items: center; padding: 0.4rem 0.6rem; background: var(--bg-card); border: 1px solid var(--border); box-shadow: var(--shadow); }`; `.reading-mode-box .pill-btn { white-space: nowrap; }`; `.reading-mode-status` recebe as mesmas declarações de `.sr-only`.
*   Área de grid do box (risco (p)): em `max-width: 1023px`, `.book-shell { grid-template-rows: minmax(var(--mode-bar-h), auto) auto 1fr; }` (linha 1 reservada com altura mínima `--mode-bar-h` para impedir colapso a `0px` e sobreposição em `.chapter-nav` no `scrollY = 0`; linha 2 para `.chapter-nav`; linha 3 para `main`). A barra ocupa visualmente só a linha 1 (`align-self: start`), mas sua área de `sticky` cobre toda a coluna 1 (`grid-column: 1; grid-row: 1 / span 3;`), enquanto `.chapter-nav` e `main` também declaram `grid-column: 1` (nenhuma coluna 2 implícita é criada); o caso "Alcance estreito" valida ambos (`nav` em `scrollY = 0` e alvos rolados).
*   `:root [id] { scroll-margin-top: 1.5rem; }` nas regras-base (cobrindo de forma simétrica `.stage-section[id]`, `.stage-banner`, `.chapter-card`, `h4[id]`, `[data-panel][id]`, `[id^="eq-"]`, `pre[id]`, `details[id]` e `[data-details-kind] [id]`); em `max-width: 1023px`, a regra universal passa a `:root [id] { scroll-margin-top: calc(var(--mode-bar-h) + 5px + 0.75rem); }`. A `.reading-progress` fixa (5 px, `z-index: 60`) fica acima da barra (`top: 5px`, `z-index: 20`).
*   `max-inline-size: 72ch` em `.chapter-card > p, .chapter-card > ul, .chapter-card > ol`, `details` e `.callout` (se usado para notas breves, como a nota de escopo em 4.1); 100% em `.stage-banner`, `.sim-narration`, `.lab-panel`, `.table-wrapper`, `.figure-card`, `.code-card`, `.math-card`.

### A.2 Algoritmos e textos do controlador

*   **Compensação de rolagem:** só executa quando `window.scrollY > 0` (se `scrollY === 0`, não altera a posição). Varrer os marcos (`header.stage-banner, .chapter-card > h3, h4[id], .math-card, .lab-panel, .code-card, .figure-card, .table-wrapper, .chapter-card > p`) em ordem de documento; marco = **primeiro** candidato fora de `<details>` e fora de `[hidden]` (`!el.closest('details, [hidden]')`) com `rect.width > 0 && rect.height > 0 && 0 <= rect.top && rect.top < innerHeight` (filtrando painéis ocultos `.toggle-panel[hidden]` onde `rect.top === 0`), com **fallback** para o primeiro candidato com `rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight` quando nenhum tiver `rect.top >= 0` (ex.: dentro de um `.lab-panel` alto em `390×844`; a fórmula abaixo vale identicamente para `before < 0`). Medir `before` antes do lote, alterar `open` de forma síncrona, medir `after` (`getBoundingClientRect()`) e ler o `window.scrollY` **após** alterar `open` (respeitando eventual clamp automático do navegador ao encolher o documento), restaurar com `window.scrollTo({ top: scrollY + (after - before), behavior: 'instant' })` e, em seguida, chamar `refreshProgress()` e `refreshSpy()`. Sem marco, sem compensação. **Fim de página:** se o `scrollY` máximo após o lote for menor que o alvo, aceita-se o clamp e o teste verifica `scrollY === maxScroll`; a tolerância geral é `<= 2 px`.
*   **Anúncios** (somente em ação em lote que mudou algo): *"Modo Iniciante ativado: nivelamentos abertos"* / *"Modo Leitura Direta ativado: nivelamentos recolhidos"*.
*   **Acoplamento contextual dos simuladores (`initSimulatorRail()`):** controla `[data-sim-deck="jl-lab"]` e `[data-sim-deck="sweep-sim"]` sob `matchMedia('(min-width: 1280px)')`. Abaixo de `1280 px`, devolve cada deck para seu `[data-sim-slot]` inline no topo do widget; em `>= 1280 px`, move ambos para `.sim-controls-rail` e usa `IntersectionObserver` + recálculo por `requestAnimationFrame` para exibir apenas o simulador com maior interseção vertical visível (`>= 60 px` e `>= 12%` da altura), ocultando a barra (`data-active-sim=""`, `aria-hidden="true"`) fora dos simuladores.
*   **Nomes sugeridos:** `renderMath()`, `openTargetContainers()`, `refreshProgress()`, `refreshSpy()`, `initSimulatorRail()`; o contrato é o comportamento (§TP-10).

### A.3 Plano de testes (caso → ação → asserção)

Cada caso é escrito e commitado, com o código que o satisfaz, na subonda indicada (§TP-11 e Apêndice B). Na 2a, as asserções v2 do `visual-check` (5 estágios, 19 cards/links, grupos `d01`/`d08`/`d11`, `#quadro-llm` no rodapé) são removidas e substituídas pelos casos de estrutura, `CANON`, alternâncias e overflow no modo inicial.

| Caso | Ação | Asserção | Subonda |
| :--- | :--- | :--- | :-: |
| Contagens estruturais | carga inicial | Partes, capítulos, ids `#niv-*`/`#aprf-*`/`#errata-*`, grupos de alternância, `details details === 0` e zero `<svg>` não-KaTeX em `<details>` (`details svg:not(.katex svg)`) iguais a `CANON`; em `2a`, zero ocorrência de `"Estágio"` em `#parte3-extensoes` e no `aria-label` de `[data-toggle-group="stage4-ext"] .toggle-bar`; após `2d`, zero `"Estágio"` em `document.body.textContent` e `document.querySelectorAll('[aria-label*="Estágio" i]').length === 0` | 2a |
| Paridade nav | comparar ids | `.chapter-nav a[href]` ↔ `.chapter-card[id]` 1-para-1 | 2a |
| Overflow e SVG | viewports do Inventário, modo inicial, erratas abertas | `scrollWidth <= innerWidth`; zero `<svg>` 0×0 | 2a |
| Grupos de alternância | ordem do DOM de `[data-state]` | listas da tabela de grupos (§TP-11) | 2a |
| Ordem das Partes | `compareDocumentPosition` | `#sec-resultados-artigo` depois de `#sim-sweep` e antes de `#sec-python` | 2a |
| Rodapé no scrollspy | rolar até o fim da página | `.chapter-nav a[href="#sec-licenca-ccby"]` tem `.active` e `aria-current="true"` | 2a |
| Ativos v2 retidos | interagir com `#lab-jl`, `#sim-sweep` (`0..12`, salto `6`), `#ext-mascara`, `#ext-mr-epsilon` e `[data-copy-target]` em `file://` | mesmas invariantes funcionais da v2 preservadas desde a movimentação dos blocos | 2a |
| Ponte `v_sim` | `SWeePEngine` exposto | sequência de conjuntos de membros fundidos e alturas, conforme o critério do Cap. 3.1 | 2a |
| Alcance estreito | `coldLoad()` limpo em `390×844` (com `prefers-reduced-motion: reduce` emulado); verificar `scrollY = 0`; rolar até `#sec-projecao-jl`; navegar para `#sec-projecao-jl`, `#eq-9` e `#ext-mascara` | em `scrollY = 0`, `nav.getBoundingClientRect().top >= barra.getBoundingClientRect().bottom`; dois botões dentro do viewport e clicáveis; zero overflow; `getComputedStyle(.book-sidebar).position === 'static'` e `display === 'contents'` (equivalente a `isSticky` falso); em cada alvo, `target.getBoundingClientRect().top >= barra.getBoundingClientRect().bottom` | 2a |
| Leitura Direta | clicar `direta` nos viewports do Inventário | todos `niv`/`aprf` fechados; erratas inalteradas; `aria-pressed` `direta=true`, `iniciante=false`; `scrollWidth <= innerWidth` em todos os 6 viewports | 2b |
| Iniciante | clicar `iniciante` | todos `niv`/`aprf` abertos; `aria-pressed` `iniciante=true` | 2b |
| Estado misto | abrir 1 `niv` manualmente | ambos `aria-pressed=false`; `textContent` da região `.reading-mode-status` inalterado | 2b |
| Errata isolada | abrir uma errata | `aria-pressed` e região `aria-live` inalterados | 2b |
| Reclique idempotente | clicar no botão ativo | estado igual; sem novo anúncio; região vazia na carga | 2b |
| Compensação | o próprio teste injeta um `div` de altura conhecida (ex.: 400 px) em 3 `<details>` `nivelamento` abertos (Red real mesmo sem a prosa da 2c); rolar para o interior de um capítulo (`scrollY > 0`, com seu `h3` já acima de `0.28 * innerHeight` e longe do fim de página, inclusive sobre Partes II–III onde existem `[data-panel][hidden]`), trocar modo | deslocamento do marco `<= 2 px` | 2b |
| Fim de página | mesma injeção de `div` de 400 px em 3 `<details>`; trocar modo com `scrollY` no máximo | `scrollY === maxScroll` | 2b |
| Sem salto | mesma injeção de `div` de 400 px em 3 `<details>`; `scrollY = 0`, trocar modo | `scrollY` permanece 0 | 2b |
| Scrollspy | após a troca (no mesmo cenário de interior de capítulo em que `marco` pertence a esse capítulo e não está na fronteira de `0.28 * innerHeight`) | link ativo = capítulo do `marco` | 2b |
| Hash inexistente | `#nao-existe` e `#%E0%A4%A` | zero erros de console | 2b |
| Âncoras | `#errata-eq3`, `#niv-column-major`, `#ext-mascara`, `#ext-mr-epsilon` (`hidden` desde `2a`), via `<a href>` (em `2b`, antes da prosa de `2d`, usando `<a href>` temporário injetado pelo teste), `hashchange` e hash inicial no carregamento | contêiner/aba aberto, alvo visível e `refreshProgress()`/`refreshSpy()` atualizados | 2b |
| Narração | iterar passos `0..12`, lendo `#parte-3` e a única `.sim-narration` em cada passo | zero ocorrência de `"Estágio"` em `#parte-3`; todos contêm "Bloco" ("Bloco X/6"); no passo 8, o texto "A dimensão cai 20.000× (160.000 → 8); com v = 8 a geometria é preservada só aproximadamente — veja o Cap. 3.1"; demais números fixos (`0,015718`) preservados; nenhum texto contém "quase-ortonormal" e o *badge* do passo 8 contém "Projeção ortonormal" | 2b |
| Equações | `#eq-1`..`#eq-9` | todas existem, KaTeX renderizado, ordem crescente no DOM | 2c |
| Ordem causal | `compareDocumentPosition` | ordens do CUJ 2, `#eq-8` < `#niv-column-major` < `[data-def="W"]` e `#sec-matrizes-mr-mb` < `#aprf-sintenia` | 2c (Partes I–II) |
| Vazamento | clicar Iniciante, abrir as 3 erratas, sondar `main` (excluindo `.chapter-card > h3`, `[data-preview]` e ancestrais do `<dfn>`; para `textContent` intra-bloco e `<sub>`/`innerHTML`, testar prefixo anterior a `alvo` via `Range`/fatiamento e `!alvo.contains(sub)` no próprio `<sub>` — §TP-11) | `order='F'`/`order="F"` ausentes antes de `#eq-8`; `idx(X,Y)`/`W[` ausentes antes de `<dfn data-def="W">`; cada símbolo (`R_s`, `M_b`, `M_r`, `ε_primo` e suas formas `<sub>`) ausente antes do seu `<dfn data-def>` | 2c |
| Cobertura (Partes I–II) | `data-claim` | cada token de 1.x e 2.x presente exatamente nos capítulos declarados **já existentes** (tokens multi-Parte: só os capítulos das Partes I–II) | 2c |
| Números (Partes I–II) | `[data-num]` | `textContent` normalizado igual ao valor de §TP-7 (Cap. 1.3, 2.2 e 2.4) | 2c |
| Cobertura (Partes III–IV) e Atribuição | `data-claim`, `data-omitido` e `#sec-licenca-ccby` | verificação **completa**: tokens de 3.x e 4.x, inclusive os multi-Parte, presentes onde declarados; `data-omitido` igual a `ARTICLE_OMITTED`; `#sec-licenca-ccby` exibe os 13 coautores nominais (§TP-3 Cap. 4.5), `https://creativecommons.org/licenses/by/4.0/`, declaração de não endosso e modificações | 2d |
| Números (Partes III–IV) | `[data-num]` | valores de §TP-7 (Cap. 3.1 e 4.x) | 2d |
| Orçamento | `index.html` e render em `390×844` | `index.html <= 300 KiB`; `performance.getEntriesByName('sweep:init')[0].duration <= 1500 ms` no headless em `390×844` (reportado no log e no PR; falha só acima do teto) | 2d |
| README | leitura de `README.md` | referencia `CANON`/`npm run test:visual`; ausência das palavras `"Estágio"`, `"Alerta"` e de contagens numéricas proibidas (`/\b(4\s+Partes\|15\s+cap[íi]tulos\|19\s+cap[íi]tulos\|5\s+est[áa]gios)\b/i`) | 2e |
| Simuladores sem rolagem (`>= 1280×720`) | em `1280×720`, `1440×900` e `1920×1080`, rolar para texto, `[data-widget="jl-lab"]` (padrão e presets) e `[data-widget="sweep-sim"]` (todos os 4 casos, passos `0..12` e após clique `f⁻¹`); também testar `1024×768`, `768×1024` e `390×844` | fora dos simuladores, `.sim-controls-rail` fica oculta (`data-active-sim=""`, `aria-hidden="true"`); sobre cada simulador, o deck correto acopla na barra direita sem sobrepor `<main>` e tanto o widget central quanto `.sim-controls-rail` cabem 100% dentro do viewport (`height <= innerHeight`, `scrollWidth <= clientWidth`, `scrollHeight <= clientHeight + 2`); em `< 1280px`, `.sim-controls-rail` fica `display: none` com controles inline no widget e zero overflow | — |

### A.4 Máquina do simulador (blocos de narração)

O simulador tem 13 passos de UI (`0..12`) agrupados em 6 blocos (§TP-2; derivados de `getStepState` e `buildNarration`).

| Bloco de narração | Passos da UI | Etapa (`st.stage`) | Conteúdo | Salto |
| :-: | :-: | :--- | :--- | :-: |
| 1/6 | 0–5 | `scan` | leitura das 6 janelas (varredura com a máscara `11011`) | `0` |
| 2/6 | 6 | `matrix` | matriz esparsa binária $M_b$ | `6` |
| 3/6 | 7 | `hdv` | vetor $W$ (`order='F'`) | `7` |
| 4/6 | 8 | `project` | projeção $W_s = W R_s$ | `8` |
| 5/6 | 9 | `distances` | matriz de distâncias euclidianas | `9` |
| 6/6 | 10–12 | `upgma` | fusões UPGMA 1/3 a 3/3 | `10` |

--------------------------------------------------------------------------------

## Apêndice B — Processo

### B.1 Termos

**Goldfish** = rodada de revisão adversária por revisores independentes sem memória das rodadas anteriores. **Ondas TDD** = ciclo `Red` (teste falhando) → `Green` (implementação mínima) → `Critic` (revisão) → `Audit` (portão final). **Subonda** = divisão incremental `2a–2e` que executa `Red` → `Green` antes da Onda final `Critic` e `Audit`. **`tdd-refactor-critic`** = subagente somente-leitura que revisa a refatoração aplicando KISS/YAGNI.

### B.2 Ondas TDD

1.  **Ondas `Red` e `Green` intercaladas por subonda (`2a–2e`):** em cada subonda listada em [Subondas e portões](#subondas-e-portões), primeiro escrevem-se os novos casos em `tests/visual-check.mjs` (A.3), demonstrando falha **`Red`** local; em seguida implementa-se o código mínimo (`Green`) até passar `npm test`, `npm run test:formal`, `verify_parity.py` e `npm run test:visual` (completo, sem filtro), finalizando com o **commit conjunto** de testes e código da subonda.
2.  **Onda final — `Critic` e `Audit`:** após a subonda `2e`, executar `tdd-refactor-critic` sobre CSS/HTML/JS/testes e, em sequência, os portões finais `npm run test:formal`, `npm test`, `verify_parity.py`, `npm run test:mutation`, `npm run test:visual` e o portão git.

--------------------------------------------------------------------------------

*Drafted with EGM*
