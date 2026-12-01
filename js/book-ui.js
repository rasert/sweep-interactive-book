/*
 * book-ui.js — Controlador de UI stateless para o SWeeP Interactive Book (100% offline via file://).
 * Depende de window.JLLabEngine e window.SWeePEngine carregados previamente via <script defer>.
 */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function createSvgEl(tag, attrs, textContent) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i++) {
        el.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    if (textContent !== undefined && textContent !== null) {
      el.textContent = String(textContent);
    }
    return el;
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function formatPt(num, digits) {
    return Number(num).toFixed(digits).replace('.', ',');
  }

  var CASE_DISPLAY_NAMES = {
    SeqA: 'Seq A',
    SeqB: 'Seq B',
    SeqC: 'Seq C',
    SeqD: 'Seq D'
  };

  function formatCaseLabel(id) {
    return CASE_DISPLAY_NAMES[id] || String(id);
  }

  function renderDistanceMatrix(tbodyEl, distMatrix) {
    if (!tbodyEl) return;
    clearNode(tbodyEl);
    var rowIds = ['SeqA', 'SeqB', 'SeqC', 'SeqD'];
    for (var r = 0; r < 4; r++) {
      var tr = document.createElement('tr');
      var th = document.createElement('th');
      th.setAttribute('scope', 'row');
      th.textContent = formatCaseLabel(rowIds[r]);
      tr.appendChild(th);
      for (var c = 0; c < 4; c++) {
        var td = document.createElement('td');
        if (distMatrix) {
          var val = distMatrix[r][c];
          td.textContent = formatPt(val, 6);
          if (r !== c && val === 0) {
            td.style.fontWeight = '800';
            td.style.color = '#059669';
          }
        } else {
          td.textContent = '—';
        }
        tr.appendChild(td);
      }
      tbodyEl.appendChild(tr);
    }
  }

  function renderMath() {
    if (!window.katex || typeof window.katex.render !== 'function') return;
    var nodes = document.querySelectorAll('[data-tex], [data-tex-block]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.closest('pre, code')) continue;
      var displayMode = el.hasAttribute('data-tex-block');
      var tex = (displayMode ? el.getAttribute('data-tex-block') : el.getAttribute('data-tex')) || '';
      tex = tex.trim();
      if (!tex) continue;
      try {
        window.katex.render(tex, el, { displayMode: displayMode, throwOnError: false });
      } catch (_err) {
        /* mantém fallback textual estático caso katex falhe */
      }
    }
  }

  /* 1. Barra de progresso fallback (somente quando scroll-driven CSS não for suportado) */
  function initReadingProgress() {
    var fill = document.querySelector('.reading-progress-fill');
    var noop = function () {};
    if (!fill) return noop;
    var reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reducedMotion && typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timeline', 'scroll()')) {
      return noop;
    }
    var update = function () {
      var scrollable = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      fill.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
    return update;
  }

  /* 2. Scrollspy acessível (.active + aria-current + guarda do rodapé para #sec-licenca-ccby) */
  function initScrollspy() {
    var nav = document.querySelector('.chapter-nav');
    var navLinks = Array.prototype.slice.call(document.querySelectorAll('.chapter-nav a[href^="#"]'));
    var noop = function () {};
    if (!navLinks.length) return noop;

    var entries = [];
    for (var i = 0; i < navLinks.length; i++) {
      var href = navLinks[i].getAttribute('href');
      var target = href ? document.querySelector(href) : null;
      if (target) entries.push({ link: navLinks[i], section: target, id: href.slice(1) });
    }
    if (!entries.length) return noop;

    function setActiveId(activeId) {
      var sidebarEl = nav ? (nav.closest('.book-sidebar') || nav) : null;
      var isSticky = sidebarEl && window.getComputedStyle(sidebarEl).position === 'sticky';
      for (var k = 0; k < entries.length; k++) {
        var isMatch = entries[k].id === activeId;
        entries[k].link.classList.toggle('active', isMatch);
        entries[k].link.setAttribute('aria-current', isMatch ? 'true' : 'false');
        if (isMatch && isSticky) {
          var navRect = nav.getBoundingClientRect();
          var linkRect = entries[k].link.getBoundingClientRect();
          if (linkRect.top < navRect.top + 8) {
            nav.scrollTop += linkRect.top - navRect.top - 8;
          } else if (linkRect.bottom > navRect.bottom - 8) {
            nav.scrollTop += linkRect.bottom - navRect.bottom + 8;
          }
        }
      }
    }

    var tickPending = false;
    function updateActive() {
      tickPending = false;
      var atBottom = (window.scrollY + window.innerHeight) >= (document.documentElement.scrollHeight - 4);
      if (atBottom) {
        setActiveId(entries[entries.length - 1].id);
        return;
      }

      var threshold = window.innerHeight * 0.28;
      var chosen = entries[0].id;
      for (var i = 0; i < entries.length; i++) {
        var rect = entries[i].section.getBoundingClientRect();
        if (rect.top <= threshold) {
          chosen = entries[i].id;
        }
      }
      setActiveId(chosen);
    }

    function onScroll() {
      if (!tickPending) {
        tickPending = true;
        window.requestAnimationFrame(updateActive);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateActive();
    return updateActive;
  }

  /* 3. Alternadores declarativos isolados por grupo */
  function initToggleGroups() {
    var groups = document.querySelectorAll('[data-toggle-group]');
    for (var g = 0; g < groups.length; g++) {
      (function (group) {
        var buttons = Array.prototype.slice.call(group.querySelectorAll('[data-state]')).filter(function (el) {
          return el.closest('[data-toggle-group]') === group;
        });
        var panels = Array.prototype.slice.call(group.querySelectorAll('[data-panel]')).filter(function (el) {
          return el.closest('[data-toggle-group]') === group;
        });

        function selectState(stateName) {
          for (var i = 0; i < buttons.length; i++) {
            var active = buttons[i].getAttribute('data-state') === stateName;
            buttons[i].setAttribute('aria-pressed', active ? 'true' : 'false');
            buttons[i].classList.toggle('active', active);
          }
          for (var j = 0; j < panels.length; j++) {
            var show = panels[j].getAttribute('data-panel') === stateName;
            if (show) panels[j].removeAttribute('hidden');
            else panels[j].setAttribute('hidden', '');
          }
        }

        for (var b = 0; b < buttons.length; b++) {
          buttons[b].addEventListener('click', function (ev) {
            selectState(ev.currentTarget.getAttribute('data-state'));
          });
        }
      })(groups[g]);
    }
  }

  /* 4. Laboratório Interativo de Alta Dimensão (JL) */
  function initJLLab() {
    var widget = document.querySelector('[data-widget="jl-lab"]');
    if (!widget || !window.JLLabEngine) return;

    var engine = window.JLLabEngine;
    var uSlider = widget.querySelector('[data-jl-param="u"]');
    var vSlider = widget.querySelector('[data-jl-param="v"]');
    var nSlider = widget.querySelector('[data-jl-param="n"]');
    var epsSlider = widget.querySelector('[data-jl-param="eps"]');

    var uValEl = widget.querySelector('[data-jl-val="u"]');
    var vValEl = widget.querySelector('[data-jl-val="v"]');
    var nValEl = widget.querySelector('[data-jl-val="n"]');
    var epsValEl = widget.querySelector('[data-jl-val="eps"]');

    var meanDegEl = widget.querySelector('[data-testid="jl-mean-deg"]');
    var orthoErrEl = widget.querySelector('[data-testid="jl-ortho-err"]');
    var withinBandEl = widget.querySelector('[data-testid="jl-within-band"]');
    var scaleFactorEl = widget.querySelector('[data-testid="jl-scale-factor"]');

    var histSvg = widget.querySelector('[data-testid="jl-hist-svg"]');
    var scatterSvg = widget.querySelector('[data-testid="jl-scatter-svg"]');
    var resetBtn = widget.querySelector('[data-testid="jl-reset"]');
    var presetBtns = Array.prototype.slice.call(widget.querySelectorAll('[data-jl-preset]'));

    function clampVForU(uVal) {
      var maxAllowed = Math.min(engine.LIMITS.vMax, uVal - 1);
      vSlider.max = String(maxAllowed);
      if (Number(vSlider.value) > maxAllowed) {
        vSlider.value = String(maxAllowed);
      }
    }

    function renderHistogram(res) {
      if (!histSvg) return;
      clearNode(histSvg);

      var W = 580;
      var H = 280;
      var padL = 52;
      var padR = 24;
      var padT = 30;
      var padB = 46;
      var plotW = W - padL - padR;
      var plotH = H - padT - padB;

      histSvg.appendChild(createSvgEl('rect', {
        x: 0, y: 0, width: W, height: H, rx: 10, fill: '#f8fafc'
      }));

      var counts = res.angleHistogram.counts;
      var maxCount = Math.max.apply(null, counts.concat([1]));

      // Grades horizontais
      for (var g = 0; g <= 4; g++) {
        var gy = padT + plotH - (g / 4) * plotH;
        histSvg.appendChild(createSvgEl('line', {
          x1: padL, y1: gy, x2: W - padR, y2: gy,
          stroke: '#e2e8f0', 'stroke-width': 1
        }));
        var tickVal = Math.round((g / 4) * maxCount);
        histSvg.appendChild(createSvgEl('text', {
          x: padL - 8, y: gy + 4, 'text-anchor': 'end',
          'font-size': 11, fill: '#64748b'
        }, tickVal));
      }

      // Barras (18 faixas de 10 graus)
      var barW = plotW / counts.length;
      for (var k = 0; k < counts.length; k++) {
        var bh = (counts[k] / maxCount) * plotH;
        var bx = padL + k * barW + 2;
        var by = padT + plotH - bh;
        var isCenter = k === 8 || k === 9;
        histSvg.appendChild(createSvgEl('rect', {
          x: bx.toFixed(1),
          y: by.toFixed(1),
          width: Math.max(4, barW - 4).toFixed(1),
          height: bh.toFixed(1),
          rx: 3,
          fill: isCenter ? '#0f766e' : '#3b82f6',
          opacity: isCenter ? '0.95' : '0.78'
        }));
      }

      // Linha de referência 90 graus (meio entre 0 e 180)
      var x90 = padL + plotW * 0.5;
      histSvg.appendChild(createSvgEl('line', {
        x1: x90, y1: padT - 4, x2: x90, y2: padT + plotH,
        stroke: '#dc2626', 'stroke-width': 2, 'stroke-dasharray': '5 4'
      }));
      histSvg.appendChild(createSvgEl('text', {
        x: x90, y: 18, 'text-anchor': 'middle',
        'font-size': 12, 'font-weight': 'bold', fill: '#dc2626'
      }, '90° (ortogonal) | μ = ' + formatPt(res.angleHistogram.meanDeg, 1) + '°'));

      // Eixo X
      histSvg.appendChild(createSvgEl('line', {
        x1: padL, y1: padT + plotH, x2: W - padR, y2: padT + plotH,
        stroke: '#475569', 'stroke-width': 1.5
      }));

      var degTicks = [0, 30, 60, 90, 120, 150, 180];
      for (var t = 0; t < degTicks.length; t++) {
        var tx = padL + (degTicks[t] / 180) * plotW;
        histSvg.appendChild(createSvgEl('text', {
          x: tx, y: padT + plotH + 18, 'text-anchor': 'middle',
          'font-size': 11, fill: '#475569'
        }, degTicks[t] + '°'));
      }
      histSvg.appendChild(createSvgEl('text', {
        x: padL + plotW / 2, y: H - 8, 'text-anchor': 'middle',
        'font-size': 11, fill: '#475569', 'font-weight': 'bold'
      }, 'Ângulo entre pares de vetores em R^u'));
    }

    function renderScatter(res) {
      if (!scatterSvg) return;
      clearNode(scatterSvg);

      var W = 580;
      var H = 280;
      var padL = 54;
      var padR = 24;
      var padT = 30;
      var padB = 46;
      var plotW = W - padL - padR;
      var plotH = H - padT - padB;

      scatterSvg.appendChild(createSvgEl('rect', {
        x: 0, y: 0, width: W, height: H, rx: 10, fill: '#f8fafc'
      }));

      var pairs = res.pairRatios;
      var minOrig = Infinity;
      var maxOrig = -Infinity;
      for (var i = 0; i < pairs.length; i++) {
        if (pairs[i].origDist < minOrig) minOrig = pairs[i].origDist;
        if (pairs[i].origDist > maxOrig) maxOrig = pairs[i].origDist;
      }
      if (!Number.isFinite(minOrig) || maxOrig <= minOrig) {
        minOrig = 0;
        maxOrig = 1;
      }
      var xPad = (maxOrig - minOrig) * 0.06;
      var xMin = Math.max(0, minOrig - xPad);
      var xMax = maxOrig + xPad;
      var yMin = 0.0;
      var yMax = 2.0;

      var mapX = function (x) {
        return padL + ((x - xMin) / (xMax - xMin)) * plotW;
      };
      var mapY = function (y) {
        var yc = Math.max(yMin, Math.min(yMax, y));
        return padT + plotH - ((yc - yMin) / (yMax - yMin)) * plotH;
      };

      // Banda JL [1 - eps, 1 + eps]
      var eps = res.params.eps;
      var yBandTop = mapY(1 + eps);
      var yBandBot = mapY(1 - eps);
      scatterSvg.appendChild(createSvgEl('rect', {
        x: padL,
        y: yBandTop,
        width: plotW,
        height: Math.max(2, yBandBot - yBandTop),
        fill: '#0f766e',
        opacity: '0.14'
      }));

      // Linha y = 1.0 (isometria ideal)
      var yOne = mapY(1.0);
      scatterSvg.appendChild(createSvgEl('line', {
        x1: padL, y1: yOne, x2: W - padR, y2: yOne,
        stroke: '#0f766e', 'stroke-width': 1.8, 'stroke-dasharray': '5 4'
      }));

      // Ticks Y
      var yTicks = [0.0, 0.5, 1.0, 1.5, 2.0];
      for (var yt = 0; yt < yTicks.length; yt++) {
        var py = mapY(yTicks[yt]);
        scatterSvg.appendChild(createSvgEl('line', {
          x1: padL, y1: py, x2: W - padR, y2: py,
          stroke: '#e2e8f0', 'stroke-width': yt === 0 ? 1.5 : 1
        }));
        scatterSvg.appendChild(createSvgEl('text', {
          x: padL - 8, y: py + 4, 'text-anchor': 'end',
          'font-size': 11, fill: '#475569'
        }, yTicks[yt].toFixed(1)));
      }

      // Pontos dos pares
      for (var p = 0; p < pairs.length; p++) {
        var pair = pairs[p];
        scatterSvg.appendChild(createSvgEl('circle', {
          cx: mapX(pair.origDist).toFixed(1),
          cy: mapY(pair.ratio).toFixed(1),
          r: 3.3,
          fill: pair.withinBand ? '#059669' : '#ea580c',
          opacity: '0.84'
        }));
      }

      scatterSvg.appendChild(createSvgEl('text', {
        x: W / 2, y: 18, 'text-anchor': 'middle',
        'font-size': 12, 'font-weight': 'bold', fill: '#0f766e'
      }, 'Banda JL [1 − ε, 1 + ε] = [' + formatPt(1 - eps, 2) + ', ' + formatPt(1 + eps, 2) + '] | Dentro: ' + formatPt(res.withinBandFraction * 100, 1) + '%'));

      // Eixo X
      scatterSvg.appendChild(createSvgEl('line', {
        x1: padL, y1: padT + plotH, x2: W - padR, y2: padT + plotH,
        stroke: '#475569', 'stroke-width': 1.5
      }));
      scatterSvg.appendChild(createSvgEl('text', {
        x: padL, y: padT + plotH + 17, 'text-anchor': 'start',
        'font-size': 10.5, fill: '#64748b'
      }, formatPt(xMin, 1)));
      scatterSvg.appendChild(createSvgEl('text', {
        x: W - padR, y: padT + plotH + 17, 'text-anchor': 'end',
        'font-size': 10.5, fill: '#64748b'
      }, formatPt(xMax, 1)));
      scatterSvg.appendChild(createSvgEl('text', {
        x: padL + plotW / 2, y: H - 8, 'text-anchor': 'middle',
        'font-size': 11, fill: '#475569', 'font-weight': 'bold'
      }, 'Distância original ||xᵢ − xⱼ|| em R^u (eixo Y = razão compensada)'));
    }

    var rafId = null;
    function renderNow() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      var uVal = parseInt(uSlider.value, 10);
      clampVForU(uVal);
      var vVal = parseInt(vSlider.value, 10);
      var nVal = parseInt(nSlider.value, 10);
      var epsVal = parseFloat(epsSlider.value);

      if (uValEl) uValEl.textContent = String(uVal);
      if (vValEl) vValEl.textContent = String(vVal);
      if (nValEl) nValEl.textContent = String(nVal);
      if (epsValEl) epsValEl.textContent = formatPt(epsVal, 2);

      uSlider.setAttribute('aria-valuetext', uVal + ' dimensões originais');
      vSlider.setAttribute('aria-valuetext', vVal + ' dimensões projetadas');
      nSlider.setAttribute('aria-valuetext', nVal + ' vetores');
      epsSlider.setAttribute('aria-valuetext', 'tolerância ' + formatPt(epsVal, 2));

      var res = engine.runExperiment({
        u: uVal,
        v: vVal,
        n: nVal,
        eps: epsVal,
        seed: engine.DEFAULTS.seed
      });

      if (meanDegEl) meanDegEl.textContent = formatPt(res.angleHistogram.meanDeg, 1) + '°';
      if (orthoErrEl) orthoErrEl.textContent = res.orthogonalityMaxError.toExponential(1).replace('.', ',');
      if (withinBandEl) withinBandEl.textContent = formatPt(res.withinBandFraction * 100, 1) + '%';
      if (scaleFactorEl) scaleFactorEl.textContent = formatPt(res.scaleFactorSqrtUOverV, 2) + '×';

      renderHistogram(res);
      renderScatter(res);
    }

    function scheduleRender() {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(renderNow);
    }

    if (uSlider) {
      uSlider.addEventListener('input', function () {
        clampVForU(parseInt(uSlider.value, 10));
        scheduleRender();
      });
    }
    [vSlider, nSlider, epsSlider].forEach(function (sl) {
      if (sl) sl.addEventListener('input', scheduleRender);
    });

    for (var p = 0; p < presetBtns.length; p++) {
      presetBtns[p].addEventListener('click', function (ev) {
        var raw = (ev.currentTarget.getAttribute('data-jl-preset') || '').split(',');
        var presetU = parseInt(raw[0], 10);
        var presetV = parseInt(raw[1], 10);
        if (!Number.isInteger(presetU) || !Number.isInteger(presetV)) return;
        uSlider.value = String(presetU);
        clampVForU(presetU);
        vSlider.value = String(Math.min(presetV, parseInt(vSlider.max, 10)));
        renderNow();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        uSlider.value = String(engine.DEFAULTS.u);
        clampVForU(engine.DEFAULTS.u);
        vSlider.value = String(engine.DEFAULTS.v);
        nSlider.value = String(engine.DEFAULTS.n);
        epsSlider.value = String(engine.DEFAULTS.eps);
        renderNow();
      });
    }

    renderNow();
  }

  /* 5. Simulador SWeeP Passo a Passo (estilo StatQuest) */
  function initSweepSimulator() {
    var widget = document.querySelector('[data-widget="sweep-sim"]');
    if (!widget || !window.SWeePEngine) return;

    var engine = window.SWeePEngine;
    var state = {
      caseId: 'SeqA',
      step: 0,
      timerId: null,
      selectedCoord: null
    };

    var caseBtns = Array.prototype.slice.call(widget.querySelectorAll('[data-sweep-case]'));
    var jumpBtns = Array.prototype.slice.call(widget.querySelectorAll('[data-sweep-jump]'));
    var prevBtn = widget.querySelector('[data-testid="sweep-prev"]');
    var nextBtn = widget.querySelector('[data-testid="sweep-next"]');
    var playBtn = widget.querySelector('[data-testid="sweep-play"]');
    var resetBtn = widget.querySelector('[data-testid="sweep-reset"]');

    var stepLabelEl = widget.querySelector('[data-testid="sweep-step-label"]');
    var narrationEl = widget.querySelector('[data-testid="sweep-narration"]');
    var windowPanelEl = widget.querySelector('[data-testid="sweep-window-panel"]');
    var wIndicesEl = widget.querySelector('[data-testid="sweep-w-indices"]');
    var decodedEl = widget.querySelector('[data-testid="sweep-decoded-coord"]');
    var matrixSvg = widget.querySelector('[data-testid="sweep-matrix-svg"]');
    var wsSvg = widget.querySelector('[data-testid="sweep-ws-svg"]');
    var distBodyEl = widget.querySelector('[data-testid="sweep-dist-tbody"]');
    var treeSvg = widget.querySelector('[data-testid="sweep-tree-svg"]');

    function stopPlay() {
      if (state.timerId !== null) {
        window.clearInterval(state.timerId);
        state.timerId = null;
      }
      if (playBtn) {
        playBtn.textContent = 'Reproduzir';
        playBtn.setAttribute('aria-pressed', 'false');
      }
    }

    function syncSelectedCoord(targetStep, st) {
      if (targetStep < 6) {
        state.selectedCoord = null;
        return;
      }
      if (state.selectedCoord && st.activeCoords.some(function (c) {
        return c.fortranIndex === state.selectedCoord.fortranIndex;
      })) {
        return;
      }
      state.selectedCoord = st.activeCoords[0] || null;
    }

    function buildNarration(st, caseInfo) {
      if (st.stage === 'scan') {
        var pepIdx = st.activeWindowIndex < 3 ? 0 : 1;
        var winInPep = st.activeWindowIndex % 3;
        return {
          badge: 'Bloco 1/6 · Varredura Spaced Words (' + (st.activeWindowIndex + 1) + '/6)',
          text: caseInfo.label + ' (' + caseInfo.role + '): lendo janela #' + (st.activeWindowIndex + 1) +
            ' no peptídeo ' + (pepIdx + 1) + ' (posição ' + (winInPep + 1) + '): "' + st.window5 +
            '". Máscara 11011 extrai esquerda s_p = "' + st.sp + '" → X = ' + st.x +
            ' e direita s_q = "' + st.sq + '" → Y = ' + st.y + ', ativando M_b(' + st.x + ', ' + st.y + ') = 1.'
        };
      }
      if (st.stage === 'matrix') {
        return {
          badge: 'Bloco 2/6 · Matriz Esparsa Binária M_b (400×400)',
          text: 'Todas as ' + st.activeCoords.length + ' coordenadas únicas de ' + caseInfo.label +
            ' foram marcadas com 1 em M_b (repetições saturam em 1). Clique em qualquer ponto ativo do mapa ao lado para decodificá-lo via f⁻¹.'
        };
      }
      if (st.stage === 'hdv') {
        return {
          badge: 'Bloco 3/6 · Vetor de Alta Dimensão W (160.000D, order="F")',
          text: 'A matriz 400×400 é desenrolada coluna por coluna no padrão Fortran: idx = (Y − 1)·400 + (X − 1). Apenas ' +
            st.wActiveIndices.length + ' posições de 160.000 valem 1; o restante é zero.'
        };
      }
      if (st.stage === 'project') {
        return {
          badge: 'Bloco 4/6 · Projeção ortonormal W_s = W · R_s (160.000D → 8D)',
          text: 'Como W é binário e esparso, W · R_s soma apenas as ' + st.wActiveIndices.length +
            ' linhas ativas da base ortonormal R_s. A dimensão cai 20.000× (160.000 → 8); com v = 8 a geometria é preservada só aproximadamente — veja o Cap. 3.1.'
        };
      }
      if (st.stage === 'distances') {
        return {
          badge: 'Bloco 5/6 · Matriz de Distâncias Euclidianas em R^8',
          text: 'Comparamos os 4 proteomas projetados (Seq A..D). Observe que d(Seq A, Seq C) = 0,000000 (invariância à ordem dos peptídeos) e d(Seq A, Seq B) = 0,015718 reflete a mutação, que cai no bit 0 da primeira janela mas em posições bit 1 das janelas seguintes.'
        };
      }
      var mergeIdx = st.step - 10;
      var m = st.upgmaMergesShown[mergeIdx];
      return {
        badge: 'Bloco 6/6 · Agrupamento UPGMA (Fusão ' + (mergeIdx + 1) + '/3)',
        text: 'Fusão UPGMA #' + m.step + ': unimos ' + m.leftId + ' + ' + m.rightId + ' na altura média h = ' +
          formatPt(m.height, 6) + ' formando {' + m.members.join(', ') + '}.'
      };
    }

    function renderWindowPanel(st, caseInfo) {
      if (!windowPanelEl) return;
      clearNode(windowPanelEl);

      var pep0 = caseInfo.peptides[0];
      var pep1 = caseInfo.peptides[1];

      function buildPeptideRow(pepText, pIndex) {
        var row = document.createElement('div');
        row.className = 'pep-strip';
        var lbl = document.createElement('strong');
        lbl.style.fontSize = '0.82rem';
        lbl.style.marginInlineEnd = '0.35rem';
        lbl.textContent = 'Pep ' + (pIndex + 1) + ':';
        row.appendChild(lbl);

        var activeInThisPep = st.stage === 'scan' && Math.floor(st.activeWindowIndex / 3) === pIndex;
        var winStart = activeInThisPep ? (st.activeWindowIndex % 3) : -1;

        for (var i = 0; i < pepText.length; i++) {
          var chip = document.createElement('span');
          chip.className = 'aa-chip';
          var bitTag = '·';
          if (activeInThisPep && i >= winStart && i < winStart + 5) {
            var offset = i - winStart;
            if (offset === 2) {
              chip.classList.add('win-bit0');
              bitTag = 'bit 0';
            } else {
              chip.classList.add('win-keep');
              bitTag = offset < 2 ? 's_p' : 's_q';
            }
          }
          chip.appendChild(document.createTextNode(pepText[i]));
          var sm = document.createElement('small');
          sm.textContent = bitTag;
          chip.appendChild(sm);
          row.appendChild(chip);
        }
        return row;
      }

      var stripsRow = document.createElement('div');
      stripsRow.className = 'pep-strips-row';
      stripsRow.appendChild(buildPeptideRow(pep0, 0));
      stripsRow.appendChild(buildPeptideRow(pep1, 1));
      windowPanelEl.appendChild(stripsRow);

      var cmp = document.createElement('div');
      cmp.className = 'decode-banner';
      cmp.textContent =
        'Preservação vs. Seq A → Espaçada 11011: ' +
        Math.round(st.preservedSpacedRatio * 6) + '/6 (' + Math.round(st.preservedSpacedRatio * 100) + '%) | ' +
        'Contígua 11111: ' + Math.round(st.preservedContigRatio * 6) + '/6 (' + Math.round(st.preservedContigRatio * 100) + '%)';
      windowPanelEl.appendChild(cmp);
    }

    function renderMatrixSvg(st) {
      if (!matrixSvg) return;
      clearNode(matrixSvg);

      var W = 520;
      var H = 340;
      var padL = 56;
      var padR = 24;
      var padT = 26;
      var padB = 46;
      var plotW = W - padL - padR;
      var plotH = H - padT - padB;

      matrixSvg.appendChild(createSvgEl('rect', {
        x: 0, y: 0, width: W, height: H, rx: 10, fill: '#f8fafc'
      }));
      matrixSvg.appendChild(createSvgEl('rect', {
        x: padL, y: padT, width: plotW, height: plotH,
        fill: '#ffffff', stroke: '#cbd5e1', 'stroke-width': 1.5
      }));

      // Grade 1..400
      var ticks = [1, 100, 200, 300, 400];
      for (var t = 0; t < ticks.length; t++) {
        var frac = (ticks[t] - 1) / 399;
        var gx = padL + frac * plotW;
        var gy = padT + frac * plotH;
        matrixSvg.appendChild(createSvgEl('line', {
          x1: gx, y1: padT, x2: gx, y2: padT + plotH, stroke: '#f1f5f9', 'stroke-width': 1
        }));
        matrixSvg.appendChild(createSvgEl('line', {
          x1: padL, y1: gy, x2: padL + plotW, y2: gy, stroke: '#f1f5f9', 'stroke-width': 1
        }));
        matrixSvg.appendChild(createSvgEl('text', {
          x: gx, y: padT + plotH + 16, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#64748b'
        }, 'Y=' + ticks[t]));
        matrixSvg.appendChild(createSvgEl('text', {
          x: padL - 7, y: gy + 4, 'text-anchor': 'end', 'font-size': 10.5, fill: '#64748b'
        }, 'X=' + ticks[t]));
      }

      matrixSvg.appendChild(createSvgEl('text', {
        x: padL + plotW / 2, y: H - 8, 'text-anchor': 'middle',
        'font-size': 11, fill: '#475569', 'font-weight': 'bold'
      }, 'Coluna Y = f(s_q) ∈ [1, 400] (clique em um ponto ativo para f⁻¹)'));

      var coords = st.activeCoords;
      var shownCount = st.stage === 'scan' ? (st.activeWindowIndex + 1) : coords.length;
      for (var i = 0; i < shownCount && i < coords.length; i++) {
        var c = coords[i];
        var cx = padL + ((c.y - 1) / 399) * plotW;
        var cy = padT + ((c.x - 1) / 399) * plotH;
        var isCurrentScan = st.stage === 'scan' && st.x === c.x && st.y === c.y;
        var isSelected = state.selectedCoord && state.selectedCoord.x === c.x && state.selectedCoord.y === c.y;

        var g = createSvgEl('g', {
          'data-coord': c.x + ',' + c.y,
          role: 'button',
          tabindex: '0',
          'aria-label': 'Coordenada X=' + c.x + ', Y=' + c.y
        });

        if (isCurrentScan || isSelected) {
          g.appendChild(createSvgEl('circle', {
            cx: cx.toFixed(1), cy: cy.toFixed(1), r: 11,
            fill: 'none', stroke: isSelected ? '#ea580c' : '#7c3aed', 'stroke-width': 2
          }));
        }

        g.appendChild(createSvgEl('circle', {
          cx: cx.toFixed(1), cy: cy.toFixed(1), r: 6.5,
          fill: isSelected ? '#ea580c' : (isCurrentScan ? '#7c3aed' : '#0f766e'),
          stroke: '#ffffff', 'stroke-width': 1.5
        }));

        function selectCoord(coord) {
          state.selectedCoord = coord;
          renderDecodedBanner(coord);
          renderMatrixSvg(engine.getStepState(state.caseId, state.step));
        }
        g.addEventListener('click', function () { selectCoord(c); });
        g.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            selectCoord(c);
          }
        });

        matrixSvg.appendChild(g);
      }
    }

    function renderDecodedBanner(coord) {
      if (!decodedEl) return;
      if (!coord) {
        decodedEl.textContent = 'Clique em uma célula (X, Y) no mapa esparso acima para decodificar via f⁻¹.';
        return;
      }
      var sp = engine.fInverse(coord.x, 2);
      var sq = engine.fInverse(coord.y, 2);
      var fIdx = engine.toFortranIndex(coord.x, coord.y);
      decodedEl.textContent =
        'Decodificado: (X=' + coord.x + ', Y=' + coord.y + ') → s_p="' + sp +
        '", s_q="' + sq + '" (máscara ' + sp + '_' + sq + ') | índice W[' + fIdx + '] = 1.';
    }

    function renderWIndices(st) {
      if (!wIndicesEl) return;
      clearNode(wIndicesEl);
      if (st.step < 7) {
        var msg = document.createElement('span');
        msg.style.fontSize = '0.84rem';
        msg.style.color = '#64748b';
        msg.textContent = 'Avance até o Passo 7 para linearizar M_b no vetor W (160.000D, order="F").';
        wIndicesEl.appendChild(msg);
        return;
      }
      for (var i = 0; i < st.wActiveIndices.length; i++) {
        var pill = document.createElement('span');
        pill.className = 'w-idx-pill';
        pill.textContent = 'W[' + st.wActiveIndices[i] + '] = 1';
        wIndicesEl.appendChild(pill);
      }
    }

    function renderWsSvg(st) {
      if (!wsSvg) return;
      clearNode(wsSvg);

      var W = 520;
      var H = 260;
      var padL = 48;
      var padR = 24;
      var padT = 28;
      var padB = 38;
      var plotW = W - padL - padR;
      var plotH = H - padT - padB;

      wsSvg.appendChild(createSvgEl('rect', {
        x: 0, y: 0, width: W, height: H, rx: 10, fill: '#f8fafc'
      }));

      if (!st.ws) {
        wsSvg.appendChild(createSvgEl('text', {
          x: W / 2, y: H / 2, 'text-anchor': 'middle',
          'font-size': 13, fill: '#64748b'
        }, 'Avance até o Passo 8 para projetar W_s = W · R_s em 8 dimensões.'));
        return;
      }

      var maxAbs = 0.02;
      for (var i = 0; i < st.ws.length; i++) {
        maxAbs = Math.max(maxAbs, Math.abs(st.ws[i]) * 1.25);
      }
      var zeroY = padT + plotH / 2;

      wsSvg.appendChild(createSvgEl('line', {
        x1: padL, y1: zeroY, x2: W - padR, y2: zeroY,
        stroke: '#475569', 'stroke-width': 1.5
      }));

      var colW = plotW / st.ws.length;
      for (var d = 0; d < st.ws.length; d++) {
        var val = st.ws[d];
        var barH = (Math.abs(val) / maxAbs) * (plotH / 2);
        var bx = padL + d * colW + 8;
        var bw = Math.max(12, colW - 16);
        var by = val >= 0 ? (zeroY - barH) : zeroY;

        wsSvg.appendChild(createSvgEl('rect', {
          x: bx.toFixed(1),
          y: by.toFixed(1),
          width: bw.toFixed(1),
          height: Math.max(2, barH).toFixed(1),
          rx: 4,
          fill: val >= 0 ? '#2563eb' : '#ea580c'
        }));

        var labelY = val >= 0 ? (by - 6) : (zeroY + barH + 13);
        wsSvg.appendChild(createSvgEl('text', {
          x: (bx + bw / 2).toFixed(1),
          y: labelY.toFixed(1),
          'text-anchor': 'middle',
          'font-size': 10,
          fill: '#0f172a',
          'font-weight': 'bold'
        }, formatPt(val, 4)));

        wsSvg.appendChild(createSvgEl('text', {
          x: (bx + bw / 2).toFixed(1),
          y: H - 10,
          'text-anchor': 'middle',
          'font-size': 11,
          fill: '#475569'
        }, 'd' + (d + 1)));
      }
    }

    function renderDistanceTable(st) {
      renderDistanceMatrix(distBodyEl, st.distMatrix);
    }

    function renderTreeSvg(st) {
      if (!treeSvg) return;
      clearNode(treeSvg);

      var W = 600;
      var H = 280;
      var xLabels = 72;
      var xBase = 118;
      var xMaxCoord = 536;
      var maxH = 0.042;
      var tracks = {
        SeqA: 54,
        SeqC: 108,
        SeqB: 162,
        SeqD: 216
      };

      treeSvg.appendChild(createSvgEl('rect', {
        x: 0, y: 0, width: W, height: H, rx: 10, fill: '#f8fafc'
      }));

      // Eixo inferior de altura UPGMA
      var yAxis = 250;
      treeSvg.appendChild(createSvgEl('line', {
        x1: xBase, y1: yAxis, x2: xMaxCoord, y2: yAxis,
        stroke: '#94a3b8', 'stroke-width': 1.5
      }));

      var scaleTicks = [0, 0.01, 0.02, 0.03, 0.04];
      for (var t = 0; t < scaleTicks.length; t++) {
        var tx = xBase + (scaleTicks[t] / maxH) * (xMaxCoord - xBase);
        treeSvg.appendChild(createSvgEl('line', {
          x1: tx.toFixed(1), y1: 30, x2: tx.toFixed(1), y2: yAxis,
          stroke: '#e2e8f0', 'stroke-width': 1
        }));
        treeSvg.appendChild(createSvgEl('text', {
          x: tx.toFixed(1), y: yAxis + 17, 'text-anchor': 'middle',
          'font-size': 10.5, fill: '#64748b'
        }, formatPt(scaleTicks[t], 2)));
      }

      // Trilhas horizontais fixas e nomes das folhas à esquerda da linha de base
      var leafOrder = [
        ['SeqA', 'Seq A'],
        ['SeqC', 'Seq C'],
        ['SeqB', 'Seq B'],
        ['SeqD', 'Seq D']
      ];
      for (var i = 0; i < leafOrder.length; i++) {
        var key = leafOrder[i][0];
        var txt = leafOrder[i][1];
        var ly = tracks[key];
        treeSvg.appendChild(createSvgEl('text', {
          x: xLabels, y: ly + 4, 'text-anchor': 'end',
          'font-size': 12.5, 'font-weight': 'bold',
          fill: key === state.caseId ? '#0f766e' : '#0f172a'
        }, txt));
        treeSvg.appendChild(createSvgEl('circle', {
          cx: xBase, cy: ly, r: 4, fill: key === 'SeqD' ? '#ea580c' : '#0f766e'
        }));
      }

      var mergesCount = st.upgmaMergesShown.length;
      if (mergesCount === 0) {
        treeSvg.appendChild(createSvgEl('text', {
          x: (xBase + xMaxCoord) / 2, y: 24, 'text-anchor': 'middle',
          'font-size': 12, fill: '#64748b'
        }, 'Avance até os Passos 10–12 para construir as fusões UPGMA.'));
        return;
      }

      var nodePos = {
        SeqA: { x: xBase, y: tracks.SeqA },
        SeqC: { x: xBase, y: tracks.SeqC },
        SeqB: { x: xBase, y: tracks.SeqB },
        SeqD: { x: xBase, y: tracks.SeqD }
      };

      var mapH = function (h) {
        return xBase + (h / maxH) * (xMaxCoord - xBase);
      };

      for (var m = 0; m < mergesCount; m++) {
        var merge = st.upgmaMergesShown[m];
        var p1 = nodePos[merge.leftId];
        var p2 = nodePos[merge.rightId];
        var mx = mapH(merge.height);
        var my = (p1.y + p2.y) / 2;
        var strokeColor = m === 0 ? '#059669' : (m === 1 ? '#2563eb' : '#7c3aed');

        // Ramos horizontais até mx
        treeSvg.appendChild(createSvgEl('line', {
          x1: p1.x.toFixed(1), y1: p1.y.toFixed(1),
          x2: mx.toFixed(1), y2: p1.y.toFixed(1),
          stroke: strokeColor, 'stroke-width': 2.5
        }));
        treeSvg.appendChild(createSvgEl('line', {
          x1: p2.x.toFixed(1), y1: p2.y.toFixed(1),
          x2: mx.toFixed(1), y2: p2.y.toFixed(1),
          stroke: strokeColor, 'stroke-width': 2.5
        }));
        // Barra vertical de fusão
        treeSvg.appendChild(createSvgEl('line', {
          x1: mx.toFixed(1), y1: p1.y.toFixed(1),
          x2: mx.toFixed(1), y2: p2.y.toFixed(1),
          stroke: strokeColor, 'stroke-width': m === 0 ? 4 : 2.5
        }));

        if (m === 0) {
          treeSvg.appendChild(createSvgEl('circle', {
            cx: mx.toFixed(1), cy: my.toFixed(1), r: 5.5,
            fill: '#ecfdf5', stroke: strokeColor, 'stroke-width': 2.5
          }));
          treeSvg.appendChild(createSvgEl('text', {
            x: (mx + 12).toFixed(1), y: (my - 3).toFixed(1),
            'text-anchor': 'start', 'font-size': 10.5, 'font-weight': 'bold', fill: strokeColor
          }, 'h₁ = 0,000000'));
          treeSvg.appendChild(createSvgEl('text', {
            x: (mx + 12).toFixed(1), y: (my + 11).toFixed(1),
            'text-anchor': 'start', 'font-size': 10, fill: strokeColor
          }, '(Seq A ≡ Seq C)'));
        } else {
          treeSvg.appendChild(createSvgEl('text', {
            x: (mx + 10).toFixed(1), y: (my - 6).toFixed(1),
            'text-anchor': 'start', 'font-size': 11, 'font-weight': 'bold', fill: strokeColor
          }, 'h' + (m + 1) + ' = ' + formatPt(merge.height, 4)));
        }

        nodePos[merge.clusterId] = { x: mx, y: my };
      }

      if (mergesCount === 3) {
        var rootPos = nodePos[st.upgmaMergesShown[2].clusterId];
        treeSvg.appendChild(createSvgEl('line', {
          x1: rootPos.x.toFixed(1), y1: rootPos.y.toFixed(1),
          x2: (rootPos.x + 28).toFixed(1), y2: rootPos.y.toFixed(1),
          stroke: '#7c3aed', 'stroke-width': 2.5
        }));
        treeSvg.appendChild(createSvgEl('text', {
          x: (rootPos.x + 32).toFixed(1), y: (rootPos.y + 4).toFixed(1),
          'text-anchor': 'start', 'font-size': 11, 'font-weight': 'bold', fill: '#7c3aed'
        }, 'Raiz'));
      }
    }

    function renderAll() {
      var st = engine.getStepState(state.caseId, state.step);
      var caseInfo = engine.getCase(state.caseId);

      for (var i = 0; i < caseBtns.length; i++) {
        var active = caseBtns[i].getAttribute('data-sweep-case') === state.caseId;
        caseBtns[i].classList.toggle('active', active);
        caseBtns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
      }

      for (var j = 0; j < jumpBtns.length; j++) {
        var btnStep = parseInt(jumpBtns[j].getAttribute('data-sweep-jump'), 10);
        var isStepMatch = btnStep === state.step;
        jumpBtns[j].classList.toggle('active', isStepMatch);
        jumpBtns[j].setAttribute('aria-pressed', isStepMatch ? 'true' : 'false');
      }

      if (prevBtn) prevBtn.disabled = state.step === 0;
      if (nextBtn) nextBtn.disabled = state.step === engine.MAX_STEP;
      if (stepLabelEl) stepLabelEl.textContent = 'Passo ' + state.step + ' / ' + engine.MAX_STEP;

      if (narrationEl) {
        var nar = buildNarration(st, caseInfo);
        narrationEl.innerHTML = '';
        var b = document.createElement('span');
        b.className = 'sim-step-badge';
        b.textContent = nar.badge;
        var p = document.createElement('p');
        p.style.margin = '0';
        p.textContent = nar.text;
        narrationEl.appendChild(b);
        narrationEl.appendChild(p);
      }

      if (st.stage === 'scan') {
        state.selectedCoord = { x: st.x, y: st.y, fortranIndex: st.fortranIndex };
      }

      renderWindowPanel(st, caseInfo);
      renderMatrixSvg(st);
      renderDecodedBanner(state.selectedCoord);
      renderWIndices(st);
      renderWsSvg(st);
      renderDistanceTable(st);
      renderTreeSvg(st);
    }

    for (var b = 0; b < caseBtns.length; b++) {
      caseBtns[b].addEventListener('click', function (ev) {
        stopPlay();
        state.caseId = ev.currentTarget.getAttribute('data-sweep-case');
        var nextSt = engine.getStepState(state.caseId, state.step);
        syncSelectedCoord(state.step, nextSt);
        renderAll();
      });
    }

    for (var jb = 0; jb < jumpBtns.length; jb++) {
      jumpBtns[jb].addEventListener('click', function (ev) {
        var targetStep = parseInt(ev.currentTarget.getAttribute('data-sweep-jump'), 10);
        if (!Number.isInteger(targetStep) || targetStep < 0 || targetStep > engine.MAX_STEP) return;
        stopPlay();
        state.step = targetStep;
        var nextSt = engine.getStepState(state.caseId, targetStep);
        syncSelectedCoord(targetStep, nextSt);
        renderAll();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        stopPlay();
        if (state.step > 0) {
          state.step -= 1;
          renderAll();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        stopPlay();
        if (state.step < engine.MAX_STEP) {
          state.step += 1;
          renderAll();
        }
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        stopPlay();
        state.step = 0;
        state.selectedCoord = null;
        renderAll();
      });
    }

    if (playBtn) {
      playBtn.addEventListener('click', function () {
        if (state.timerId !== null) {
          stopPlay();
          return;
        }
        if (state.step >= engine.MAX_STEP) {
          state.step = 0;
          state.selectedCoord = null;
          renderAll();
        }
        playBtn.textContent = 'Pausar';
        playBtn.setAttribute('aria-pressed', 'true');
        state.timerId = window.setInterval(function () {
          if (state.step >= engine.MAX_STEP) {
            stopPlay();
            return;
          }
          state.step += 1;
          renderAll();
          if (state.step >= engine.MAX_STEP) {
            stopPlay();
          }
        }, 900);
      });
    }

    renderAll();
  }

  /* 6. Cópia de código 100% compatível com file:// (origem null síncrona) */
  function syncExecCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_err) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  function initCopyButtons() {
    var buttons = document.querySelectorAll('[data-copy-target]');
    for (var i = 0; i < buttons.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var targetId = btn.getAttribute('data-copy-target');
          var pre = targetId ? document.getElementById(targetId) : null;
          var card = btn.closest('.code-card');
          var statusEl = card ? card.querySelector('[data-copy-status]') : null;
          if (!pre) return;

          var codeText = pre.textContent || '';
          var setStatus = function (msg) {
            if (statusEl) statusEl.textContent = msg;
          };

          // Sob file:// ou contexto inseguro, executar fallback síncrono imediatamente para preservar o gesto do usuário
          if (window.location.protocol === 'file:' || !window.isSecureContext || !navigator.clipboard) {
            var copied = syncExecCopy(codeText);
            setStatus(copied ? 'Copiado!' : 'Pressione Ctrl+C para copiar');
            return;
          }

          navigator.clipboard.writeText(codeText).then(
            function () {
              setStatus('Copiado!');
            },
            function () {
              var copiedFallback = syncExecCopy(codeText);
              setStatus(copiedFallback ? 'Copiado!' : 'Pressione Ctrl+C para copiar');
            }
          );
        });
      })(buttons[i]);
    }
  }

  /* 5b. Extensões da Parte III (#ext-mascara e #ext-mr-epsilon) */
  function initStage4Extensions() {
    if (!window.SWeePEngine) return;
    var engine = window.SWeePEngine;

    var alphaSel = document.querySelector('[data-ext-alphabet]');
    var maskSel = document.querySelector('[data-ext-mask]');
    var profSel = document.querySelector('[data-ext-profile]');
    var kEl = document.querySelector('[data-testid="ext-mask-k"]');
    var dimsEl = document.querySelector('[data-testid="ext-mask-dims"]');
    var uEl = document.querySelector('[data-testid="ext-mask-u"]');
    var ramEl = document.querySelector('[data-testid="ext-mask-ram"]');
    var winEl = document.querySelector('[data-testid="ext-mask-windows"]');
    var ratioEl = document.querySelector('[data-testid="ext-mask-ratio"]');
    var occEl = document.querySelector('[data-testid="ext-mask-occupancy"]');
    var alertEl = document.querySelector('[data-testid="ext-mask-alert"]');

    var alertMessages = {
      ok: 'Regime saudável: matriz esparsa bem comportada e memória moderada para B (u × 600).',
      warn: 'Atenção: ocupação estimada elevada (modelo uniforme) ou matriz B (u × 600) ≥ 1 GiB — confira a RAM disponível.',
      critical: 'Ocupação estimada a partir de 50% pelo modelo uniforme (só ordem de grandeza). Em proteínas o modelo provavelmente superestima a ocupação: o perfil bacteriano didático com 11011 é análogo ao cenário do artigo, que obteve bons resultados; em DNA/RNA, considere máscaras com mais posições lidas.'
    };

    function formatRamIec(mib) {
      if (mib >= 1024) {
        return formatPt(mib / 1024, 1) + ' GiB';
      }
      return formatPt(mib, 1) + ' MiB';
    }

    function renderMaskCalc() {
      if (!alphaSel || !maskSel || !profSel) return;
      var m = engine.computeMaskMetrics(alphaSel.value, maskSel.value, profSel.value);
      if (kEl) kEl.textContent = String(m.k) + ' resíduos (ativos: ' + m.activeBits + ', gap: ' + (m.k - m.activeBits) + ')';
      if (dimsEl) dimsEl.textContent = m.matrixRows.toLocaleString('pt-BR') + ' × ' + m.matrixCols.toLocaleString('pt-BR');
      if (uEl) uEl.textContent = m.u.toLocaleString('pt-BR');
      if (ramEl) ramEl.textContent = formatRamIec(m.bMatrixMiB);
      if (winEl) winEl.textContent = m.nWindows.toLocaleString('pt-BR');
      if (ratioEl) ratioEl.textContent = formatPt(m.loadRatio, 2);
      if (occEl) occEl.textContent = formatPt(m.occupancyFraction * 100, 1) + '%';
      if (alertEl) {
        alertEl.className = 'alert-banner alert--' + m.alertLevel;
        alertEl.textContent = alertMessages[m.alertLevel] || '';
      }
    }

    [alphaSel, maskSel, profSel].forEach(function (sel) {
      if (sel) sel.addEventListener('change', renderMaskCalc);
    });
    renderMaskCalc();

    var epsSlider = document.querySelector('[data-ext-eps]');
    var epsValEl = document.querySelector('[data-testid="ext-mr-eps-val"]');
    var mrDistBody = document.querySelector('[data-testid="ext-mr-dist-table"]');
    var mrUpgmaList = document.querySelector('[data-testid="ext-mr-upgma-list"]');

    function renderMrEpsilon() {
      if (!epsSlider) return;
      var epsVal = parseFloat(epsSlider.value);
      var st = engine.getMrEpsilonState(epsVal);
      if (epsValEl) epsValEl.textContent = formatPt(st.epsPrime, 2);
      renderDistanceMatrix(mrDistBody, st.distMatrix);
      if (mrUpgmaList) {
        clearNode(mrUpgmaList);
        var merges = st.upgma.merges;
        for (var i = 0; i < merges.length; i++) {
          var mg = merges[i];
          var li = document.createElement('li');
          li.textContent = mg.clusterId + ': ' + formatCaseLabel(mg.leftId) + ' + ' +
            formatCaseLabel(mg.rightId) + ' (altura h = ' + formatPt(mg.height, 6) + ')';
          mrUpgmaList.appendChild(li);
        }
      }
    }

    if (epsSlider) {
      epsSlider.addEventListener('input', renderMrEpsilon);
      renderMrEpsilon();
    }
  }

  /* 6. Controle único de modo de leitura (derivado do DOM, sem persistência) + compensação de rolagem */
  function initReadingMode(refreshProgress, refreshSpy) {
    var btnIni = document.querySelector('[data-reading-mode="iniciante"]');
    var btnDir = document.querySelector('[data-reading-mode="direta"]');
    var statusEl = document.querySelector('.reading-mode-status');

    function managedDetails() {
      return Array.prototype.slice.call(
        document.querySelectorAll('details[data-details-kind="nivelamento"], details[data-details-kind="aprofundamento"]')
      );
    }

    function syncFromDom() {
      var list = managedDetails();
      var openCount = 0;
      for (var i = 0; i < list.length; i++) {
        if (list[i].open) openCount++;
      }
      var allOpen = list.length > 0 && openCount === list.length;
      var allClosed = list.length > 0 && openCount === 0;
      if (btnIni) {
        btnIni.setAttribute('aria-pressed', allOpen ? 'true' : 'false');
        btnIni.classList.toggle('active', allOpen);
      }
      if (btnDir) {
        btnDir.setAttribute('aria-pressed', allClosed ? 'true' : 'false');
        btnDir.classList.toggle('active', allClosed);
      }
    }

    function findAnchor() {
      var candidates = document.querySelectorAll(
        'header.stage-banner, .chapter-card > h3, h4[id], .math-card, .lab-panel, .code-card, .figure-card, .table-wrapper, .chapter-card > p'
      );
      var fallback = null;
      for (var i = 0; i < candidates.length; i++) {
        var el = candidates[i];
        if (el.closest('details, [hidden], .sim-controls-rail')) continue;
        var rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        if (rect.top >= 0 && rect.top < window.innerHeight) {
          return el;
        }
        if (!fallback && rect.bottom > 0 && rect.top < window.innerHeight) {
          fallback = el;
        }
      }
      return fallback;
    }

    function applyBatchMode(targetOpen) {
      var list = managedDetails();
      var changed = false;
      for (var i = 0; i < list.length; i++) {
        if (list[i].open !== targetOpen) {
          changed = true;
          break;
        }
      }

      var hasScroll = window.scrollY > 0;
      var marco = hasScroll ? findAnchor() : null;
      var before = marco ? marco.getBoundingClientRect().top : null;

      for (var j = 0; j < list.length; j++) {
        list[j].open = targetOpen;
      }

      if (marco && before !== null) {
        var after = marco.getBoundingClientRect().top;
        var currentScrollY = window.scrollY;
        if (currentScrollY > 0) {
          window.scrollTo({
            top: Math.max(0, currentScrollY + (after - before)),
            behavior: 'instant'
          });
        }
      }

      syncFromDom();
      if (changed && statusEl) {
        statusEl.textContent = targetOpen
          ? 'Modo Iniciante ativado: nivelamentos abertos'
          : 'Modo Leitura Direta ativado: nivelamentos recolhidos';
      }
      if (typeof refreshProgress === 'function') refreshProgress();
      if (typeof refreshSpy === 'function') refreshSpy();
      window.dispatchEvent(new CustomEvent('sweep:layout'));
    }

    if (btnIni) {
      btnIni.addEventListener('click', function () {
        applyBatchMode(true);
      });
    }
    if (btnDir) {
      btnDir.addEventListener('click', function () {
        applyBatchMode(false);
      });
    }

    document.addEventListener('toggle', function (ev) {
      var t = ev.target;
      if (!t || t.tagName !== 'DETAILS') return;
      syncFromDom();
      if (typeof refreshProgress === 'function') refreshProgress();
      if (typeof refreshSpy === 'function') refreshSpy();
      window.dispatchEvent(new CustomEvent('sweep:layout'));
    }, true);

    syncFromDom();
    return { syncFromDom: syncFromDom };
  }

  /* 7. Autoabertura de contêineres fechados/ocultos para âncoras internas */
  function resolveHashTarget(rawHash) {
    if (!rawHash || rawHash === '#') return null;
    var rawId = rawHash.charAt(0) === '#' ? rawHash.slice(1) : rawHash;
    if (!rawId) return null;
    var decoded;
    try {
      decoded = decodeURIComponent(rawId);
    } catch (_err) {
      return null;
    }
    if (!decoded) return null;
    return document.getElementById(decoded);
  }

  function initAnchorContainers(syncReadingMode, refreshProgress, refreshSpy) {
    function openTargetContainers(target) {
      if (!target) return;
      var det = target.closest('details');
      if (det && !det.open) {
        det.open = true;
      }
      var panel = target.closest('[data-panel]');
      if (panel && panel.hasAttribute('hidden')) {
        var group = panel.closest('[data-toggle-group]');
        var stateVal = panel.getAttribute('data-panel');
        if (group && stateVal) {
          var btns = group.querySelectorAll('[data-state]');
          for (var i = 0; i < btns.length; i++) {
            if (btns[i].closest('[data-toggle-group]') === group && btns[i].getAttribute('data-state') === stateVal) {
              btns[i].click();
              break;
            }
          }
        }
      }
      if (typeof syncReadingMode === 'function') syncReadingMode();
      if (typeof refreshProgress === 'function') refreshProgress();
      if (typeof refreshSpy === 'function') refreshSpy();
      window.dispatchEvent(new CustomEvent('sweep:layout'));
    }

    document.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
      if (!a) return;
      var target = resolveHashTarget(a.getAttribute('href'));
      if (target) openTargetContainers(target);
    });

    window.addEventListener('hashchange', function () {
      var target = resolveHashTarget(window.location.hash);
      if (!target) return;
      openTargetContainers(target);
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
      if (typeof refreshProgress === 'function') refreshProgress();
      if (typeof refreshSpy === 'function') refreshSpy();
      window.dispatchEvent(new CustomEvent('sweep:layout'));
    });

    return openTargetContainers;
  }

  /* 8. Barra lateral direita contextual para os simuladores (>= 1280px) */
  function initSimulatorRail() {
    var rail = document.querySelector('.sim-controls-rail');
    var entries = ['jl-lab', 'sweep-sim'].map(function (key) {
      return {
        key: key,
        widget: document.querySelector('[data-widget="' + key + '"]'),
        slot: document.querySelector('[data-sim-slot="' + key + '"]'),
        deck: document.querySelector('[data-sim-deck="' + key + '"]')
      };
    }).filter(function (item) {
      return item.widget && item.slot && item.deck;
    });

    if (!rail || entries.length === 0) return function () {};

    var mql = window.matchMedia ? window.matchMedia('(min-width: 1280px)') : null;
    var rafPending = false;

    function computeVisiblePx(el) {
      var r = el.getBoundingClientRect();
      if (r.height <= 0 || r.width <= 0) return { px: 0, ratio: 0 };
      var top = Math.max(0, r.top);
      var bottom = Math.min(window.innerHeight, r.bottom);
      var px = Math.max(0, bottom - top);
      return { px: px, ratio: px / r.height };
    }

    function syncRail() {
      var wide = mql ? mql.matches : window.innerWidth >= 1280;
      if (!wide) {
        entries.forEach(function (item) {
          item.deck.hidden = false;
          if (item.deck.parentNode !== item.slot) {
            item.slot.appendChild(item.deck);
          }
        });
        rail.setAttribute('data-active-sim', '');
        rail.setAttribute('aria-hidden', 'true');
        return;
      }

      var best = null;
      var bestScore = 0;
      entries.forEach(function (item) {
        if (item.deck.parentNode !== rail) {
          rail.appendChild(item.deck);
        }
        var vis = computeVisiblePx(item.widget);
        if (vis.px >= 60 && vis.ratio >= 0.12 && vis.px > bestScore) {
          bestScore = vis.px;
          best = item;
        }
      });

      var activeKey = best ? best.key : '';
      entries.forEach(function (item) {
        item.deck.hidden = item.key !== activeKey;
      });
      rail.setAttribute('data-active-sim', activeKey);
      rail.setAttribute('aria-hidden', activeKey ? 'false' : 'true');
    }

    function scheduleSync() {
      if (rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(function () {
        rafPending = false;
        syncRail();
      });
    }

    if (typeof window.IntersectionObserver === 'function') {
      var observer = new window.IntersectionObserver(scheduleSync, {
        threshold: [0, 0.05, 0.12, 0.25, 0.5, 0.75, 1]
      });
      entries.forEach(function (item) { observer.observe(item.widget); });
    }

    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', syncRail, { passive: true });
    window.addEventListener('sweep:layout', scheduleSync);
    if (mql) {
      if (typeof mql.addEventListener === 'function') mql.addEventListener('change', syncRail);
      else if (typeof mql.addListener === 'function') mql.addListener(syncRail);
    }
    document.addEventListener('toggle', scheduleSync, true);

    syncRail();
    return syncRail;
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (typeof performance !== 'undefined' && typeof performance.mark === 'function') {
      performance.mark('sweep:init-start');
    }
    renderMath();
    var refreshProgress = initReadingProgress();
    var refreshSpy = initScrollspy();
    initToggleGroups();
    var modeApi = initReadingMode(refreshProgress, refreshSpy);
    var openTargetContainers = initAnchorContainers(modeApi.syncFromDom, refreshProgress, refreshSpy);
    initJLLab();
    initSweepSimulator();
    initStage4Extensions();
    initCopyButtons();
    var syncSimRail = initSimulatorRail();

    var initialTarget = resolveHashTarget(window.location.hash);
    if (initialTarget) {
      openTargetContainers(initialTarget);
      initialTarget.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    refreshProgress();
    refreshSpy();
    syncSimRail();
    window.addEventListener('hashchange', syncSimRail);

    if (typeof performance !== 'undefined' && typeof performance.mark === 'function') {
      performance.mark('sweep:init-end');
      if (typeof performance.measure === 'function') {
        performance.measure('sweep:init', 'sweep:init-start', 'sweep:init-end');
      }
    }

    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
      document.fonts.ready.then(function () {
        refreshProgress();
        refreshSpy();
        syncSimRail();
      });
    }
  });
})();
