# SWeeP Interactive Book — Documento de Design (v2)

*   **Author:** Jackson Diógenes Neves Mourão
*   **Status:** Proposed
*   **Date:** 2026-11-28

--------------------------------------------------------------------------------

## Overview

O **SWeeP Interactive Book** (v2) evolui o guia em página única (`/home/rasert/workspace/sweep-interactive-book`) de um glossário de 13 perguntas isoladas para uma jornada contínua de **5 Estágios** voltada ao *onboarding* científico de alunos e pesquisadores iniciantes em Bioinformática e Inteligência Artificial na **UFPR** (*Universidade Federal do Paraná*).

O livro ensina o algoritmo **SWeeP** (*Spaced Words Projection*, De Pierri et al., *Scientific Reports* 10:91, 2020) de forma autossuficiente — dispensando a leitura alternada do artigo original — acoplando nivelamento matemático sob demanda antes de cada metade do método, todas as Equações 1–9 com notação desambiguada, sequenciamento causal correto entre árvore **UPGMA** (*Unweighted Pair Group Method with Arithmetic Mean*) e o simulador, além de critérios práticos de parametrização e diagnóstico de falhas.

Em relação à v1, a versão v2 altera o projeto em quatro eixos:

1.  **Distribuição estática dupla e tipografia científica offline:** Mantém abertura direta em protocolo `file://` (sem servidor e sem *flags* permissivas de acesso a arquivos) e publicação pública via **GitHub Pages**, adotando **KaTeX** empacotado localmente com fontes embutidas no CSS estático e layout responsivo abaixo de `1024px`.
2.  **Jornada pedagógica em 5 Estágios:** Separa primitivas matemáticas genéricas (`#nivelamento-aritmetico` e `#nivelamento-geometrico`) das etapas do SWeeP, reposiciona `#d13` antes de `#sim-sweep`, promove `#lab-jl` a capítulo próprio e acrescenta `#guia-pratico` e `#diagnostico-falhas` no Estágio 5.
3.  **Extensões limitadas com rigor matemático:** Preserva integralmente os casos curados `SeqA..SeqD` ($v_{\text{sim}} = 8$) e adiciona uma calculadora analítica $O(1)$ de máscara/saturação (`#ext-mascara`) e um controle de peso posicional $\varepsilon_{\text{primo}} \in [0, 1]$ (`#ext-mr-epsilon`) isolado do dendrograma principal.
4.  **Verificação determinística multicamadas anti-alucinação:** Combina provas formais em **Lean 4 puro** (sem Mathlib4) para identidades discretas e limites numéricos exatos, testes unitários em Node, auditoria de paridade Python–JS, auditoria visual `CDP` sem mascaramento de **CORS** (*Cross-Origin Resource Sharing*) e orquestração **TDD** em 4 ondas (**Red $\to$ Green $\to$ Critic $\to$ Audit**) usando **StrykerJS** isolado em ferramentas de desenvolvimento.

--------------------------------------------------------------------------------

## The Problem

Embora a v1 já ofereça o simulador em $8$ dimensões, o Laboratório JL e blocos Python auditados, cinco lacunas impedem seu uso como material único de formação para iniciantes em laboratório:

1.  **Dependência do artigo original:** A v1 destaca apenas a Equação 3 e apresenta a matriz reversível $M_r$ em espaço logarítmico apenas ao final da página, omitindo as Equações 1, 2, 4, 5 e 6–8 (média geométrica de primos), a derivação da inversa $f^{-1}$, a invariância à permutação de $V_{\text{MAP}}$, máscaras arbitrárias $(\alpha, \beta, \gamma)$, adaptação para DNA/RNA e a lei de escala do Lema de **Johnson–Lindenstrauss (JL)**. O iniciante continua obrigado a alternar entre o livro e o PDF original.
2.  **Ausência de nivelamento matemático e computacional sob demanda:** O material atual introduz fórmulas posicional-vigesimais, produtos de primos em `Float64` e projeções ortonormais pressupondo domínio prévio de somatório ($\sum$), produtório ($\prod$), notação assintótica ($O(\cdot)$), base numérica *little-endian*, expoentes fracionários, média geométrica, logaritmos, precisão de mantissa de 53 bits, ortonormalidade ($R_s^T R_s = I_v$), soma seletiva de linhas em produto matriz-vetor e relação entre diferença simétrica de conjuntos e distância euclidiana.
3.  **Ordem causal invertida e inconsistências estruturais:** O simulador (`#sim-sweep`) executa fusões UPGMA nos passos 10–12 antes de `#d13` explicar o conceito de árvore filogenética e UPGMA; banners e capítulos dividem o mesmo nível de título `<h2>`, o simulador salta níveis de título e o layout quebra abaixo de `1024px`.
4.  **Falta de orientação prática de laboratório:** Um novo pesquisador não encontra critérios derivados das equações para escolher $(\alpha, \beta, \gamma)$ e $v$ em datasets novos, nem uma referência direta para diagnosticar causas comuns de degradação: saturação da matriz binária $M_b$, proteínas menores que a janela $k$, viés por disparidade de tamanho entre proteomas, troca de $V_{\text{MAP}}$ ou $R_s$, ordem coluna-primeiro vs. linha-primeiro e falha de binarização de matrizes esparsas em Python.
5.  **Risco de deriva factual e alucinação sem prova formal:** Manter texto didático, fórmulas matemáticas, motores JS e blocos Python consistentes apenas por exemplos pontuais não impede deslizes dedutivos nem suítes de teste permissivas que deixam mutantes sobreviver.

--------------------------------------------------------------------------------

## Goals

*   **G1 — Autossuficiência científica para *onboarding*:** Cobrir todas as Equações 1–9 de De Pierri et al. (2020), derivações intuitivas, notação desambiguada e os 4 alertas de erratas e armadilhas de implementação (Alertas #1–#4), eliminando a necessidade de consultar o artigo original.
*   **G2 — Jornada contínua em 5 Estágios com zero regressão:** Reorganizar o fluxo em 5 Estágios (`#stage-1..#stage-5`, hierarquia contínua de títulos `h1` até `h5` e 19 links na navegação lateral encerrando em `#quadro-llm`), mantendo os módulos de nivelamento restritos a primitivas genéricas e preservando integralmente os conceitos `#d01`–`#d13`, alternadores de estado e blocos Python executáveis.
*   **G3 — Simulador unificado limitado com extensões determinísticas:** Posicionar `#d13` antes de `#sim-sweep`, manter a paridade dos 4 proteomas curados `SeqA..SeqD` ($v_{\text{sim}} = 8$), adicionar atalhos de fase e dois cenários contrastantes no Lab JL, além da calculadora analítica `#ext-mascara` ($O(1)$ com *baselines* por alfabeto em **IEC** `MiB`/`GiB`) e do painel `#ext-mr-epsilon` para peso posicional.
*   **G4 — Parametrização operacional e diagnóstico de falhas:** Entregar `#guia-pratico` (escolha de máscara, $v$, reuso de base fixa e panorama de consumidores como Neighbor-Joining, Ward, PCA e SVM) e `#diagnostico-falhas` (tabela *Sintoma $\to$ Causa Raiz $\to$ Correção* vinculada aos Alertas #1–#4).
*   **G5 — Publicação estática dual (`file://` sem *flags* + GitHub Pages):** Empacotar KaTeX localmente com fontes embutidas no CSS para funcionar em `file://` sem argumentos permissivos, habilitar publicação direta no GitHub Pages e suportar telas estreitas (`< 1024px`) sem alterar o comportamento desktop.
*   **G6 — Harness determinístico anti-alucinação e execução TDD:** Combinar provas em Lean 4 puro, testes unitários em Node, paridade Python–JS, auditoria visual headless e execução por TDD em 4 ondas (**Red $\to$ Green $\to$ Critic $\to$ Audit**) com testes de mutação.

--------------------------------------------------------------------------------

## Non-Goals

*(Mantêm-se explicitamente fora de escopo nesta versão os itens abaixo, mesmo com a adoção local de KaTeX offline e layout responsivo `< 1024px`).*

*   Reprodução dos dois estudos de caso empíricos completos do artigo (8.426 proteomas mitocondriais e 10.324 proteomas bacterianos) como datasets carregados no navegador.
*   Extensões de pesquisa aberta (métricas alternativas como similaridade de cosseno/índice de Jaccard, ponderações além de $M_b$ e $M_r$, ou benchmarks em domínios não-biológicos), mantidas no backlog em `## Future Improvements`.
*   Execução de Python no navegador (Pyodide/WebAssembly), upload ou parsing livre de arquivos `multiFASTA` do usuário, projeção arbitrária por $R_s$ ou execução ao vivo de SVD $160.000 \times 600$, PCA ou SVM em JavaScript.
*   Introdução de bundlers (`Vite`, `Astro`), frameworks JS, CDNs, fontes remotas externas, `<canvas>` ou entrega de ferramentas de desenvolvimento ao runtime estático do navegador.
*   Formalização em Lean 4 com Mathlib4 completa para teoremas analíticos/probabilísticos contínuos (prova probabilística completa do Lema JL, existência da SVD real contínua, aproximação contínua de *balls-into-bins* e correlação empírica $r_{\text{Pearson}} = 0{,}98$), cobertos por verificação numérica, paridade e mutação.

--------------------------------------------------------------------------------

## Open Questions

Nenhuma questão arquitetural permanece em aberto:

*   **`Q1` (Fechada — Testes de Mutação):** Adotado **StrykerJS** restrito a dependências de desenvolvimento locais para a onda `Audit`, isolado fora do runtime estático do navegador e excluído do controle de versão e da publicação. A formalização matemática discreta permanece em **Lean 4 puro** (sem Mathlib4).

--------------------------------------------------------------------------------

## Critical User Journeys (CUJs)

### CUJ 1: Estudo progressivo em 5 Estágios (offline em `file://` ou via GitHub Pages)

*   **Given:** O aluno abre o livro diretamente em `file://` sem *flags* permissivas de acesso a arquivos (em desktop ou tela estreita) ou acessa o site publicado via GitHub Pages sem instalar dependências.
*   **When:** Navega do Estágio 1 ao Estágio 5 pela rolagem ou pelo índice lateral, percorrendo os nivelamentos genéricos, as Equações 1–9 e os Alertas #1–#4.
*   **Then:** As fórmulas renderizam localmente em KaTeX sem requisições externas nem erro de fontes; a barra de progresso e o destaque lateral acompanham a posição sem saltos de janela em telas estreitas; e diagramas e equações mantêm contenção sem overflow horizontal.

### CUJ 2: Construção de intuição no Laboratório de Alta Dimensão (`#lab-jl`)

*   **Given:** No Estágio 3, após `#nivelamento-geometrico` e os conceitos `#d09`–`#d12`, o leitor alcança o capítulo `#lab-jl` inicializado nos parâmetros padrão (`u=200, v=24, N=20, eps=0.25`).
*   **When:** Ajusta os deslizadores de $(u, v, N, \varepsilon_{\text{JL}})$, aciona os cenários contrastantes `(200, 4)` e `(500, 48)` ou restaura os valores iniciais.
*   **Then:** O limite dependente $v < u$ atualiza-se de forma síncrona sem perdas ou corridas de atualização, preservando $N$ e $\varepsilon_{\text{JL}}$ nos cenários rápidos, enquanto histograma angular, desvio de ortonormalidade $\lVert Q^T Q - I_v \rVert_{\max}$ e fração na banda JL são atualizados em SVG.

### CUJ 3: Árvore UPGMA (`#d13`), Simulador Unificado (`#sim-sweep`) e Extensões Limitadas

*   **Given:** No Estágio 4, o leitor compreende primeiro árvores filogenéticas e UPGMA em `#d13` e inicia o simulador em `passo 0` sobre os 4 proteomas curados (`SeqA`, referência; `SeqB`, substituição pontual `A -> E` que cai no *gap* da primeira janela e desloca duas janelas subsequentes; `SeqC`, mesmos peptídeos de `SeqA` em sintenia invertida; `SeqD`, *outgroup* distante). Os passos `0..12` percorrem construção das janelas (`0–5`), vetor binário $W$ (`6`), projeção compacta $W_s$ (`7`), distâncias/árvore inicial (`8–9`) e fusões UPGMA (`10–12`).
*   **When:** Percorre os passos `0..12`, aciona saltos diretos para os marcos (`0, 6, 7, 8, 9, 10`) e explora a subseção tabulada (`#ext-mascara` e `#ext-mr-epsilon`).
*   **Then:** No simulador principal, as distâncias no espaço binário $W$ e a projeção na base compacta permanecem exatas (acompanhando sempre uma coordenada ativa do caso visualizado); em `#ext-mascara`, calcula saturação $1 - e^{-n_{\text{janelas}}/u}$ e memória em $O(1)$ sem projeção arbitrária; em `#ext-mr-epsilon`, observa a perda de invariância à sintenia ($d(W_{s,\text{SeqA}}, W_{s,\text{SeqC}}) > 0$ quando $\varepsilon_{\text{primo}} > 0$) em painel numérico próprio sem alterar o dendrograma principal.

### CUJ 4: Uso prático em laboratório, Python verificado e fronteira LLM (Estágio 5)

*   **Given:** O leitor concluiu os simuladores e deseja parametrizar e rodar o SWeeP em Python no dia a dia.
*   **When:** Consulta `#guia-pratico`, `#diagnostico-falhas`, copia os 5 blocos modulares de implementação Python em `#metade-2-python` (parsing `multiFASTA`, codificação/inversa e janelas `11011`, esparsificação $M_b/W$, base ortonormal por SVD e projeção + clustering UPGMA) e lê `#quadro-llm`.
*   **Then:** Identifica critérios de escolha de máscara e $v$ (como o padrão produtivo $v = 600$) e modos comuns de falha, copia código com sucesso offline em `file://` e vê o menu lateral destacar `#quadro-llm` como última entrada.

### CUJ 5: Auditoria determinística formal, paridade numérica, mutação e verificação visual

*   **Given:** Um mantenedor ou agente auditor executa as suítes de verificação após concluir o ciclo TDD (**Red $\to$ Green $\to$ Critic $\to$ Audit**).
*   **When:** Executa a auditoria formal Lean 4, a suíte unitária em Node, a paridade Python–JS, a análise de mutação e a inspeção visual headless em `file://`.
*   **Then:** O kernel Lean 4 valida os 11 teoremas sem falhas nem contraexemplos rejeitados; Node e Python concordam dentro de tolerância `1e-6` (incluindo validações negativas simétricas e projeção ponderada $M_r$); a suíte de mutação atinge o patamar exigido; e a inspeção visual aprova a abertura real em `file://` sem *flags* permissivas em viewports desktop e estreitos.

--------------------------------------------------------------------------------

## Technical Plan (Architecture)

### 1. Topologia de Arquivos e Isolamento de Três Zonas

O repositório `/home/rasert/workspace/sweep-interactive-book/` organiza seus ativos em três zonas independentes para que nenhuma ferramenta de desenvolvimento ou verificação contamine o pacote estático servido em `file://` ou GitHub Pages:

```text
Zona 1 — Runtime Estático do Navegador (GitHub Pages + file:// sem flags)
  ├── .nojekyll                   (desabilita processamento Jekyll no GitHub Pages)
  ├── index.html                  (página única em 5 Estágios, Eq. 1–9, blocos Python)
  ├── css/styles.css              (estilos unificados, KaTeX e fallback < 1024px)
  ├── vendor/katex/               (JS + CSS locais com as 20 fontes .woff2 em Base64)
  └── js/                         (motores matemáticos UMD puros + controlador UI)

Zona 2 — Harness Formal em Lean 4 Puro (dev/CI, zero Mathlib4)
  └── formal/                     (especificação Prop congelada por hash, testemunhas, provas, refutações e auditoria)

Zona 3 — Qualidade, Paridade, Mutação e Documentação (fora do runtime web)
  ├── package.json, stryker.config.json, .gitignore
  ├── tests/                      (suíte unitária Node + auditoria visual CDP)
  ├── verify_parity.py            (auditoria Python <-> JS)
  └── README.md, docs/designs/sweep-interactive-book.md
```

```mermaid
flowchart TD
    B["Livro Estático (HTML + KaTeX + JS)"] -->|"Blocos Python"| PY["Paridade Python"]
    B -->|"Execução file:// real"| CDP["Auditoria Visual CDP"]
    E["Motores Matemáticos UMD"] --> PY
    E -->|"Testes Node"| UT["Suíte Unitária"]
    UT -->|"Matador de Mutantes"| ST["StrykerJS"]
    SPEC["Identidades Eq. 1-9 e Alertas #1-#4"] -->|"Enunciados Prop congelados"| L4["Lean 4 Puro"]
    L4 --> SH["Harness Auditor"]
```

### 2. Arquitetura Narrativa, Sequenciamento de Pré-Requisitos e Inventário Matemático

A narrativa reorganiza todos os capítulos em 5 estágios (`#stage-1..#stage-5`) ligados por callouts de transição (encerrando diretamente em `#quadro-llm`), unificando a hierarquia estrutural em 5 níveis contínuos (título da obra $\to$ 5 banners de estágio $\to$ 19 capítulos do índice lateral $\to$ subseções de conceitos, equações e abas $\to$ painéis das duas extensões).

| Estágio | Capítulos (`h3`) e Conteúdo Central | Sub-âncoras (`h4`/`h5`) e Alertas (Autocontidos) |
| :--- | :--- | :--- |
| `#stage-1` | `#d01` (`multiFASTA`, barreiras biológicas e alfabeto canônico de 20 letras), `#d02` (explosão quadrática de pares), `#d04` (*twilight zone* $< 25\%$), `#d06` (invariância à sintenia e palavras espaçadas com máscara binária onde `'1'` é lido e `'0'` é lacuna/*gap* ignorada) | `h4#d03` (`BLAST`/`Clustal`), `h4#d05` (`BLOSUM`/`PAM`); **Alerta #1:** qualquer janela tocando símbolo fora dos 20 canônicos (`X,B,Z,*,U,O`), inclusive na posição ignorada (`bit '0'` do *gap*), é descartada sem fundir resíduos |
| `#stage-2` | `#nivelamento-aritmetico` (primitivas genéricas: $\sum, \prod$, conjuntos, $O(\cdot)$, base posicional, divisão/resto, grade 2D coluna vs. linha, primos/fatoração única, expoentes fracionários, $x^0=1$, limite, $e/\ln/\exp$, `Float64` IEEE-754 de 8 bytes e mantissa de 53 bits); `#d07` (Eq. 1–5); `#d08` (Eq. 6–8, forma logarítmica de $M_r$ e leitura vertical de $M_b$ para vetor esparso $W$ — majoritariamente zeros — antes da formalização geométrica) | `#eq-1`–`#eq-5` em `#d07`, `#eq-6`–`#eq-8` em `#d08`; **Alerta #2:** errata do artigo original que grafa $V(S_q - 1)$ (tentando subtrair `1` do caractere $S_q$, que na notação do artigo designava o $q$-ésimo caractere da subpalavra, em vez de subtrair do código 1-based $(V(S_q) - 1)$), refutada por $f(\text{ML})=213$; **Alerta #3:** embora a média geométrica em espaço logarítmico $M_r(X,Y)=\exp(\frac{\varepsilon_{\text{primo}}}{\lambda}\sum \ln P_m)$ evite *overflow* até $10^{308}$, recuperar a multiplicidade exata de posições por fatoração única exige o produto inteiro não-normalizado $\prod_{m \in J(X,Y)} P_m$ (equivalente a $G^{\lambda/\varepsilon_{\text{primo}}}$ quando $\varepsilon_{\text{primo}} > 0$), que já ultrapassa $2^{53}$ com 14 ocorrências ($\prod_{m=1}^{14} P_m > 2^{53}$) e perde precisão inteira na mantissa de `Float64` |
| `#stage-3` | `#nivelamento-geometrico` (primitivas genéricas em $\mathbb{R}^D$: norma, $\lVert \mathbf{x} \rVert_2^2$, distância euclidiana $d$, diferença simétrica binária, produto escalar/projeção, matriz ortogonal vs. retangular com colunas ortonormais, desvio máximo, $\mathcal{N}(0,1)$, esparsidade formalizada e soma de linhas ativas); `#d09` (ortogonalidade em alta dimensão); `#d10` (base quase-ortonormal aleatória e invariância à permutação de $V_{\text{MAP}}$); `#d11` (SVD econômica de $B_{u\times v}$ vs. matriz densa $U_{u\times u}$); `#d12` (Lema JL / Eq. 9); `#lab-jl` (capítulo próprio com Gram–Schmidt e cenários contrastantes) | `#eq-9` em `#d12`; **Alerta #4:** correções duplas do artigo original (*Single Value Decomposition* $\to$ *Singular Value Decomposition*; *"random vector"* para $B_{u\times v}$ $\to$ matriz gaussiana $B_{u\times v}$) e economia frente à matriz densa $U_{u\times u}$ ($\approx 190{,}7\text{ GiB}$ vs. $B_{160.000 \times 600} \approx 732{,}4\text{ MiB}$) |
| `#stage-4` | `#d13` (árvores filogenéticas e UPGMA, antes do simulador); `#sim-sweep` (passos `0..12`, proteomas curados `SeqA..SeqD`, saltos de marcos) | Subseção tabulada (`h4`) interna ao `#sim-sweep` com painéis `h5` para `#ext-mascara` (inclui padrão produtivo $v = 600$ e ocupação $1 - e^{-n_{\text{janelas}}/u}$) e `#ext-mr-epsilon` |
| `#stage-5` | `#guia-pratico` (escolha de máscara/$v$, reuso de base em `.npy`, consumidores Neighbor-Joining/Ward/PCA/SVM e nota dos 2 estudos omitidos); `#diagnostico-falhas`; `#metade-2-python` (5 blocos de implementação e nota $M_r$); `#quadro-llm` (5 eixos SWeeP vs. LLM/GPT e ESM-2) | Remissões diretas da tabela de diagnóstico aos Alertas #1–#4 e ordenação coluna vs. linha |

#### Mapa Conceitual das Equações 1–9 e Desambiguação Notacional

*   **Equações 1–5 (Codificação de janelas espaçadas):** **Eq. 1** define cada proteína $\ell$ de comprimento $L_\ell$ como sequência $(S_i)$ no alfabeto canônico $\Sigma_{\text{alf}}$ de $\lvert \Sigma_{\text{alf}} \rvert$ símbolos ($20$ aminoácidos, generalizável para $4$ nucleotídeos). **Eq. 2–3** codificam qualquer subpalavra local $s = (c_j)_{j=1}^r$ ($r \ge 1$) via $N_{\text{cod}} = f(s) = 1 + \sum_{j=1}^r (V(c_j) - 1)\cdot \lvert \Sigma_{\text{alf}} \rvert^{j-1}$ com tabela fixa $V_{\text{MAP}} = \text{ARNDCQEGHILKMFPSTWYV}$ ($f(\text{ML}) = 213$); **Eq. 4** define a inversa $f^{-1}(N_{\text{cod}}, r)$ por divisões e módulos por $\lvert \Sigma_{\text{alf}} \rvert$. **Eq. 5** define a janela espaçada $Z_i = (X, Y) = (f(s_p), f(s_q))$ sobre blocos esquerdo ($\alpha$) e direito ($\beta$) separados por *gap* $\gamma$ ($k = \alpha+\gamma+\beta$), gerando $0$ janelas se $L_\ell < k$ em um espaço de $u = \lvert \Sigma_{\text{alf}} \rvert^{\alpha+\beta}$ células.
*   **Equações 6–8 (Matrizes $M_r$ e $M_b$ $\to$ vetor esparso):** Mapeando $i$ para o índice global 1-based $m \in I = [1, n]$ ($n = \sum_\ell L_\ell$), $G(X, Y) = \prod_{m \in J(X, Y)} P_m^{\varepsilon_{\text{primo}} / \lambda} = \exp\!\left(\frac{\varepsilon_{\text{primo}}}{\lambda}\sum_{m \in J(X, Y)} \ln P_m\right)$ gera $M_r(X, Y) = G(X, Y)$ se $J(X, Y) \neq \emptyset$ (e $0$ caso contrário), colapsando em $\varepsilon_{\text{primo}} = 0$ na matriz binária $M_b(X, Y) \in \{0, 1\}$. A linearização coluna-primeiro mapeia $(X, Y)$ para o suporte esparso de $W \in \{0, 1\}^u$ (ou $W_r \in \mathbb{R}_{\ge 0}^u$ quando $\varepsilon_{\text{primo}} > 0$).
*   **Equação 9 (Projeção ortonormal e Lema JL):** Projeta $W_s = W \cdot R_s \in \mathbb{R}^v$ no caso binário ($M_b$) e $W_s = W_r \cdot R_s = \sum_{j \in S} W_r[j]\, R_s[j, :] \in \mathbb{R}^v$ no caso ponderado ($M_r$), onde $S = \{j \in [0, u-1] : W_r[j] > 0\}$ é o suporte ativo, $R_s[j, :]$ é a $j$-ésima linha de $R_s$ e $R_s = U_{u \times v}$ vem da **SVD** econômica $B_{u \times v} = U_{u \times v} \Sigma_{\text{SVD}} V^T$ de $B_{u \times v} \sim \mathcal{N}(0, 1)$. Para $N$ proteomas, a razão $\sqrt{u/v}\,d(W_{s,1}, W_{s,2}) / d(W_1, W_2)$ concentra-se em $[1-\varepsilon_{\text{JL}}, 1+\varepsilon_{\text{JL}}]$ quando $v \ge C_{\text{JL}} \ln(N)/\varepsilon_{\text{JL}}^2$ ($C_{\text{JL}}$ constante universal do Lema JL; referência $r_{\text{Pearson}} = 0{,}98, p < 0{,}01$ em $v = 600$).

| Símbolo | Significado Único Adotado no Livro | Contraste / Prevenção de Colisão |
| :--- | :--- | :--- |
| $\Sigma_{\text{alf}}$ vs. $\Sigma_{\text{SVD}}$ | Conjunto dos símbolos do alfabeto ($20$ aminoácidos ou $4$ nucleotídeos) vs. matriz diagonal de valores singulares | Substitui $\mathcal{S}$ e evita colisão com operador $\sum$ |
| $S_i$, $s = (c_j)_{j=1}^r$, $s_p, s_q$, $S$ | Resíduo local; subpalavra ($r \ge 1$); blocos esquerdo ($\alpha$) e direito ($\beta$) de $Z_i$; suporte ativo $\{j \in [0, u-1] : W_r[j] > 0\}$ | $S_q$ aparece apenas ao citar o erro do PDF no Alerta #2 ($q$-ésimo caractere da subpalavra no original); índice $j$ não colide com $k$ |
| $W, W_r, R_s, W_s$ vs. submatriz `14×8` | Vetor binário ($W \in \{0,1\}^u$), vetor ponderado ($W_r \in \mathbb{R}_{\ge 0}^u$), base ortonormal ($R_s \in \mathbb{R}^{u \times v}$) e vetor SWeeP ($W_s \in \mathbb{R}^v$) | Subscrito $s$ significa *SWeeP* (distinto de $s$ local); o simulador usa recorte exato `14×8` nas 14 coordenadas ativas de `SeqA..SeqD` |
| $L_\ell$, $n$, $n_{\text{janelas}}$ | Comprimento da proteína $\ell$, total de resíduos do proteoma ($n = \sum_\ell L_\ell$) e ocorrências esperadas ($\approx \sum_\ell \max(0, L_\ell - k + 1)$) | $n$ pertence a um proteoma individual; $N$ designa quantidade de proteomas no Lema JL |
| $D$ vs. $u$ vs. $d(\cdot, \cdot)$ | Dimensão genérica em `#nivelamento-geometrico` ($\mathbb{R}^D$, instanciada como $u$ no SWeeP) vs. distância euclidiana | Nunca usar $d$ minúsculo para dimensão vetorial |
| $N_{\text{cod}}$ vs. $N$ | Código inteiro posicional 1-based nas Eq. 2–4 vs. número de proteomas no Lema JL | Evita confusão entre código de palavra e contagem de dataset |
| Domínios 1-based vs. 0-based | $i \in [1, L_\ell]$, $m \in [1, n]$, $V(c) \in [1, \lvert\Sigma_{\text{alf}}\rvert]$, $f(s) \in [1, \lvert\Sigma_{\text{alf}}\rvert^r]$ são 1-based; índice linearizado em coluna $(Y-1)\cdot \lvert\Sigma_{\text{alf}}\rvert^\alpha + (X-1) \in [0, u - 1]$ é 0-based | Cada domínio reflete seu universo exato e evita erro *off-by-one* em arrays |
| $r$ vs. $r_{\text{Pearson}}$ vs. $M_r$ | Comprimento de subpalavra ($r = \alpha$ ou $\beta$), correlação empírica ($r_{\text{Pearson}} = 0{,}98$) e subscrito *reversível* em $M_r$ | Sempre distinguidos por contexto/subscrito |
| $B_{u \times v}$ vs. $U_{u \times v}$ vs. $B, U$ (alfabeto) | Matriz gaussiana aleatória $\mathcal{N}(0,1)$ e fator ortonormal esquerdo da SVD vs. códigos não canônicos de aminoácido/RNA | Símbolos matriciais carregam dimensões ou contexto de álgebra linear |
| $Q$ e $C_{\text{JL}}$ | Matriz ortonormal $u \times v$ construída por Gram–Schmidt no Lab JL; constante universal $C_{\text{JL}}$ da cota de dimensão JL | $Q$ ilustra em menor escala o papel de $R_s$ |
| $\varepsilon_{\text{primo}}$ vs. $\varepsilon_{\text{JL}}$ | Expoente de peso posicional em $M_r/M_b$ ($\in [0,1]$) vs. tolerância relativa de distorção do Lema JL ($\in (0,1)$) | Sempre distinguidos por subscrito |
| $V_{\text{MAP}}$ vs. $V(c)$ vs. $V^T$ | Tabela fixa `ARNDCQEGHILKMFPSTWYV`, consulta 1-based em $V_{\text{MAP}}$ e matriz ortogonal direita da SVD | $v$ minúsculo fica reservado à dimensão projetada |
| `MiB` / `GiB` (IEC) | Unidades binárias base $1024$ adotadas em todo o livro e widgets (ex.: $B_{160.000 \times 600} \approx 732{,}4\text{ MiB}$, $U_{160.000 \times 160.000} \approx 190{,}7\text{ GiB}$) | Elimina mistura entre `MB` decimal e `GiB` binário |

### 3. Contratos Arquiteturais de Tipografia KaTeX, Responsividade e UI

*   **Tipografia KaTeX Offline:** Todas as fórmulas matemáticas do livro (Eq. 1–9 e a caixa de estabilidade logarítmica de $M_r$ no Estágio 5) usam ativos locais estáticos com fontes `.woff2` embutidas no CSS, executando renderização síncrona antes da medição de rolagem e scrollspy, preservando fallback textual acessível, rolagem horizontal em equações em bloco e exclusão de blocos de código.
*   **Navegação, Responsividade e Interações Isoladas:** A barra lateral possui 19 entradas encerrando em `#quadro-llm`, com margem de rolagem adequada para sub-âncoras sob a barra fixa superior e colapso para coluna única não-fixa abaixo de `1024px` para evitar sequestro de rolagem. O Lab JL garante atualização síncrona do limite $v < u$ ao mover `u` ou aplicar cenários rápidos; o simulador principal garante interrupção da reprodução automática e sincronização da coordenada ativa do caso exibido em saltos diretos; e ambos os painéis tabulados do Estágio 4 renderizam na inicialização para garantir consistência imediata de layout ao alternar abas.
*   **Paridade Python–JS:** Apenas os 5 blocos modulares didáticos de implementação Python são extraídos do livro para execução. O bloco da inversa vigesimal passa a espelhar integralmente as validações inteiras e de limite da versão JS, e o auditor de paridade verifica também a projeção ponderada $M_r$ de `SeqA..SeqD` e ocorrências repetidas ($\lambda > 1$) por leitor auxiliar próprio acoplado ao projetor linear Python, mantendo intacto o código didático de `M_b`.

### 4. Arquitetura Visual `CDP`

A auditoria headless em `file://` opera sem permissões artificiais de **CORS**, isola fórmulas matemáticas da sonda de contenção de diagramas SVG, valida carregamento efetivo e ausência de erros de fontes no carregamento inicial e após alternar painéis ocultos, e valida viewports estreitos (incluindo estabilidade de rolagem até o fim da página), restrições do Lab JL, saltos de fase do simulador e ambas as abas do Estágio 4.

### 5. Harness Formal em Lean 4 Puro (`formal/` — Zero Mathlib4)

O subprojeto isolado `formal/` (zero Mathlib4 e com inferência implícita do compilador desativada) valida mecanicamente todas as afirmações discretas, combinatórias e numéricas exatas do material didático no kernel sem depender de ponto flutuante opaco ou táticas não verificadas:

1.  **Separação Especificação vs. Prova via `Prop`:** Como Lean 4 não aceita declarações `theorem` sem corpo sem recorrer a `sorry`, as definições puras e os **11 enunciados `Prop`** ficam congelados por checksum criptográfico após a onda `Red`, enquanto as provas fecham na onda `Green`.
2.  **Habitabilidade na Onda `Red`:** Provas existenciais ($\exists$) garantem antes da implementação que nenhuma hipótese é vacua.
3.  **Refutação no Kernel e Auditoria Automática:** Teoremas explícitos de refutação no kernel (`¬ MutatedStmt`) provam que hipóteses essenciais não podem ser relaxadas, e o auditor automático verifica integridade do digest, compilação limpa com avisos tratados como erro na suíte negativa, ausência de escapes em comentários aninhados/literais/código de todos os arquivos formais, vinculação explícita de tipo entre provas e proposições congeladas e aderência aos axiomas padrão do kernel (ou zero axiomas).

| Grupo | Escopo Conceitual dos 11 Teoremas (`8` grupos) | Propriedade Verificada (Kernel `Nat`/`Int`/`Bool`/`List`) | Vínculo |
| :--- | :--- | :--- | :--- |
| 1 | Codificação e inversa vigesimal (`f` / `fInv`) + caso `f("ML") = 213` | Bijeção exata para $r \ge 1$ ($1 \le \text{código} \le 20^r$) ligada diretamente ao mapeamento de aminoácidos | Eq. 2–4, `#d07`, Alerta #2 |
| 2 | Linearização coluna-primeiro e cardinalidades | Bijeção na grade `400 × 400` e dimensões de espaço de estados para máscaras de proteína e DNA | Eq. 5, `#d07`–`#d08`, `#ext-mascara` |
| 3 | Métrica binária e distâncias `SeqA..SeqD` | Identidade euclidiana via diferença simétrica em domínio finito `u` e distâncias quadráticas `0, 4, 12` calculadas dos peptídeos curados | `#nivelamento-geometrico`, `#sim-sweep` |
| 4 | Invariância à sintenia em $M_b$ | Permutar a lista de proteínas preserva o conjunto suporte binário de janelas `11011` | `#d06`, `#d08` (Eq. 8) |
| 5 | Quebra de sintenia em $M_r$ | Inverter a ordem de dois peptídeos sob peso primo posicional desloca o índice primo da primeira janela | `#d08` (Eq. 6–7), `#ext-mr-epsilon` |
| 6 | Invariância à permutação de $V_{\text{MAP}}$ | Bijeção invertível sobre os 20 aminoácidos preserva a distância euclidiana entre vetores $W$ | `#d10` |
| 7 | Limite exato de mantissa em `Float64` | Produto dos 13 primeiros primos permanece abaixo de $2^{53}$ e o dos 14 primeiros ultrapassa $2^{53}$ | Alerta #3, nota $M_r$ |
| 8 | Projeção matricial por linhas ativas | Para vetor binário de suporte sem duplicatas e matriz inteira $R$, o produto equivale à soma restrita ao suporte | `#d12` (Eq. 9), simulador |

### 6. Orquestração de Execução TDD (`Red -> Green -> Critic -> Audit`)

```mermaid
flowchart LR
    R["Onda Red (Testes, Spec/Witnesses e stub Proofs)"] --> G["Onda Green (Implementação mínima e provas)"]
    G --> C["Onda Critic (Simplificação e Statement Fidelity)"]
    C --> A["Onda Audit (Mutação JS e Auditoria Lean 4)"]
```

Cada fase de implementação executa as quatro ondas isoladas: **Red** escreve os testes falhando e congela especificação e testemunhas de habitabilidade junto ao esqueleto compilável de provas; **Green** implementa código e provas mínimas sem alterar o documento de design; **Critic** revisa em modo somente-leitura reuso, simplicidade e *Statement Fidelity*; e **Audit** executa testes de mutação escopados nos motores JS e o portão mecânico formal.

--------------------------------------------------------------------------------

## Risks & Mitigations

1.  **Bloqueio CORS de fontes em `file://` sem *flags* ou quebra visual KaTeX:** *Mitigação:* todas as fontes `.woff2` embutidas no CSS local sem URLs externas `.woff`/`.ttf`, remoção da permissão artificial de CORS no harness visual e checagem ativa de fontes e contenção em painéis visíveis e ocultos.
2.  **Sequestro de rolagem e quebra de layout `< 1024px`:** *Mitigação:* regras responsivas ordenadas com maior precedência no fim da folha de estilos, sincronização lateral limitada ao modo fixado (*sticky*), proteção contra overflow em blocos flex e tabelas largas e cobertura visual em viewports tablet e celular.
3.  **Corridas assíncronas no Lab JL e desalinhamento visual no simulador:** *Mitigação:* limitação síncrona $v < u$ ao mover `u` ou aplicar cenário rápido, cancelamento de quadros agendados pendentes, isolamento por grupo de abas e sincronização segura da coordenada ativa do caso exibido.
4.  **Deriva entre Python didático e extensão $M_r$ / `#ext-mascara`:** *Mitigação:* leitor auxiliar próprio de paridade em $M_r$, cálculo estável de ocupação para cargas minúsculas e *baselines* por alfabeto com unidade **IEC** uniforme (`MiB`/`GiB`).
5.  **Falso rigor formal, ausência de toolchain Lean 4 ou falsos sobreviventes de mutação:** *Mitigação:* hash de integridade sobre a especificação congelada, portão de habitabilidade na onda `Red`, refutações concretas no kernel + verificação de ligação `Spec`/`Proofs` e zero axiomas, documentação explícita da dependência externa de toolchain Lean 4 para a etapa formal e escopo cirúrgico de mutação sobre os dois motores JS.

--------------------------------------------------------------------------------

## Alternatives Considered

### Alternativa A: Manter os 13 cartões FAQ adicionando um apêndice de equações

*   **Pros:** menor volume de alteração estrutural no documento HTML.
*   **Cons:** preserva leitura fragmentada de glossário, mantém ordem causal invertida entre `#sim-sweep` e `#d13` e separa fórmulas dos pré-requisitos necessários.
*   **Reason for Rejection:** não entrega uma jornada didática autossuficiente capaz de substituir o artigo original.

### Alternativa B: Dividir o livro em múltiplas páginas HTML, usar gerador estático ou carregar KaTeX via CDN

*   **Pros:** modulariza o HTML sem embutir ativos de renderização matemática.
*   **Cons:** cria etapa de build, quebra o funcionamento offline em `file://` e rompe a extração única para paridade Python.
*   **Reason for Rejection:** incompatível com publicação estática dupla e auditoria em arquivo único.

### Alternativa C: HTML/CSS artesanal sem KaTeX, ou fontes `.woff2` externas em pasta de fontes separada

*   **Pros:** dispensa codificar fontes em Base64 no CSS local.
*   **Cons:** HTML/CSS manual é frágil para Eq. 1–9; já fontes externas em diretório separado sofrem bloqueio **CORS** em `file://` sem *flags*.
*   **Reason for Rejection:** embutir as 20 fontes `.woff2` no CSS estático local resolve ambas as plataformas sem build.

### Alternativa D: Upload livre de `multiFASTA` e projeção completa ($160.000 \times 600$) no navegador

*   **Pros:** permitiria projetar qualquer proteína arbitrariamente no navegador.
*   **Cons:** a submatriz `14×8` do simulador cobre apenas as 14 coordenadas de `SeqA..SeqD`; SVD econômica ou matriz densa no navegador consumiria centenas de MiB a ~190,7 GiB, quebrando paridade numérica.
*   **Reason for Rejection:** viola baixa complexidade e rigor matemático frente a `#ext-mascara` ($O(1)$) e `#ext-mr-epsilon`.

### Alternativa E: Todo o nivelamento matemático em bloco único no início

*   **Pros:** separa teoria matemática pura da aplicação biológica.
*   **Cons:** gera fadiga cognitiva em biólogos iniciantes antes de saberem onde cada conceito é usado.
*   **Reason for Rejection:** o acoplamento justo-a-tempo nos Estágios 2 e 3 mantém motivação e rigor juntos.

### Alternativa F: Formalização completa com Lean 4 + Mathlib4 ou ausência de kernel formal

*   **Pros:** Mathlib4 inclui análise real para JL/SVD; não usar Lean 4 dispensa toolchain externa.
*   **Cons:** Mathlib4 exige ~3–4 GB de cache e longas provas contínuas; sem Lean 4 perde-se verificação mecânica de tipos, anti-vacuidade e auditoria de axiomas.
*   **Reason for Rejection:** **Lean 4 puro** (`formal/`, sem Mathlib4) compila em segundos as identidades discretas, deixando a parte contínua para paridade e mutação.

### Alternativa G: Runner artesanal de mutação em Node puro em vez de StrykerJS na onda `Audit`

*   **Pros:** evita qualquer dependência extra de desenvolvimento.
*   **Cons:** requer manutenção manual de mutadores AST em JavaScript.
*   **Reason for Rejection:** **StrykerJS** restrito a ferramentas de desenvolvimento (ignorado pelo Git) oferece auditoria madura fora do runtime entregue ao navegador.

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **Security & Privacy (Isolamento `file://` e Publicação Estática):** zero requisições externas em `file://` sem *flags* permissivas; zero cookies/telemetria; fallback síncrono de clipboard em origem `null`; exclusão de pacotes de desenvolvimento, relatórios e artefatos de build do pacote estático publicado.
*   **Performance & Latency:** espaço de busca interativa do Lab JL limitado para resposta imediata no navegador; `#ext-mascara` $O(1)$; renderização KaTeX síncrona antes do cálculo de rolagem; compilação Lean 4 sem Mathlib4 em segundos; notas operacionais do Estágio 5 orientando sobre custos reais da SVD em Python.
*   **Containment, Responsiveness & Portability:** viewports desktop (`1024×768` a `1920×1080`) e dispositivos estreitos (tablet/celular) sem overflow horizontal em abas visíveis ou ocultas; aplicação *stateless* (sem armazenamento persistente).

--------------------------------------------------------------------------------

## Additional Resources

*   **Artigo original do SWeeP:** [s41598-019-55627-4-sweep-ufpr.pdf](file:///home/rasert/workspace/SecondBrain/_anexos/s41598-019-55627-4-sweep-ufpr.pdf) (De Pierri et al., *Scientific Reports* 10:91, 2020, DOI `10.1038/s41598-019-55627-4`).
*   **Engenharia de Harness em Lean 4 (Second Brain):** [02-harness-engineering-matematico.md](file:///home/rasert/workspace/SecondBrain/01_Projetos/validacao-teoremas-lean4-agentes/docs/02-harness-engineering-matematico.md), [03-workflow-agentico-validacao-teoremas.md](file:///home/rasert/workspace/SecondBrain/01_Projetos/validacao-teoremas-lean4-agentes/docs/03-workflow-agentico-validacao-teoremas.md), [audit-proof.sh](file:///home/rasert/workspace/SecondBrain/01_Projetos/validacao-teoremas-lean4-agentes/starter-kit/scripts/audit-proof.sh) e [agente-auditor-fidelidade.md](file:///home/rasert/workspace/SecondBrain/01_Projetos/validacao-teoremas-lean4-agentes/starter-kit/prompts/agente-auditor-fidelidade.md).
*   **Referência visual de livro em rolagem:** [livro-ilustrado-biologia.html](file:///home/rasert/workspace/SecondBrain/01_Projetos/ia-aplicada-bioinformatica-ufpr/livro-ilustrado-biologia.html).

--------------------------------------------------------------------------------

## Future Improvements

*(Backlog de pesquisa aberta e evoluções futuras mantido sincronizado com a seção equivalente em `README.md`, fora do texto didático principal da v2):*

*   Avaliação empírica de métricas alternativas além da distância euclidiana (similaridade de cosseno, índice de Jaccard) e esquemas alternativos de ponderação além de $M_b$ e $M_r$.
*   Benchmarks em domínios não-biológicos e reprodução interativa opcional dos estudos de caso completos do artigo (8.426 proteomas mitocondriais e 10.324 proteomas bacterianos).
*   Sandbox controlado para sequências curtas digitadas sobre uma base auxiliar completa sem depender da submatriz `14×8`, aba comparativa UPGMA vs. Neighbor-Joining e exportação offline de resultados em CSV/JSON.
*   Extensão opcional futura de `formal/` com Mathlib4 para formalização contínua da concentração esférica, existência da SVD real e cotas probabilísticas do Lema JL.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

Todos os caminhos abaixo referem-se ao repositório `/home/rasert/workspace/sweep-interactive-book/`. O documento de design arquivado em `./docs/designs/sweep-interactive-book.md` permanece congelado em modo somente-leitura durante a execução das ondas TDD.

### Orquestração por Ondas TDD (`Red -> Green -> Critic -> Audit`)

*   **Fase A — Infraestrutura, Publicação Estática, KaTeX e Mutação (Alvos #1–#4 e #6):**
    *   *Red:* executa verificação de arquivos/scripts (ex.: checagem de existência de `.nojekyll`, `stryker.config.json`, `vendor/katex/` e execução de `npm run test:mutation`) comprovando falha esperada pré-criação.
    *   *Green:* cria os artefatos de deploy/mutação, executa `npm install` local (ignorado pelo Git) e empacota o KaTeX offline.
    *   *Critic:* audita isolamento de rede e runtime web.
    *   *Audit:* valida ativos offline e `git status` livre de dependências de desenvolvimento.
*   **Fase B — Harness Formal Lean 4 Puro (Alvo #5):**
    *   *Red:* cria todos os arquivos de `formal/`, fecha `Witnesses.lean`, congela `Spec.lean` via `Spec.sha256` e mantém `Proofs.lean` com stub `sorry`, comprovando falha controlada no scanner formal.
    *   *Green:* fecha todas as 11 provas sem editar `Spec.lean`.
    *   *Critic:* audita *Statement Fidelity* com Eq. 1–9 e Alertas #1–#4.
    *   *Audit:* executa `npm run test:formal` com aprovação completa do auditor.
*   **Fase C — Motores Matemáticos e Paridade Python (Alvos #7–#10 + pré-edição cirúrgica de `#py-block-2` em `index.html`):**
    *   *Red:* adiciona em `tests/engines.test.js` testes que falham nas extensões aditivas, adiciona suíte de regressão/mutação negativa nos contratos v1 e adiciona verificações negativas em `verify_parity.py`.
    *   *Green:* implementa as extensões em `js/sweep-engine.js`, anota guardas UMD em ambos os motores JS, aplica a pré-edição cirúrgica de `f_inverse` em `#py-block-2` (`index.html`, preservada depois na Fase D) e conclui a paridade Python–JS (`<= 1e-6`).
    *   *Critic:* subagente `tdd-refactor-critic` revisa reuso, helpers compartilhados e imutabilidade.
    *   *Audit:* executa `npm run test:mutation` exigindo escore global `>= 85%` sobre ambos os motores JS.
*   **Fase D — Livro em 5 Estágios, KaTeX Offline, Responsividade e Visual (Alvos #11–#15):**
    *   *Red:* atualiza `tests/visual-check.mjs` com os novos seletores, checagem de fontes e viewports estreitos, comprovando falha antes da reescrita da UI.
    *   *Green:* atualiza CSS, HTML em 5 Estágios (preservando `#py-block-2` atualizado na Fase C), controlador UI e `README.md` até aprovação visual integral.
    *   *Critic:* audita hierarquia `h1 -> h2 -> h3 -> h4 -> h5`, pureza de `#nivelamento-*`, reuso na UI e sincronia de documentação.
    *   *Audit:* executa toda a suíte unificada (`test:formal`, `test`, `verify_parity.py`, `test:mutation`, `test:visual`).

### Target Files to Create/Modify

#### 1. `.nojekyll` *(Create)*

*   **Type / Scope:** Marcador estático do GitHub Pages.
*   **Rationale:** Evita filtragem Jekyll de pastas estáticas no deploy público.
*   **Proposed Changes:** Arquivo vazio na raiz.

#### 2. `.gitignore` *(Modify)*

*   **Type / Scope:** Exclusões Git.
*   **Rationale:** Preserva exclusões da v1 (`__pycache__/`, `*.pyc`, `*.npy`, `.DS_Store`, `tmp/`, `/tmp/sweep-book-shots/`) e exclui artefatos dev/CI do versionamento e do GitHub Pages.
*   **Proposed Changes:** Adicionar `node_modules/`, `reports/` e `formal/.lake/`.

#### 3. `package.json` *(Modify)*

*   **Type / Scope:** Manifest Node (`>= 22.4.0`).
*   **Rationale:** Mantém `test` e `test:visual` e expõe execução local determinística de Lean 4 e StrykerJS sem depender de rede.
*   **Proposed Changes:** Preservar `"test"` e `"test:visual"`; adicionar `"test:mutation": "stryker run"`, `"test:formal": "bash formal/scripts/audit-proof.sh"` e `"devDependencies": { "@stryker-mutator/core": "^9.0.0" }`.

#### 4. `stryker.config.json` *(Create)*

*   **Type / Scope:** Configuração StrykerJS v9.
*   **Rationale:** Evita varredura de diretórios irrelevantes nos sandboxes temporários, desabilita falsos sobreviventes em literais de texto e evita erro de `perTest` em runner por comando.
*   **Proposed Changes:** JSON com `"testRunner": "command"`, `"commandRunner": { "command": "node --test tests/engines.test.js" }`, `"coverageAnalysis": "off"`, `"mutate": ["js/sweep-engine.js", "js/jl-lab-engine.js"]`, `"ignorePatterns": ["formal", "vendor", "reports", "tmp"]`, `"mutator": { "excludedMutations": ["StringLiteral"] }`, `"reporters": ["progress", "clear-text", "json"]`, `"thresholds": { "high": 90, "low": 85, "break": 85 }`, `"tempDirName": "tmp/stryker-tmp"`.

#### 5. `formal/` — Harness Formal em Lean 4 Puro *(Create)*

*   **Type / Scope:** Subprojeto Lean 4 puro (`leanprover/lean4:v4.13.0`, zero Mathlib4).
*   **Rationale:** Prova todas as 11 proposições discretas/exatas no kernel evitando `Float` opaco, `native_decide` e vetores densos de 160.000 posições.
*   **Proposed Changes:**
    *   `formal/lean-toolchain`: `leanprover/lean4:v4.13.0`.
    *   `formal/lakefile.lean`: inicia com `import Lake` e `open Lake DSL`, declara ``package «sweep_formal»`` com ``leanOptions := #[⟨`autoImplicit, false⟩, ⟨`relaxedAutoImplicit, false⟩]`` e target padrão ``@[default_target] lean_lib «SWeePFormal» where roots := #[`SWeePFormal]``.
    *   `formal/SWeePFormal.lean`: importa `SWeePFormal.Spec`, `SWeePFormal.Witnesses` e `SWeePFormal.Proofs`.
    *   `formal/SWeePFormal/Spec.lean` *(namespace `SWeePFormal.Spec`, somente-leitura após Onda `Red`, hash registrado em `formal/Spec.sha256`)*:
        *   Tipos e definições puras: `charToAA : Char → Option (Fin 20)` mapeando `V_MAP`; `vCode (c : Fin 20) : Nat := c.val + 1`; `fVigesimal : List (Fin 20) → Nat` e `fInverse (code r : Nat) : List (Fin 20)`; `toFortran (x y : Nat) : Nat := (y - 1) * 400 + (x - 1)`; `activeSupport11011 : List String → List Nat` (descartando janelas com `charToAA = none` e aplicando deduplicação `.eraseDups` garantindo `Nodup`); `globalWindowPos11011 : List String → String → Option Nat` (posição global 1-based da primeira ocorrência exata); `symmDiffCard {α : Type} [DecidableEq α] (a b : List α) : Nat`; `nthPrime (m : Nat) : Nat` (1-based `nthPrime 1 = 2`); `prodFirstPrimes (k : Nat) : Nat`; matrizes tipadas como `Fin u → Fin v → Int` e vetores binários por suporte sem duplicatas `(S : List (Fin u))` (`S.Nodup`).
        *   Declara exatamente as **11 proposições `Prop`** (`def <nome>_stmt : Prop := ...`):
            1. `vigesimal_bijection_stmt`: para todo `r ≥ 1` e `ds : List (Fin 20)` com `ds.length = r`, `1 ≤ fVigesimal ds ∧ fVigesimal ds ≤ 20^r ∧ fInverse (fVigesimal ds) r = ds`; e inversamente para todo `code` com `1 ≤ code ≤ 20^r`, `(fInverse code r).length = r ∧ fVigesimal (fInverse code r) = code`.
            2. `ml_eq_213_stmt`: vinculado diretamente a `charToAA`: `match charToAA 'M', charToAA 'L' with | some m, some l => fVigesimal [m, l] = 213 ∧ fInverse 213 2 = [m, l] | _, _ => False`.
            3. `fortran_index_bijection_stmt`: bijeção em grade `400 × 400` para `1 ≤ x, y ≤ 400` (`toFortran x y < 160000` e inversa exata `(idx % 400 + 1, idx / 400 + 1)`).
            4. `mask_cardinalities_stmt`: `20^(2+2) = 160000 ∧ 20^(2+3) = 3200000 ∧ 20^(3+2) = 3200000 ∧ 4^(2+2) = 256`.
            5. `binary_sq_dist_eq_symm_diff_stmt`: para todo `u : Nat` e suportes `a b : List Nat` com `a.Nodup`, `b.Nodup` e `∀ x ∈ a ++ b, x < u`, a soma em `Int` dos quadrados da diferença dos indicadores sobre `List.range u` equivale a `(symmDiffCard a b : Int)`.
            6. `seq_abcd_sq_dists_stmt`: vinculado diretamente a `activeSupport11011` sobre os 4 proteomas literais (`seqA := activeSupport11011 ["MLAKVGR", "FPTWYCD"]`, `seqB := activeSupport11011 ["MLEKVGR", "FPTWYCD"]`, `seqC := activeSupport11011 ["FPTWYCD", "MLAKVGR"]`, `seqD := activeSupport11011 ["HNQSDCI", "ERHKNQP"]`), provando `symmDiffCard seqA seqB = 4 ∧ symmDiffCard seqA seqC = 0 ∧ symmDiffCard seqA seqD = 12`.
            7. `mb_synteny_invariance_stmt`: para quaisquer listas de proteínas `p1 p2 : List String` com mesma contagem (`∀ s, p1.count s = p2.count s`), `∀ idx, idx ∈ activeSupport11011 p1 ↔ idx ∈ activeSupport11011 p2`.
            8. `mr_breaks_synteny_counterexample_stmt`: vinculado a `globalWindowPos11011`, provando que para `"FPTWY"` entre `["MLAKVGR", "FPTWYCD"]` e `["FPTWYCD", "MLAKVGR"]` obtém-se `some 8` (`nthPrime 8 = 19`) vs. `some 1` (`nthPrime 1 = 2`), e `nthPrime 1 ≠ nthPrime 8`.
            9. `vmap_permutation_preserves_w_dist_stmt`: para qualquer par inverso `π πInv : Fin 20 → Fin 20` (`∀ x, πInv (π x) = x ∧ π (πInv x) = x`) e suportes sem duplicatas `a b : List (Fin 20 × Fin 20 × Fin 20 × Fin 20)`, mapear cada quádrupla por `π` preserva `symmDiffCard`.
            10. `float64_53bit_prime_threshold_stmt`: `prodFirstPrimes 13 < 2^53 ∧ 2^53 < prodFirstPrimes 14`.
            11. `binary_row_sum_projection_exact_stmt`: para todo `u v : Nat`, `R : Fin u → Fin v → Int`, `S : List (Fin u)` com `S.Nodup` e `c : Fin v`, a soma completa em `List.finRange u` multiplicada pelo indicador `if r ∈ S then 1 else 0` equivale à soma apenas sobre `r ∈ S`.
    *   `formal/SWeePFormal/Witnesses.lean` *(namespace `SWeePFormal.Witnesses`, fechado na Onda `Red`)*: testemunhas existenciais ($\exists$) concretas para cada hipótese universal não-trivial (`r ≥ 1`, `p1 ≠ p2` com mesma contagem `∀ s, p1.count s = p2.count s`, par inverso `π, πInv` não-identidade em `Fin 20`, matriz `R` com suporte `S.Nodup` não-vazio).
    *   `formal/SWeePFormal/Proofs.lean` *(namespace `SWeePFormal.Proofs`)*: stub `theorem <nome> : SWeePFormal.Spec.<nome>_stmt := by sorry` na Onda `Red`; demonstrações completas na Onda `Green`.
    *   `formal/SWeePFormal/Mutations.lean` *(namespace `SWeePFormal.Mutations`)*: exclusivamente **teoremas explícitos de refutação no kernel** (`theorem <nome>_refuted : ¬ <MutatedStmt> := ...`) usando contraexemplos concretos para declarações quantificadas (`code = 0, r = 1` ao omitir `1 ≤ code`; `S = [0, 0]` ao omitir `S.Nodup`; constante `π := fun _ => 0` ao omitir bijeção em `V_MAP`) e `by decide` para declarações fechadas negadas (`¬ ml_eq_213_no_plus1`), verificado sem `sorry`/`axiom` via `lake env lean -DwarningAsError=true SWeePFormal/Mutations.lean`.
    *   `formal/scripts/audit-proof.sh`: entra em `formal/` (`cd "$(dirname "$0")/.."`), valida `sha256sum -c Spec.sha256`, roda `lake build`, bloqueia tokens proibidos (`sorry`, `axiom`, `native_decide`, `Lean.ofReduceBool`, `Lean.trustCompiler`, `sorryAx`) nos 6 arquivos formais (`lakefile.lean`, `SWeePFormal.lean`, `Spec.lean`, `Witnesses.lean`, `Proofs.lean` e `Mutations.lean`) **removendo comentários via lexer com estado** em Python/AWK (tratando strings com escapes, `--` e aninhamento `/- ... -/`), envia `import SWeePFormal` e `#check` / `#print axioms` via `lake env lean --stdin` para os **11 teoremas** em `SWeePFormal.Proofs` e para os teoremas em `SWeePFormal.Mutations` (validando vinculação exata de tipo com `Spec`, agrupando linhas envolvidas e aceitando apenas zero axiomas `does not depend on any axioms` ou subconjunto de `{propext, Classical.choice, Quot.sound}`), e executa `lake env lean -DwarningAsError=true SWeePFormal/Mutations.lean`.

#### 6. `vendor/katex/katex.min.js` e `vendor/katex/katex.min.css` *(Create)*

*   **Type / Scope:** Ativos estáticos locais do KaTeX (`katex@0.16.11`).
*   **Rationale:** Garante versionamento determinístico e zero dependência de `node_modules/`.
*   **Proposed Changes:** Obter a distribuição oficial pré-compilada de `katex@0.16.11` em `/tmp/katex-dist`, copiar `katex.min.js` para `vendor/katex/katex.min.js`, transformar `katex.min.css` removendo todos os `url(fonts/...woff)` e `url(fonts/...ttf)` com suas vírgulas separadoras órfãs em `src:` e substituindo todas as 20 entradas `url(fonts/...woff2)` por `data:font/woff2;base64,...` dentro de `vendor/katex/katex.min.css`, e remover `/tmp/katex-dist`.

#### 7. `tests/engines.test.js` *(Modify)*

*   **Type / Scope:** Suíte unitária Node (`node --test`).
*   **Rationale:** Preserva o helper `dist160kFromActiveIndices` (expansão esparsa 160.000D usada nos testes de distância em `W`) e todos os **9 casos `test(...)` existentes** (`6` de `SWeePEngine` e `3` de `JLLabEngine`) e cobre os novos contratos, limites e casos negativos para superar `>= 85%` no StrykerJS.
*   **Proposed Changes:**
    *   Adicionar testes negativos de `fInverse` (`(1, 0)`, `(1, -1)`, `(1, 1.5)`, `(1, true)`, `(true, 2)` lançando `RangeError`) e confirmar `fInverse(213) === 'ML'` (comprimento padrão `2`).
    *   Adicionar cobertura de regressão/mutação sobre contratos congelados existentes: `extractSpacedCoords` (`null` e `[123]` $\to$ `RangeError`; `[]` $\to$ vazio), `extractContiguous5mers` (`null` e `[123]` $\to$ `RangeError`; `[]` $\to$ vazio), `fVigesimal` (`''`, `'MX'`, `123` $\to$ `RangeError`), `toFortranIndex` (`(1, 0)`, `(1, 401)`, `(1.5, 1)`, `(1, 1.5)` $\to$ `RangeError`), `computeDistanceMatrix` (`null`, `[]`, comprimentos desiguais e linha nula $\to$ `RangeError`), `computeUpgma` (`null`, 1 rótulo, dimensão incompatível $\to$ `RangeError`), e `JLLabEngine.runExperiment` (`[]`, `'bad'`, `{ eps: NaN }`, `{ eps: 0.04 }`, `{ eps: 0.51 }`, `{ eps: '0.25' }`, `{ u: 2 }`, `{ u: 501 }`, `{ v: 1 }`, `{ v: 49 }`, `{ n: 5 }`, `{ n: 31 }`, `{ seed: 0.5 }`, `{ seed: '0' }`, `{ seed: 4294967296 }`, `{ u: 10, v: 10 }` $\to$ `RangeError`; `null` e `{ seed: 0 }` retornando estado válido sem erro).
    *   Cobrir `getStepState` em todos os passos `0..12`, estrutura recursiva completa de `upgmaTree` (`left`, `right`, `members`, `height`) e isolamento `cloneDeep` (mutar retornos de `getCase`, `getAllProjected`, `getStepState` e `JLLabEngine.runExperiment()`).
    *   Validar `Object.isFrozen` raso e aninhado (`MASK_PRESETS['11011']`, `ALPHABET_SPECS.protein`, `ORGANISM_BASELINES.protein.viral`, `CASES.SeqA.peptides`, `R_SUB[0]`); testar `computeMaskOccupancy` em `0` (`=== 0`), `1e-12` (`Math.abs(val - 1e-12) < 1e-22`), `-1`, `NaN`, `Infinity` e `'0'` (`RangeError`); e testar `classifyMaskAlert` nos limiares isolados (`(0.14, 500) -> 'ok'`, `(0.15, 500) -> 'warn'`, `(0.49, 500) -> 'warn'`, `(0.5, 500) -> 'critical'`, `(0, 1024) -> 'warn'`).
    *   Testar `computeMaskMetrics` cobrindo todas as 5 máscaras (`11011`, `11111`, `110011`, `1110111`, `111000011`), IDs inválidos (`RangeError`), `('protein', '11011', 'viral')` (`'ok'`, `732.421875 MiB`), `('protein', '11011', 'bacterial')` (`'critical'`, `loadRatio === 7.9`), `('dna', '11011', 'bacterial')` (`'critical'`, `u = 256`), `('protein', '111000011', 'bacterial')` (`'warn'`, `loadRatio === 0.39`), `('protein', '1110111', 'eukaryotic')` (`'warn'`, `u = 64000000`) e `('rna', '11011', 'viral')` (`alphabetSize === 4`).
    *   Testar `computeMrCoords` (entradas inválidas $\to$ `RangeError`; `['MLAK']`/`['XMLAK']` com `totalResidues: 4|5` e `coords: []`; `epsPrime === 0` retornando `value === 1`; `['MLAKVMLAKV']` verificando `positions: [1, 6]`, `lambda: 2`, `Math.abs(coord.value - Math.pow(26, 0.5 / 2)) <= 1e-12`; fronteira multi-proteína em `m = 8`; descarte no *gap*) e `getMrEpsilonState` (`RangeError` em inválido; equivalência com `getAllProjected()` em `0`; quebra de sintenia `distMatrix[0][2] > 0` em `0.5` e `1.0`).

#### 8. `js/sweep-engine.js` *(Modify)*

*   **Type / Scope:** Motor matemático UMD puro.
*   **Rationale:** Estende de forma aditiva preservando todas as APIs congeladas, compartilha o laço de projeção na submatriz `14×8` (`R_SUB`) entre `PRECOMPUTED` e `getMrEpsilonState`, elimina ramificações inatingíveis e isola apenas as 3 linhas de exportação UMD do StrykerJS.
*   **Proposed Changes:**
    *   Anotar as 3 linhas de guarda da exportação UMD pelo padrão sintático: `// Stryker disable next-line BlockStatement,ConditionalExpression,EqualityOperator,LogicalOperator` antes de `if (typeof module === 'object' && module.exports) {`, `// Stryker disable next-line BlockStatement,ConditionalExpression,EqualityOperator` antes de `if (typeof window !== 'undefined') {`, e `// Stryker disable next-line ConditionalExpression,EqualityOperator` antes de `})(typeof window !== 'undefined' ? window : globalThis, function () {` (mantendo o `BlockStatement` da fábrica ativo).
    *   Exportar e congelar (`deepFreeze`) `MASK_PRESETS` (objeto indexado `'11011'|'11111'|'110011'|'1110111'|'111000011'` com `{ id, label, mask, alpha, beta, gamma }`), `ALPHABET_SPECS` (`protein` $20$, `dna` $4$, `rna` $4$) e `ORGANISM_BASELINES` (`protein` e `nucleic` para `viral`, `bacterial` e `eukaryotic`).
    *   `computeMaskOccupancy(loadRatio)`: valida finito `>= 0` (`RangeError`) e retorna `-Math.expm1(-loadRatio)`.
    *   `classifyMaskAlert(occupancyFraction, bMatrixMiB)`: valida entradas finitas não negativas e retorna `'critical'` (`>= 0.5`), `'warn'` (`>= 0.15` ou `bMatrixMiB >= 1024`), ou `'ok'`.
    *   `computeMaskMetrics(alphabetId, maskId, baselineId)`: valida chaves (`RangeError`), computa `k = alpha + gamma + beta`, `activeBits = alpha + beta`, `matrixRows = alphabetSize ** alpha`, `matrixCols = alphabetSize ** beta`, `u = alphabetSize ** activeBits`, `bMatrixMiB = (u * 600 * 8) / (1024 ** 2)` (referente à matriz aleatória $B_{u \times 600}$ em `Float64`), `nWindows = baseline.numSequences * Math.max(0, baseline.meanLength - k + 1)`, `loadRatio = nWindows / u`, `occupancyFraction = computeMaskOccupancy(loadRatio)` e `alertLevel = classifyMaskAlert(occupancyFraction, bMatrixMiB)`.
    *   Extrair helper interno `projectWeightedCoords(weightedCoords)` (somando `row[col] * value` sobre `R_SUB_ROW_BY_INDEX`), reutilizado por `PRECOMPUTED` (peso `1`) e `getMrEpsilonState(epsPrime)` (peso `coord.value`).
    *   Helper incremental `getNthPrimes(count)` + `computeMrCoords(peptides, epsPrime)` (validando strings não vazias e `epsPrime` numérico finito em `[0, 1]`, pulando primos quando `epsPrime === 0` ou vazio, e calculando `m = offsets[occ.peptideIndex] + occ.start + 1` e média geométrica logarítmica) e `getMrEpsilonState(epsPrime)` (retornando `{ epsPrime, cases, distMatrix, upgma }` com `cases[caseId] = { ws, activeCount: res.coords.length, activeCoords: res.coords }`).

#### 9. `js/jl-lab-engine.js` *(Modify)*

*   **Type / Scope:** Motor matemático UMD puro do Laboratório JL.
*   **Rationale:** Preserva comportamento integral de Gram–Schmidt e banda JL, eliminando mutantes inatingíveis na exportação UMD ou cópia interna redundante na onda `Audit`.
*   **Proposed Changes:**
    *   Anotar as 3 linhas de guarda da exportação UMD pelo mesmo padrão sintático do Alvo #8 (`BlockStatement` mantido ativo na linha final da fábrica).
    *   Substituir a chamada interna redundante `cloneDeep(params)` sobre objeto recém-criado em `runExperiment()` por `Object.assign({}, params)` (removendo a função interna não utilizada para evitar mutantes órfãos no StrykerJS).

#### 10. `verify_parity.py` *(Modify)*

*   **Type / Scope:** Script Python 3 (`numpy`, `scipy`) com `--generate` e `run_audit()`.
*   **Rationale:** Fecha a brecha de validação negativa em `f_inverse` e audita $M_r$ sem alterar o retorno deduplicado de `#py-block-2` nem o projetor linear `ns["project_sweep"]`.
*   **Proposed Changes:**
    *   Preservar `--generate`, parser `<pre data-python-module="sweep-ref">` e `run_audit()`.
    *   Atualizar `load_js_ground_truth()` para emitir também `mr05: eng.getMrEpsilonState(0.5)` e `dupMr: eng.computeMrCoords(['MLAKVMLAKV'], 0.5)`.
    *   Em `run_audit()`: testar erro esperado (`ValueError`) para `f_inverse(1, 0)`, `f_inverse(1, -1)`, `f_inverse(1, True)`, `f_inverse(1, 1.5)` e `f_inverse(True, 2)` espelhado no Node.
    *   Definir `sieve_primes(count)` (retornando os *primeiros `count` primos*, e `[]` se `count == 0`) e `compute_mr_reference(peptides, eps_prime, v_map, f_vigesimal_fn)` no próprio `verify_parity.py` (devolvendo matriz esparsa `csr_matrix` `1×160.000` compatível com `ns["project_sweep"]`); validar `["MLAKVMLAKV"]` ($\lambda = 2$) contra `dupMr`, projetar `SeqA..SeqD` em `eps_prime = 0.5` sobre `ns["build_srb"](u=160_000, v=8, seed=42, save_path=None)` (`ns["project_sweep"]` + `ns["cluster_upgma"]`), e validar `dist_matrix` e alturas UPGMA contra `mr05` dentro de `TOLERANCE = 1e-6`.

#### 11. `css/styles.css` *(Modify)*

*   **Type / Scope:** Folha de estilos única offline.
*   **Rationale:** Alinha estilos com `h2 -> h3 -> h4 -> h5`, garante responsividade `< 1024px` após todas as regras de `1120px` e protege KaTeX, tabelas largas e SVGs em telas estreitas (`390×844`).
*   **Proposed Changes:**
    *   Remover `.math-eq`, `.math-var`, `.math-frac` e `.math-sum`, preservando `.math-card`.
    *   Substituir `.act-banner` por `.stage-banner h2` (`font-family: Georgia, serif`), ajustar `.chapter-card > h3` e `h4`/`h5`, remover dependência de `<h2>` nu fora dos banners; adicionar `.stage-section` (`display: flex; flex-direction: column; gap: 1.85rem; min-inline-size: 0`), `scroll-margin-top: 1.5rem` sobre `.chapter-card, h4[id], [data-panel][id], [id^="eq-"]`, `.katex-display { overflow-x: auto; overflow-y: hidden; max-inline-size: 100%; padding-block: 0.25rem; }`, `min-inline-size: 0` em `.chapter-card, .callout, .lab-panel, .chart-card, .stage-svg-box, .toggle-panel`, `overflow-wrap: anywhere` em `.chapter-card, .callout`, combinador direto `.figure-svg-wrap > svg, .stage-svg-box > svg, .chart-card > svg`, e `.table-wrapper { overflow-x: auto; max-inline-size: 100%; }`.
    *   Estilizar com `flex-wrap: wrap; gap: 0.5rem` a barra `.sweep-jumps-bar`, `.code-card-head`, a linha de cabeçalho de passo do `#sim-sweep` e o grupo de botões de cenários/reset do `#lab-jl`; estilizar `[data-toggle-group="stage4-ext"]`, `#ext-mascara`, `#ext-mr-epsilon` e estados `[data-testid="ext-mask-alert"]` (`alert--ok`, `alert--warn`, `alert--critical`).
    *   **Ao final do arquivo** (após `@media (max-width: 1120px)`): `@media (max-width: 1023px)` (`grid-template-columns: minmax(0, 1fr)` em `.book-shell`, `.chapter-nav { position: static; max-block-size: none; overflow-y: visible; }`) e `@media (max-width: 640px)` (`.sliders-grid` e `.kpi-grid` em `minmax(0, 1fr)`).

#### 12. `index.html` *(Modify)*

*   **Type / Scope:** Documento HTML5 principal.
*   **Rationale:** Entrega o livro completo em 5 Estágios, todas as Eq. 1–9 e nota $M_r$ em KaTeX offline, ganchos estáveis e blocos Python padronizados.
*   **Proposed Changes:**
    *   `<head>`: `<link rel="stylesheet" href="vendor/katex/katex.min.css">` antes de `css/styles.css`; `<script defer src="vendor/katex/katex.min.js">` antes dos scripts locais em `js/`.
    *   `.book-header`: pílula `"5 Estágios · Eq. 1–9 + 2 Labs"`.
    *   `.chapter-nav`: atualizar de 17 para **19 links** (`17 - 2 + 4 = 19`: removendo `#d03` e `#d05`, promovendo `#lab-jl` já presente na v1 para capítulo `<h3>`, e incluindo `#nivelamento-aritmetico`, `#nivelamento-geometrico`, `#guia-pratico` e `#diagnostico-falhas`, encerrando em `#quadro-llm`).
    *   `<main>`: 5 `<section class="stage-section" id="stage-1..5">` iniciando com `<header class="stage-banner"><h2>...</h2></header>`; capítulos em `<h3>` (extraindo `#lab-jl` para `<section id="lab-jl" class="chapter-card"><h3>`); subseções `#d03`, `#d05`, `#eq-1`–`#eq-9`, exemplo interno do `#metade-2-python` e cabeçalho da subseção tabulada em `#sim-sweep` usando `<h4>`.
    *   Migrar todas as equações (`#eq-1`–`#eq-9` e caixa `Nota Matemática · Estabilidade de M_r em Espaço Logarítmico`) para `data-tex="<latex>"` em `<span>` *inline* curtos e `data-tex-block="<latex>"` em `<div>` em bloco (ASCII `N_{\text{cod}}` e fallback textual no DOM; `<pre>`/`<code>` preservados sem `data-tex`); envolver todas as tabelas comparativas, de diagnóstico e `.sim-dist-table` (inclusive em `#ext-mr-epsilon`) em `<div class="table-wrapper">`; padronizar citações IEC (`~732,4 MiB`, `~190,7 GiB`, `~2–3 GiB`); apresentar Alertas #1–#4 autocontidos na ordem narrativa.
    *   `#lab-jl`: envolver `[data-jl-preset="200,4"]`, `[data-jl-preset="500,48"]` e `[data-testid="jl-reset"]` em contêiner flex com `flex-wrap: wrap`.
    *   `#sim-sweep`: adicionar `[data-sweep-jump="0|6|7|8|9|10"]`; contêiner `[data-toggle-group="stage4-ext"]` com `[data-state="mascara"]` / `[data-state="mr-epsilon"]`, colocando `id="ext-mascara"` e `id="ext-mr-epsilon"` exclusivamente nos painéis `<div data-panel="mascara" id="ext-mascara">` e `<div data-panel="mr-epsilon" id="ext-mr-epsilon">` (títulos `<h5>` internos sem `id`), controles `<select>` `[data-ext-alphabet]`, `[data-ext-mask]`, `[data-ext-profile]` e `[data-ext-eps]`, e saídas `[data-testid="ext-mask-*"]` e `[data-testid="ext-mr-*"]`.
    *   `#metade-2-python` (`#py-block-2`): preservar `f_inverse` com validação **prévia** de `length` (`int`, não `bool`, `>= 1`) antes de `20 ** length` e validação de `code`, mantendo `data-python-module="sweep-ref"` exclusivo de `#py-block-1..5`.

#### 13. `js/book-ui.js` *(Modify)*

*   **Type / Scope:** Controlador de interface IIFE offline.
*   **Rationale:** Garante renderização KaTeX segura antes do layout, corrige bugs de `< 1024px`, `reduced-motion` e `Lab JL`, e conecta `#sim-sweep` / Estágio 4 com reuso direto.
*   **Proposed Changes:**
    *   `renderMath()`: verificar `window.katex?.render`; iterar `[data-tex], [data-tex-block]`, extrair `const tex = (el.getAttribute('data-tex-block') || el.getAttribute('data-tex') || '').trim();` e `const displayMode = el.hasAttribute('data-tex-block');`, pular `<pre>`/`<code>` ou vazios, renderizar em `try/catch`; chamar em `DOMContentLoaded` e acionar `refreshProgress()` / `refreshSpy()` quando `document.fonts.ready` resolver.
    *   `initReadingProgress()`: exigir `!window.matchMedia('(prefers-reduced-motion: reduce)').matches` antes de retornar função *no-op* na ramificação nativa CSS; retornar `refresh()` na ramificação JS.
    *   `initScrollspy()`: substituir `scrollIntoView()` por ajuste de `nav.scrollTop` apenas quando `window.getComputedStyle(nav).position === 'sticky'`; retornar `refresh()`.
    *   `initToggleGroups()`: filtrar `[data-state]` e `[data-panel]` com `.closest('[data-toggle-group]') === group`.
    *   `initJLLab()`: executar `clampVForU` sincronamente no `input` de `uSlider` e **antes** de gravar `vSlider.value` nos presets/reset; cancelar `rafId` em `renderNow()`.
    *   Extrair helper `renderDistanceMatrix(tbodyEl, distMatrix)` compartilhado entre `#sim-sweep` e `#ext-mr-epsilon`.
    *   `initSweepSimulator()`: nos cliques em `[data-sweep-jump]`, validar `Number.isInteger(targetStep) && targetStep >= 0 && targetStep <= engine.MAX_STEP`, chamar `stopPlay()`, atualizar `state.step`, sincronizar `state.selectedCoord` (`null` se `targetStep < 6`; se `targetStep >= 6`, manter `state.selectedCoord` caso `state.selectedCoord && st.activeCoords.some(c => c.fortranIndex === state.selectedCoord.fortranIndex)`, senão `st.activeCoords[0] || null`), e atualizar igualmente `selectedCoord` ao trocar `[data-sweep-case]` com `state.step >= 6`; sincronizar `aria-pressed`/`.active` de `[data-sweep-jump]` (`btnStep === state.step`) dentro de `renderAll()`.
    *   `initStage4Extensions()`: conectar `#ext-mascara` via `computeMaskMetrics` formatando as 8 saídas com `formatPt`/`toLocaleString('pt-BR')` (`ext-mask-k`, `ext-mask-dims`, `ext-mask-u`, `ext-mask-ram` em `MiB`/`GiB`, `ext-mask-windows`, `ext-mask-ratio`, `ext-mask-occupancy`, `ext-mask-alert` mapeado por `alertLevel`); conectar `#ext-mr-epsilon` via `getMrEpsilonState` (`ext-mr-eps-val`, `ext-mr-dist-table` e `ext-mr-upgma-list` com helper estático `formatCaseLabel(id)` que mapeia `SeqA..SeqD` para `Seq A..Seq D` e preserva clusters intermediários `C1`, `C2`); renderizar ambos os painéis no `DOMContentLoaded`.

#### 14. `tests/visual-check.mjs` *(Modify)*

*   **Type / Scope:** Harness headless CDP (`Node >= 22.4.0`).
*   **Rationale:** Audita execução real `file://` sem flags permissivas de CORS, valida fontes KaTeX em painéis ocultos e testa responsividade e novas interações.
*   **Proposed Changes:**
    *   Remover `'--allow-file-access-from-files'` de `launchChrome()`.
    *   Atualizar `svgContainmentProbe`: filtrar SVGs com `!s.closest('.katex')`.
    *   Auditar fontes (`document.fonts.ready`, normalizando aspas): zero `status === 'error'` e `status === 'loaded'` para `KaTeX_Main` e `KaTeX_Math` no carregamento inicial e após alternar todos os grupos de abas.
    *   Testar `[768, 1024]` e `[390, 844]` além dos 4 viewports desktop: `overflowX === false`, e validar que rolagem ao fim do documento (`behavior: 'instant'` + `await rafs()`) mantém `window.scrollY > 0` em viewport estreito.
    *   Estender o Bloco 2 de testes interativos existentes (`svgContainmentProbe` e abas): validar `d01|d08|d11` e `stage4-ext`, clamping `u -> v` e `[data-jl-preset]` no Lab JL, `[data-sweep-jump]` interrompendo `Reproduzir`, e atualizações em `#ext-mascara` e `[data-ext-eps]` sem mutar `[data-testid="sweep-tree-svg"]`.

#### 15. `README.md` *(Modify)*

*   **Type / Scope:** Documentação do repositório.
*   **Rationale:** Mantém instruções e backlog sincronizados com a v2.
*   **Proposed Changes:** Documentar jornada em 5 Estágios, abertura dual (`file://` e GitHub Pages com `.nojekyll`), comandos de verificação (`npm test`, `python3 verify_parity.py`, `npm run test:visual`, `npm run test:mutation` e `npm run test:formal` exigindo `elan` / Lean 4 `v4.13.0` em dev/CI), e manter a seção de melhorias futuras alinhada a `## Future Improvements`.

--------------------------------------------------------------------------------

## Verification Plan

*   **Provas Formais (`npm run test:formal`):** digest de `Spec.lean` íntegro, `lake build` código `0`, zero tokens proibidos nos arquivos formais (após lexer de comentários), `#check` e `#print axioms` válidos para todos os 11 teoremas e teoremas de refutação, e saída `0` de `lake env lean -DwarningAsError=true SWeePFormal/Mutations.lean`.
*   **Testes Unitários (`npm test`):** 100% de aprovação nos 9 casos preservados e nos novos testes definidos no Alvo #7.
*   **Paridade Python–JS (`uv run --with numpy --with scipy python3 verify_parity.py`):** saída `0`, concordância `<= 1e-6` em `M_b`, `M_r` (`0.5`) e `["MLAKVMLAKV"]`, mais rejeição negativa simétrica de `f_inverse`.
*   **Testes de Mutação (`npm run test:mutation`):** escore global `>= 85%` em `js/sweep-engine.js` e `js/jl-lab-engine.js` com zero mutantes críticos sobreviventes nas fórmulas centrais.
*   **Auditoria Visual Headless (`npm run test:visual`):** 4 viewports desktop + `[768, 1024]` e `[390, 844]`, zero requisições externas em `file://` sem flags permissivas, zero falhas em `document.fonts`, fontes carregadas em abas visíveis e ocultas, zero `overflowX`, zero `<canvas>` e todas as interações verdes.
*   **Deploy Estático Limpo:** `git status --short` confirmando ausência de `node_modules/`, `reports/` e `formal/.lake/` versionados, além de abertura manual por duplo clique em `file://`.

--------------------------------------------------------------------------------

*Drafted with EGM*
