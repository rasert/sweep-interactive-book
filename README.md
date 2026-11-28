# SWeeP Interactive Book

Livro didático interativo em página única, em **5 Estágios**, que ensina de forma autossuficiente a matemática e a implementação em Python do algoritmo **SWeeP** (*Spaced Words Projection*) de De Pierri et al. (*Scientific Reports* 10:91, 2020, DOI `10.1038/s41598-019-55627-4`, UFPR). O livro cobre as Equações 1–9, os Alertas #1–#4 (erratas e armadilhas de implementação), dois laboratórios interativos (Lab JL e Simulador SWeeP) e blocos Python verificados por paridade com os motores JavaScript.

## Jornada em 5 Estágios

| Estágio | Conteúdo |
| :--- | :--- |
| 1 · O Problema Biológico | `multiFASTA`, alinhamento, *twilight zone*, *alignment-free* e invariância à sintenia (Alerta #1). |
| 2 · Palavras & Aritmética | Nivelamento aritmético, janelas espaçadas `11011`, codificação em base 20 (Eq. 1–5, Alerta #2), matrizes `M_r`/`M_b` e vetor esparso `W` (Eq. 6–8, Alerta #3). |
| 3 · Geometria em Alta Dimensão | Nivelamento geométrico, ortogonalidade, base `R_s`, SVD (Alerta #4), Lema de Johnson–Lindenstrauss (Eq. 9) e Laboratório JL. |
| 4 · SWeeP em Ação | Árvore filogenética/UPGMA, Simulador passo a passo (`SeqA..SeqD`, `v_sim = 8`) e extensões em abas: calculadora de máscara/saturação (`#ext-mascara`) e peso posicional `ε_primo` (`#ext-mr-epsilon`). |
| 5 · Prática, Código & Fronteira | Guia prático de parametrização, diagnóstico de falhas, cinco blocos Python (`#metade-2-python`) e quadro SWeeP vs. LLMs. |

## Como abrir

O livro é uma página estática, sem CDN, sem fontes remotas e sem etapa de build. Há duas formas equivalentes de usá-lo:

1. **Localmente via `file://` (sem servidor e sem flags do navegador):** dê duplo clique em `index.html` (ou abra `file:///.../sweep-interactive-book/index.html`) em qualquer navegador moderno. O KaTeX está empacotado em `vendor/katex/` com as 20 fontes `.woff2` embutidas em `data:` URI no CSS, de modo que as fórmulas renderizam offline sem bloqueio de CORS. O layout é responsivo: abaixo de `1024 px` o sumário passa a ocupar uma coluna única não fixa.
2. **Publicado no GitHub Pages:** habilite o Pages na branch desejada (raiz do repositório). O arquivo vazio `.nojekyll` desativa o processamento Jekyll para que as pastas estáticas (`css/`, `js/`, `vendor/`) sejam servidas sem filtragem.

## Estrutura do Repositório

```text
sweep-interactive-book/
├── .nojekyll                         # Desabilita Jekyll no GitHub Pages
├── index.html                        # Livro completo em 5 Estágios (Eq. 1–9, 2 labs, blocos Python, quadro LLM)
├── css/styles.css                    # Estilos unificados, layout responsivo (< 1024 px) e destaque sintático estático Python
├── vendor/katex/                     # KaTeX 0.16.11 local (JS + CSS com fontes .woff2 em Base64)
├── js/
│   ├── jl-lab-engine.js              # Motor UMD puro do Laboratório de Alta Dimensão (Gram-Schmidt + Lema JL)
│   ├── sweep-engine.js               # Motor UMD puro do Simulador SWeeP (base 20, máscaras, R_SUB 14x8, UPGMA, M_r)
│   └── book-ui.js                    # Controlador IIFE stateless (KaTeX, scrollspy, alternadores, SVGs, cópia síncrona em file://)
├── formal/                           # Harness formal em Lean 4 puro (sem Mathlib4)
├── verify_parity.py                  # Geração de R_SUB (--generate) e auditoria de paridade Python–JS sobre index.html
├── tests/
│   ├── engines.test.js               # Testes unitários Node >= 22.4
│   └── visual-check.mjs              # Auditoria headless via Chrome DevTools Protocol (CDP) em file://
├── stryker.config.json               # Configuração de testes de mutação (StrykerJS)
├── docs/designs/sweep-interactive-book.md
├── package.json
└── .gitignore
```

## Verificações Automatizadas

As cinco verificações abaixo ficam fora do pacote estático: nenhuma delas é carregada pelo navegador ao abrir o livro.

1. **Testes unitários dos motores matemáticos (Node >= 22.4):**
   ```bash
   npm test
   ```
2. **Auditoria visual e interativa em Chrome headless (`file://` sem flags permissivas, 4 viewports desktop + `768×1024` e `390×844`):**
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
