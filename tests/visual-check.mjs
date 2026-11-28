/*
 * visual-check.mjs — Harness headless via Chrome DevTools Protocol sobre WebSocket
 * nativo do Node >= 22.4 (sem node_modules). Audita o SWeeP Interactive Book via file://
 * em 4 resoluções desktop, zero tráfego externo, SVGs e todas as interações.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SHOTS_DIR = '/tmp/sweep-book-shots';
const PAGE_URL = new URL('../index.html', import.meta.url).href;
const ALLOWED_SCHEMES = ['file:', 'data:', 'blob:', 'about:'];
// Viewports auditados: celular (390×844), tablet (768×1024) e 4 desktops (1024×768 a 1920×1080).
const VIEWPORTS = [
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080]
];

const failures = [];
const fail = (msg) => {
  failures.push(msg);
  console.error('  ✗ ' + msg);
};
const ok = (msg) => console.log('  ✓ ' + msg);
const section = (msg) => console.log('\n▸ ' + msg);

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates = [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.handlers = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id !== undefined) {
        const p = this.pending.get(msg.id);
        if (!p) return;
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
        return;
      }
      const hs = this.handlers.get(msg.method);
      if (hs) hs.forEach((h) => h(msg.params));
    });
  }

  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error('timeout em ' + method));
        }
      }, 20000);
    });
  }

  on(method, handler) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    this.handlers.get(method).push(handler);
  }

  async eval(expression) {
    const r = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (r.exceptionDetails) {
      throw new Error(
        'eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)
      );
    }
    return r.result.value;
  }
}

async function launchChrome(bin) {
  const userDataDir = join(tmpdir(), 'sweep-book-chrome-' + process.pid);
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    '--disable-gpu',
    '--hide-scrollbars',
    '--user-data-dir=' + userDataDir,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-timer-throttling',
    'about:blank'
  ];
  const needsNoSandbox =
    process.env.CHROME_NO_SANDBOX === '1' || process.getuid?.() === 0;
  if (needsNoSandbox) args.unshift('--no-sandbox', '--disable-setuid-sandbox');

  const proc = spawn(bin, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  let buf = '';
  const wsUrl = await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('Chrome não anunciou o WebSocket em 10 s:\n' + buf)),
      10000
    );
    proc.stderr.on('data', (d) => {
      buf += d.toString();
      const m = /ws:\/\/[^\s]+/.exec(buf);
      if (m) {
        clearTimeout(timer);
        resolve(m[0]);
      }
    });
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error('Chrome saiu com código ' + code + ':\n' + buf));
    });
  });

  const origin = 'http://' + new URL(wsUrl).host;
  let pageWsUrl = null;
  for (let i = 0; i < 50 && !pageWsUrl; i++) {
    try {
      const list = await (await fetch(origin + '/json/list')).json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) pageWsUrl = page.webSocketDebuggerUrl;
    } catch {
      /* aguardando /json/list */
    }
    if (!pageWsUrl) await new Promise((r) => setTimeout(r, 100));
  }
  if (!pageWsUrl) {
    throw new Error('nenhum target de página exposto pelo Chrome em ' + origin);
  }
  return { proc, wsUrl: pageWsUrl, userDataDir };
}

const fontAuditProbe = `(async () => {
  await document.fonts.ready;
  const fonts = Array.from(document.fonts).map((f) => ({
    family: f.family.replace(/^['"]|['"]$/g, ''),
    status: f.status
  }));
  return {
    total: fonts.length,
    fontErrors: fonts.filter((f) => f.status === 'error').length,
    katexMainLoaded: fonts.some((f) => f.family === 'KaTeX_Main' && f.status === 'loaded'),
    katexMathLoaded: fonts.some((f) => f.family === 'KaTeX_Math' && f.status === 'loaded')
  };
})()`;

const svgContainmentProbe = `(() => {
  const root = document.documentElement;
  const badTexts = [];
  const zeroSvgs = [];
  const svgs = Array.from(document.querySelectorAll('svg'));
  for (let idx = 0; idx < svgs.length; idx++) {
    const svg = svgs[idx];
    if (svg.closest('[hidden], .katex')) continue;
    const cs = getComputedStyle(svg);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    svg.scrollIntoView({ block: 'center', behavior: 'instant' });
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      zeroSvgs.push(svg.getAttribute('data-testid') || svg.getAttribute('aria-label') || 'svg-' + idx);
      continue;
    }
    const vb = svg.viewBox.baseVal;
    const m0 = svg.getCTM();
    if (!m0 || !vb || vb.width <= 0) continue;
    const texts = svg.querySelectorAll('text');
    for (let tIdx = 0; tIdx < texts.length; tIdx++) {
      const t = texts[tIdx];
      const tm = t.getCTM();
      if (!tm) continue;
      const local = m0.inverse().multiply(tm);
      const bb = t.getBBox();
      const xs = [bb.x, bb.x + bb.width];
      const ys = [bb.y, bb.y + bb.height];
      for (const x of xs) {
        for (const y of ys) {
          const px = local.a * x + local.c * y + local.e;
          const py = local.b * x + local.d * y + local.f;
          if (px < vb.x - 1 || px > vb.x + vb.width + 1 || py < vb.y - 1 || py > vb.y + vb.height + 1) {
            badTexts.push((svg.getAttribute('data-testid') || 'static') + ': "' + (t.textContent || '').slice(0, 24) + '"');
          }
        }
      }
    }
  }
  return {
    overflowX: root.scrollWidth > window.innerWidth,
    scrollWidth: root.scrollWidth,
    innerWidth: window.innerWidth,
    canvasCount: document.querySelectorAll('canvas').length,
    zeroSvgs,
    badTexts: [...new Set(badTexts)]
  };
})()`;

async function main() {
  const bin = findChrome();
  if (!bin) {
    console.error('Chrome/Chromium não encontrado. Defina CHROME_PATH=/caminho/do/chrome.');
    process.exit(1);
  }
  mkdirSync(SHOTS_DIR, { recursive: true });
  console.log('Navegador: ' + bin);
  console.log('Página:    ' + PAGE_URL);

  const { proc, wsUrl, userDataDir } = await launchChrome(bin);
  let ws;
  try {
    ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res);
      ws.addEventListener('error', () => rej(new Error('falha ao abrir WebSocket CDP')));
    });

    const cdp = new CDP(ws);
    const runtimeErrors = [];
    const loadWaiters = [];

    cdp.on('Page.loadEventFired', () => {
      while (loadWaiters.length) loadWaiters.shift()();
    });
    cdp.on('Runtime.exceptionThrown', (p) =>
      runtimeErrors.push('exceção: ' + (p.exceptionDetails?.exception?.description || p.exceptionDetails?.text))
    );
    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error') {
        runtimeErrors.push('console.error: ' + p.args.map((a) => a.value ?? a.description).join(' '));
      }
    });
    cdp.on('Log.entryAdded', (p) => {
      if (p.entry.level === 'error') runtimeErrors.push('log: ' + p.entry.text);
    });
    cdp.on('Network.requestWillBeSent', (p) => {
      const scheme = new URL(p.request.url).protocol;
      if (!ALLOWED_SCHEMES.includes(scheme)) {
        runtimeErrors.push('requisição externa (' + scheme + '): ' + p.request.url);
      }
    });
    cdp.on('Network.loadingFailed', (p) =>
      runtimeErrors.push('falha de carregamento: ' + p.errorText)
    );

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }]
    });

    const rafs = () =>
      cdp.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');

    const navigate = async (url) => {
      const done = new Promise((res) => loadWaiters.push(res));
      await cdp.send('Page.navigate', { url });
      await done;
      await rafs();
    };

    const coldLoad = async () => {
      await navigate('about:blank');
      await navigate(PAGE_URL);
    };

    const setViewport = (w, h) =>
      cdp.send('Emulation.setDeviceMetricsOverride', {
        width: w,
        height: h,
        deviceScaleFactor: 1,
        mobile: false
      });

    const shot = async (name) => {
      const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(SHOTS_DIR, name), Buffer.from(r.data, 'base64'));
    };

    // Bloco 1: Varredura nos 6 viewports (mobile, tablet, desktop) + retenção de scroll
    section('Bloco 1 — Contenção horizontal, retenção de scroll, zero canvas e SVGs em 6 viewports');
    for (const [w, h] of VIEWPORTS) {
      await setViewport(w, h);
      await coldLoad();
      const probe = await cdp.eval(svgContainmentProbe);
      if (probe.overflowX) {
        fail(`${w}×${h}: overflow horizontal (scrollWidth=${probe.scrollWidth} > innerWidth=${probe.innerWidth})`);
      }
      if (probe.canvasCount !== 0) {
        fail(`${w}×${h}: encontrados ${probe.canvasCount} elementos <canvas>`);
      }
      if (probe.zeroSvgs.length) {
        fail(`${w}×${h}: SVGs com dimensão zero: ${probe.zeroSvgs.join(', ')}`);
      }
      if (probe.badTexts.length) {
        fail(`${w}×${h}: textos SVG fora do viewBox: ${probe.badTexts.join(' | ')}`);
      }
      if (!probe.overflowX && probe.canvasCount === 0 && !probe.zeroSvgs.length && !probe.badTexts.length) {
        ok(`${w}×${h}: zero overflow, zero canvas, todos SVGs contidos`);
      }
      if (w === 390 || w === 1280) {
        await cdp.eval(`window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })`);
        await rafs();
        const sy = await cdp.eval('window.scrollY');
        if (!(sy > 0)) {
          fail(`${w}×${h}: scroll vertical bloqueado (scrollY=${sy})`);
        } else {
          ok(`${w}×${h}: scroll vertical preservado (scrollY=${Math.round(sy)}px)`);
        }
      }
      if (w === 390 || w === 1024 || w === 1280) {
        await cdp.eval(`window.scrollTo({ top: 0, behavior: 'instant' })`);
        await rafs();
        await shot(`book-top-${w}x${h}.png`);
      }
    }

    // Bloco 2: Testes estruturais, KaTeX offline, alternadores, extensões e simuladores em 1280×720
    section('Bloco 2 — Estrutura (19 links, títulos, KaTeX), Alternadores, Lab JL, Simulador SWeeP e Extensões');
    await setViewport(1280, 720);
    await coldLoad();

    const fontAudit = async (label) => {
      const audit = await cdp.eval(fontAuditProbe);
      if (audit.fontErrors !== 0 || !audit.katexMainLoaded || !audit.katexMathLoaded) {
        fail(`auditoria de fontes (${label}) falhou: ${JSON.stringify(audit)}`);
      } else {
        ok(`fontes KaTeX auditadas (${label}): Main/Math loaded, zero erros (${audit.total} faces)`);
      }
    };
    await fontAudit('carregamento inicial');

    const structureCheck = await cdp.eval(`(async () => {
      const katexCount = document.querySelectorAll('.katex').length;
      const katexErrorCount = document.querySelectorAll('.katex-error').length;
      const navLinks = document.querySelectorAll('.chapter-nav a').length;
      const headings = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).map((el) => Number(el.tagName.slice(1)));
      const hasH6 = headings.includes(6);
      const stageCount = document.querySelectorAll('.stage-section').length;
      const chapterCount = document.querySelectorAll('.chapter-card').length;
      const navGroupCount = document.querySelectorAll('.chapter-nav .nav-group-title').length;
      const texCount = document.querySelectorAll('[data-tex], [data-tex-block]').length;
      const leakedSemicolon = document.body.innerText.includes('\\\\;');
      let badHierarchy = headings.length === 0 || headings[0] !== 1 ? ['início sem h1'] : [];
      for (let i = 1; i < headings.length; i++) {
        if (headings[i] > headings[i - 1] + 1) {
          badHierarchy.push('h' + headings[i - 1] + ' -> h' + headings[i]);
        }
      }
      const d01PanelCount = document.querySelectorAll('[data-toggle-group="d01"] [data-panel]').length;
      return {
        katexCount,
        katexErrorCount,
        hasH6,
        stageCount,
        chapterCount,
        navGroupCount,
        texCount,
        leakedSemicolon,
        navLinks,
        badHierarchy,
        d01PanelCount
      };
    })()`);

    ok(`KaTeX renderizado (count=${structureCheck.katexCount}, errors=${structureCheck.katexErrorCount})`);
    if (structureCheck.katexCount !== structureCheck.texCount) {
      fail(`KaTeX renderizou ${structureCheck.katexCount} fórmulas, mas há ${structureCheck.texCount} [data-tex]/[data-tex-block]`);
    }
    if (structureCheck.leakedSemicolon) {
      fail('texto visível contém "\\;" vazado');
    }
    if (structureCheck.hasH6) fail('documento contém <h6>');
    if (structureCheck.stageCount !== 5) fail(`esperadas 5 .stage-section, encontradas ${structureCheck.stageCount}`);
    if (structureCheck.chapterCount !== 19) fail(`esperados 19 .chapter-card, encontrados ${structureCheck.chapterCount}`);
    if (structureCheck.navGroupCount !== 5) fail(`esperados 5 grupos no nav, encontrados ${structureCheck.navGroupCount}`);
    if (structureCheck.katexCount < 5 || structureCheck.katexErrorCount > 0) {
      fail(`renderização KaTeX inválida (count=${structureCheck.katexCount}, errors=${structureCheck.katexErrorCount})`);
    }
    if (structureCheck.navLinks !== 19) {
      fail(`.chapter-nav deve ter 19 links, encontrados ${structureCheck.navLinks}`);
    } else {
      ok('.chapter-nav possui exatamente 19 links');
    }
    if (structureCheck.badHierarchy.length) {
      fail(`hierarquia de títulos descontínua: ${structureCheck.badHierarchy.join(', ')}`);
    } else {
      ok('hierarquia de títulos contínua (h1..h5)');
    }
    if (structureCheck.d01PanelCount !== 2) {
      fail(`esperados 2 painéis em d01, encontrados ${structureCheck.d01PanelCount}`);
    }

    // 2.1 Alternâncias declarativas #d01, #d08, #d11 e stage4-ext
    for (const [group, states] of [
      ['d01', ['fatiado', 'bruto']],
      ['d08', ['mb', 'mr']],
      ['d11', ['passo2', 'passo3', 'passo1']],
      ['stage4-ext', ['mr-epsilon', 'mascara']]
    ]) {
      for (const stName of states) {
        const toggled = await cdp.eval(`(() => {
          const btn = document.querySelector('[data-toggle-group="${group}"] [data-state="${stName}"]');
          const panel = document.querySelector('[data-toggle-group="${group}"] [data-panel="${stName}"]');
          if (!btn || !panel) return { missing: true };
          btn.click();
          return {
            pressed: btn.getAttribute('aria-pressed'),
            hidden: panel.hasAttribute('hidden'),
            katexErr: document.querySelectorAll('.katex-error').length
          };
        })()`);
        await rafs();
        if (toggled.missing || toggled.pressed !== 'true' || toggled.hidden || toggled.katexErr > 0) {
          fail(`alternância ${group}:${stName} falhou (${JSON.stringify(toggled)})`);
        }
        const probe = await cdp.eval(svgContainmentProbe);
        if (probe.badTexts.length) {
          fail(`SVG fora do viewBox após alternar ${group}:${stName}: ${probe.badTexts.join(', ')}`);
        }
      }
      await fontAudit(`após alternar ${group}`);
      ok(`alternador ${group} verificado em todos os painéis`);
    }

    // 2.2 Laboratório Interativo JL (presets, clamp u=10->v e reset)
    await cdp.eval(`(() => {
      const el = document.querySelector('#lab-jl');
      el?.scrollIntoView({ block: 'center', behavior: 'instant' });
    })()`);
    const jlBefore = await cdp.eval(`(() => ({
      mean: document.querySelector('[data-testid="jl-mean-deg"]').textContent,
      band: document.querySelector('[data-testid="jl-within-band"]').textContent
    }))()`);
    await cdp.eval(`(() => {
      const p500 = document.querySelector('[data-jl-preset="500,48"]');
      if (p500) p500.click();
    })()`);
    await rafs();
    const jlAfterPreset = await cdp.eval(`(() => ({
      u: document.querySelector('[data-jl-param="u"]').value,
      v: document.querySelector('[data-jl-param="v"]').value,
      mean: document.querySelector('[data-testid="jl-mean-deg"]').textContent,
      band: document.querySelector('[data-testid="jl-within-band"]').textContent
    }))()`);
    if (jlAfterPreset.u !== '500' || jlAfterPreset.v !== '48' || (jlBefore.mean === jlAfterPreset.mean && jlBefore.band === jlAfterPreset.band)) {
      fail(`preset [data-jl-preset="500,48"] não atualizou Lab JL (${JSON.stringify(jlAfterPreset)})`);
    } else {
      ok(`preset 500,48 no Lab JL: μ=${jlAfterPreset.mean}, banda=${jlAfterPreset.band}`);
    }

    const jlClamp = await cdp.eval(`(() => {
      const u = document.querySelector('[data-jl-param="u"]');
      const v = document.querySelector('[data-jl-param="v"]');
      u.value = '10';
      u.dispatchEvent(new Event('input', { bubbles: true }));
      return { max: Number(v.max), val: Number(v.value) };
    })()`);
    await rafs();
    if (!(jlClamp.max <= 10 && jlClamp.val <= 10)) {
      fail(`Lab JL não limitou v quando u=10 (${JSON.stringify(jlClamp)})`);
    } else {
      ok(`Lab JL limitou v corretamente quando u=10 (v=${jlClamp.val}, max=${jlClamp.max})`);
    }

    const jlResetOk = await cdp.eval(`(() => {
      const p200 = document.querySelector('[data-jl-preset="200,4"]');
      const resetBtn = document.querySelector('[data-testid="jl-reset"]');
      if (!p200 || !resetBtn) return { missing: true };
      p200.click();
      resetBtn.click();
      return {
        u: document.querySelector('[data-jl-param="u"]').value,
        v: document.querySelector('[data-jl-param="v"]').value
      };
    })()`);
    await rafs();
    if (jlResetOk.missing || jlResetOk.u !== '200' || jlResetOk.v !== '24') {
      fail(`botão jl-reset falhou (${JSON.stringify(jlResetOk)})`);
    } else {
      ok('botão jl-reset restaurado para u=200, v=24');
    }
    await shot('jl-lab-1280x720.png');

    // 2.3 Simulador SWeeP 0..12, saltos rápidos (interrompendo play), casos e clique em [data-coord]
    await cdp.eval(`document.querySelector('#sim-sweep').scrollIntoView({ block: 'start', behavior: 'instant' })`);
    await rafs();

    // Testa clique em [data-sweep-jump] interrompendo Reproduzir
    const jumpStopState = await cdp.eval(`(() => {
      const play = document.querySelector('[data-testid="sweep-play"]');
      const jump = document.querySelector('[data-sweep-jump="6"]');
      if (!play || !jump) return { missing: true };
      play.click();
      const wasPlaying = play.getAttribute('aria-pressed');
      jump.click();
      return {
        wasPlaying,
        nowPlaying: play.getAttribute('aria-pressed'),
        stepLabel: document.querySelector('[data-testid="sweep-step-label"]').textContent.trim()
      };
    })()`);
    await new Promise((r) => setTimeout(r, 1100));
    await rafs();
    const afterWaitLabel = await cdp.eval(`document.querySelector('[data-testid="sweep-step-label"]').textContent.trim()`);
    if (jumpStopState.missing || jumpStopState.wasPlaying !== 'true' || jumpStopState.nowPlaying !== 'false' || jumpStopState.stepLabel !== 'Passo 6 / 12' || afterWaitLabel !== 'Passo 6 / 12') {
      fail(`salto [data-sweep-jump="6"] não interrompeu Reproduzir ou perdeu passo (${JSON.stringify(jumpStopState)}, depois=${afterWaitLabel})`);
    } else {
      ok('salto [data-sweep-jump="6"] interrompeu Reproduzir e fixou Passo 6 / 12');
    }
    for (const jStep of ['0', '7', '8', '9', '10']) {
      const jOk = await cdp.eval(`(() => {
        const b = document.querySelector('[data-sweep-jump="${jStep}"]');
        if (!b) return null;
        b.click();
        return document.querySelector('[data-testid="sweep-step-label"]').textContent.trim();
      })()`);
      if (jOk !== `Passo ${jStep} / 12`) {
        fail(`atalho [data-sweep-jump="${jStep}"] falhou: ${jOk}`);
      }
    }

    await cdp.eval(`document.querySelector('[data-sweep-jump="0"]')?.click()`);
    await rafs();
    for (let step = 0; step < 12; step++) {
      await cdp.eval(`document.querySelector('[data-testid="sweep-next"]').click()`);
      await rafs();
      if (step + 1 === 6) {
        await cdp.eval(`(() => {
          const cell = document.querySelector('[data-testid="sweep-matrix-svg"] [data-coord]');
          if (cell) cell.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        })()`);
        await rafs();
        const decoded = await cdp.eval(`document.querySelector('[data-testid="sweep-decoded-coord"]').textContent`);
        if (!decoded.includes('Decodificado:')) {
          fail(`clique em [data-coord] no passo 6 não atualizou banner: ${decoded}`);
        } else {
          ok(`célula M_b decodificada no passo 6: ${decoded}`);
        }
        const probe6 = await cdp.eval(svgContainmentProbe);
        if (probe6.badTexts.length) fail(`SVG passo 6 fora do viewBox: ${probe6.badTexts.join(', ')}`);
        await shot('sweep-step6-1280x720.png');
      }
      if (step + 1 === 8) {
        const probe8 = await cdp.eval(svgContainmentProbe);
        if (probe8.badTexts.length) fail(`SVG passo 8 fora do viewBox: ${probe8.badTexts.join(', ')}`);
      }
    }
    const stepLabel12 = await cdp.eval(`document.querySelector('[data-testid="sweep-step-label"]').textContent`);
    if (stepLabel12.trim() !== 'Passo 12 / 12') {
      fail(`Simulador deveria estar em Passo 12 / 12, encontrado: ${stepLabel12}`);
    } else {
      ok('Simulador SWeeP percorreu 0..12 completo');
    }
    const probe12 = await cdp.eval(svgContainmentProbe);
    if (probe12.badTexts.length) fail(`SVG passo 12 fora do viewBox: ${probe12.badTexts.join(', ')}`);
    await shot('sweep-step12-1280x720.png');

    for (const cid of ['SeqB', 'SeqC', 'SeqD', 'SeqA']) {
      await cdp.eval(`document.querySelector('[data-sweep-case="${cid}"]').click()`);
      await rafs();
      const pressed = await cdp.eval(`document.querySelector('[data-sweep-case="${cid}"]').getAttribute('aria-pressed')`);
      if (pressed !== 'true') fail(`troca de caso para ${cid} falhou`);
    }
    ok('Troca entre todos os casos SeqA..SeqD verificada');

    // 2.3b Extensões do Estágio 4 (#ext-mascara e #ext-mr-epsilon)
    const extMaskTest = await cdp.eval(`(() => {
      const tabMask = document.querySelector('[data-toggle-group="stage4-ext"] [data-state="mascara"]');
      const alpha = document.querySelector('[data-ext-alphabet]');
      const mask = document.querySelector('[data-ext-mask]');
      const prof = document.querySelector('[data-ext-profile]');
      if (!tabMask || !alpha || !mask || !prof) return { missing: true };
      tabMask.click();
      const before = document.querySelector('[data-testid="ext-mask-dims"]')?.textContent || '';
      alpha.value = 'dna';
      alpha.dispatchEvent(new Event('change', { bubbles: true }));
      mask.value = '1110111';
      mask.dispatchEvent(new Event('change', { bubbles: true }));
      prof.value = 'eukaryotic';
      prof.dispatchEvent(new Event('change', { bubbles: true }));
      return {
        before,
        dims: document.querySelector('[data-testid="ext-mask-dims"]')?.textContent || '',
        k: document.querySelector('[data-testid="ext-mask-k"]')?.textContent || '',
        u: document.querySelector('[data-testid="ext-mask-u"]')?.textContent || '',
        ram: document.querySelector('[data-testid="ext-mask-ram"]')?.textContent || '',
        windows: document.querySelector('[data-testid="ext-mask-windows"]')?.textContent || '',
        ratio: document.querySelector('[data-testid="ext-mask-ratio"]')?.textContent || '',
        occ: document.querySelector('[data-testid="ext-mask-occupancy"]')?.textContent || '',
        alert: document.querySelector('[data-testid="ext-mask-alert"]')?.textContent || ''
      };
    })()`);
    await rafs();
    if (extMaskTest.missing || !extMaskTest.dims || extMaskTest.before === extMaskTest.dims || !extMaskTest.alert) {
      fail(`calculadora #ext-mascara falhou (${JSON.stringify(extMaskTest)})`);
    } else {
      ok(`calculadora #ext-mascara atualizou: dims=${extMaskTest.dims}, occ=${extMaskTest.occ}`);
    }

    const extMrTest = await cdp.eval(`(() => {
      const tabMr = document.querySelector('[data-toggle-group="stage4-ext"] [data-state="mr-epsilon"]');
      const eps = document.querySelector('[data-ext-eps]');
      const tree = document.querySelector('[data-testid="sweep-tree-svg"]');
      if (!tabMr || !eps || !tree) return { missing: true };
      tabMr.click();
      const treeBefore = tree.innerHTML;
      const distBefore = document.querySelector('[data-testid="ext-mr-dist-table"]')?.textContent || '';
      eps.value = '0.5';
      eps.dispatchEvent(new Event('input', { bubbles: true }));
      return {
        val: document.querySelector('[data-testid="ext-mr-eps-val"]')?.textContent || '',
        distAfter: document.querySelector('[data-testid="ext-mr-dist-table"]')?.textContent || '',
        distBefore,
        upgma: document.querySelector('[data-testid="ext-mr-upgma-list"]')?.textContent || '',
        treeSame: tree.innerHTML === treeBefore
      };
    })()`);
    await rafs();
    if (extMrTest.missing || extMrTest.distBefore === extMrTest.distAfter || !extMrTest.treeSame || !extMrTest.upgma) {
      fail(`laboratório #ext-mr-epsilon falhou (${JSON.stringify({ ...extMrTest, distAfter: '...', distBefore: '...' })})`);
    } else {
      ok(`laboratório #ext-mr-epsilon atualizado (ε=${extMrTest.val}) sem mutar sweep-tree-svg`);
    }

    // 2.4 Cópia de código em file:// e Scrollspy até #quadro-llm
    await cdp.eval(`(() => {
      const btn = document.querySelector('[data-copy-target="py-block-1"]');
      btn.scrollIntoView({ block: 'center', behavior: 'instant' });
      btn.click();
    })()`);
    await rafs();
    const copyStatus = await cdp.eval(`document.querySelector('#py-block-1').closest('.code-card').querySelector('[data-copy-status]').textContent`);
    if (!copyStatus || !copyStatus.trim()) {
      fail('clique em [data-copy-target] não preencheu [data-copy-status]');
    } else {
      ok(`botão de cópia em file:// respondeu: "${copyStatus.trim()}"`);
    }

    await cdp.eval(`window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })`);
    await new Promise((r) => setTimeout(r, 120));
    await rafs();
    const llmNavState = await cdp.eval(`(() => {
      const link = document.querySelector('.chapter-nav a[href="#quadro-llm"]');
      return {
        hasActive: link.classList.contains('active'),
        ariaCurrent: link.getAttribute('aria-current')
      };
    })()`);
    if (!llmNavState.hasActive || llmNavState.ariaCurrent !== 'true') {
      fail(`scrollspy no fim da página não ativou #quadro-llm (${JSON.stringify(llmNavState)})`);
    } else {
      ok('scrollspy no rodapé ativou #quadro-llm (.active + aria-current="true")');
    }
    await shot('python-llm-1280x720.png');

    // Bloco 3: Erros de runtime e tráfego externo
    section('Bloco 3 — Erros de runtime e isolamento offline');
    if (runtimeErrors.length) {
      for (const err of runtimeErrors) fail(err);
    } else {
      ok('zero erros de console, exceções ou requisições externas');
    }
  } finally {
    try {
      ws?.close();
    } catch {
      /* ignore */
    }
    proc.kill();
    rmSync(userDataDir, { recursive: true, force: true });
  }

  console.log('\n──────────────────────────────────────────────────');
  if (failures.length) {
    console.error(`FALHOU: ${failures.length} verificação(ões) reprovada(s).`);
    process.exit(1);
  }
  console.log('TUDO APROVADO (CDP offline file://).');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
