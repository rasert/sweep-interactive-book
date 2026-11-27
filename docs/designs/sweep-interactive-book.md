# SWeeP Interactive Book — Documento de Design

*   **Author:** Jackson Diógenes Neves Mourão
*   **Status:** Proposed
*   **Date:** 2026-11-27

--------------------------------------------------------------------------------

## Overview

O **SWeeP Interactive Book** (*Spaced Words Projection Interactive Book*) é um livro didático interativo em página única (HTML, CSS e JavaScript puro) projetado para estudo individual em desktop, funcionando 100% offline via abertura direta do arquivo pelo protocolo `file://`, sem servidor local, sem bibliotecas externas e sem `node_modules`. O projeto será construído em um repositório independente (`/home/rasert/workspace/sweep-interactive-book`) para tornar acessível o algoritmo do artigo *SWeeP: representing large biological sequences datasets in compact vectors* (De Pierri et al., *Scientific Reports* 10:91, 2020, DOI `10.1038/s41598-019-55627-4`).

O livro atende um leitor que parte apenas de matemática básica e aprende por meio de visualizações passo a passo, conduzindo-o em duas metades sequenciais até que seja capaz de ler todas as equações do artigo original, explicar o método e implementá-lo em Python:

1.  **Metade 1 — Intuição Biológica, Geometria Visual e Laboratórios Interativos:** Reorganiza os 13 conceitos-chave que bloqueiam a leitura do artigo (`#d01`–`#d13`) em uma cadeia causal de 4 atos, partindo de arquivos de sequências de proteínas (*multiFASTA*) até a reconstrução de uma árvore filogenética. Combina ilustrações vetoriais em SVG inline com dois módulos interativos controlados manualmente: um **Laboratório Interativo de Alta Dimensão** (para construir intuição sobre vetores ortogonais e o Lema de Johnson-Lindenstrauss, `JL`) e um **Simulador SWeeP Passo a Passo** no estilo *StatQuest* (explicações visuais incrementais sobre exemplos numéricos reduzidos) operando sobre 4 casos curados fixos.
2.  **Metade 2 — Implementação em Python e Quadro de Fronteira com LLMs:** Traduz o fluxo validado na Metade 1 para Python 3 com `numpy` e `scipy`, parametrizado para operar tanto na escala de produção ($600$ dimensões) quanto na escala compacta dos 4 casos curados ($v_{\text{sim}} = 8$), e encerra com um quadro comparativo curto diferenciando vetores SWeeP de representações contextuais de Modelos de Linguagem (*Large Language Models* — `LLMs`, como Qwen e GPT) e Modelos de Linguagem de Proteínas (*Protein Language Models* — `pLMs`, como ESM-2).

## The Problem

Ler e implementar o algoritmo SWeeP a partir do artigo original apresenta cinco barreiras concretas para um estudante com base apenas em matemática elementar:

1.  **Cadeia de pré-requisitos não linearizada:** O artigo pressupõe domínio simultâneo de termos de bioinformática (*multiFASTA*, alinhamento de sequências, baixa identidade, matrizes de substituição chamadas de *replacement arrays*, *k-mers*, árvores filogenéticas) e de álgebra linear e teoria dos números (base vigesimal, Teorema Fundamental da Aritmética, vetores ortogonais, base aleatória quase-ortonormal, Decomposição em Valores Singulares — `SVD`, e Lema de Johnson-Lindenstrauss). Sem ordenação causal progressiva, o leitor tenta compreender a projeção antes de entender por que ela existe.
2.  **Contra-intuição geométrica da alta dimensão:** No espaço 2D ou 3D cotidiano, vetores aleatórios raramente são perpendiculares e projeções planas distorcem distâncias. Em centenas ou milhares de dimensões, vetores sorteados sob distribuição normal padrão $\mathcal{N}(0, 1)$ concentram-se perto de $90^\circ$, e projeções aleatórias para $v$ dimensões preservam distâncias relativas dentro de uma banda controlada conforme $v$ cresce. Um único simulador em dimensão baixa sobre poucos peptídeos não revela esses dois efeitos, exigindo um laboratório dedicado de variação dimensional.
3.  **Erratas e armadilhas notacionais no artigo publicado:** O PDF original ([s41598-019-55627-4-sweep-ufpr.pdf](file:///home/rasert/workspace/SecondBrain/_anexos/s41598-019-55627-4-sweep-ufpr.pdf), implementado originalmente em `MATLAB`) contém obstáculos que travam a leitura e induzem erros de código:
    *   **Equação 3 (p. 3):** imprime $V(S_q - 1)$ em vez de $(V(S_q) - 1)$, embora o exemplo numérico seguinte ($f(\text{ML}) = 213$) comprove a segunda forma, usando mapeamento `V` não alfabético (1 a 20), indexação *1-based* e ordenação *little-endian* ($20^0$ no primeiro resíduo).
    *   **Grafia e papel da SVD (p. 4):** grafa *Single Value Decomposition* (em vez de *Singular Value Decomposition*), chama a matriz aleatória $B$ ($u \times v$) de "vetor aleatório" e aplica SVD econômica sobre $B$ para gerar a base ortonormal $R_s = U$ — não sobre os dados $W$.
    *   **Notação de $\varepsilon$, estabilidade de $M_r$ e correlação $r = 0{,}98$ (pp. 3 e 9):** o artigo usa $\varepsilon$ nas Eq. 6–8 para o expoente de primos na matriz reversível $M_r$ (aqui designado $\varepsilon_{\text{primo}}$), criando conflito visual quando combinado à notação padrão $\varepsilon_{\text{JL}}$ do Lema de JL; omite que o produto direto de primos estoura `Float64`; e relata $r = 0{,}98$ ($p < 0{,}01$) entre matrizes de distâncias obtidas de $W_s$ ($600$ dimensões) e $W$ ($160.000$ dimensões), não entre a matriz binária $M_b$ e $M_r$.
    *   **Fronteiras de concatenação (p. 2):** exige ignorar delimitadores entre proteínas de um *multiFASTA* e descartar janelas que contenham resíduos não-canônicos (`X`, `B`, `Z`, `*`).
4.  **Abismo de escala entre didática e produção:** No SWeeP com máscara `11011` (que seleciona 2 resíduos antes e 2 resíduos depois de uma posição central ignorada, gerando $20^2 = 400$ pares possíveis em cada bloco), a matriz $M$ tem $400 \times 400 = 160.000$ entradas e a matriz aleatória $B$ de $160.000 \times 600$ exige $\approx 768\text{ MB}$ apenas para armazenamento em `Float64` (e $\approx 2\text{–}3\text{ GB}$ de RAM durante a SVD), inviabilizando executar essa escala ao vivo no navegador ou inspecionar vetores de 600 posições em um tutorial visual.
5.  **Restrições de execução 100% offline via `file://`:** Navegadores modernos bloqueiam `fetch()`, `<script type="module">`, Web Workers externos e frequentemente rejeitam `navigator.clipboard.writeText()` sob origem `null` (`file://`), exigindo arquitetura estática sem servidor nem `node_modules`, aliada à verificação automatizada de paridade matemática e integridade visual.

## Goals

*   **G1 — Domínio conceitual progressivo:** Conduzir um leitor com base em matemática básica pelos 13 conceitos (`#d01`–`#d13`) e pelos 4 alertas factuais do artigo SWeeP, permitindo ler o artigo sem travar e explicar o algoritmo ponta a ponta.
*   **G2 — Execução 100% offline em desktop (`file://`):** Garantir abertura direta de `index.html` no navegador em resoluções desktop ($\ge 1024\text{ px}$), sem servidor local, sem CDN, sem dependências remotas, sem `node_modules` e sem depender de `localStorage`.
*   **G3 — Renderização vetorial e controles manuais:** Entregar toda a parte gráfica exclusivamente em SVG inline (sem `<canvas>`), sem animações em loop contínuo obrigatório, utilizando alternância declarativa de estados em diagramas pontuais (`#d01`, `#d08`, `#d11`), controles paramétricos contínuos no Laboratório JL e controles discretos passo a passo (`Passo anterior`, `Próximo passo`, `Reproduzir/Pausar`, `Reiniciar`, seletores) no Simulador SWeeP.
*   **G4 — Dois módulos interativos com motores UMD puros:** Isolar a lógica matemática em exatamente dois módulos no padrão *Universal Module Definition* (`UMD`, permitindo carregamento clássico em `file://` e importação direta em `Node >= 22.4`): `jl-lab-engine.js` e `sweep-engine.js` (com agrupamento UPGMA integrado).
*   **G5 — Código Python idiomático e paridade verificada:** Fornecer na Metade 2 blocos progressivos em Python (`numpy` e `scipy.sparse`) com botão de cópia funcional em `file://` e validar por script obrigatório (`verify_parity.py`) que os blocos Python exibidos no HTML (parametrizados em $v_{\text{sim}} = 8$, mantendo `v = 600` documentado para produção) produzem os mesmos vetores projetados $W_s$, distâncias e alturas UPGMA dos 4 casos curados do motor JS.
*   **G6 — Verificação automatizada completa sem dependências npm:** Aprovar todos os testes unitários (`node --test`), checagem de paridade Python–JS e auditoria headless via *Chrome DevTools Protocol* (`CDP`, em `tests/visual-check.mjs`) nos viewports `1024×768`, `1280×720`, `1440×900` e `1920×1080` com zero requisições externas, zero erros de console, zero overflow horizontal e zero textos SVG fora do `viewBox`.

## Non-Goals

*   Upload, edição livre ou parsing interativo de arquivos *multiFASTA* arbitrários fornecidos pelo usuário no navegador.
*   Execução de código Python dentro do navegador (sem Pyodide, WebAssembly ou backend local).
*   Suporte responsivo para smartphones/tablets ou formato de apresentação de slides 16:9 com passador USB.
*   Implementação, treinamento ou benchmark empírico comparando ou substituindo embeddings de LLMs (Qwen/GPT) ou pLMs (ESM-2) por SWeeP; a comparação restringe-se a um quadro conceitual curto de fronteira.
*   Uso de bibliotecas externas, gerenciadores de pacotes (`npm install` / `node_modules`), bundlers, fontes remotas ou renderização matemática via KaTeX/MathJax.

## Open Questions

Nenhuma questão arquitetural em aberto. As três definições pendentes da etapa de ideação — parâmetros do simulador (`Q1`: $v_{\text{sim}} = 8$ e `seed = 42`), definição literal dos 4 casos curados e visualização da fusão de distância zero no dendrograma (`Q2`), e convenção explícita de linha/coluna `(X, Y)` sob `order='F'` mais índice interno $j$ na Eq. 3 (`Q3`) — foram fechadas na seção `Technical Plan (Architecture)` abaixo.

## Critical User Journeys (CUJs)

### CUJ 1: Estudo sequencial dos 4 Atos e erratas do artigo em `file://`

*   **Given:** O leitor abre `index.html` diretamente no navegador desktop via protocolo `file://` (resolução $\ge 1024\text{ px}$), sem conexão à internet e sem servidor local.
*   **When:** O leitor percorre a Metade 1 usando a rolagem vertical ou o sumário lateral fixo, inspeciona os 13 conceitos (`#d01`–`#d13`), lê os 4 quadros de alerta do artigo original e aciona as alternâncias declarativas pontuais em `#d01`, `#d08` e `#d11`.
*   **Then:** A barra de progresso e o destaque do sumário acompanham a posição até o último capítulo (`#quadro-llm`); todas as fórmulas e SVGs renderizam nítidos sem requisições externas nem overflow horizontal; e os estados declarativos alternam sem loops automáticos contínuos.

### CUJ 2: Construção da intuição de alta dimensão no Laboratório JL

*   **Given:** O leitor chega ao Ato III (`#d09`, `#d10`, `#d12`), com o **Laboratório Interativo de Alta Dimensão** inicializado nos valores padrão determinísticos.
*   **When:** O leitor aumenta a dimensão original $u$ ($3 \dots 500$), ajusta a dimensão alvo $v$ ($2 \dots \min(48, u - 1)$), varia o número de vetores $N$ ($6 \dots 30$) e a tolerância $\varepsilon_{\text{JL}}$ ($0{,}05 \dots 0{,}50$), e inspeciona a ortonormalidade $Q^T Q = I_v$ obtida por Gram-Schmidt Modificado sobre amostras $\mathcal{N}(0, 1)$.
*   **Then:** O histograma SVG de ângulos concentra-se visivelmente em torno de $90^\circ$ conforme $u$ cresce, e o gráfico de distorção exibe as razões de distâncias compensadas por $\sqrt{u/v}$ concentrando-se dentro da banda $[1 - \varepsilon_{\text{JL}}, 1 + \varepsilon_{\text{JL}}]$ conforme $v$ aumenta (com explicação clara de que bandas estreitas $\varepsilon_{\text{JL}} \le 0{,}15$ requerem $v > 48$ para cobertura quase total).

### CUJ 3: Execução passo a passo do Simulador SWeeP sobre os 4 casos curados

*   **Given:** O leitor avança para o **Simulador SWeeP Passo a Passo** (conectando `#d07` no Ato II até `#d13` no Ato IV) no estado inicial (`passo 0`).
*   **When:** O leitor seleciona cada um dos 4 casos curados (`Seq A`, `Seq B`, `Seq C`, `Seq D`) ou navega pelos controles manuais (`Passo anterior`, `Próximo passo`, `Reproduzir/Pausar`, `Reiniciar`), comparando a máscara `11011` frente a `11111`, clicando em células ativas $(X, Y)$ do mapa esparso de $M_b$ para decodificar os dipéptidos via $f^{-1}$, acompanhando a projeção $W_s = W \cdot R_s$ e observando a matriz de distâncias $4 \times 4$ e o dendrograma UPGMA.
*   **Then:** Cada transição atualiza sincronamente a leitura textual e os SVGs, evidenciando maior preservação de janelas em `Seq B` sob `11011`, distância zero entre `Seq A` e `Seq C` (invariância à ordem gênica) e separação clara frente ao *outgroup* `Seq D` no dendrograma UPGMA.

### CUJ 4: Transição para a Metade 2 (Python + Fronteira com LLMs)

*   **Given:** O leitor concluiu a Metade 1 e alcança a Metade 2 no mesmo documento.
*   **When:** O leitor lê os blocos progressivos do pipeline Python (`numpy` e `scipy`), aciona o botão de cópia de um bloco de código sob `file://` e consulta o quadro curto de fronteira comparando SWeeP com embeddings contextuais de LLMs/pLMs.
*   **Then:** O botão de cópia transfere o código via mecanismo compatível com origem `null` (`file://`) exibindo confirmação visual, o texto explica os parâmetros `v = 600` (produção) e `v = 8` (paridade), e o quadro de fronteira delimita objetivamente quando o SWeeP não substitui atenção contextual de LLMs.

### CUJ 5: Verificação automatizada offline pré-estudo / pré-commit

*   **Given:** O repositório `/home/rasert/workspace/sweep-interactive-book` está em ambiente Linux com `Node >= 22.4`, Python 3 (`numpy`, `scipy` ou `uv`) e Chrome/Chromium local, sem `node_modules`.
*   **When:** Executam-se os testes unitários em Node (`npm test`), o verificador de paridade (`python3 verify_parity.py`) e o harness visual CDP (`npm run test:visual`).
*   **Then:** Todos os invariantes matemáticos dos motores UMD passam; o código Python extraído de `index.html` (`v = 8`) coincide com o motor JS dentro da tolerância `<= 1e-6`; e o harness CDP aprova os 4 viewports desktop via `file://` com zero requisições externas, zero erros de console, zero overflow horizontal, zero textos SVG fora do `viewBox` e sucesso nos testes de interação e cópia.

## Technical Plan (Architecture)

### 1. Cadeia Causal dos 13 Conceitos (`#d01`–`#d13`), Definições e 4 Alertas

Para manter autocontenção completa sem depender de documentos externos, a Metade 1 organiza os 13 conceitos em **4 Atos Causais** progressivos:

| ID | Ato | Conceito | Papel na Cadeia Causal e Vínculo com o Livro |
| :--- | :--- | :--- | :--- |
| `#d01` | Ato I | `multiFASTA file` | Arquivo textual com múltiplas sequências proteicas separadas por linhas de cabeçalho `>`; representa um *proteoma* (conjunto de proteínas de um organismo). Possui alternância declarativa destacando cabeçalhos, cadeias e barreiras entre proteínas. |
| `#d02` | Ato I | `alinhar dataset` | Comparação letra a letra inserindo lacunas (*gaps*), cujo custo par-a-par cresce de forma quadrática com o número de proteomas. |
| `#d03` | Ato I | `alignment-based heuristics` | Atalhos computacionais (como BLAST e Clustal) para acelerar o alinhamento exato, que ainda esbarram em gargalos de tempo e RAM em milhares de proteomas completos. |
| `#d04` | Ato I | `low sequence identity` | Faixa evolutiva em que proteínas homólogas retêm poucas letras idênticas na mesma posição (*twilight zone*), prejudicando alinhamentos literais. |
| `#d05` | Ato I | `replacement arrays` | Termo do artigo (p. 1, ref. 5) para **matrizes de substituição** (BLOSUM/PAM) que pontuam trocas de aminoácidos no alinhamento clássico e introduzem viés quando a identidade é baixa. |
| `#d06` | Ato I | `alignment vs alignment-free` | Transição da comparação posicional letra-a-letra para assinaturas vetoriais globais independentes da ordem dos genes no genoma (*sintenia*). |
| `#d07` | Ato II | `k-mers` e *spaced words* | Janelas deslizantes de comprimento $k$: contíguas (`11111`) vs. espaçadas (`11011`, onde `0` ignora mutações pontuais no centro) combinadas à indexação em base 20 ($f$). Vinculado às etapas iniciais do Simulador SWeeP. |
| `#d08` | Ato II | `unique factorization theorem` | Teorema Fundamental da Aritmética aplicado na matriz reversível $M_r$ (produto de primos $P_m$ com expoente $\varepsilon_{\text{primo}}$ preservando posições) vs. matriz binária $M_b$ (0/1, adotada na prática). Possui alternância declarativa ilustrativa com inteiros exatos curtos. |
| `#d09` | Ato III | `orthogonal vectors` | Produto escalar zero ($90^\circ$) como independência geométrica; em centenas de dimensões, vetores amostrados de $\mathcal{N}(0,1)$ concentram-se naturalmente perto de $90^\circ$ (explorado no Laboratório JL). |
| `#d10` | Ato III | `randomly oriented quasi-orthonormal base` | Construção da base de projeção $R_s$ (*SRB — SWeeP Random Base*), distinguindo vetores aleatórios *quase* ortogonais ($\langle b_i, b_j \rangle \approx 0$) de colunas ortonormais ($R_s^T R_s = I_v$) obtidas por fatoração (explorado no Laboratório JL). |
| `#d11` | Ato III | `Singular Value Decomposition` | Decomposição `SVD` ($A = U \Sigma V^T$) visualizada em 3 passos declarativos (rotação, escala, rotação) e recorte econômico (*economy-size SVD*, $U_{u \times v}$) aplicada sobre a matriz aleatória $B$ para gerar $R_s = U$. |
| `#d12` | Ato III | `Johnson and Lindenstrauss lemma` | Projeção de $u$ para $v \ll u$ dimensões preservando distâncias relativas na banda $[1 - \varepsilon_{\text{JL}}, 1 + \varepsilon_{\text{JL}}]$ após compensar a contração esperada pelo fator $\sqrt{u/v}$ (explorado no Laboratório JL). |
| `#d13` | Ato IV | `árvore filogenética` | Cálculo de distâncias euclidianas entre os vetores compactos $W_s$ seguido de agrupamento hierárquico **UPGMA** (*Unweighted Pair Group Method with Arithmetic Mean*, critério de distância média inter-cluster `height = d(C_1, C_2)`). Vinculado às etapas finais do Simulador SWeeP. |

Os **4 quadros de alerta** inseridos nos respectivos capítulos registram: (1) erro tipográfico da Eq. 3 no PDF (`V(S_q - 1)` vs. `(V(S_q) - 1)` provado por `f(ML) = 213`); (2) grafia *Single Value Decomposition*, $B$ chamado de "vetor aleatório" e SVD econômica sobre $B$ em vez de $W$ (evitando montar uma matriz de covariância $160.000 \times 160.000$ de $\approx 190{,}7\text{ GiB}$ em `Float64`); (3) distinção entre $\varepsilon_{\text{primo}}$ (Eq. 6–8) e $\varepsilon_{\text{JL}}$, perda de reversibilidade exata de $M_r$ além de $2^{53}$ em `Float64` (exigindo cálculo em espaço logarítmico para evitar *overflow*) e atribuição exata de $r = 0{,}98$ às matrizes de distâncias de $W_s$ vs. $W$; (4) descarte de janelas tocando delimitadores ou símbolos não-canônicos (`X`, `B`, `Z`, `*`), inclusive na posição central `0` da máscara `11011`.

### 2. Topologia de Arquivos e Ciclo de Vida `file://`

O projeto utiliza um único stylesheet unificado (`css/styles.css`) e scripts clássicos ordenados sem ES modules, sem `fetch()`, sem Web Workers externos e sem `node_modules`. A geração da submatriz congelada de $R_s$ e a auditoria de paridade ficam consolidadas no script `verify_parity.py`, garantindo que o código Python ensinado em `index.html` seja extraído e testado diretamente.

```text
Runtime 100% Offline no Navegador (file://.../index.html — stateless por padrão)
  ├── css/styles.css        (tokens claros de livro-ilustrado-biologia.html + componentes e widgets)
  ├── js/jl-lab-engine.js   (UMD -> window.JLLabEngine | module.exports)
  ├── js/sweep-engine.js    (UMD -> window.SWeePEngine | module.exports)
  └── js/book-ui.js         (IIFE: navegação, alternâncias #d01/#d08/#d11, UI dos 2 módulos e clipboard)

Ferramentas Locais de Desenvolvimento e Verificação (fora do runtime do navegador)
  ├── package.json          (scripts node --test e visual-check.mjs, zero dependências)
  ├── tests/engines.test.js (testes unitários em Node >= 22.4)
  ├── verify_parity.py      (--generate para submatriz de R_s; padrão audita blocos Python de index.html)
  └── tests/visual-check.mjs (CDP sobre Chrome/Chromium local em file://)
```

### 3. Especificação Arquitetural e Matemática (`Q1`, `Q2` e `Q3`)

*   **`Q1` — Escala do Simulador e Base Congelada:** O simulador fixa $v_{\text{sim}} = 8$ dimensões (pequeno o suficiente para inspecionar todas as coordenadas na tela em estilo *StatQuest*, mantendo separação clara entre os casos) e semente `42` em Python com gerador `PCG64` (`np.random.default_rng(42).standard_normal((160_000, 8))` + SVD econômica). Para eliminar inversão de sinal entre backends BLAS/LAPACK, cada coluna de $U$ tem o sinal ajustado para tornar positivo o elemento de maior valor absoluto. Como $W$ é um vetor binário esparso com zeros fora das coordenadas ativas, apenas a união das **14 coordenadas ativas** dos 4 casos curados (`14 × 8` valores, denominada submatriz `R_SUB`) precisa ser congelada no JS para reproduzir exatamente o produto $W_s = W \cdot R_s$ da Eq. 9 do artigo original.
*   **`Q2` — Os 4 Casos Curados (`Seq A..D`) e Geometria da Fusão em Altura Zero:**
    *   `Seq A` (*Referência*): dois peptídeos curtos (`MLAKVGR`, `FPTWYCD`) gerando 6 janelas únicas e iniciando pelo exemplo clássico $f(\text{ML}) = 213$.
    *   `Seq B` (*Mutação no bit `0`*): troca pontual no terceiro resíduo do primeiro peptídeo (`MLEKVGR`), mantendo 4 de 6 janelas em comum sob a máscara espaçada `11011` frente a apenas 3 de 6 sob *k-mer* contíguo `11111`.
    *   `Seq C` (*Ordem invertida / Sintenia*): mesmos peptídeos de `Seq A` em ordem trocada no *multiFASTA*, resultando na mesma matriz binária $M_b$ e distância $d(A, C) = 0$.
    *   `Seq D` (*Outgroup* — sequência evolutivamente distante): dois peptídeos distintos (`HNQSDCI`, `ERHKNQP`) com 6 janelas disjuntas, ancorando o grupo externo da árvore.
    *   **Distâncias e fusões UPGMA resultantes (em `v_sim = 8`):** $d(A, C) = 0{,}000000$; $d(A, B) = d(B, C) = 0{,}015718$; $d(A, D) = d(C, D) = 0{,}038249$; $d(B, D) = 0{,}035492$. As três fusões ocorrem em $h_1 = 0{,}000000$ (`{Seq A, Seq C}`), $h_2 = 0{,}015718$ (com `Seq B`) e $h_3 = 0{,}037330$ (raiz com `Seq D`). No dendrograma SVG, quatro trilhas horizontais fixas mantêm os rótulos das folhas à esquerda da linha de base $d = 0$, onde a fusão $h_1 = 0$ é desenhada como segmento vertical destacado com marcador circular e rótulo deslocado à direita sem sobreposição de nomes.
*   **`Q3` — Indexação Vigesimal, Preenchimento Binário $M_b$ e `order='F'`:** A função de indexação usa o índice interno $j = 1 \dots r$ ($f(s_r) = 1 + \sum_{j=1}^r (V(s_j) - 1)\cdot 20^{j-1}$) para evitar colisão visual com o bloco direito $s_q$ da máscara `11011`. Na matriz $M_b \in \{0, 1\}^{400 \times 400}$, toda ocorrência `(X, Y)` recebe valor `1` sem acumular repetições (deduplicada por proteoma), com $X = f(s_p)$ indexando a linha e $Y = f(s_q)$ indexando a coluna, linearizadas por colunas (*Fortran-order*, `order='F'`, índice 0-based `idx = (X - 1) + (Y - 1) * 400`) em $W \in \mathbb{R}^{160.000}$ (Vetor de Alta Dimensão — `HDV`, matriz $N \times 160.000$ ao agrupar múltiplas sequências).
*   **Arquitetura dos Motores e Interface:**
    *   **Laboratório JL (`js/jl-lab-engine.js`):** Opera com $u \in [3, 500]$, $v \in [2, \min(48, u - 1)]$, $N \in [6, 30]$ vetores $\mathcal{N}(0,1)^u$ não-normalizados e $\varepsilon_{\text{JL}} \in [0{,}05, 0{,}50]$. Usa Gram-Schmidt Modificado para construir uma base ortonormal aleatória $Q$ (esclarecendo no texto que $Q$ preserva a geometria aleatória sem equivaler coluna a coluna a $U$ da SVD) e escala as distâncias projetadas por $\sqrt{u/v}$ (explicando que esse escalar constante global não altera a Eq. 9 nem a topologia UPGMA).
    *   **Simulador SWeeP (`js/sweep-engine.js`):** Máquina discreta de 13 estados (`0..12`): `0..5` percorrem as 6 janelas de `11011` vs. `11111`; `6` exibe o mapa esparso `400×400` de $M_b$ clicável; `7` exibe o vetor $W$ em `order='F'`; `8` exibe $W_s \in \mathbb{R}^8$; `9` exibe a matriz de distâncias `4×4`; e `10..12` executam cada uma das 3 fusões UPGMA até o dendrograma completo.
    *   **Metade 2 e Quadro de Fronteira LLM:** Blocos progressivos em Python parametrizados em `v` (com `v = 600` como padrão de produção, aviso de $\approx 2\text{–}3\text{ GB}$ de RAM e persistência em formato binário `.npy`), binarização explícita na matriz esparsa do `SciPy`, nota matemática da forma reversível $M_r$ em log-space ($\exp(\frac{\varepsilon_{\text{primo}}}{\lambda}\sum_{m \in J} \ln P_m)$, onde $J$ é o conjunto de índices de posição onde a palavra ocorre e $\lambda = |J|$ é sua contagem, com ressalva de precisão em `Float64`), fallback síncrono de clipboard compatível com `file://` (orientando cópia manual `Ctrl+C` se `execCommand('copy')` retornar `false`), e quadro comparativo de 5 eixos diferenciando SWeeP (assinatura linear $O(L)$ em CPU sobre proteomas completos) de embeddings contextuais em LLMs/pLMs.

## Risks & Mitigations

1.  **Restrições de `file://` (CORS e Clipboard assíncrono):** Em origem `null`, `fetch()` e ES modules são bloqueados e `navigator.clipboard.writeText()` pode falhar de forma assíncrona, quebrando o gesto síncrono exigido por `document.execCommand('copy')`. *Mitigação:* scripts clássicos UMD com dados congelados em JS; sob protocolo `file:`, executar diretamente o fallback síncrono via `<textarea>` temporário + seleção + `execCommand('copy')`, exibindo instrução `Ctrl+C` caso o comando retorne `false`.
2.  **Soma silenciosa de duplicatas em `scipy.sparse.csr_matrix`:** `csr_matrix((data, (rows, cols)))` soma coordenadas repetidas em proteomas reais, violando a definição binária $M_b \in \{0, 1\}$ (Eq. 8) sem que os 4 casos curados sem repetição detectem o erro. *Mitigação:* deduplicar `(row, col)` por proteoma (e/ou binarizar com `sum_duplicates` + `data[:] = 1`) e cobrir janela `11011` repetida nos testes JS e Python.
3.  **Deriva entre código Python exibido em `index.html` e código testado:** Manter script de teste separado dos snippets didáticos no HTML gera divergência silenciosa. *Mitigação:* `verify_parity.py` (modo padrão *read-only*) extrai e executa diretamente os blocos Python contidos em `index.html`, enquanto o modo `--generate` permanece restrito à geração explícita de `R_SUB`.
4.  **Contradições numéricas no Lab JL e limites de `Float64` em $M_r$:** Usar `u = 2` com `v >= 2` e `v < u` é inválido; além disso, em `Float64` (53 bits de mantissa), produtos de primos acima de $2^{53}$ perdem reversibilidade exata mesmo usando espaço logarítmico. *Mitigação:* fixar `uMin = 3` com `v <= min(48, u - 1)`, atribuir no texto a redução da dispersão (maior concentração dentro da banda) ao aumento de `v`, aplicar `clamp` de domínio em `Math.log` e `Math.acos`, e registrar a limitação de 53 bits na nota sobre $M_r$.
5.  **Contenção visual em `1024×768` e descoberta do navegador no harness CDP:** O sumário lateral deixa largura reduzida para tabelas/código e a ausência de Chrome local trava a auditoria visual. *Mitigação:* aplicar contenção local (`overflow-x: auto` restrito a `<pre>` e `.table-wrapper`), reutilizar a infraestrutura CDP de `anticancer-peptides/tests/visual-check.mjs` adaptada para rolagem contínua nos 4 viewports desktop e falhar explicitamente com código `1` se nenhum binário Chrome/Chromium for localizado.

## Alternatives Considered

### Alternativa A: Deck de slides 16:9 (padrão `/home/rasert/workspace/anticancer-peptides`)

*   **Pros:** Leitura adequada em projetores de sala e navegação rápida por teclado ou passador USB.
*   **Cons:** Restringe a quantidade de texto por tela, obriga a dividir deduções graduais em fragmentos curtos e impede rolagem livre durante consulta individual.
*   **Reason for Rejection:** O público-alvo estuda individualmente a partir de matemática básica e necessita de espaço contínuo para acompanhar analogias, erratas e transições entre conceitos sem cortes de palco `16:9`.

### Alternativa B: Módulo interativo único fundindo Lab JL e Simulador SWeeP

*   **Pros:** Reduz a interface a um único conjunto de controles e elimina um dos dois motores JavaScript.
*   **Cons:** Em dimensões baixas ou sobre apenas 4 sequências curtas, a concentração de ângulos em $90^\circ$ e a estabilização da banda do Lema de Johnson-Lindenstrauss não ocorrem de modo convincente, podendo induzir falsa intuição ao estudante.
*   **Reason for Rejection:** Manter o Laboratório de Alta Dimensão ($u \le 500$) no Ato III como ponte geométrica para o Simulador SWeeP (Ato IV) atende à exigência pedagógica alinhada com o autor do projeto.

### Alternativa C: SVD completo ($160.000 \times 600$) executado ao vivo no navegador em JS puro

*   **Pros:** Dispensaria pré-computar e congelar a submatriz `R_SUB` fora do navegador.
*   **Cons:** Apenas armazenar a matriz aleatória $B$ de $160.000 \times 600$ em `Float64` consome $\approx 768\text{ MB}$ de memória, e calcular sua SVD econômica exige $\approx 2\text{–}3\text{ GB}$ de *heap* e dezenas de bilhões de operações na thread principal, travando a aba do navegador.
*   **Reason for Rejection:** Usar Gram-Schmidt Modificado em faixa segura ($u \le 500, v \le 48$) no Lab JL e embutir a submatriz exata `R_SUB` (`14 × 8`) gerada pela SVD real em Python preserva exatidão matemática com carga instantânea offline.

### Alternativa D: Três motores JS separados (`tree-engine.js`) ou JS inline monolítico (`livro-ilustrado-biologia.html`)

*   **Pros:** JS inline concentra tudo em um único arquivo HTML; separar `tree-engine.js` isolaria o código de árvore em um módulo independente.
*   **Cons:** JS inline acoplado ao `document` impede execução direta via `node --test` sem duplicar código; por outro lado, criar um terceiro módulo UMD apenas para um algoritmo UPGMA sobre 4 casos fixos adiciona fragmentação sem reuso real.
*   **Reason for Rejection:** Adotar exatamente dois motores UMD puros (`jl-lab-engine.js` e `sweep-engine.js` com UPGMA integrado) estabelece correspondência direta 1-para-1 com os dois módulos interativos e simplifica os testes.

### Alternativa E: Animações em loop contínuo e renderização híbrida SVG + `<canvas>`

*   **Pros:** Animações contínuas atraem atenção imediata e `<canvas>` acelera nuvens densas com milhares de pontos.
*   **Cons:** Loops contínuos geram fadiga visual durante leitura prolongada; manter `<canvas>` apenas para gráficos com no máximo $N \le 30$ vetores ou $14$ coordenadas ativas adiciona código de escala HiDPI e checagens extras no harness CDP sem necessidade prática.
*   **Reason for Rejection:** Padronizar SVG inline exclusivo com controles manuais e alternâncias declarativas em `#d01`, `#d08` e `#d11` garante nitidez vetorial e auditoria única.

### Alternativa F: Intercalar código Python desde o Ato I, separar `python/sweep_reference.py` ou incluir benchmark de LLMs

*   **Pros:** Aproximaria código e teoria desde o início, isolaria a referência Python em módulo extra e compararia LLMs empiricamente.
*   **Cons:** Sintaxe de `scipy.sparse` e SVD antes da geometria bloqueia quem parte de matemática básica; separar `python/sweep_reference.py` dos snippets em `index.html` cria risco de deriva entre o código ensinado e o testado; e benchmark de LLMs exige GPU e datasets fora do escopo do artigo.
*   **Reason for Rejection:** Separar Intuição (Metade 1) de Implementação + quadro curto LLM (Metade 2) e extrair os próprios blocos Python do HTML em `verify_parity.py` mantém curva de aprendizado limpa e paridade garantida sem arquivo Python duplicado.

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **Security & Privacy (Isolamento `file://`):**
    *   Execução 100% local sem tráfego de rede; o harness CDP bloqueia esquemas fora de `file:`, `data:`, `blob:` e `about:`.
    *   Zero telemetria, zero cookies e zero interpretação de HTML externo; dados curados permanecem congelados em estruturas internas.
    *   Uso prioritário do fallback síncrono de clipboard sob `file://` para evitar rejeição assíncrona na origem `null`.
*   **Performance & Latency:**
    *   Lab JL limitado a $u \le 500$, $v \le \min(48, u - 1)$ e $N \le 30$ com atualização controlada nos deslizadores para responder sem travar a thread principal.
    *   Submatriz `R_SUB` congelada ocupa apenas `14 × 8` valores em ponto flutuante ($\approx 1{,}5\text{ KB}$ em JS).
    *   A Metade 2 documenta o pico de $\approx 2\text{–}3\text{ GB}$ de RAM para rodar a SVD econômica de $160.000 \times 600$ em Python em escala real e orienta salvar a base em `.npy`.
*   **Desktop Containment, Portability & Rollback:**
    *   Layout desktop alvo a partir de `1024×768`, com rolagem horizontal nula (`scrollWidth <= innerWidth`) e contenção local em blocos de código e tabelas.
    *   Aplicação *stateless* por padrão (sem dependência de `localStorage`), garantindo abertura íntegra após qualquer cópia ou reversão de arquivos.

--------------------------------------------------------------------------------

## Additional Resources

*   **Artigo original:** [s41598-019-55627-4-sweep-ufpr.pdf](file:///home/rasert/workspace/SecondBrain/_anexos/s41598-019-55627-4-sweep-ufpr.pdf) (De Pierri et al., *Scientific Reports* 10:91, 2020, DOI `10.1038/s41598-019-55627-4`).
*   **Referência visual de livro em rolagem:** [livro-ilustrado-biologia.html](file:///home/rasert/workspace/SecondBrain/01_Projetos/ia-aplicada-bioinformatica-ufpr/livro-ilustrado-biologia.html) (origem dos tokens visuais claros incorporados e do padrão de sumário fixo).
*   **Referência de verificação offline e padrão UMD:** [package.json](file:///home/rasert/workspace/anticancer-peptides/package.json), [cnn-engine.js](file:///home/rasert/workspace/anticancer-peptides/js/cnn-engine.js) e [visual-check.mjs](file:///home/rasert/workspace/anticancer-peptides/tests/visual-check.mjs).
*   **Origem do projeto (sessão de ideação):** Documento elaborado a partir do *Concept Brief* (`concepts_brief.md`) da sessão de brainstorm do repositório.

--------------------------------------------------------------------------------

## Future Improvements

*   **Entrada customizada controlada:** Permitir no futuro testar sequências curtas digitadas pelo leitor sobre uma base sintética dedicada ou matriz completa carregada em sessão auxiliar, sem depender de `R_SUB` (restrita às 14 coordenadas curadas).
*   **Visão comparativa UPGMA vs. Neighbor-Joining:** Adicionar uma segunda aba no dendrograma da etapa final para contrastar árvores enraizadas ultramétricas e aditivas não enraizadas.
*   **Exportação offline de resultados:** Permitir baixar os vetores projetados $W_s$ e a matriz de distâncias dos casos curados em CSV ou JSON diretamente no navegador.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

Todos os arquivos abaixo pertencem ao repositório independente `/home/rasert/workspace/sweep-interactive-book/`, organizados em **4 Fases incrementais** com checkpoints verificáveis.

### Phasing & Checkpoints

*   **Fase 1 — Base do Repositório e Geração da Submatriz `R_SUB`:** Criar `package.json`, `.gitignore` e `verify_parity.py`. **Checkpoint:** executar `python3 verify_parity.py --generate` para obter os arrays exatos `UNION_INDICES` (`14` índices) e `R_SUB` (`14 × 8` em precisão completa `float64` de 17 dígitos).
*   **Fase 2 — Motores Matemáticos UMD e Testes Unitários:** Criar `js/jl-lab-engine.js`, `js/sweep-engine.js` (embutindo `UNION_INDICES` e `R_SUB` da Fase 1) e `tests/engines.test.js`. **Checkpoint:** `npm test` (`node --test tests/engines.test.js`) com 100% de aprovação.
*   **Fase 3 — Livro Didático Offline (`index.html`, `css/styles.css`, `js/book-ui.js`) e Auditoria de Paridade Python:** Criar os estilos, o conteúdo das duas metades (marcando os blocos Python executáveis de referência) e o controlador UI. **Checkpoint:** `python3 verify_parity.py` (modo padrão *read-only* extraindo os blocos de `index.html`) saindo com código `0` e erro `<= 1e-6`.
*   **Fase 4 — Harness Visual CDP e Documentação:** Criar `tests/visual-check.mjs` e `README.md` (além de confirmar atualização final deste arquivo em `./docs/designs/sweep-interactive-book.md`). **Checkpoint:** `npm run test:visual` aprovado nos 4 viewports desktop via `file://`.

### Target Files to Create/Modify

#### 1. `package.json` (Create — Fase 1)

*   **Type / Scope:** Configuração Node (`>= 22.4.0`) sem dependências externas.
*   **Rationale:** Padroniza execução dos testes unitários e do harness CDP offline, mantendo `node_modules` proibido (modelo de [package.json](file:///home/rasert/workspace/anticancer-peptides/package.json)).
*   **Proposed Changes:** `"name": "sweep-interactive-book"`, `"private": true`, `"engines": { "node": ">=22.4.0" }`, `"scripts": { "test": "node --test tests/engines.test.js", "test:visual": "node tests/visual-check.mjs" }`, sem `dependencies`/`devDependencies`.

#### 2. `.gitignore` (Create — Fase 1)

*   **Type / Scope:** Configuração Git.
*   **Rationale:** Evita versionamento de cache Python, arquivos `.npy` temporários e capturas de tela.
*   **Proposed Changes:** Ignorar `__pycache__/`, `*.pyc`, `*.npy`, `.DS_Store`, `tmp/` e `/tmp/sweep-book-shots/`.

#### 3. `verify_parity.py` (Create — Fase 1)

*   **Type / Scope:** Script CLI Python 3 (`numpy`, `scipy`) com dois subcomandos/modos.
*   **Rationale:** Consolida em um único arquivo a geração reproduzível de `R_SUB` (`--generate`) e a auditoria *read-only* dos blocos Python embutidos na Metade 2 de `index.html` contra `js/sweep-engine.js`, garantindo que o código ensinado ao leitor seja o código testado.
*   **Proposed Changes:**
    *   Parser de `index.html` (usando `html.parser` da biblioteca padrão) que extrai e concatena os blocos `<pre data-python-module="sweep-ref">` em namespace isolado no modo padrão; no modo `--generate` (usado na Fase 1 antes de `index.html` existir), utiliza a implementação equivalente embutida com `seed=42, v=8`.
    *   **Contrato obrigatório dos blocos `<pre data-python-module="sweep-ref">` (sem código *top-level* executando `v=600` ou gravando arquivos):** Os blocos concatenados devem expor exclusivamente constantes (`ALPHABET`, `V_MAP`) e as 8 funções puras abaixo, que `verify_parity.py` invoca após `exec(code, ns)`:
        *   `parse_multifasta(raw_text: str) -> list[str]`: retorna lista de sequências concatenadas por entrada `>` (ignorando linhas vazias e `\r`), descartando cabeçalhos.
        *   `f_vigesimal(subseq: str) -> int` e `f_inverse(code: int, length: int = 2) -> str`.
        *   `extract_spaced_coords(peptides: list[str]) -> list[tuple[int, int]]`: retorna pares únicos `(x, y)` 1-based ordenados por `(y - 1) * 400 + (x - 1)`, descartando janelas com caractere fora de `ALPHABET` inclusive no bit `0`.
        *   `build_sparse_hdv(proteomes: list[list[str]]) -> scipy.sparse.csr_matrix`: constrói matriz esparsa `N × 160_000` binarizada (`M_b`, `data` todo igual a `1.0` após `sum_duplicates()`).
        *   `build_srb(u: int = 160_000, v: int = 600, seed: int = 42, save_path: str | None = None) -> np.ndarray`: amostra `B = np.random.default_rng(seed).standard_normal((u, v))`, calcula `U, _, _ = np.linalg.svd(B, full_matrices=False)`, ajusta o sinal de cada coluna de `U` para tornar positivo o elemento de maior módulo, opcionalmente salva `.npy` se `save_path` não for `None`, e retorna `U` (`shape == (u, v)`).
        *   `project_sweep(w_sparse: scipy.sparse.csr_matrix, r_s: np.ndarray) -> np.ndarray`: retorna `w_sparse @ r_s` (`shape == (N, v)`).
        *   `cluster_upgma(vectors: np.ndarray) -> tuple[np.ndarray, np.ndarray]`: calcula matriz de distâncias euclidianas `N × N` e `linkage(..., method='average')`, retornando `(dist_matrix, Z)`.
    *   `--generate`: chama `build_srb(160_000, 8, seed=42)` e imprime `UNION_INDICES` e `R_SUB` (`14 × 8`) formatados com precisão completa `float64` (`repr` / `:.17g`).
    *   Modo padrão (auditoria *read-only*, sem modificar arquivos): extrai os blocos `data-python-module="sweep-ref"` de `index.html`, executa `build_srb(160_000, 8, seed=42)`, `build_sparse_hdv` sobre `[SeqA, SeqB, SeqC, SeqD]`, `project_sweep`, `cluster_upgma` e um 5º caso sintético `['MLAKVMLAKV']` (6 janelas deslizantes com 1 repetição) validando binarização `W_dup.nnz == 5` e `np.all(W_dup.data == 1.0)`; invoca `node` consultando `js/sweep-engine.js`; compara `R_SUB`, `W_s`, matriz de distâncias `4×4` e alturas UPGMA `Z[:, 2]` exigindo diferença máxima `<= 1e-6` e código de saída `1` em qualquer deriva.

#### 4. `js/jl-lab-engine.js` (Create — Fase 2)

*   **Type / Scope:** Motor matemático UMD puro (`window.JLLabEngine` e `module.exports`, zero acesso a DOM).
*   **Rationale:** Executa experimentos determinísticos de alta dimensão para `#d09`, `#d10` e `#d12`.
*   **Proposed Changes:**
    *   Exports congelados (`deepFreeze`): `LIMITS = { uMin: 3, uMax: 500, vMin: 2, vMax: 48, nMin: 6, nMax: 30, epsMin: 0.05, epsMax: 0.50, seedMin: 0, seedMax: 4294967295 }`, `DEFAULTS = { u: 200, v: 24, n: 20, eps: 0.25, seed: 42 }`, `runExperiment`.
    *   Validação em `runExperiment(opts = {})`: mescla campos `undefined` com `DEFAULTS`; exige inteiros finitos em `u, v, n, seed`, número finito em `eps`, dentro de `LIMITS` e com `v < u`; qualquer violação lança `RangeError`.
    *   Ordem exata de amostragem: Mulberry32 inicializado com `seed >>> 0`; Box-Muller com piso `u1 = Math.max(u1, 1e-12)` gerando pares `(z0, z1)` sob demanda em ordem *row-major*: primeiro preenche $X \in \mathbb{R}^{n \times u}$ (vetores não-normalizados $\mathcal{N}(0, 1)^u$) e reinicia um novo par Box-Muller (descartando eventual `z1` excedente se `n * u` for ímpar) antes de preencher $B \in \mathbb{R}^{u \times v}$.
    *   Ortonormalização: Gram-Schmidt Modificado sobre as $v$ colunas de $B$, dividindo pela norma $L_2$ de cada coluna residual (lançando erro explícito se norma $< 10^{-12}$) e ajustando o sinal da coluna `q_k` para tornar positivo seu elemento de maior módulo (consistente com a convenção da SVD).
    *   Saída clonada: `{ params, orthogonalityMaxError, scaleFactorSqrtUOverV, angleHistogram: { bins, counts, meanDeg, stdDeg }, pairRatios, withinBandFraction }`, onde:
        *   `orthogonalityMaxError = max_{a,b} |(Q^T Q)_{ab} - I_{ab}|`;
        *   `scaleFactorSqrtUOverV = Math.sqrt(u / v)`;
        *   `angleHistogram`: 18 faixas de `10°` (`bins[k] = { minDeg: k*10, maxDeg: (k+1)*10, centerDeg: k*10 + 5 }`, `0 <= theta <= 180`, com `180°` incluído no bin `17`), calculando $\theta_{ij} = \arccos(\text{clamp}(\frac{\langle x_i, x_j \rangle}{\|x_i\|\|x_j\|}, -1, 1)) \cdot \frac{180}{\pi}$ para todos os $n(n-1)/2$ pares, `meanDeg` e `stdDeg` populacional;
        *   `pairRatios`: lista de `{ i, j, origDist, scaledProjDist, ratio, withinBand }` com `origDist = ||x_i - x_j||_2`, `scaledProjDist = Math.sqrt(u / v) * ||(x_i - x_j) Q||_2`, `ratio = origDist > 0 ? scaledProjDist / origDist : 1` e `withinBand = Math.abs(ratio - 1) <= eps`.

#### 5. `js/sweep-engine.js` (Create — Fase 2)

*   **Type / Scope:** Motor matemático UMD puro (`window.SWeePEngine` e `module.exports`, zero acesso a DOM).
*   **Rationale:** Centraliza indexação vigesimal, janelas `11011` vs. `11111`, submatriz `R_SUB` e UPGMA sobre `SeqA..SeqD`, sem incluir parser *multiFASTA* arbitrário (reservado ao Python).
*   **Proposed Changes:**
    *   Constantes exportadas e congeladas: `ALPHABET = 'ARNDCQEGHILKMFPSTWYV'`, `V_MAP` (`A:1..V:20`), `CASE_IDS = ['SeqA', 'SeqB', 'SeqC', 'SeqD']`, `MAX_STEP = 12`, `V_SIM = 8`, `SVD_SEED = 42`, `UNION_INDICES` (14 inteiros ordenados 0-based), `R_SUB` (`14 × 8` copiada da Fase 1), `CASES`:
        *   `SeqA`: `{ id: 'SeqA', label: 'Seq A', role: 'Referência', fasta: '>pep1\nMLAKVGR\n>pep2\nFPTWYCD', peptides: ['MLAKVGR', 'FPTWYCD'], description: '...' }`
        *   `SeqB`: `{ id: 'SeqB', label: 'Seq B', role: 'Mutação no bit 0', fasta: '>pep1\nMLEKVGR\n>pep2\nFPTWYCD', peptides: ['MLEKVGR', 'FPTWYCD'], description: '...' }`
        *   `SeqC`: `{ id: 'SeqC', label: 'Seq C', role: 'Sintenia invertida', fasta: '>pep2\nFPTWYCD\n>pep1\nMLAKVGR', peptides: ['FPTWYCD', 'MLAKVGR'], description: '...' }`
        *   `SeqD`: `{ id: 'SeqD', label: 'Seq D', role: 'Outgroup', fasta: '>pep1\nHNQSDCI\n>pep2\nERHKNQP', peptides: ['HNQSDCI', 'ERHKNQP'], description: '...' }`
    *   APIs puras exportadas:
        *   `fVigesimal(subseq)`: exige string não vazia composta apenas por caracteres em `ALPHABET` (senão lança `RangeError`); retorna inteiro `1 + sum((V_MAP[s[j]] - 1) * 20^j)`.
        *   `fInverse(code, length = 2)`: exige inteiros com `length >= 1` e `1 <= code <= 20^length` (senão lança `RangeError`); retorna string decodificada.
        *   `toFortranIndex(x, y)`: exige inteiros `1 <= x, y <= 400` (senão lança `RangeError`); retorna `(y - 1) * 400 + (x - 1)` (`row = x - 1`, `col = y - 1`).
        *   `extractSpacedCoords(peptides)`: recebe `string[]` (lança `RangeError` se não for array de strings); varre janelas de 5 resíduos por peptídeo, descartando qualquer janela onde qualquer uma das 5 posições — **inclusive a posição central `2` (bit `0`)** — esteja fora de `ALPHABET`; retorna `{ occurrences: [{ peptideIndex, start, window5, sp, sq, x, y, fortranIndex }], activeCoords: [{ x, y, fortranIndex }] }` com `activeCoords` deduplicado e ordenado por `fortranIndex` (implementando $M_b \in \{0, 1\}$).
        *   `extractContiguous5mers(peptides)`: mesma política de descarte para janelas de 5 resíduos válidos; retorna lista única ordenada de strings de 5 letras.
        *   `computeDistanceMatrix(vectors)`: retorna matriz simétrica `N × N` de distâncias euclidianas.
        *   `computeUpgma(labels, distMatrix)`: executa UPGMA usando critério de distância média aritmética entre todos os pares de folhas dos dois clusters (`height = d(C_1, C_2)`, equivalente a `linkage(..., method='average')`), retornando `{ merges: [{ step, leftId, rightId, height, size, members }], root }`, onde `leftId`/`rightId` são IDs de nó e `root` é árvore aninhada `{ id, label, members, height, left, right }`.
    *   Máquina de estados: `getCase(caseId)`, `getAllProjected()` (retorna `{ cases: { SeqA..SeqD: { ws: number[8], activeCount: number } }, distMatrix }`), e `getStepState(caseId, step)`: valida `caseId` e inteiro `0..12` com `RangeError` e retorna `{ caseId, label, step, stage, activeWindowIndex, window5, sp, sq, x, y, fortranIndex, preservedSpacedRatio, preservedContigRatio, activeCoords, wActiveIndices, ws, distMatrix, upgmaMergesShown, upgmaTree }` onde:
        *   `0..5`: `stage = 'scan'`, inspecionam janelas `0..5` (`11011` vs. `11111`), com `preservedSpacedRatio = |activeCoords(case) ∩ activeCoords(SeqA)| / 6`, `preservedContigRatio = |contig5mers(case) ∩ contig5mers(SeqA)| / 6`, `ws = null`, `distMatrix = null`, `upgmaMergesShown = []`, `upgmaTree = null`;
        *   `6`: `stage = 'matrix'`, campos individuais de janela (`activeWindowIndex`, `window5`, `sp`, `sq`, `x`, `y`, `fortranIndex`) iguais a `null`, exibe `activeCoords` do mapa esparso `400×400` de $M_b$;
        *   `7`: `stage = 'hdv'`, campos de janela `null`, exibe `wActiveIndices` em `order='F'`;
        *   `8`: `stage = 'project'`, exibe `ws` ($\mathbb{R}^8$);
        *   `9`: `stage = 'distances'`, exibe `ws` e `distMatrix` (`4×4`);
        *   `10..12`: `stage = 'upgma'`, exibem `ws`, `distMatrix` e `upgmaMergesShown` com as `step - 9` primeiras fusões (`10` = fusão 1 `h1=0,000000`, `11` = até fusão 2 `h2=0,015718`, `12` = todas as 3 fusões `h3=0,037330` e `upgmaTree` completo).

#### 6. `tests/engines.test.js` (Create — Fase 2)

*   **Type / Scope:** Suíte `node --test` sem dependências externas.
*   **Rationale:** Valida determinismo, fronteiras de erro, paridade matemática pura e invariantes de ambos os motores antes de construir a UI.
*   **Proposed Changes:**
    *   `SWeePEngine`: imutabilidade (`Object.isFrozen`) de constantes; `RangeError` em `fVigesimal('')`, `fVigesimal('MX')`, `fInverse(0, 2)`, `fInverse(401, 2)`, `toFortranIndex(0, 1)`, `toFortranIndex(401, 1)`, `getCase('invalid')`, `getStepState('SeqA', -1)`, `getStepState('SeqA', 13)`; `fVigesimal('ML') === 213` e `fInverse(213, 2) === 'ML'`; `toFortranIndex(213, 392)` correto; descarte de janelas com `X` ou `*` em todas as 5 posições incluindo índice `2` (`bit 0`); deduplicação binária ($M_b = 1$) para sequência com janela repetida `['MLAKVMLAKV']`; sobrevivência `4/6` (`11011`) vs `3/6` (`11111`) entre `SeqA` e `SeqB`; `d(SeqA, SeqC) === 0`; distâncias em 160.000D (`0`, `2`, `sqrt(12)`) e em 8D (`<= 1e-6`); exatamente 3 fusões UPGMA com alturas `[0, 0.015718, 0.037330]` (`<= 1e-6`).
    *   `JLLabEngine`: imutabilidade de `LIMITS` e `DEFAULTS`; determinismo com mesma `seed`; aplicação de `DEFAULTS` quando omitidos; `RangeError` para `u = 2`, `v >= u`, `n = 5`, `eps = 0.6` e não-inteiros; `orthogonalityMaxError < 1e-10`; para `u = 500, v = 24, n = 25, seed = 42`, `|angleHistogram.meanDeg - 90| < 2.0`; monotonicidade de concentração na banda (`withinBandFraction` em `v = 40` maior que em `v = 4` para `u = 300, n = 25, eps = 0.15, seed = 42`).

#### 7. `css/styles.css` (Create — Fase 3)

*   **Type / Scope:** Folha de estilos única do livro offline.
*   **Rationale:** Unifica tokens visuais e estilos de componentes em um único CSS (eliminando dois arquivos para uma única página), incorporando a identidade clara de [livro-ilustrado-biologia.html](file:///home/rasert/workspace/SecondBrain/01_Projetos/ia-aplicada-bioinformatica-ufpr/livro-ilustrado-biologia.html) com contenção estrita para `>= 1024 px`.
*   **Proposed Changes:** Tokens `:root` (`--bg-paper: #faf9f6`, `--bg-card: #ffffff`, `--bg-soft: #f1f5f9`, `--ink: #0f172a`, `--ink-muted: #475569`, `--border: #e2e8f0`, acentos por Ato I–IV e Metade 2), tipografia de sistema sem fontes remotas, `.reading-progress`, grid `.book-shell` (`270px minmax(0, 1fr)` com `min-inline-size: 0` no `main`), `.chapter-nav` `sticky` com classe `.active`, `.chapter-card`, `.callout` (`.warn`/`.alert`), fórmulas em HTML/CSS (`inline-flex`), `.table-wrapper` e `.code-card` com `overflow-x: auto` local, destaque sintático estático Python, botões com estado de cópia, palcos `[data-widget="jl-lab"]` e `[data-widget="sweep-sim"]`, e `@media (prefers-reduced-motion: reduce)`.

#### 8. `index.html` (Create — Fase 3)

*   **Type / Scope:** Documento HTML5 principal (`file://`).
*   **Rationale:** Entrega o livro completo em duas metades com âncoras semânticas, SVGs inline, blocos Python testáveis e ganchos `data-testid` estáveis para `book-ui.js` e `tests/visual-check.mjs`.
*   **Proposed Changes:**
    *   Estrutura: `lang="pt-BR"`, `<link rel="icon" href="data:,">`, `<link rel="stylesheet" href="css/styles.css">`, scripts `<script defer>` em ordem (`js/jl-lab-engine.js`, `js/sweep-engine.js`, `js/book-ui.js`).
    *   Sumário lateral fixo apontando para as seções `#d01`..`#d13`, `#lab-jl`, `#sim-sweep`, `#metade-2-python` e `#quadro-llm` (último item testado pelo *scrollspy*).
    *   Metade 1: 4 Atos cobrindo `#d01`–`#d13`, os 4 quadros de alerta do artigo original, alternâncias declarativas (`[data-toggle-group="d01|d08|d11"]` com botões `[data-state]` e painéis `[data-panel]`), palco `[data-widget="jl-lab"]` (sliders `[data-jl-param="u|v|n|eps"]`, leituras `[data-testid="jl-mean-deg"]`, `[data-testid="jl-ortho-err"]`, `[data-testid="jl-within-band"]`, SVGs `[data-testid="jl-hist-svg"]` e `[data-testid="jl-scatter-svg"]`) e palco `[data-widget="sweep-sim"]` (botões `[data-sweep-case="SeqA|SeqB|SeqC|SeqD"]`, `[data-testid="sweep-prev|sweep-next|sweep-play|sweep-reset"]`, `[data-testid="sweep-step-label"]` com `aria-live="polite"`, `[data-testid="sweep-decoded-coord"]`, SVGs `[data-testid="sweep-matrix-svg|sweep-ws-svg|sweep-tree-svg"]`).
    *   Metade 2: blocos `<pre id="py-block-1..N" data-python-module="sweep-ref">` contendo **exclusivamente definições puras** (as constantes `ALPHABET`/`V_MAP` e as 8 funções do contrato de `verify_parity.py`, sem chamadas *top-level* de execução `v=600` ou escrita em disco) + bloco ilustrativo `<pre id="py-usage">` (sem `data-python-module`) demonstrando a chamada completa parametrizada em `v = 600` com aviso de `~2–3 GB` de RAM, `.npy`, binarização em `scipy.sparse.csr_matrix` com `sum_duplicates()` e `data[:] = 1`; botões `[data-copy-target="py-block-K"]` (e `py-usage`) com `[data-copy-status]`; nota explícita de log-space para $M_r$ ($\exp(\frac{\varepsilon_{\text{primo}}}{\lambda}\sum_{m \in J}\ln P_m)$) com limite de 53 bits em `Float64`; e quadro comparativo de 5 eixos em `#quadro-llm`.

#### 9. `js/book-ui.js` (Create — Fase 3)

*   **Type / Scope:** Controlador de interface IIFE inicializado em `DOMContentLoaded` (`stateless`).
*   **Rationale:** Conecta interações declarativas, atualização dos dois laboratórios via SVGs inline e cópia offline sem acoplamento matemático no DOM.
*   **Proposed Changes:**
    *   Barra de progresso e *scrollspy* aplicando classe `.active` no link correspondente e ativando `#quadro-llm` quando `scrollY + innerHeight >= scrollHeight - 4`.
    *   Alternadores declarativos para `d01`, `d08`, `d11` trocando `[aria-pressed]` e visibilidade de `[data-panel]`.
    *   Controlador de `[data-widget="jl-lab"]`: mantém `v <= Math.min(48, u - 1)` ao ajustar `u`, usa `requestAnimationFrame` para coalescer eventos `input` dos sliders e redesenha os SVGs `[data-testid="jl-hist-svg"]` (com marcador em `90°`) e `[data-testid="jl-scatter-svg"]` (eixo horizontal `x = origDist`, eixo vertical `y = ratio` e banda horizontal `[1 - eps, 1 + eps]`).
    *   Controlador de `[data-widget="sweep-sim"]`: gerencia estado `{ caseId: 'SeqA', step: 0, timerId: null }`; `Reproduzir` avança a cada `900 ms` (se acionado em `step === 12`, reinicia em `0` e inicia reprodução), interrompe automaticamente o timer ao alcançar `step === 12` ou ao acionar `prev`, `next`, `reset` ou troca de `caseId`; células clicáveis `[data-coord="X,Y"]` no mapa esparso atualizam `[data-testid="sweep-decoded-coord"]` usando `SWeePEngine.fInverse`; o dendrograma SVG em `[data-testid="sweep-tree-svg"]` desenha 4 trilhas horizontais fixas e destaca a fusão `h = 0,000` em `x_base` sem sobrepor `Seq A` e `Seq C`.
    *   Controlador de cópia offline (`[data-copy-target]`): quando `window.location.protocol === 'file:'` ou `!window.isSecureContext`, executa diretamente o fallback síncrono com `<textarea>` temporário + `select()` + `document.execCommand('copy')` (atualizando `[data-copy-status]` com confirmação se `true` ou instrução `Ctrl+C` se `false`); caso contrário usa `navigator.clipboard.writeText` com fallback equivalente.

#### 10. `tests/visual-check.mjs` (Create — Fase 4)

*   **Type / Scope:** Harness headless CDP sobre WebSocket nativo do `Node >= 22.4` (sem `node_modules`).
*   **Rationale:** Valida execução real via `file://` nos 4 viewports desktop garantindo isolamento offline, integridade de SVGs e funcionamento dos fluxos interativos.
*   **Proposed Changes:** Reaproveitar padrão de `findChrome(env.CHROME_PATH | caminhos padrão Linux/macOS)`, `launchChrome` (flags `--headless=new`, `--allow-file-access-from-files`, `CHROME_NO_SANDBOX=1`) e cliente `CDP` de [visual-check.mjs](file:///home/rasert/workspace/anticancer-peptides/tests/visual-check.mjs), encerrando com código `1` se Chrome/Chromium não for encontrado. Em `1024×768`, `1280×720`, `1440×900` e `1920×1080`, abre `file://.../index.html` verificando: bloqueio de URLs fora de `['file:', 'data:', 'blob:', 'about:']`; zero `console.error`/`pageerror`; `scrollWidth <= innerWidth`; zero elementos `<canvas>`; *scrollspy* ativando `.active` em `#quadro-llm` no fim da página; cliques de alternância em `d01`/`d08`/`d11` alterando `[aria-pressed]` e `[data-panel]` ativo; alteração dos sliders `u` e `v` no Lab JL atualizando `[data-testid="jl-mean-deg"]` e `[data-testid="jl-within-band"]`; navegação completa `0..12` em `SeqA` e troca para `SeqB`/`SeqC`/`SeqD` + clique em célula `[data-coord]` no Simulador SWeeP; clique em `[data-copy-target]` atualizando `[data-copy-status]`; e checagem de zero textos SVG fora do `viewBox` via `getCTM()`/`getBBox()` após `scrollIntoView()` nos estados base, alternados e finais (`step = 6, 8, 12`).

#### 11. `README.md` (Create — Fase 4)

*   **Type / Scope:** Documentação do repositório.
*   **Rationale:** Explica uso offline imediato em desktop, estrutura dos arquivos e execução das verificações.
*   **Proposed Changes:** Instruções de abertura direta de `index.html` (`file://`), mapa de arquivos e comandos `npm test`, `python3 verify_parity.py` (ou `uv run --with numpy --with scipy verify_parity.py`) e `npm run test:visual` (`CHROME_PATH`, `CHROME_NO_SANDBOX`).

#### 12. `./docs/designs/sweep-interactive-book.md` (Maintain — Fase 4)

*   **Type / Scope:** Documento de design arquivado no repositório.
*   **Rationale:** Mantém esta especificação sincronizada e rastreável dentro do repositório criado.
*   **Proposed Changes:** Preservar este documento atualizado em `./docs/designs/sweep-interactive-book.md`.

### Verification Plan

*   **Fase 1 (`verify_parity.py --generate`):** Gera `UNION_INDICES` e `R_SUB` (`14 × 8`) sem erros numéricos.
*   **Fase 2 (`npm test`):** `node --test tests/engines.test.js` aprova 100% dos casos positivos, negativos (`RangeError`), descarte no bit `0`, binarização de janela repetida, convergência angular (`|meanDeg - 90| < 2.0` em `u=500`), monotonicidade de preservação JL (`v=40 > v=4` em `eps=0.15`) e paridade de alturas UPGMA (`<= 1e-6`).
*   **Fase 3 (`python3 verify_parity.py` ou `uv run --with numpy --with scipy verify_parity.py`):** Extrai os blocos Python de `index.html`, valida binarização `M_b` e comprova deriva `<= 1e-6` frente a `js/sweep-engine.js` com código de saída `0`.
*   **Fase 4 (`npm run test:visual`):** Auditoria CDP sobre `file://.../index.html` nos 4 viewports desktop aprova zero requisições fora de `file:`, `data:`, `blob:`, `about:`, zero erros de console/runtime, zero overflow horizontal, zero `<canvas>`, zero textos SVG fora do `viewBox` em todos os estados inspecionados, e sucesso em todas as interações e cópia.
*   **Manual Smoke Check (`file://`):** Abrir `index.html` por duplo clique em navegador desktop sem flags extras para confirmar cópia offline em origem `null` e navegação contínua até `#quadro-llm`.

--------------------------------------------------------------------------------

*Drafted with EGM*
