# SWeeP Interactive Book

Livro didático interativo em página única, **100% offline via `file://`** (sem servidor local, sem CDN e sem `node_modules`), explicando visualmente a matemática e a implementação em Python do algoritmo **SWeeP** (*Spaced Words Projection*) de De Pierri et al. (*Scientific Reports* 10:91, 2020, DOI `10.1038/s41598-019-55627-4`, UFPR).

## Como abrir

Basta dar duplo clique em `index.html` (ou abrir `file:///.../sweep-interactive-book/index.html`) em qualquer navegador desktop moderno (`≥ 1024 px` de largura).

## Estrutura do Repositório

```text
sweep-interactive-book/
├── index.html                        # Livro completo (Metade 1: 13 conceitos + 2 labs | Metade 2: Python + quadro LLM)
├── css/styles.css                    # Estilos unificados, fórmulas HTML/CSS, destaque sintático estático Python
├── js/
│   ├── jl-lab-engine.js              # Motor UMD puro do Laboratório de Alta Dimensão (Gram-Schmidt + Lema JL)
│   ├── sweep-engine.js               # Motor UMD puro do Simulador SWeeP (base 20, 11011 vs 11111, R_SUB 14x8, UPGMA)
│   └── book-ui.js                    # Controlador IIFE stateless (scrollspy, alternadores, SVGs, cópia síncrona em file://)
├── verify_parity.py                  # Geração de R_SUB (--generate) e auditoria de paridade Python–JS sobre index.html
├── tests/
│   ├── engines.test.js               # Testes unitários Node >= 22.4 (zero dependências npm)
│   └── visual-check.mjs              # Auditoria headless via Chrome DevTools Protocol (CDP) em file://
├── docs/designs/sweep-interactive-book.md
├── package.json
└── .gitignore
```

## Verificações Automatizadas

1. **Testes unitários dos motores matemáticos (Node >= 22.4):**
   ```bash
   npm test
   ```
2. **Auditoria de paridade entre os blocos Python de `index.html` e `js/sweep-engine.js`:**
   ```bash
   python3 verify_parity.py
   # ou, utilizando uv caso numpy/scipy não estejam no Python global:
   uv run --with numpy --with scipy python3 verify_parity.py
   ```
3. **Auditoria visual e interativa em Chrome headless (`file://` em 4 viewports desktop):**
   ```bash
   npm run test:visual
   # variáveis opcionais de ambiente:
   # CHROME_PATH=/caminho/do/chrome CHROME_NO_SANDBOX=1 npm run test:visual
   ```
