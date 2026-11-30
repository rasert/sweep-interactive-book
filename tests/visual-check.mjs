/*
 * visual-check.mjs — Harness headless via Chrome DevTools Protocol sobre WebSocket
 * nativo do Node >= 22.4 (sem node_modules). Audita o SWeeP Interactive Book via file://
 * nos viewports do Inventário, zero tráfego externo, SVGs e todas as interações.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SHOTS_DIR = '/tmp/sweep-book-shots';
const PAGE_URL = new URL('../index.html', import.meta.url).href;
const ALLOWED_SCHEMES = ['file:', 'data:', 'blob:', 'about:'];

// Viewports auditados (§TP-2): celular (390×844), tablet (768×1024) e 4 desktops (1024×768 a 1920×1080).
const VIEWPORTS = [
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080]
];

const CANON = {
  parts: ['parte-1', 'parte-2', 'parte-3', 'parte-4'],
  chapters: [
    'sec-problema-biologico',
    'sec-alignment-free',
    'sec-visao-sweep',
    'sec-entrada-multifasta',
    'sec-palavras-espacadas',
    'sec-matrizes-mr-mb',
    'sec-projecao-jl',
    'sec-upgma',
    'lab-jl',
    'sim-sweep',
    'sec-resultados-artigo',
    'quadro-llm',
    'guia-pratico',
    'sec-python',
    'sec-licenca-ccby'
  ],
  navGroupCount: 4,
  nivIds: [
    'niv-conjuntos',
    'niv-base20',
    'niv-primos-float64',
    'niv-column-major',
    'niv-vetores-rd',
    'niv-diferenca-simetrica'
  ],
  aprfIds: ['aprf-sintenia', 'aprf-gram-schmidt'],
  errataIds: ['errata-eq3', 'errata-epsilon', 'errata-svd'],
  toggleGroups: [
    ['multifasta-parse', ['bruto', 'fatiado']],
    ['mr-vs-mb', ['mr', 'mb']],
    ['svd-passos', ['passo1', 'passo2', 'passo3']],
    ['stage4-ext', ['mascara', 'mr-epsilon']]
  ],
  pyBlocks: ['py-block-1', 'py-block-2', 'py-block-3', 'py-block-4', 'py-block-5']
};

const failures = [];
const fail = (msg) => {
  failures.push(msg);
  console.error('  ✗ ' + msg);
};
const ok = (msg) => console.log('  ✓ ' + msg);
const section = (msg) => console.log('\n▸ ' + msg);

function arrayEq(a, b) {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);
}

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
    if (svg.closest('[hidden], .katex, details:not([open])')) continue;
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

    const fontAudit = async (label) => {
      const audit = await cdp.eval(fontAuditProbe);
      if (audit.fontErrors !== 0 || !audit.katexMainLoaded || !audit.katexMathLoaded) {
        fail(`auditoria de fontes (${label}) falhou: ${JSON.stringify(audit)}`);
      } else {
        ok(`fontes KaTeX auditadas (${label}): Main/Math loaded, zero erros (${audit.total} faces)`);
      }
    };

    // Bloco 1: Contagens estruturais, Paridade nav, Ordem das Partes e KaTeX (1280×720)
    section('Bloco 1 — Contagens estruturais (CANON), Paridade nav, Ordem das Partes e KaTeX');
    await setViewport(1280, 720);
    await coldLoad();
    await fontAudit('carregamento inicial');

    const structureCheck = await cdp.eval(`(() => {
      const parts = Array.from(document.querySelectorAll('section.stage-section')).map((el) => el.id);
      const chapters = Array.from(document.querySelectorAll('section.chapter-card')).map((el) => el.id);
      const navHrefs = Array.from(document.querySelectorAll('.chapter-nav a[href]')).map((el) => el.getAttribute('href'));
      const navGroupCount = document.querySelectorAll('.chapter-nav .nav-group-title').length;
      const niv = Array.from(document.querySelectorAll('details[data-details-kind="nivelamento"]')).map((d) => ({ id: d.id, open: d.open }));
      const aprf = Array.from(document.querySelectorAll('details[data-details-kind="aprofundamento"]')).map((d) => ({ id: d.id, open: d.open }));
      const errata = Array.from(document.querySelectorAll('details[data-details-kind="errata"]')).map((d) => ({ id: d.id, open: d.open }));
      const nestedDetails = document.querySelectorAll('details details').length;
      const detailsBadSvgs = document.querySelectorAll('details svg:not(.katex svg)').length;
      const detailsHeadings = document.querySelectorAll('details h1, details h2, details h3, details h4, details h5, details h6').length;
      const pyModules = Array.from(document.querySelectorAll('[data-python-module="sweep-ref"]')).map((el) => ({ id: el.id, inDetails: !!el.closest('details') }));
      const katexCount = document.querySelectorAll('.katex').length;
      const katexErrorCount = document.querySelectorAll('.katex-error').length;
      const texCount = document.querySelectorAll('[data-tex], [data-tex-block]').length;
      const leakedSemicolon = document.body.innerText.includes('\\\\;');
      const headings = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).map((el) => Number(el.tagName.slice(1)));
      const hasH6 = headings.includes(6);
      let badHierarchy = headings.length === 0 || headings[0] !== 1 ? ['início sem h1'] : [];
      for (let i = 1; i < headings.length; i++) {
        if (headings[i] > headings[i - 1] + 1) badHierarchy.push('h' + headings[i - 1] + ' -> h' + headings[i]);
      }
      const p3Heading = document.querySelector('#parte3-extensoes')?.textContent || '';
      const p3BarAria = document.querySelector('[data-toggle-group="stage4-ext"] .toggle-bar')?.getAttribute('aria-label') || '';
      const hasLegacyBanner5 = !!document.querySelector('.stage-banner.stage-5');
      const toggleDom = {};
      document.querySelectorAll('[data-toggle-group]').forEach((g) => {
        const key = g.getAttribute('data-toggle-group');
        toggleDom[key] = Array.from(g.querySelectorAll('[data-state]')).filter((b) => b.closest('[data-toggle-group]') === g).map((b) => b.getAttribute('data-state'));
      });
      const mrInitialActive = document.querySelector('[data-toggle-group="mr-vs-mb"] [data-state="mr"]')?.getAttribute('aria-pressed');
      const simEl = document.querySelector('#sim-sweep');
      const resEl = document.querySelector('#sec-resultados-artigo');
      const pyEl = document.querySelector('#sec-python');
      const orderOk = !!(simEl && resEl && pyEl &&
        (simEl.compareDocumentPosition(resEl) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        (resEl.compareDocumentPosition(pyEl) & Node.DOCUMENT_POSITION_FOLLOWING));
      const mlakvTitle = document.querySelector('#sec-palavras-espacadas svg text')?.textContent || '';
      const mlakvHasLinearText = Array.from(document.querySelectorAll('#sec-palavras-espacadas svg text')).some((t) => t.textContent.includes("order='F'"));
      return {
        parts,
        chapters,
        navHrefs,
        navGroupCount,
        niv,
        aprf,
        errata,
        nestedDetails,
        detailsBadSvgs,
        detailsHeadings,
        pyModules,
        katexCount,
        katexErrorCount,
        texCount,
        leakedSemicolon,
        hasH6,
        badHierarchy,
        p3Heading,
        p3BarAria,
        hasLegacyBanner5,
        toggleDom,
        mrInitialActive,
        orderOk,
        mlakvTitle,
        mlakvHasLinearText
      };
    })()`);

    if (!arrayEq(structureCheck.parts, CANON.parts)) {
      fail(`Partes divergentes de CANON: ${JSON.stringify(structureCheck.parts)}`);
    } else {
      ok(`4 Partes conferem com CANON (${CANON.parts.join(', ')})`);
    }
    if (!arrayEq(structureCheck.chapters, CANON.chapters)) {
      fail(`Capítulos divergentes de CANON: ${JSON.stringify(structureCheck.chapters)}`);
    } else {
      ok('15 capítulos conferem com CANON');
    }
    if (structureCheck.navGroupCount !== CANON.navGroupCount) {
      fail(`Grupos no nav: esperado ${CANON.navGroupCount}, obtido ${structureCheck.navGroupCount}`);
    }
    if (!arrayEq(structureCheck.navHrefs, CANON.chapters.map((id) => '#' + id))) {
      fail(`Paridade nav 1-para-1 falhou: ${JSON.stringify(structureCheck.navHrefs)}`);
    } else {
      ok('Paridade .chapter-nav ↔ .chapter-card[id] 1-para-1');
    }
    if (!arrayEq(structureCheck.niv.map((x) => x.id), CANON.nivIds) || !structureCheck.niv.every((x) => x.open)) {
      fail(`Nivelamentos inválidos na carga inicial: ${JSON.stringify(structureCheck.niv)}`);
    }
    if (!arrayEq(structureCheck.aprf.map((x) => x.id), CANON.aprfIds) || !structureCheck.aprf.every((x) => x.open)) {
      fail(`Aprofundamentos inválidos na carga inicial: ${JSON.stringify(structureCheck.aprf)}`);
    }
    if (!arrayEq(structureCheck.errata.map((x) => x.id), CANON.errataIds) || !structureCheck.errata.every((x) => !x.open)) {
      fail(`Erratas inválidas na carga inicial: ${JSON.stringify(structureCheck.errata)}`);
    }
    if (structureCheck.nestedDetails !== 0) fail(`Existem ${structureCheck.nestedDetails} <details> aninhados`);
    if (structureCheck.detailsBadSvgs !== 0) fail(`Existem ${structureCheck.detailsBadSvgs} <svg> não-KaTeX em <details>`);
    if (structureCheck.detailsHeadings !== 0) fail(`Existem ${structureCheck.detailsHeadings} h1..h6 em <details>`);
    if (
      !arrayEq(structureCheck.pyModules.map((p) => p.id), CANON.pyBlocks) ||
      structureCheck.pyModules.some((p) => p.inDetails)
    ) {
      fail(`Blocos Python fora do contrato: ${JSON.stringify(structureCheck.pyModules)}`);
    }
    if (
      structureCheck.katexCount < 5 ||
      structureCheck.katexErrorCount > 0 ||
      structureCheck.katexCount !== structureCheck.texCount ||
      structureCheck.leakedSemicolon
    ) {
      fail(`KaTeX inválido (count=${structureCheck.katexCount}, tex=${structureCheck.texCount}, err=${structureCheck.katexErrorCount})`);
    } else {
      ok(`KaTeX renderizado (${structureCheck.katexCount} fórmulas, 0 erros)`);
    }
    if (structureCheck.hasH6 || structureCheck.badHierarchy.length) {
      fail(`Hierarquia de títulos inválida (h6=${structureCheck.hasH6}, saltos=${structureCheck.badHierarchy.join(', ')})`);
    } else {
      ok('Hierarquia contínua h1..h5');
    }
    if (/est[áa]gio/i.test(structureCheck.p3Heading) || /est[áa]gio/i.test(structureCheck.p3BarAria)) {
      fail(`Termo "Estágio" presente em #parte3-extensoes ou aria-label irmão`);
    }
    if (structureCheck.hasLegacyBanner5) fail('Classe legada .stage-banner.stage-5 ainda presente');
    if (structureCheck.mlakvHasLinearText || !structureCheck.mlakvTitle.includes('Exemplo didático')) {
      fail(`SVG MLAKV não atualizado (${structureCheck.mlakvTitle})`);
    }
    if (!structureCheck.orderOk) {
      fail('Ordem das Partes inválida (#sim-sweep -> #sec-resultados-artigo -> #sec-python)');
    } else {
      ok('Ordem das Partes: Resultados (4.1) após Simulador e antes de Python');
    }
    for (const [grp, expectedStates] of CANON.toggleGroups) {
      if (!arrayEq(structureCheck.toggleDom[grp], expectedStates)) {
        fail(`Grupo de alternância ${grp} divergente: ${JSON.stringify(structureCheck.toggleDom[grp])}`);
      }
    }
    if (structureCheck.mrInitialActive !== 'true') {
      fail(`Grupo mr-vs-mb deve iniciar em mr (aria-pressed=${structureCheck.mrInitialActive})`);
    }

    // Rodapé no scrollspy (#sec-licenca-ccby)
    await cdp.eval(`window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })`);
    await new Promise((r) => setTimeout(r, 120));
    await rafs();
    const footerSpy = await cdp.eval(`(() => {
      const link = document.querySelector('.chapter-nav a[href="#sec-licenca-ccby"]');
      return link ? { active: link.classList.contains('active'), ariaCurrent: link.getAttribute('aria-current') } : null;
    })()`);
    if (!footerSpy?.active || footerSpy.ariaCurrent !== 'true') {
      fail(`Scrollspy no fim da página não ativou #sec-licenca-ccby (${JSON.stringify(footerSpy)})`);
    } else {
      ok('Rodapé no scrollspy ativou #sec-licenca-ccby');
    }

    // Bloco 2: Alternadores e ativos v2 retidos (#lab-jl, #sim-sweep, #ext-mascara, #ext-mr-epsilon, cópia, Ponte v_sim)
    section('Bloco 2 — Alternadores, ativos v2 retidos e Ponte v_sim');
    for (const [group, states] of [
      ['multifasta-parse', ['fatiado', 'bruto']],
      ['mr-vs-mb', ['mb', 'mr']],
      ['svd-passos', ['passo2', 'passo3', 'passo1']],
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
        if (probe.badTexts.length || probe.zeroSvgs.length) {
          fail(`SVG inválido após alternar ${group}:${stName}: ${JSON.stringify(probe)}`);
        }
      }
      await fontAudit(`após alternar ${group}`);
      ok(`alternador ${group} verificado`);
    }

    // Lab JL
    await cdp.eval(`document.querySelector('#lab-jl')?.scrollIntoView({ block: 'center', behavior: 'instant' })`);
    const jlBefore = await cdp.eval(`({
      mean: document.querySelector('[data-testid="jl-mean-deg"]').textContent,
      band: document.querySelector('[data-testid="jl-within-band"]').textContent
    })`);
    await cdp.eval(`document.querySelector('[data-jl-preset="500,48"]')?.click()`);
    await rafs();
    const jlAfterPreset = await cdp.eval(`({
      u: document.querySelector('[data-jl-param="u"]').value,
      v: document.querySelector('[data-jl-param="v"]').value,
      mean: document.querySelector('[data-testid="jl-mean-deg"]').textContent,
      band: document.querySelector('[data-testid="jl-within-band"]').textContent
    })`);
    if (jlAfterPreset.u !== '500' || jlAfterPreset.v !== '48' || (jlBefore.mean === jlAfterPreset.mean && jlBefore.band === jlAfterPreset.band)) {
      fail(`preset [data-jl-preset="500,48"] falhou (${JSON.stringify(jlAfterPreset)})`);
    } else {
      ok(`Lab JL preset 500,48: μ=${jlAfterPreset.mean}, banda=${jlAfterPreset.band}`);
    }
    const jlClamp = await cdp.eval(`(() => {
      const u = document.querySelector('[data-jl-param="u"]');
      const v = document.querySelector('[data-jl-param="v"]');
      u.value = '10';
      u.dispatchEvent(new Event('input', { bubbles: true }));
      return { max: Number(v.max), val: Number(v.value) };
    })()`);
    if (!(jlClamp.max <= 10 && jlClamp.val <= 10)) fail(`Clamp Lab JL falhou (${JSON.stringify(jlClamp)})`);
    const jlResetOk = await cdp.eval(`(() => {
      document.querySelector('[data-jl-preset="200,4"]')?.click();
      document.querySelector('[data-testid="jl-reset"]')?.click();
      return {
        u: document.querySelector('[data-jl-param="u"]').value,
        v: document.querySelector('[data-jl-param="v"]').value
      };
    })()`);
    if (jlResetOk.u !== '200' || jlResetOk.v !== '24') fail(`Reset Lab JL falhou (${JSON.stringify(jlResetOk)})`);
    await shot('jl-lab-1280x720.png');

    // Simulador SWeeP
    await cdp.eval(`document.querySelector('#sim-sweep')?.scrollIntoView({ block: 'start', behavior: 'instant' })`);
    await rafs();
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
      fail(`salto [data-sweep-jump="6"] falhou (${JSON.stringify(jumpStopState)}, depois=${afterWaitLabel})`);
    }
    for (const jStep of ['0', '7', '8', '9', '10']) {
      const jOk = await cdp.eval(`(() => {
        const b = document.querySelector('[data-sweep-jump="${jStep}"]');
        if (!b) return null;
        b.click();
        return document.querySelector('[data-testid="sweep-step-label"]').textContent.trim();
      })()`);
      if (jOk !== `Passo ${jStep} / 12`) fail(`atalho [data-sweep-jump="${jStep}"] falhou: ${jOk}`);
    }
    await cdp.eval(`document.querySelector('[data-sweep-jump="0"]')?.click()`);
    await rafs();
    for (let step = 0; step < 12; step++) {
      await cdp.eval(`document.querySelector('[data-testid="sweep-next"]').click()`);
      await rafs();
      if (step + 1 === 6) {
        await cdp.eval(`document.querySelector('[data-testid="sweep-matrix-svg"] [data-coord]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
        await rafs();
        const decoded = await cdp.eval(`document.querySelector('[data-testid="sweep-decoded-coord"]').textContent`);
        if (!decoded.includes('Decodificado:')) fail(`clique em [data-coord] passo 6 falhou: ${decoded}`);
        await shot('sweep-step6-1280x720.png');
      }
    }
    const stepLabel12 = await cdp.eval(`document.querySelector('[data-testid="sweep-step-label"]').textContent.trim()`);
    if (stepLabel12 !== 'Passo 12 / 12') fail(`Simulador passo 12 esperado, obtido ${stepLabel12}`);
    await shot('sweep-step12-1280x720.png');
    for (const cid of ['SeqB', 'SeqC', 'SeqD', 'SeqA']) {
      await cdp.eval(`document.querySelector('[data-sweep-case="${cid}"]').click()`);
      await rafs();
      const pressed = await cdp.eval(`document.querySelector('[data-sweep-case="${cid}"]').getAttribute('aria-pressed')`);
      if (pressed !== 'true') fail(`troca de caso para ${cid} falhou`);
    }

    // Extensões (#ext-mascara e #ext-mr-epsilon) + cópia Python
    const extMaskTest = await cdp.eval(`(() => {
      document.querySelector('[data-toggle-group="stage4-ext"] [data-state="mascara"]')?.click();
      const alpha = document.querySelector('[data-ext-alphabet]');
      const mask = document.querySelector('[data-ext-mask]');
      const prof = document.querySelector('[data-ext-profile]');
      if (!alpha || !mask || !prof) return { missing: true };
      const before = document.querySelector('[data-testid="ext-mask-dims"]')?.textContent || '';
      alpha.value = 'dna'; alpha.dispatchEvent(new Event('change', { bubbles: true }));
      mask.value = '1110111'; mask.dispatchEvent(new Event('change', { bubbles: true }));
      prof.value = 'eukaryotic'; prof.dispatchEvent(new Event('change', { bubbles: true }));
      return {
        before,
        dims: document.querySelector('[data-testid="ext-mask-dims"]')?.textContent || '',
        alert: document.querySelector('[data-testid="ext-mask-alert"]')?.textContent || ''
      };
    })()`);
    if (extMaskTest.missing || !extMaskTest.dims || extMaskTest.before === extMaskTest.dims || !extMaskTest.alert) {
      fail(`calculadora #ext-mascara falhou (${JSON.stringify(extMaskTest)})`);
    }

    const extMrTest = await cdp.eval(`(() => {
      document.querySelector('[data-toggle-group="stage4-ext"] [data-state="mr-epsilon"]')?.click();
      const eps = document.querySelector('[data-ext-eps]');
      const tree = document.querySelector('[data-testid="sweep-tree-svg"]');
      if (!eps || !tree) return { missing: true };
      const treeBefore = tree.innerHTML;
      const distBefore = document.querySelector('[data-testid="ext-mr-dist-table"]')?.textContent || '';
      eps.value = '0.5'; eps.dispatchEvent(new Event('input', { bubbles: true }));
      return {
        distBefore,
        distAfter: document.querySelector('[data-testid="ext-mr-dist-table"]')?.textContent || '',
        upgma: document.querySelector('[data-testid="ext-mr-upgma-list"]')?.textContent || '',
        treeSame: tree.innerHTML === treeBefore
      };
    })()`);
    if (extMrTest.missing || extMrTest.distBefore === extMrTest.distAfter || !extMrTest.treeSame || !extMrTest.upgma) {
      fail(`laboratório #ext-mr-epsilon falhou`);
    }
    await cdp.eval(`document.querySelector('[data-toggle-group="stage4-ext"] [data-state="mascara"]')?.click()`);

    await cdp.eval(`(() => {
      const btn = document.querySelector('[data-copy-target="py-block-1"]');
      btn.scrollIntoView({ block: 'center', behavior: 'instant' });
      btn.click();
    })()`);
    await rafs();
    const copyStatus = await cdp.eval(`document.querySelector('#py-block-1').closest('.code-card').querySelector('[data-copy-status]').textContent`);
    if (!copyStatus || !copyStatus.trim()) {
      fail('clique em [data-copy-target="py-block-1"] não preencheu [data-copy-status]');
    } else {
      ok(`cópia em file:// respondeu: "${copyStatus.trim()}"`);
    }

    // Ponte v_sim via SWeePEngine exposto na página
    const bridgeResult = await cdp.eval(`(() => {
      const E = window.SWeePEngine;
      if (!E) return { missing: true };
      const ids = E.CASE_IDS;
      const supports = ids.map((id) => new Set(E.extractSpacedCoords(E.CASES[id].peptides).activeCoords.map((c) => c.fortranIndex)));
      const distW = ids.map((_, i) => ids.map((__, j) => {
        if (i === j) return 0;
        let diff = 0;
        supports[i].forEach((idx) => { if (!supports[j].has(idx)) diff++; });
        supports[j].forEach((idx) => { if (!supports[i].has(idx)) diff++; });
        return Math.sqrt(diff);
      }));
      const upgmaW = E.computeUpgma(ids, distW);
      const wsVectors = ids.map((id) => E.getStepState(id, 12).ws);
      const distWs = E.computeDistanceMatrix(wsVectors);
      const upgmaWs = E.computeUpgma(ids, distWs);
      const norm = (upg) => upg.merges.map((m) => ({
        members: [...m.members].sort(),
        height: m.height
      }));
      return { w: norm(upgmaW), ws: norm(upgmaWs) };
    })()`);
    if (bridgeResult.missing) {
      fail('window.SWeePEngine ausente para validar a ponte v_sim');
    } else {
      const expectedMembers = [
        ['SeqA', 'SeqC'],
        ['SeqA', 'SeqB', 'SeqC'],
        ['SeqA', 'SeqB', 'SeqC', 'SeqD']
      ];
      const expectedW = [0, 2, 3.4641];
      const expectedWs = [0, 0.015718, 0.03733];
      const wOk = bridgeResult.w.length === 3 && bridgeResult.w.every((m, idx) =>
        arrayEq(m.members, expectedMembers[idx]) && Math.abs(m.height - expectedW[idx]) <= 1e-4
      );
      const wsOk = bridgeResult.ws.length === 3 && bridgeResult.ws.every((m, idx) =>
        arrayEq(m.members, expectedMembers[idx]) && Math.abs(m.height - expectedWs[idx]) <= 1e-6
      );
      if (!wOk || !wsOk) {
        fail(`Ponte v_sim divergiu: ${JSON.stringify(bridgeResult)}`);
      } else {
        ok('Ponte v_sim: topologia UPGMA W (160kD) === Ws (8D) e alturas exatas');
      }
    }

    // Bloco 3: Overflow e SVG nos 6 viewports do Inventário (modo inicial e erratas abertas)
    section('Bloco 3 — Overflow e SVG nos 6 viewports (modo inicial e erratas abertas)');
    for (const [w, h] of VIEWPORTS) {
      await setViewport(w, h);
      await coldLoad();
      const probeInit = await cdp.eval(svgContainmentProbe);
      if (probeInit.overflowX || probeInit.canvasCount !== 0 || probeInit.zeroSvgs.length || probeInit.badTexts.length) {
        fail(`${w}×${h} (modo inicial): ${JSON.stringify(probeInit)}`);
      }
      await cdp.eval(`document.querySelectorAll('details[data-details-kind="errata"]').forEach((d) => { d.open = true; })`);
      await rafs();
      const probeErrata = await cdp.eval(svgContainmentProbe);
      if (probeErrata.overflowX || probeErrata.canvasCount !== 0 || probeErrata.zeroSvgs.length || probeErrata.badTexts.length) {
        fail(`${w}×${h} (erratas abertas): ${JSON.stringify(probeErrata)}`);
      } else {
        ok(`${w}×${h}: zero overflow/canvas e SVGs contidos (inicial + erratas abertas)`);
      }
      await fontAudit(`${w}×${h}`);
      if (w === 390 || w === 1280) {
        await cdp.eval(`window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })`);
        await rafs();
        const sy = await cdp.eval('window.scrollY');
        if (!(sy > 0)) fail(`${w}×${h}: scroll vertical bloqueado`);
      }
      if (w === 390 || w === 1024 || w === 1280) {
        await cdp.eval(`window.scrollTo({ top: 0, behavior: 'instant' })`);
        await rafs();
        await shot(`book-top-${w}x${h}.png`);
      }
    }

    // Bloco 4: Alcance estreito (390×844 com prefers-reduced-motion: reduce)
    section('Bloco 4 — Alcance estreito em 390×844');
    await setViewport(390, 844);
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
    });
    await coldLoad();
    const narrowStart = await cdp.eval(`(() => {
      const root = document.documentElement;
      const sidebar = document.querySelector('.book-sidebar');
      const barra = document.querySelector('.reading-mode-box');
      const nav = document.querySelector('.chapter-nav');
      if (!sidebar || !barra || !nav) return { missing: true };
      const cs = getComputedStyle(sidebar);
      const navRect = nav.getBoundingClientRect();
      const barraRect = barra.getBoundingClientRect();
      const btns = Array.from(barra.querySelectorAll('.pill-btn')).map((b) => {
        const r = b.getBoundingClientRect();
        return {
          text: b.textContent.trim(),
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          width: r.width,
          height: r.height
        };
      });
      return {
        scrollY: window.scrollY,
        overflowX: root.scrollWidth > window.innerWidth,
        sidebarPosition: cs.position,
        sidebarDisplay: cs.display,
        navTop: navRect.top,
        barraBottom: barraRect.bottom,
        btns
      };
    })()`);
    if (
      narrowStart.missing ||
      narrowStart.overflowX ||
      narrowStart.sidebarPosition !== 'static' ||
      narrowStart.sidebarDisplay !== 'contents' ||
      narrowStart.navTop < narrowStart.barraBottom - 0.5 ||
      narrowStart.btns.length !== 2 ||
      narrowStart.btns.some((b) => b.left < 0 || b.right > 390 || b.top < 0 || b.bottom > 844 || b.width <= 0 || b.height <= 0)
    ) {
      fail(`Alcance estreito inicial em 390×844 falhou: ${JSON.stringify(narrowStart)}`);
    } else {
      ok('390×844 carga inicial: sidebar display:contents/static, nav abaixo da barra e botões no viewport');
    }

    await cdp.eval(`document.querySelector('#sec-projecao-jl')?.scrollIntoView({ block: 'start', behavior: 'instant' })`);
    await rafs();
    const scrolledSticky = await cdp.eval(`document.querySelector('.reading-mode-box')?.getBoundingClientRect().top ?? 999`);
    if (!(scrolledSticky <= 10)) {
      fail(`390×844 barra .reading-mode-box não permaneceu fixa no topo durante rolagem (top=${scrolledSticky})`);
    }
    for (const targetSel of ['#sec-projecao-jl', '#eq-9', '#ext-mascara']) {
      await cdp.eval(`(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
        location.hash = '';
        location.hash = '${targetSel}';
      })()`);
      await rafs();
      const hashCheck = await cdp.eval(`(() => {
        const t = document.querySelector('${targetSel}');
        const barra = document.querySelector('.reading-mode-box');
        if (!t || !barra) return { missing: true };
        const tr = t.getBoundingClientRect();
        const br = barra.getBoundingClientRect();
        return {
          targetTop: tr.top,
          barraBottom: br.bottom,
          barraTop: br.top,
          scrollMarginTop: getComputedStyle(t).scrollMarginTop
        };
      })()`);
      if (hashCheck.missing || hashCheck.targetTop < hashCheck.barraBottom - 1 || hashCheck.barraTop > 10) {
        fail(`Alcance estreito para ${targetSel} falhou: ${JSON.stringify(hashCheck)}`);
      } else {
        ok(`390×844 alvo ${targetSel}: target.top (${Math.round(hashCheck.targetTop)}) >= barra.bottom (${Math.round(hashCheck.barraBottom)})`);
      }
    }
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }]
    });

    // Bloco 5: Modo de leitura, compensação, âncoras e narração (2b)
    section('Bloco 5 — Modo de leitura, compensação, scrollspy, âncoras e narração');

    // 5.1 Leitura Direta em todos os viewports do Inventário + Iniciante (estado 3)
    for (const [w, h] of VIEWPORTS) {
      await setViewport(w, h);
      await coldLoad();
      const statusInit = await cdp.eval(`document.querySelector('.reading-mode-status')?.textContent.trim() || ''`);
      if (statusInit !== '') fail(`${w}×${h}: .reading-mode-status deveria iniciar vazia, veio "${statusInit}"`);

      const direct = await cdp.eval(`(() => {
        const btn = document.querySelector('[data-reading-mode="direta"]');
        const ini = document.querySelector('[data-reading-mode="iniciante"]');
        if (!btn || !ini) return { missing: true };
        btn.click();
        const nivOpen = Array.from(document.querySelectorAll('details[data-details-kind="nivelamento"]')).some((d) => d.open);
        const aprfOpen = Array.from(document.querySelectorAll('details[data-details-kind="aprofundamento"]')).some((d) => d.open);
        const errataOpen = Array.from(document.querySelectorAll('details[data-details-kind="errata"]')).some((d) => d.open);
        return {
          nivOpen,
          aprfOpen,
          errataOpen,
          pressedDireta: btn.getAttribute('aria-pressed'),
          pressedIni: ini.getAttribute('aria-pressed'),
          overflowX: document.documentElement.scrollWidth > window.innerWidth,
          status: document.querySelector('.reading-mode-status')?.textContent.trim() || ''
        };
      })()`);
      await rafs();
      if (
        direct.missing || direct.nivOpen || direct.aprfOpen || direct.errataOpen ||
        direct.pressedDireta !== 'true' || direct.pressedIni !== 'false' || direct.overflowX || !direct.status
      ) {
        fail(`${w}×${h} Leitura Direta falhou: ${JSON.stringify(direct)}`);
      } else {
        ok(`${w}×${h}: Leitura Direta fechou niv/aprf, preservou erratas, 0 overflow`);
      }

      // Restaurar Iniciante + erratas abertas (Estado 3)
      const restIni = await cdp.eval(`(() => {
        const ini = document.querySelector('[data-reading-mode="iniciante"]');
        ini.click();
        document.querySelectorAll('details[data-details-kind="errata"]').forEach((d) => { d.open = true; });
        const nivClosed = Array.from(document.querySelectorAll('details[data-details-kind="nivelamento"]')).some((d) => !d.open);
        const aprfClosed = Array.from(document.querySelectorAll('details[data-details-kind="aprofundamento"]')).some((d) => !d.open);
        const katexCount = document.querySelectorAll('.katex').length;
        const texCount = document.querySelectorAll('[data-tex], [data-tex-block]').length;
        const rawLatex = /\\\\;|\\\\varepsilon|\\\\prod|\\\\sum|\\\\mathbb/.test(document.body.innerText);
        return {
          nivClosed,
          aprfClosed,
          pressedIni: ini.getAttribute('aria-pressed'),
          overflowX: document.documentElement.scrollWidth > window.innerWidth,
          katexMatch: katexCount === texCount,
          rawLatex
        };
      })()`);
      await rafs();
      if (restIni.nivClosed || restIni.aprfClosed || restIni.pressedIni !== 'true' || restIni.overflowX || !restIni.katexMatch || restIni.rawLatex) {
        fail(`${w}×${h} Iniciante restaurado + erratas falhou: ${JSON.stringify(restIni)}`);
      }
      await fontAudit(`${w}×${h} (Iniciante + erratas)`);
    }

    // 5.2 Estado misto, Errata isolada, Reclique idempotente (1280×720)
    await setViewport(1280, 720);
    await coldLoad();
    const statesCheck = await cdp.eval(`(() => {
      const ini = document.querySelector('[data-reading-mode="iniciante"]');
      const dir = document.querySelector('[data-reading-mode="direta"]');
      const statusEl = document.querySelector('.reading-mode-status');
      const status0 = statusEl.textContent;
      ini.click(); // Reclique idempotente na carga
      const afterReclickLoad = {
        ini: ini.getAttribute('aria-pressed'),
        dir: dir.getAttribute('aria-pressed'),
        status: statusEl.textContent
      };
      dir.click();
      const statusAfterDir = statusEl.textContent;
      // Abrir 1 niv manualmente (Estado misto)
      const niv1 = document.querySelector('#niv-conjuntos');
      niv1.open = true;
      niv1.dispatchEvent(new Event('toggle'));
      const afterMixed = {
        ini: ini.getAttribute('aria-pressed'),
        dir: dir.getAttribute('aria-pressed'),
        status: statusEl.textContent
      };
      // Errata isolada não altera aria-pressed nem status
      const err1 = document.querySelector('#errata-eq3');
      err1.open = true;
      err1.dispatchEvent(new Event('toggle'));
      const afterErrata = {
        ini: ini.getAttribute('aria-pressed'),
        dir: dir.getAttribute('aria-pressed'),
        status: statusEl.textContent
      };
      return { status0, afterReclickLoad, statusAfterDir, afterMixed, afterErrata };
    })()`);
    if (
      statesCheck.status0 !== '' ||
      statesCheck.afterReclickLoad.ini !== 'true' ||
      statesCheck.afterReclickLoad.dir !== 'false' ||
      statesCheck.afterReclickLoad.status !== '' ||
      statesCheck.afterMixed.ini !== 'false' ||
      statesCheck.afterMixed.dir !== 'false' ||
      statesCheck.afterMixed.status !== statesCheck.statusAfterDir ||
      statesCheck.afterErrata.ini !== 'false' ||
      statesCheck.afterErrata.dir !== 'false' ||
      statesCheck.afterErrata.status !== statesCheck.statusAfterDir
    ) {
      fail(`Estados do seletor (misto/errata/reclique) falharam: ${JSON.stringify(statesCheck)}`);
    } else {
      ok('Estado misto, errata isolada e reclique idempotente aprovados');
    }

    // 5.3 Compensação, Fim de página, Sem salto e Scrollspy após troca (1280×720)
    await coldLoad();
    await cdp.eval(`(() => {
      ['niv-conjuntos', 'niv-base20', 'niv-primos-float64'].forEach((id) => {
        const d = document.getElementById(id);
        if (d) {
          const sp = document.createElement('div');
          sp.setAttribute('data-test-spacer', '1');
          sp.style.height = '400px';
          d.appendChild(sp);
        }
      });
    })()`);
    await rafs();

    // Sem salto com scrollY = 0
    const noJump = await cdp.eval(`(() => {
      window.scrollTo({ top: 0, behavior: 'instant' });
      document.querySelector('[data-reading-mode="direta"]').click();
      return window.scrollY;
    })()`);
    if (noJump !== 0) fail(`Sem salto falhou com scrollY = 0 (foi para ${noJump})`);
    else ok('Sem salto em scrollY = 0 preservado');

    // Restaurar iniciante e rolar ao interior de #sec-matrizes-mr-mb (com [data-panel][hidden] na Parte II)
    await cdp.eval(`document.querySelector('[data-reading-mode="iniciante"]').click()`);
    await rafs();
    const compPrep = await cdp.eval(`(() => {
      const sec = document.querySelector('#sec-matrizes-mr-mb');
      const eq8 = document.querySelector('#eq-8');
      if (!sec || !eq8) return { missing: true };
      const targetTop = window.scrollY + eq8.getBoundingClientRect().top - 10;
      window.scrollTo({ top: targetTop, behavior: 'instant' });
      const candidates = Array.from(document.querySelectorAll(
        'header.stage-banner, .chapter-card > h3, h4[id], .math-card, .lab-panel, .code-card, .figure-card, .table-wrapper, .chapter-card > p'
      ));
      const vis = (el) => {
        if (el.closest('details, [hidden]')) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && 0 <= r.top && r.top < window.innerHeight;
      };
      const marco = candidates.find(vis);
      if (!marco) return { noMarco: true };
      window.__testMarco = marco;
      window.__testMarcoBefore = marco.getBoundingClientRect().top;
      return {
        scrollY: window.scrollY,
        h3Top: sec.querySelector('h3').getBoundingClientRect().top,
        threshold: window.innerHeight * 0.28,
        marcoBefore: window.__testMarcoBefore,
        marcoChapter: marco.closest('.chapter-card')?.id
      };
    })()`);
    await cdp.eval(`document.querySelector('[data-reading-mode="direta"]').click()`);
    await rafs();
    const compAfter = await cdp.eval(`(() => {
      const m = window.__testMarco;
      const activeLink = document.querySelector('.chapter-nav a.active')?.getAttribute('href');
      return {
        marcoAfter: m ? m.getBoundingClientRect().top : null,
        activeLink,
        collapsed: !document.getElementById('niv-conjuntos')?.open
      };
    })()`);
    const drift = compAfter.marcoAfter === null ? 999 : Math.abs(compAfter.marcoAfter - compPrep.marcoBefore);
    if (
      compPrep.missing || compPrep.noMarco ||
      !(compPrep.h3Top <= compPrep.threshold) ||
      !compAfter.collapsed ||
      drift > 2 ||
      compAfter.activeLink !== '#' + compPrep.marcoChapter
    ) {
      fail(`Compensação/Scrollspy falhou: ${JSON.stringify({ compPrep, compAfter, drift })}`);
    } else {
      ok(`Compensação (desvio=${drift.toFixed(2)} px <= 2 px) e Scrollspy (${compAfter.activeLink}) aprovados`);
    }

    // Fim de página (scrollY no máximo)
    await cdp.eval(`document.querySelector('[data-reading-mode="iniciante"]').click()`);
    await rafs();
    const endComp = await cdp.eval(`(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      document.querySelector('[data-reading-mode="direta"]').click();
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      return { scrollY: window.scrollY, maxScroll };
    })()`);
    if (Math.abs(endComp.scrollY - endComp.maxScroll) > 2) {
      fail(`Fim de página falhou: ${JSON.stringify(endComp)}`);
    } else {
      ok(`Fim de página respeitou clamp (${endComp.scrollY} === ${endComp.maxScroll})`);
    }

    // 5.4 Hash inexistente e Âncoras (#errata-eq3, #niv-column-major, #ext-mascara, #ext-mr-epsilon)
    await coldLoad();
    await cdp.eval(`(() => {
      location.hash = '#nao-existe';
      location.hash = '#%E0%A4%A';
    })()`);
    await rafs();
    ok('Hash inexistente e URI malformada tratados sem exceções');

    for (const anchorId of ['errata-eq3', 'niv-column-major', 'ext-mascara', 'ext-mr-epsilon']) {
      // via clique em <a href> temporário em Leitura Direta
      await coldLoad();
      const viaClick = await cdp.eval(`(() => {
        document.querySelector('[data-reading-mode="direta"]').click();
        const a = document.createElement('a');
        a.href = '#${anchorId}';
        a.textContent = 'tmp';
        document.querySelector('#guia-pratico').appendChild(a);
        a.click();
        const t = document.getElementById('${anchorId}');
        const det = t.closest('details');
        return {
          exists: !!t,
          detOpen: det ? det.open : true,
          panelHidden: t.hasAttribute('hidden'),
          rectH: t.getBoundingClientRect().height
        };
      })()`);
      // via hashchange
      await coldLoad();
      await cdp.eval(`(() => {
        document.querySelector('[data-reading-mode="direta"]').click();
        location.hash = '#${anchorId}';
      })()`);
      await rafs();
      const viaHashChange = await cdp.eval(`(() => {
        const t = document.getElementById('${anchorId}');
        const det = t.closest('details');
        return { detOpen: det ? det.open : true, panelHidden: t.hasAttribute('hidden'), rectH: t.getBoundingClientRect().height };
      })()`);
      // via hash inicial no carregamento
      await navigate('about:blank');
      await navigate(PAGE_URL + '#' + anchorId);
      const viaInitial = await cdp.eval(`(() => {
        const t = document.getElementById('${anchorId}');
        const det = t.closest('details');
        const activeCount = document.querySelectorAll('.chapter-nav a.active').length;
        return { detOpen: det ? det.open : true, panelHidden: t.hasAttribute('hidden'), rectH: t.getBoundingClientRect().height, activeCount };
      })()`);
      if (
        !viaClick.exists || !viaClick.detOpen || viaClick.panelHidden || !(viaClick.rectH > 0) ||
        !viaHashChange.detOpen || viaHashChange.panelHidden || !(viaHashChange.rectH > 0) ||
        !viaInitial.detOpen || viaInitial.panelHidden || !(viaInitial.rectH > 0) || viaInitial.activeCount < 1
      ) {
        fail(`Âncora #${anchorId} falhou: ${JSON.stringify({ viaClick, viaHashChange, viaInitial })}`);
      } else {
        ok(`Âncora #${anchorId}: abertura automática (clique, hashchange, inicial) aprovada`);
      }
    }

    // 5.5 Narração do simulador (passos 0..12, Bloco X/6, zero Estágio em #parte-3)
    await coldLoad();
    const narrationRes = await cdp.eval(`(() => {
      const p3 = document.querySelector('#parte-3');
      document.querySelector('[data-sweep-jump="0"]')?.click();
      const stepLogs = [];
      for (let s = 0; s <= 12; s++) {
        if (s > 0) document.querySelector('[data-testid="sweep-next"]').click();
        const narEls = document.querySelectorAll('.sim-narration');
        const badge = document.querySelector('.sim-narration .sim-step-badge')?.textContent || '';
        const text = document.querySelector('.sim-narration')?.textContent || '';
        const hasEstagio = /est[áa]gio/i.test(p3.textContent);
        stepLogs.push({ s, narCount: narEls.length, badge, text, hasEstagio });
      }
      return stepLogs;
    })()`);
    const badSteps = narrationRes.filter((l) => l.hasEstagio || l.narCount !== 1 || !l.badge.includes('Bloco '));
    const step8 = narrationRes.find((l) => l.s === 8);
    const step9 = narrationRes.find((l) => l.s === 9);
    const expectedStep8 = 'A dimensão cai 20.000× (160.000 → 8); com v = 8 a geometria é preservada só aproximadamente — veja o Cap. 3.1.';
    if (
      badSteps.length ||
      !step8 ||
      !step8.badge.includes('Projeção ortonormal') ||
      !step8.text.includes('base ortonormal R_s') ||
      step8.text.includes('quase-ortonormal') ||
      !step8.text.includes(expectedStep8) ||
      !step9 ||
      !step9.text.includes('0,015718')
    ) {
      fail(`Narração do simulador falhou: bad=${JSON.stringify(badSteps)}, step8=${JSON.stringify(step8)}, step9=${JSON.stringify(step9)}`);
    } else {
      ok('Narração do simulador (passos 0..12, Bloco X/6, passo 8 ortonormal e zero Estágio) aprovada');
    }

    // Bloco 6: Erros de runtime e tráfego externo
    section('Bloco 6 — Erros de runtime e isolamento offline');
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
