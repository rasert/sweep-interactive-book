# Diretrizes do Repositório — SWeeP Interactive Book

Este repositório contém um livro didático interativo estático e offline (sem servidor, sem CDN, sem etapa de build), baseado em De Pierri et al. (*Scientific Reports* 10:91, 2020, DOI `10.1038/s41598-019-55627-4`, CC BY 4.0) para *onboarding* no laboratório de bioinformática da **UFPR**.

## Regra Inviolável dos Simuladores

1. **Enquadramento integral sem rolagem em desktop (`>= 1280×720`):**
   - Os dois simuladores principais — **Laboratório JL** (`[data-widget="jl-lab"]`, Cap. 3.1) e **Simulador SWeeP** (`[data-widget="sweep-sim"]`, Cap. 3.2) — junto de sua barra lateral direita de controles (`.sim-controls-rail`) devem caber **100% visíveis dentro do viewport**, **sem rolagem vertical nem horizontal** (`height <= innerHeight`, `scrollWidth <= clientWidth`, `scrollHeight <= clientHeight`, e zero sobreposição com `<main>`), nas resoluções `1280×720`, `1440×900` e `1920×1080`.
   - Para o **Simulador SWeeP**, todos os cinco painéis visuais (Peptídeos, Mapa esparso `M_b`, Vetor `W_s`, Matriz `4×4` e Dendrograma UPGMA) devem permanecer visíveis simultaneamente nos passos `0..12`, em todos os casos (`SeqA..SeqD`) e após a decodificação `f⁻¹`.
2. **Barra contextual direita (`.sim-controls-rail`):**
   - Em `>= 1280px`, `.book-shell` organiza-se em 3 colunas (`[.book-sidebar] | [<main>] | [.sim-controls-rail]`).
   - Os controles de cada simulador (incluindo a narração `Bloco X/6` do SWeeP) ficam acoplados à `.sim-controls-rail` somente quando o respectivo simulador está visível na tela (escolhendo o de maior área visível em caso de transição) e ficam **ocultos** nos capítulos textuais (`aria-hidden="true"`, `data-active-sim=""`).
   - Em `< 1280px` (`1024×768`, tablet e celular), a coluna direita é desabilitada e cada conjunto de controles retorna inline ao topo do próprio simulador (`[data-sim-slot]`), preservando 2 colunas de gráficos em `1024×768` e empilhamento apenas em `<= 1023px`.

## Portões Obrigatórios Antes de Concluir Alterações

Sempre execute e aprove os quatro comandos abaixo antes de finalizar qualquer modificação:

```bash
npm test
npm run test:formal
uv run --with numpy --with scipy python3 verify_parity.py
npm run test:visual
```

Se houver alteração nos motores (`js/sweep-engine.js`, `js/jl-lab-engine.js`), execute também `npm run test:mutation` (exige escore `>= 85%`) e remova diretórios temporários de relatório (`reports/`).
