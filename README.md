# SWeeP Interactive Book

> **Acesse online via GitHub Pages:** https://rasert.github.io/sweep-interactive-book/

Livro didático interativo em página única, desenvolvido como guia de *onboarding* para o laboratório de bioinformática da **UFPR**, que apresenta de forma contínua e autossuficiente a motivação biológica, a formulação matemática (Equações 1–9), os simuladores interativos e a implementação verificada em Python 3 do algoritmo **SWeeP** (*Spaced Words Projection*), baseado no artigo original de De Pierri et al. (*Scientific Reports* 10:91, 2020, DOI `10.1038/s41598-019-55627-4`) sob licença **CC BY 4.0**.

## Estrutura Narrativa e Modos de Leitura

A organização completa de Partes e capítulos do livro é definida de forma canônica em `CANON` dentro de [`tests/visual-check.mjs`](tests/visual-check.mjs) (auditada automaticamente pelo comando `npm run test:visual` contra a navegação e os cartões de capítulo em `index.html`):

* **Parte I · Introdução e Contexto Biológico:** contextualiza proteínas, proteomas, o gargalo computacional do alinhamento clássico e a virada *alignment-free*, culminando na visão panorâmica da Figura 1 redesenhada em português.
* **Parte II · O Método Passo a Passo:** formaliza a entrada `multiFASTA`, palavras espaçadas (`11011`), codificação e inversão vigesimal (Eq. 1–5), matrizes reversível (`M_r`) e binária (`M_b`, Eq. 6–8), projeção ortonormal por SVD e Lema de Johnson–Lindenstrauss (Eq. 9), além de distância euclidiana e métodos hierárquicos de agrupamento (NJ, UPGMA e Ward).
* **Parte III · Demonstração Prática:** reúne o **Laboratório JL** (concentração angular em alta dimensão e aproximação por Gram–Schmidt), a explicação da ponte didática `v_sim = 8` versus o padrão produtivo `v = 600`, e o **Simulador SWeeP** passo a passo sobre quatro proteomas curados (`SeqA..SeqD`) com duas abas isoladas (`#ext-mascara` e `#ext-mr-epsilon`).
* **Parte IV · Resultados, Discussão e Prática:** sintetiza os resultados publicados dos estudos mitocondrial e bacteriano (mantendo fora do escopo a reprodução gráfica completa de árvores e detalhamentos taxonômicos), discute limites e o quadro comparativo frente a pLMs/LLMs, apresenta o guia operacional e diagnóstico rápido em laboratório, expõe o *pipeline* modular em Python 3 verificado por paridade e detalha integralmente a atribuição CC BY 4.0, erratas e acréscimos `[Guia UFPR]`.

O painel lateral traz um seletor único de **Modo de Leitura** que recalcula o estado diretamente do DOM (sem persistência em navegador):

* **Modo Iniciante:** mantém abertos todos os blocos de nivelamento matemático e aprofundamento lateral exatamente no ponto do texto onde cada conceito surge, com compensação automática de rolagem.
* **Modo Leitura Direta:** recolhe nivelamentos e aprofundamentos para leitura contínua do artigo adaptado, preservando o estado explícito das notas recolhíveis de errata e abrindo automaticamente qualquer contêiner alvo via links de âncora (`#id`).

Todas as afirmações provenientes do artigo original são diferenciadas dos acréscimos didáticos UFPR e das erratas matemáticas documentadas por selos visuais de proveniência (`[Artigo · CC BY 4.0]`, `[Artigo, corrigido]` e `[Guia UFPR]`).

## Como abrir

O livro é uma página estática, sem CDN, sem fontes remotas e sem etapa de build. Há duas formas equivalentes de usá-lo:

1. **Localmente via `file://` (sem servidor e sem flags do navegador):** dê duplo clique em `index.html` (ou abra `file:///.../sweep-interactive-book/index.html`) em qualquer navegador moderno. O KaTeX está empacotado em `vendor/katex/` com as 20 fontes `.woff2` embutidas em `data:` URI no CSS, de modo que as fórmulas renderizam offline sem bloqueio de CORS. O layout é responsivo: abaixo de `1024 px`, a barra do seletor de modo permanece fixa no topo e o sumário passa a ocupar coluna única não fixa.
2. **Publicado no GitHub Pages:** acessível online em [https://rasert.github.io/sweep-interactive-book/](https://rasert.github.io/sweep-interactive-book/) (publicado a partir da raiz `/` da branch `main`). O arquivo vazio `.nojekyll` desativa o processamento Jekyll para que as pastas estáticas (`css/`, `js/`, `vendor/`) sejam servidas sem filtragem.

## Estrutura do Repositório

```text
sweep-interactive-book/
├── .nojekyll                         # Desabilita Jekyll no GitHub Pages
├── index.html                        # Livro interativo completo (Partes e capítulos conforme CANON)
├── css/styles.css                    # Estilos unificados, layout responsivo (< 1024 px) e destaque sintático estático Python
├── vendor/katex/                     # KaTeX 0.16.11 local (JS + CSS com fontes .woff2 em Base64)
├── js/
│   ├── jl-lab-engine.js              # Motor UMD puro do Laboratório JL (Gram-Schmidt + Lema JL)
│   ├── sweep-engine.js               # Motor UMD puro do Simulador SWeeP (base 20, máscaras, R_SUB 14x8, UPGMA, M_r)
│   └── book-ui.js                    # Controlador IIFE sem estado persistido (KaTeX, scrollspy, modos, abas, SVGs, cópia em file://)
├── formal/                           # Harness formal em Lean 4 puro (sem Mathlib4)
├── verify_parity.py                  # Geração de R_SUB (--generate) e auditoria de paridade Python–JS sobre index.html
├── tests/
│   ├── engines.test.js               # Testes unitários Node >= 22.4
│   └── visual-check.mjs              # Auditoria headless via Chrome DevTools Protocol (CDP) em file:// (define CANON)
├── stryker.config.json               # Configuração de testes de mutação (StrykerJS)
├── docs/designs/sweep-interactive-book.md
├── package.json
└── .gitignore
```

## Licença e Atribuição CC BY 4.0

O conteúdo adaptado do artigo original segue os termos da licença **Creative Commons Atribuição 4.0 Internacional (`https://creativecommons.org/licenses/by/4.0/`)**, com atribuição nominal completa aos 13 autores, DOI `10.1038/s41598-019-55627-4`, registro explícito das sete erratas notacionais corrigidas, lista transparente de omissões e acréscimos `[Guia UFPR]`, e declaração de não endosso na seção final do livro (`#sec-licenca-ccby`).

## Verificações Automatizadas

As cinco verificações abaixo ficam fora do pacote estático: nenhuma delas é carregada pelo navegador ao abrir o livro.

1. **Testes unitários dos motores matemáticos (Node >= 22.4):**
   ```bash
   npm test
   ```
2. **Auditoria visual, estrutural (`CANON`) e de cobertura em Chrome headless (`file://` sem flags permissivas, 6 viewports):**
   ```bash
   npm run test:visual
   # variáveis opcionais de ambiente:
   # CHROME_PATH=/caminho/do/chrome CHROME_NO_SANDBOX=1 npm run test:visual
   ```
3. **Testes de mutação (StrykerJS, exige `npm install` para as dependências de desenvolvimento; limiar mínimo de 85%):**
   ```bash
   npm install
   npm run test:mutation
   ```
4. **Provas formais em Lean 4 puro (exige `elan` com o toolchain Lean 4 `v4.13.0` em desenvolvimento/CI):**
   ```bash
   npm run test:formal
   ```
5. **Auditoria de paridade entre os blocos Python de `index.html` e `js/sweep-engine.js` (tolerância `1e-6`):**
   ```bash
   python3 verify_parity.py
   # ou, utilizando uv caso numpy/scipy não estejam no Python global:
   uv run --with numpy --with scipy python3 verify_parity.py
   ```

## Melhorias Futuras

*(Backlog de pesquisa aberta, fora do escopo didático da versão atual; mantido sincronizado com a seção `Future Improvements` de `docs/designs/sweep-interactive-book.md`.)*

- Avaliação empírica de métricas alternativas além da distância euclidiana (similaridade de cosseno, índice de Jaccard) e esquemas alternativos de ponderação além de `M_b` e `M_r`.
- Benchmarks em domínios não-biológicos e reprodução interativa opcional dos estudos de caso completos do artigo (8.426 proteomas mitocondriais e 10.324 proteomas bacterianos).
- Sandbox controlado para sequências curtas digitadas sobre uma base auxiliar completa, sem depender da submatriz `14×8`, aba comparativa UPGMA vs. Neighbor-Joining e exportação offline de resultados em CSV/JSON.
- Extensão opcional futura de `formal/` com Mathlib4 para formalização contínua da concentração esférica, existência da SVD real e cotas probabilísticas do Lema JL.
