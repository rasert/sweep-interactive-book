/*
 * visual-check.mjs — Harness headless via Chrome DevTools Protocol sobre WebSocket
 * nativo do Node >= 22.4 (sem node_modules). Audita o SWeeP Interactive Book via file://
 * nos viewports do Inventário, zero tráfego externo, SVGs e todas as interações.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SHOTS_DIR = '/tmp/sweep-book-shots';
const PAGE_PATH = new URL('../index.html', import.meta.url);
const PAGE_URL = PAGE_PATH.href;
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

const CHAPTER_ID_BY_NUM = {
  '1.1': 'sec-problema-biologico',
  '1.2': 'sec-alignment-free',
  '1.3': 'sec-visao-sweep',
  '2.1': 'sec-entrada-multifasta',
  '2.2': 'sec-palavras-espacadas',
  '2.3': 'sec-matrizes-mr-mb',
  '2.4': 'sec-projecao-jl',
  '2.5': 'sec-upgma',
  '3.1': 'lab-jl',
  '3.2': 'sim-sweep',
  '4.1': 'sec-resultados-artigo',
  '4.2': 'quadro-llm',
  '4.3': 'guia-pratico',
  '4.4': 'sec-python',
  '4.5': 'sec-licenca-ccby'
};

const ARTICLE_COVERAGE = {
  'abstract-problema': ['1.1'],
  'abstract-proposta': ['1.3'],
  'abstract-arvores': ['1.3'],
  'abstract-10-100x': ['1.3'],
  'intro-p1-custo': ['1.1'],
  'intro-p1-identidade': ['1.1', '1.2'],
  'intro-p2-alternativas': ['1.2'],
  'intro-p2-kmers': ['1.2'],
  'intro-p3-proposta': ['1.3'],
  'intro-p3-hdv-jl': ['1.3'],
  'intro-p3-vies': ['1.3'],
  'intro-p4': ['1.3', '4.1'],
  'fig1': ['1.3'],
  'res-sweep-entrada': ['2.1'],
  'res-sweep-m-formatos': ['2.1', '2.3'],
  'res-sweep-p2': ['2.3', '2.4'],
  'eq-1': ['2.2'],
  'eq-2-4-f-reversivel': ['2.2'],
  'eq-3-enumeracao': ['2.2'],
  'eq-3-v-caixas': ['2.2'],
  'eq-5-janela': ['2.2'],
  'eq5-exemplo': ['2.2'],
  'eq-6-fatoracao-unica': ['2.3'],
  'eq-6-media-geometrica': ['2.3'],
  'eq-6-dominio-eps': ['2.3'],
  'eq-7-mr': ['2.3'],
  'eq-8': ['2.3'],
  'eps-zero': ['2.3'],
  'eps-posicoes': ['2.3'],
  'proj-p1-base': ['2.4'],
  'proj-p1-quase': ['2.4'],
  'eq-9': ['2.4'],
  'proj-svd': ['2.4'],
  'proj-conserva': ['2.4'],
  'proj-p3': ['2.4', '4.3'],
  'estudo1-arvore-metodo': ['4.1'],
  'estudo1-nucleotideos': ['4.2'],
  'test-set-procedencia': ['4.1'],
  'perf-test': ['4.1'],
  'cmp-alinhamento': ['4.1'],
  'cmp-arvores-melhores': ['4.1'],
  'cmp-clustal-limite': ['4.1'],
  'cmp-alignfree': ['4.1'],
  'cmp-saidas': ['4.1'],
  'hw-estudos': ['4.1'],
  'alignfree-equivalentes': ['4.1'],
  'tabela-1': ['4.1'],
  'estudo2-ward': ['4.1'],
  'estudo2-eficacia': ['4.1'],
  'estudo2-pca-generos': ['4.1'],
  'heatmap-m': ['4.1'],
  'fig4bc': ['2.5'],
  'svm': ['4.1'],
  'pca-memoria': ['4.1'],
  'res-vetor': ['4.2'],
  'res-velocidade': ['4.2'],
  'res-validacao': ['4.2'],
  'disc-alinhamento-limitado': ['4.2'],
  'disc-inedito': ['4.2'],
  'disc-arvores-completas': ['4.2'],
  'disc-superior': ['4.2'],
  'disc-alternativa-eficiente': ['4.2'],
  'alinhamento-preferido': ['4.2'],
  'disc-supersede': ['4.2'],
  'disc-representacao-vetorial': ['4.2'],
  'implementation': ['4.4'],
  'def-eps': ['2.3'],
  'def-w-binaria': ['2.3', '2.4'],
  'def-mascara': ['2.2'],
  'def-euclidiana': ['2.4', '2.5'],
  'data-avail': ['4.5'],
  'creditos': ['4.5'],
  'licenca': ['4.5']
};

const ARTICLE_OMITTED = [
  'estudo1-taxonomia',
  'test-set-acessos',
  'fig3-arvores',
  'fig2-fig4a-anotacoes',
  'estudo2-taxonomia',
  'fig4bc-organismos',
  'creditos-demais',
  'suplementar'
];

const NUMS = {
  't-sweep-41': { cap: '4.1', value: '2 s' },
  't-clustal-41': { cap: '4.1', value: '93 s' },
  't1-sweep': { cap: '4.1', value: '6,4' },
  't1-biovec': { cap: '4.1', value: '60,4' },
  't1-protspam': { cap: '4.1', value: '60,6' },
  't1-kmacs': { cap: '4.1', value: '564,3' },
  't1-vec-sweep': { cap: '4.1', value: 'Y' },
  't1-vec-biovec': { cap: '4.1', value: 'Y*' },
  't1-vec-protspam': { cap: '4.1', value: 'N' },
  't1-vec-kmacs': { cap: '4.1', value: 'N' },
  'corr-098-cap24': { cap: '2.4', value: '0,98' },
  'corr-098-cap41': { cap: '4.1', value: '0,98' },
  'corr-p-cap24': { cap: '2.4', value: 'p < 0,01' },
  'corr-p-cap41': { cap: '4.1', value: 'p < 0,01' },
  'svm-acerto': { cap: '4.1', value: '100%' },
  'svm-treino': { cap: '4.1', value: '700' },
  'svm-teste': { cap: '4.1', value: '301' },
  'svm-total': { cap: '4.1', value: '1.001' },
  'perf-min': { cap: '4.1', value: '8 s' },
  'perf-max': { cap: '4.1', value: '4,36 min' },
  'perf-arvore': { cap: '4.1', value: '~10 s' },
  'dim-u-cap22': { cap: '2.2', value: '160.000' },
  'dim-u-cap24': { cap: '2.4', value: '160.000' },
  'dim-u-cap31': { cap: '3.1', value: '160.000' },
  'dim-v-cap24': { cap: '2.4', value: '600' },
  'dim-v-cap31': { cap: '3.1', value: '600' },
  'dim-v-cap41': { cap: '4.1', value: '600' },
  'dim-v-cap43': { cap: '4.3', value: '600' },
  'n-mito': { cap: '4.1', value: '8.426' },
  'n-bact': { cap: '4.1', value: '10.324' },
  'pca-sem': { cap: '4.1', value: '~190 GB' },
  'pca-com': { cap: '4.1', value: '0,027 GB' },
  'res-protspam-biovec': { cap: '4.2', value: '10×' },
  'res-kmacs': { cap: '4.2', value: '100×' },
  '10-100x': { cap: '1.3', value: '10 a 100×' },
  'ex-mask': { cap: '2.2', value: '111000011' },
  'ex-alpha': { cap: '2.2', value: '3' },
  'ex-beta': { cap: '2.2', value: '2' },
  'ex-gamma': { cap: '2.2', value: '4' },
  'ex-k': { cap: '2.2', value: '9' }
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
    if (!(scrolledSticky >= 0 && scrolledSticky <= 10)) {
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
      if (
        hashCheck.missing ||
        hashCheck.targetTop < hashCheck.barraBottom - 1 ||
        hashCheck.barraTop < 0 ||
        hashCheck.barraTop > 10
      ) {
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
        const actives = document.querySelectorAll('.chapter-nav a.active');
        const activeHref = actives[0]?.getAttribute('href') || null;
        const targetChapId = t.closest('.chapter-card')?.id || null;
        return {
          detOpen: det ? det.open : true,
          panelHidden: t.hasAttribute('hidden'),
          rectH: t.getBoundingClientRect().height,
          activeCount: actives.length,
          activeHref,
          targetChapId
        };
      })()`);
      if (
        !viaClick.exists || !viaClick.detOpen || viaClick.panelHidden || !(viaClick.rectH > 0) ||
        !viaHashChange.detOpen || viaHashChange.panelHidden || !(viaHashChange.rectH > 0) ||
        !viaInitial.detOpen || viaInitial.panelHidden || !(viaInitial.rectH > 0) ||
        viaInitial.activeCount !== 1 || viaInitial.activeHref !== '#' + viaInitial.targetChapId
      ) {
        fail(`Âncora #${anchorId} falhou: ${JSON.stringify({ viaClick, viaHashChange, viaInitial })}`);
      } else {
        ok(`Âncora #${anchorId}: abertura automática (clique, hashchange, inicial) aprovada`);
      }
    }

    // 5.5 Narração do simulador (passos 0..12, Bloco X/6, zero Estágio em #parte-3 e .sim-controls-rail)
    await coldLoad();
    const narrationRes = await cdp.eval(`(() => {
      const p3 = document.querySelector('#parte-3');
      const rail = document.querySelector('.sim-controls-rail');
      document.querySelector('[data-sweep-jump="0"]')?.click();
      const stepLogs = [];
      for (let s = 0; s <= 12; s++) {
        if (s > 0) document.querySelector('[data-testid="sweep-next"]').click();
        const narEls = document.querySelectorAll('.sim-narration');
        const badge = document.querySelector('.sim-narration .sim-step-badge')?.textContent || '';
        const text = document.querySelector('.sim-narration')?.textContent || '';
        const combined = (p3 ? p3.textContent : '') + ' ' + (rail ? rail.textContent : '');
        const hasEstagio = /est[áa]gio/i.test(combined);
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

    // Bloco 6: Equações, Ordem causal, Vazamento, Cobertura e Números (2c)
    section('Bloco 6 — Equações, Ordem causal, Vazamento, Cobertura e Números');
    await coldLoad();
    await cdp.eval(`(() => {
      document.querySelector('[data-reading-mode="iniciante"]')?.click();
      document.querySelectorAll('details[data-details-kind="errata"]').forEach((d) => { d.open = true; });
    })()`);
    await rafs();

    const eqCausalLeak = await cdp.eval(`(() => {
      // Equações #eq-1..#eq-9
      const eqEls = [];
      for (let i = 1; i <= 9; i++) {
        const h = document.getElementById('eq-' + i);
        const card = h?.nextElementSibling;
        const hasKatex = !!(card && card.classList.contains('math-card') && card.querySelector('.katex'));
        eqEls.push({ i, exists: !!h, hasKatex, el: h });
      }
      let eqOrderOk = eqEls.every((e) => e.exists && e.hasKatex);
      for (let i = 1; i < eqEls.length && eqOrderOk; i++) {
        if (!(eqEls[i - 1].el.compareDocumentPosition(eqEls[i].el) & Node.DOCUMENT_POSITION_FOLLOWING)) {
          eqOrderOk = false;
        }
      }

      // Ordem causal (CUJ 2 + §TP-11)
      const precedes = (selA, selB) => {
        const a = document.querySelector(selA);
        const b = document.querySelector(selB);
        return !!(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
      };
      const causalPairs = [
        ['#niv-conjuntos', '#eq-1'],
        ['#niv-base20', '#eq-3'],
        ['#niv-primos-float64', '#eq-6'],
        ['#eq-8', '#niv-column-major'],
        ['#niv-column-major', '[data-def="W"]'],
        ['#niv-vetores-rd', '#eq-9'],
        ['#sec-upgma', '#lab-jl'],
        ['#sec-visao-sweep', '#sec-entrada-multifasta'],
        ['#sim-sweep', '#sec-resultados-artigo'],
        ['#sec-resultados-artigo', '#sec-python'],
        ['#sec-matrizes-mr-mb > .math-card', '#aprf-sintenia'],
        ['#eq-8', '#aprf-sintenia']
      ];
      const causalFails = causalPairs.filter(([a, b]) => !precedes(a, b));

      // Vazamento (§TP-11 + A.3)
      const main = document.querySelector('main');
      const isExcluded = (node) => !!(node.closest('.chapter-card > h3') || node.closest('[data-preview]'));
      const checkBeforeTarget = (targetSel, needles) => {
        const alvo = document.querySelector(targetSel);
        if (!alvo) return ['alvo ausente: ' + targetSel];
        const hits = [];
        const candidates = main.querySelectorAll('p, li, td, th, figcaption, summary, caption, h4, h5, span[data-tex], div[data-tex-block]');
        candidates.forEach((el) => {
          if (isExcluded(el)) return;
          if (alvo.contains(el)) return;
          if (el.contains(alvo)) {
            if (!el.hasAttribute('data-tex') && !el.hasAttribute('data-tex-block')) {
              const range = document.createRange();
              range.setStart(el, 0);
              range.setEndBefore(alvo);
              const prefixTxt = range.toString();
              needles.text.forEach((n) => {
                if (prefixTxt.includes(n)) hits.push(targetSel + ' intra-bloco textContent(' + n + ')');
              });
            }
            return;
          }
          if (!(el.compareDocumentPosition(alvo) & Node.DOCUMENT_POSITION_FOLLOWING)) return;
          const tex = (el.getAttribute('data-tex') || '') + ' ' + (el.getAttribute('data-tex-block') || '');
          needles.tex.forEach((n) => {
            if (tex.includes(n)) hits.push(targetSel + ' tex(' + n + ') em ' + tex.slice(0, 40));
          });
          if (!el.closest('[data-tex], [data-tex-block]')) {
            const txt = el.textContent || '';
            needles.text.forEach((n) => {
              if (txt.includes(n)) hits.push(targetSel + ' text(' + n + ')');
            });
          }
        });
        if (needles.subRegexes && needles.subRegexes.length) {
          main.querySelectorAll('sub').forEach((sub) => {
            if (isExcluded(sub) || alvo.contains(sub)) return;
            if (!(sub.compareDocumentPosition(alvo) & Node.DOCUMENT_POSITION_FOLLOWING)) return;
            const parent = sub.parentElement;
            if (!parent) return;
            let html = parent.innerHTML;
            const shared = parent.closest('p, li, td, th, figcaption, summary, h4, h5');
            const scopeEl = (shared && shared.contains(alvo)) ? shared : (parent.contains(alvo) ? parent : null);
            if (scopeEl) {
              const idx = scopeEl.innerHTML.indexOf(alvo.outerHTML);
              html = idx >= 0 ? scopeEl.innerHTML.slice(0, idx) : '';
            }
            needles.subRegexes.forEach((rx) => {
              if (rx.test(html)) hits.push(targetSel + ' sub(' + rx.source + ')');
            });
          });
        }
        return hits;
      };

      const leakHits = [
        ...checkBeforeTarget('#eq-8', {
          tex: ["order='F'", 'order="F"'],
          text: ["order='F'", 'order="F"'],
          subRegexes: []
        }),
        ...checkBeforeTarget('[data-def="W"]', {
          tex: ['\\\\mathrm{idx}', 'W_r', 'W['],
          text: ['idx(X,Y)', 'W['],
          subRegexes: []
        }),
        ...checkBeforeTarget('[data-def="Mb"]', {
          tex: ['M_b', 'M_{b}'],
          text: ['M_b'],
          subRegexes: [/M(?:\\s*<\\/em>)?\\s*<sub>\\s*b\\s*<\\/sub>/i]
        }),
        ...checkBeforeTarget('[data-def="Mr"]', {
          tex: ['M_r', 'M_{r}'],
          text: ['M_r'],
          subRegexes: [/M(?:\\s*<\\/em>)?\\s*<sub>\\s*r\\s*<\\/sub>/i]
        }),
        ...checkBeforeTarget('[data-def="eps-primo"]', {
          tex: ['\\\\varepsilon_{\\\\text{primo}}'],
          text: ['ε_primo'],
          subRegexes: [/(?:ε|&epsilon;|&#949;)(?:\\s*<\\/em>)?\\s*<sub>\\s*primo\\s*<\\/sub>/i]
        }),
        ...checkBeforeTarget('[data-def="Rs"]', {
          tex: ['R_s', 'R_{s}'],
          text: ['R_s'],
          subRegexes: [/R(?:\\s*<\\/em>)?\\s*<sub>\\s*s\\s*<\\/sub>/i]
        })
      ];

      return {
        eqMissingOrInvalid: eqEls.filter((e) => !e.exists || !e.hasKatex).map((e) => e.i),
        eqOrderOk,
        causalFails,
        leakHits: [...new Set(leakHits)]
      };
    })()`);

    if (eqCausalLeak.eqMissingOrInvalid.length || !eqCausalLeak.eqOrderOk) {
      fail(`Equações inválidas ou fora de ordem: ${JSON.stringify(eqCausalLeak)}`);
    } else {
      ok('Equações #eq-1..#eq-9 presentes com KaTeX e em ordem crescente');
    }
    if (eqCausalLeak.causalFails.length) {
      fail(`Ordem causal falhou em: ${JSON.stringify(eqCausalLeak.causalFails)}`);
    } else {
      ok('Ordem causal verificada via compareDocumentPosition');
    }
    if (eqCausalLeak.leakHits.length) {
      fail(`Vazamento de símbolos antes da definição: ${JSON.stringify(eqCausalLeak.leakHits)}`);
    } else {
      ok('Zero vazamento de símbolos antes dos marcos <dfn data-def> / #eq-8');
    }

    // Cobertura (data-claim) e Números (data-num)
    const covResult = await cdp.eval(`((cfg) => {
      const claimErrors = [];
      const foundByChapter = {};
      Object.values(cfg.CHAPTER_ID_BY_NUM).forEach((cid) => { foundByChapter[cid] = new Set(); });
      document.querySelectorAll('[data-claim]').forEach((el) => {
        const val = (el.getAttribute('data-claim') || '').trim();
        if (!val || /\\s/.test(val)) claimErrors.push('data-claim múltiplo/vazio: ' + val);
        const chap = el.closest('.chapter-card');
        if (!chap) {
          claimErrors.push('data-claim fora de chapter-card: ' + val);
          return;
        }
        if (!foundByChapter[chap.id]) foundByChapter[chap.id] = new Set();
        foundByChapter[chap.id].add(val);
      });

      Object.entries(cfg.ARTICLE_COVERAGE).forEach(([tok, declCaps]) => {
        declCaps.map((c) => cfg.CHAPTER_ID_BY_NUM[c]).forEach((cid) => {
          if (!foundByChapter[cid] || !foundByChapter[cid].has(tok)) {
            claimErrors.push('token ausente: ' + tok + ' em #' + cid);
          }
        });
        Object.entries(cfg.CHAPTER_ID_BY_NUM).forEach(([c, cid]) => {
          if (!declCaps.includes(c) && foundByChapter[cid] && foundByChapter[cid].has(tok)) {
            claimErrors.push('token inesperado: ' + tok + ' em #' + cid);
          }
        });
      });
      Object.entries(foundByChapter).forEach(([cid, toks]) => {
        toks.forEach((tok) => {
          if (!Object.prototype.hasOwnProperty.call(cfg.ARTICLE_COVERAGE, tok)) {
            claimErrors.push('token desconhecido fora de ARTICLE_COVERAGE: ' + tok + ' em #' + cid);
          }
        });
      });

      const norm = (s) => (s || '').replace(/\\u00a0/g, ' ').trim();
      const numErrors = [];
      Object.entries(cfg.NUMS).forEach(([key, spec]) => {
        const cid = cfg.CHAPTER_ID_BY_NUM[spec.cap];
        const els = Array.from(document.querySelectorAll('[data-num="' + key + '"]'));
        if (els.length !== 1) {
          numErrors.push(key + ': esperava 1 elemento, encontrou ' + els.length);
          return;
        }
        const el = els[0];
        if (el.closest('.katex')) numErrors.push(key + ': dentro de .katex');
        const chap = el.closest('.chapter-card');
        if (!chap || chap.id !== cid) numErrors.push(key + ': capítulo errado (' + (chap && chap.id) + ' != ' + cid + ')');
        if (norm(el.textContent) !== spec.value) numErrors.push(key + ': valor "' + norm(el.textContent) + '" != "' + spec.value + '"');
      });

      const omitidos = Array.from(document.querySelectorAll('#sec-licenca-ccby [data-omitido]')).map((el) => el.getAttribute('data-omitido'));
      const licEl = document.getElementById('sec-licenca-ccby');
      const licTxt = licEl ? licEl.textContent : '';
      const coauthors = [
        'Camilla Reginatto De Pierri',
        'Ricardo Voyceik',
        'Letícia Graziela Costa Santos de Mattos',
        'Mariane Gonçalves Kulik',
        'Josué Oliveira Camargo',
        'Aryel Marlus Repula de Oliveira',
        'Bruno Thiago de Lima Nichio',
        'Jeroniza Nunes Marchaukoski',
        'Antonio Camilo da Silva Filho',
        'Dieval Guizelini',
        'J. Miguel Ortega',
        'Fabio O. Pedrosa',
        'Roberto Tadeu Raittz'
      ];
      const missingAuthors = coauthors.filter((a) => !licTxt.includes(a));
      const hasCcByUrl = licTxt.includes('https://creativecommons.org/licenses/by/4.0/');
      const hasNonEndorse = licTxt.includes('não é endossada pelos autores');
      const hasDoi = licTxt.includes('10.1038/s41598-019-55627-4');
      const estagioInBody = /est[áa]gio/i.test(document.body.textContent || '');
      const estagioInAria = document.querySelectorAll('[aria-label*="Estágio" i]').length;

      return {
        claimErrors,
        numErrors,
        omitidos,
        missingAuthors,
        hasCcByUrl,
        hasNonEndorse,
        hasDoi,
        estagioInBody,
        estagioInAria
      };
    })(${JSON.stringify({
      CHAPTER_ID_BY_NUM,
      ARTICLE_COVERAGE,
      NUMS
    })})`);

    if (covResult.claimErrors.length) {
      fail(`Cobertura data-claim falhou (${covResult.claimErrors.length}): ${covResult.claimErrors.slice(0, 12).join(' | ')}`);
    } else {
      ok('Cobertura data-claim (completa) aprovada');
    }
    if (covResult.numErrors.length) {
      fail(`Números [data-num] falharam (${covResult.numErrors.length}): ${covResult.numErrors.slice(0, 12).join(' | ')}`);
    } else {
      ok('Números [data-num] (completos) aprovados');
    }
    if (!arrayEq([...covResult.omitidos].sort(), [...ARTICLE_OMITTED].sort())) {
      fail(`Lista data-omitido em #sec-licenca-ccby diverge de ARTICLE_OMITTED: ${JSON.stringify(covResult.omitidos)}`);
    } else {
      ok('Lista data-omitido confere com ARTICLE_OMITTED');
    }
    if (covResult.missingAuthors.length || !covResult.hasCcByUrl || !covResult.hasNonEndorse || !covResult.hasDoi) {
      fail(`Atribuição CC BY 4.0 incompleta: ${JSON.stringify({ missingAuthors: covResult.missingAuthors, hasCcByUrl: covResult.hasCcByUrl, hasNonEndorse: covResult.hasNonEndorse, hasDoi: covResult.hasDoi })}`);
    } else {
      ok('Atribuição CC BY 4.0 completa (13 coautores nominais, DOI, URL CC BY 4.0 e não endosso)');
    }
    if (covResult.estagioInBody || covResult.estagioInAria > 0) {
      fail(`Ocorrência residual de "Estágio" encontrada (body=${covResult.estagioInBody}, aria=${covResult.estagioInAria})`);
    } else {
      ok('Zero ocorrência de "Estágio" em document.body.textContent e [aria-label]');
    }

    // Orçamento: peso de index.html (<= 300 KiB) e tempo sweep:init em 390×844 (<= 1500 ms)
    section('Bloco 7 — Orçamento (tamanho de index.html e duração de sweep:init em 390×844)');
    const htmlBytes = statSync(PAGE_PATH).size;
    const htmlKiB = htmlBytes / 1024;
    await setViewport(390, 844);
    await coldLoad();
    const initDur = await cdp.eval(`performance.getEntriesByName('sweep:init')[0]?.duration ?? -1`);
    console.log(`  ℹ Medição orçamento: index.html = ${htmlKiB.toFixed(1)} KiB (${htmlBytes} bytes); sweep:init (390×844) = ${initDur.toFixed(1)} ms`);
    if (htmlKiB > 300) {
      fail(`index.html excedeu 300 KiB (${htmlKiB.toFixed(1)} KiB)`);
    } else {
      ok(`index.html dentro do orçamento: ${htmlKiB.toFixed(1)} KiB <= 300 KiB`);
    }
    if (!(initDur >= 0 && initDur <= 1500)) {
      fail(`performance.measure('sweep:init') fora do teto <= 1500 ms (${initDur} ms)`);
    } else {
      ok(`sweep:init em 390×844 dentro do orçamento: ${initDur.toFixed(1)} ms <= 1500 ms`);
    }

    // Bloco 8 — README sincronizado (subonda 2e)
    section('Bloco 8 — Sincronização do README.md');
    const readmeText = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    const hasCanonRef = readmeText.includes('CANON') && readmeText.includes('npm run test:visual');
    const hasForbiddenWords = /\b(est[áa]gios?|alertas?)\b/i.test(readmeText);
    const hasFixedCounts = /\b(4\s+Partes|15\s+cap[íi]tulos|19\s+cap[íi]tulos|5\s+est[áa]gios)\b/i.test(readmeText);
    if (!hasCanonRef || hasForbiddenWords || hasFixedCounts) {
      fail(
        `README.md fora do contrato (hasCanonRef=${hasCanonRef}, hasForbiddenWords=${hasForbiddenWords}, hasFixedCounts=${hasFixedCounts})`
      );
    } else {
      ok('README.md sincronizado (referencia CANON e npm run test:visual; zero Estágio/Alerta/contagens fixas)');
    }

    // Bloco 9 — Simuladores 100% no viewport sem rolagem e barra contextual direita
    section('Bloco 9 — Simuladores no viewport sem rolagem e barra contextual direita');
    for (const [w, h] of [[1280, 720], [1440, 900], [1920, 1080]]) {
      await setViewport(w, h);
      await coldLoad();

      // 9.1 Barra contextual oculta em capítulos textuais
      for (const proseSel of ['#sec-problema-biologico', '#sec-resultados-artigo']) {
        await cdp.eval(`document.querySelector('${proseSel}')?.scrollIntoView({ block: 'start', behavior: 'instant' })`);
        await rafs();
        const hiddenState = await cdp.eval(`(() => {
          const rail = document.querySelector('.sim-controls-rail');
          if (!rail) return { missing: true };
          const cs = getComputedStyle(rail);
          return {
            activeSim: rail.getAttribute('data-active-sim'),
            ariaHidden: rail.getAttribute('aria-hidden'),
            visibility: cs.visibility,
            opacity: cs.opacity
          };
        })()`);
        if (hiddenState.missing || hiddenState.activeSim !== '' || hiddenState.ariaHidden !== 'true' || hiddenState.visibility !== 'hidden') {
          fail(`${w}×${h} barra contextual visível fora dos simuladores em ${proseSel}: ${JSON.stringify(hiddenState)}`);
        }
      }

      // 9.2 Lab JL (padrão e presets) 100% dentro do viewport + barra direita ativa
      await cdp.eval(`(() => {
        const el = document.querySelector('[data-widget="jl-lab"]');
        if (el) el.scrollIntoView({ block: 'center', behavior: 'instant' });
      })()`);
      await rafs();
      for (const actionSel of [null, '[data-jl-preset="200,4"]', '[data-jl-preset="500,48"]', '[data-testid="jl-reset"]']) {
        if (actionSel) {
          await cdp.eval(`document.querySelector('${actionSel}')?.click()`);
          await rafs();
        }
        const jlFit = await cdp.eval(`(() => {
          const widget = document.querySelector('[data-widget="jl-lab"]');
          const rail = document.querySelector('.sim-controls-rail');
          const main = document.querySelector('main');
          const deck = document.querySelector('[data-sim-deck="jl-lab"]');
          if (!widget || !rail || !main || !deck) return { missing: true };
          const wr = widget.getBoundingClientRect();
          const rr = rail.getBoundingClientRect();
          const mr = main.getBoundingClientRect();
          const cs = getComputedStyle(rail);
          return {
            activeSim: rail.getAttribute('data-active-sim'),
            ariaHidden: rail.getAttribute('aria-hidden'),
            visibility: cs.visibility,
            deckInRail: deck.parentElement === rail && !deck.hidden,
            wTop: wr.top, wBottom: wr.bottom, wH: wr.height,
            wOverflowX: widget.scrollWidth > widget.clientWidth + 1,
            wOverflowY: widget.scrollHeight > widget.clientHeight + 2,
            rTop: rr.top, rBottom: rr.bottom, rH: rr.height, rLeft: rr.left,
            mRight: mr.right,
            rOverflowY: rail.scrollHeight > rail.clientHeight + 2,
            docOverflowX: document.documentElement.scrollWidth > window.innerWidth,
            vpH: window.innerHeight
          };
        })()`);
        if (
          jlFit.missing ||
          jlFit.activeSim !== 'jl-lab' ||
          jlFit.ariaHidden !== 'false' ||
          jlFit.visibility !== 'visible' ||
          !jlFit.deckInRail ||
          jlFit.rLeft < jlFit.mRight - 1 ||
          jlFit.wTop < -1 || jlFit.wBottom > jlFit.vpH + 1 || jlFit.wH > jlFit.vpH ||
          jlFit.rTop < 0 || jlFit.rBottom > jlFit.vpH + 1 || jlFit.rH > jlFit.vpH ||
          jlFit.wOverflowX || jlFit.wOverflowY || jlFit.rOverflowY || jlFit.docOverflowX
        ) {
          fail(`${w}×${h} Lab JL (${actionSel || 'padrão'}) falhou enquadramento: ${JSON.stringify(jlFit)}`);
        }
      }

      // 9.3 Simulador SWeeP (4 casos × 13 passos + clique em célula M_b) 100% dentro do viewport
      await cdp.eval(`(() => {
        const el = document.querySelector('[data-widget="sweep-sim"]');
        if (el) el.scrollIntoView({ block: 'center', behavior: 'instant' });
      })()`);
      await rafs();
      const sweepFitErrors = await cdp.eval(`(() => {
        const errs = [];
        const widget = document.querySelector('[data-widget="sweep-sim"]');
        const rail = document.querySelector('.sim-controls-rail');
        const main = document.querySelector('main');
        const deck = document.querySelector('[data-sim-deck="sweep-sim"]');
        if (!widget || !rail || !main || !deck) return ['elementos ausentes'];

        const checkCurrent = (tag) => {
          const wr = widget.getBoundingClientRect();
          const rr = rail.getBoundingClientRect();
          const mr = main.getBoundingClientRect();
          const cs = getComputedStyle(rail);
          const vpH = window.innerHeight;
          const panels = [
            '[data-testid="sweep-window-panel"]',
            '[data-testid="sweep-matrix-svg"]',
            '[data-testid="sweep-ws-svg"]',
            '[data-testid="sweep-dist-tbody"]',
            '[data-testid="sweep-tree-svg"]'
          ].map((s) => {
            const el = document.querySelector(s);
            const r = el ? el.getBoundingClientRect() : null;
            return { s, ok: !!r && r.height > 0 && r.bottom <= vpH + 1 && r.top >= -1 };
          });
          if (
            rail.getAttribute('data-active-sim') !== 'sweep-sim' ||
            rail.getAttribute('aria-hidden') !== 'false' ||
            cs.visibility !== 'visible' ||
            deck.parentElement !== rail ||
            deck.hidden ||
            rr.left < mr.right - 1 ||
            wr.top < -1 || wr.bottom > vpH + 1 || wr.height > vpH ||
            rr.top < 0 || rr.bottom > vpH + 1 || rr.height > vpH ||
            widget.scrollWidth > widget.clientWidth + 1 ||
            widget.scrollHeight > widget.clientHeight + 2 ||
            rail.scrollHeight > rail.clientHeight + 2 ||
            document.documentElement.scrollWidth > window.innerWidth ||
            panels.some((p) => !p.ok)
          ) {
            errs.push(tag + ': ' + JSON.stringify({
              active: rail.getAttribute('data-active-sim'),
              wTop: Math.round(wr.top), wBot: Math.round(wr.bottom), wH: Math.round(wr.height),
              rTop: Math.round(rr.top), rBot: Math.round(rr.bottom), rH: Math.round(rr.height),
              vpH,
              badPanels: panels.filter((p) => !p.ok)
            }));
          }
        };

        for (const cid of ['SeqA', 'SeqB', 'SeqC', 'SeqD']) {
          document.querySelector('[data-sweep-case="' + cid + '"]')?.click();
          for (let s = 0; s <= 12; s++) {
            if (s === 0) document.querySelector('[data-sweep-jump="0"]')?.click();
            else document.querySelector('[data-testid="sweep-next"]')?.click();
            if (s === 12) {
              const pt = document.querySelector('[data-testid="sweep-matrix-svg"] g');
              if (pt) pt.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            }
            checkCurrent(cid + '#s' + s);
          }
        }
        return errs;
      })()`);
      if (sweepFitErrors.length) {
        fail(`${w}×${h} Simulador SWeeP estourou viewport/rail: ${sweepFitErrors.slice(0, 3).join(' | ')}`);
      } else {
        ok(`${w}×${h}: barra contextual e simuladores (Lab JL + SWeeP 4 casos × passos 0..12) 100% visíveis sem rolagem`);
      }
    }

    // 9.4 Abaixo de 1280px: trilho oculto (display: none), decks retornam inline ao widget
    for (const [w, h] of [[1024, 768], [768, 1024], [390, 844]]) {
      await setViewport(w, h);
      await coldLoad();
      const inlineState = await cdp.eval(`(() => {
        const rail = document.querySelector('.sim-controls-rail');
        const jlDeck = document.querySelector('[data-sim-deck="jl-lab"]');
        const sweepDeck = document.querySelector('[data-sim-deck="sweep-sim"]');
        const grid2 = document.querySelector('[data-widget="sweep-sim"] .sim-grid-2');
        const cols = grid2 ? getComputedStyle(grid2).gridTemplateColumns.trim().split(/\\s+/).length : 0;
        return {
          railDisplay: rail ? getComputedStyle(rail).display : null,
          jlInline: !!jlDeck && !!jlDeck.closest('[data-widget="jl-lab"]') && !jlDeck.hidden,
          sweepInline: !!sweepDeck && !!sweepDeck.closest('[data-widget="sweep-sim"]') && !sweepDeck.hidden,
          overflowX: document.documentElement.scrollWidth > window.innerWidth,
          grid2Cols: cols
        };
      })()`);
      const wantCols = w === 1024 ? 2 : 1;
      if (
        inlineState.railDisplay !== 'none' ||
        !inlineState.jlInline ||
        !inlineState.sweepInline ||
        inlineState.overflowX ||
        inlineState.grid2Cols !== wantCols
      ) {
        fail(`${w}×${h} fallback inline falhou: ${JSON.stringify(inlineState)} (esperava grid2Cols=${wantCols})`);
      } else {
        ok(`${w}×${h}: trilho oculto, decks inline e ${wantCols} coluna(s) sem overflow`);
      }
    }

    // Bloco 10: Erros de runtime e tráfego externo
    section('Bloco 10 — Erros de runtime e isolamento offline');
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
    if (proc.exitCode === null) {
      await new Promise((r) => {
        proc.once('exit', r);
        setTimeout(r, 1500);
      });
    }
    try {
      rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      /* ignore */
    }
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
