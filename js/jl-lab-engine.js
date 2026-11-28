/*
 * jl-lab-engine.js — Motor matemático puro (UMD) para o Laboratório Interativo
 * de Alta Dimensão (Vetores Ortogonais, Base Aleatória Quase-Ortonormal via
 * Gram-Schmidt Modificado e Lema de Johnson-Lindenstrauss).
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  // Stryker disable next-line BlockStatement,ConditionalExpression,EqualityOperator,LogicalOperator
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  // Stryker disable next-line BlockStatement,ConditionalExpression,EqualityOperator
  if (typeof window !== 'undefined') {
    root.JLLabEngine = api;
  }
})(
  // Stryker disable next-line ConditionalExpression,EqualityOperator: em Node `window` não existe; globalThis é equivalente ao ramo testado.
  typeof window !== 'undefined' ? window : globalThis,
  function () {
  'use strict';

  function deepFreeze(obj) {
    // Stryker disable next-line ConditionalExpression: o operando `obj` e sempre truthy nas chamadas (objetos literais); trocar por true nao altera o comportamento
    if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
      Object.freeze(obj);
      // Stryker disable next-line BlockStatement: os objetos congelados aqui (LIMITS, DEFAULTS e a API) so contem primitivos ou objetos ja congelados; congelar filhos e redundante
      Object.getOwnPropertyNames(obj).forEach(function (k) {
        deepFreeze(obj[k]);
      });
    }
    return obj;
  }

  const LIMITS = deepFreeze({
    uMin: 3,
    uMax: 500,
    vMin: 2,
    vMax: 48,
    nMin: 6,
    nMax: 30,
    epsMin: 0.05,
    epsMax: 0.50,
    seedMin: 0,
    seedMax: 4294967295
  });

  const DEFAULTS = deepFreeze({
    u: 200,
    v: 24,
    n: 20,
    eps: 0.25,
    seed: 42
  });

  function createMulberry32(seed) {
    let state = seed >>> 0;
    return function nextFloat() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createGaussianSampler(rand) {
    let hasSpare = false;
    let spare = 0;
    return {
      resetPair: function () {
        hasSpare = false;
        spare = 0;
      },
      next: function () {
        if (hasSpare) {
          hasSpare = false;
          return spare;
        }
        const u1 = Math.max(rand(), 1e-12);
        const u2 = rand();
        const mag = Math.sqrt(-2.0 * Math.log(u1));
        const theta = 2.0 * Math.PI * u2;
        spare = mag * Math.sin(theta);
        hasSpare = true;
        return mag * Math.cos(theta);
      }
    };
  }

  function validateParams(opts) {
    const raw = opts === undefined || opts === null ? {} : opts;
    if (typeof raw !== 'object' || Array.isArray(raw)) {
      throw new RangeError('Parâmetros do experimento JL devem ser um objeto.');
    }
    const params = {
      u: raw.u === undefined ? DEFAULTS.u : raw.u,
      v: raw.v === undefined ? DEFAULTS.v : raw.v,
      n: raw.n === undefined ? DEFAULTS.n : raw.n,
      eps: raw.eps === undefined ? DEFAULTS.eps : raw.eps,
      seed: raw.seed === undefined ? DEFAULTS.seed : raw.seed
    };

    const intChecks = [
      ['u', LIMITS.uMin, LIMITS.uMax],
      ['v', LIMITS.vMin, LIMITS.vMax],
      ['n', LIMITS.nMin, LIMITS.nMax],
      ['seed', LIMITS.seedMin, LIMITS.seedMax]
    ];
    for (let idx = 0; idx < intChecks.length; idx++) {
      const name = intChecks[idx][0];
      const min = intChecks[idx][1];
      const max = intChecks[idx][2];
      const val = params[name];
      if (!Number.isInteger(val) || val < min || val > max) {
        throw new RangeError(
          'Parâmetro "' + name + '" inválido (' + val + '). Esperado inteiro em [' + min + ', ' + max + '].'
        );
      }
    }

    // Stryker disable next-line ConditionalExpression: o primeiro operando e redundante, pois Number.isFinite() ja rejeita qualquer valor nao numerico sem coercao
    if (typeof params.eps !== 'number' || !Number.isFinite(params.eps) || params.eps < LIMITS.epsMin || params.eps > LIMITS.epsMax) {
      throw new RangeError(
        'Parâmetro "eps" inválido (' + params.eps + '). Esperado número finito em [' + LIMITS.epsMin + ', ' + LIMITS.epsMax + '].'
      );
    }

    if (params.v >= params.u) {
      throw new RangeError('A dimensão alvo "v" (' + params.v + ') deve ser estritamente menor que "u" (' + params.u + ').');
    }

    return params;
  }

  function modifiedGramSchmidt(B, u, v) {
    const Q = Array.from({ length: u }, function (_, r) {
      return Float64Array.from(B[r]);
    });

    // Stryker disable next-line EqualityOperator: k===v acessa coluna inexistente de Float64Array; leitura retorna undefined e escrita fora do limite e ignorada, sem efeito observavel
    for (let k = 0; k < v; k++) {
      // Stryker disable next-line EqualityOperator: prev===k apenas multiplica a coluna por (1 - ||q||^2), escalar removido pela renormalizacao e pela canonicalizacao de sinal logo adiante
      for (let prev = 0; prev < k; prev++) {
        let dot = 0;
        for (let r = 0; r < u; r++) {
          dot += Q[r][prev] * Q[r][k];
        }
        for (let r = 0; r < u; r++) {
          Q[r][k] -= dot * Q[r][prev];
        }
      }

      let normSq = 0;
      // Stryker disable next-line UnaryOperator: o sinal da coluna de Q nao e observavel; normas, distancias e ortogonalidade sao invariantes a Q·diag(±1)
      let peakAbs = -1;
      let peakVal = 0;
      for (let r = 0; r < u; r++) {
        const val = Q[r][k];
        normSq += val * val;
        const absVal = Math.abs(val);
        // Stryker disable next-line ConditionalExpression,EqualityOperator,BlockStatement: so determina o sinal da coluna, inobservavel (invariancia a Q·diag(±1)); empates exatos de |x| sao de medida nula
        if (absVal > peakAbs) {
          peakAbs = absVal;
          peakVal = val;
        }
      }
      const norm = Math.sqrt(normSq);
      // Stryker disable next-line ConditionalExpression,EqualityOperator,BlockStatement: guarda defensiva inalcancavel pela API; colunas gaussianas com v<u sao linearmente independentes com probabilidade 1
      if (norm < 1e-12) {
        throw new Error('Coluna numericamente dependente encontrada durante Gram-Schmidt Modificado.');
      }
      // Stryker disable next-line ConditionalExpression,EqualityOperator,UnaryOperator: o sinal da coluna de Q e inobservavel (invariancia a Q·diag(±1))
      const sign = peakVal < 0 ? -1 : 1;
      const invNorm = sign / norm;
      for (let r = 0; r < u; r++) {
        Q[r][k] *= invNorm;
      }
    }

    return Q;
  }

  function computeOrthogonalityMaxError(Q, u, v) {
    let maxErr = 0;
    // Stryker disable next-line EqualityOperator: a===v le coluna inexistente (undefined), gerando erro NaN que nunca vence a comparacao err > maxErr
    for (let a = 0; a < v; a++) {
      // Stryker disable next-line EqualityOperator: b===v le coluna inexistente (undefined), gerando erro NaN que nunca vence a comparacao err > maxErr
      for (let b = a; b < v; b++) {
        let dot = 0;
        for (let r = 0; r < u; r++) {
          dot += Q[r][a] * Q[r][b];
        }
        const target = a === b ? 1 : 0;
        const err = Math.abs(dot - target);
        // Stryker disable next-line EqualityOperator: err >= maxErr so difere no empate exato, em que atribuir o mesmo valor e idempotente
        if (err > maxErr) maxErr = err;
      }
    }
    return maxErr;
  }

  function runExperiment(opts) {
    const params = validateParams(opts);
    const u = params.u;
    const v = params.v;
    const n = params.n;
    const eps = params.eps;

    const rand = createMulberry32(params.seed);
    const gauss = createGaussianSampler(rand);

    // 1. Amostra X (n × u) em ordem row-major
    const X = Array.from({ length: n }, function () {
      const row = new Float64Array(u);
      for (let c = 0; c < u; c++) {
        row[c] = gauss.next();
      }
      return row;
    });

    // Reinicia par Box-Muller antes de preencher B (u × v)
    gauss.resetPair();

    const B = Array.from({ length: u }, function () {
      const row = new Float64Array(v);
      for (let c = 0; c < v; c++) {
        row[c] = gauss.next();
      }
      return row;
    });

    // 2. Ortonormaliza colunas de B via Gram-Schmidt Modificado
    const Q = modifiedGramSchmidt(B, u, v);
    const orthogonalityMaxError = computeOrthogonalityMaxError(Q, u, v);

    // 3. Normas originais e vetores projetados XQ (n × v)
    const normsX = new Float64Array(n);
    const XQ = Array.from({ length: n }, function (_, i) {
      const row = X[i];
      let nSq = 0;
      for (let c = 0; c < u; c++) {
        nSq += row[c] * row[c];
      }
      normsX[i] = Math.sqrt(nSq);

      const proj = new Float64Array(v);
      // Stryker disable next-line EqualityOperator: k===v escreve fora do limite de um Float64Array (ignorado) sem efeito observavel
      for (let k = 0; k < v; k++) {
        let acc = 0;
        for (let c = 0; c < u; c++) {
          // Stryker disable next-line AssignmentOperator: inverter o sinal de toda a projecao XQ nao altera distancias entre pares (|a-b| invariante a negacao global)
          acc += row[c] * Q[c][k];
        }
        proj[k] = acc;
      }
      return proj;
    });

    const scaleFactorSqrtUOverV = Math.sqrt(u / v);

    // 4. Estatísticas dos pares: ângulos e distorção de distâncias
    const numBins = 18;
    const bins = Array.from({ length: numBins }, function (_, k) {
      return {
        minDeg: k * 10,
        maxDeg: (k + 1) * 10,
        centerDeg: k * 10 + 5
      };
    });
    const counts = new Array(numBins).fill(0);
    const pairRatios = [];
    const anglesDeg = [];
    let withinBandCount = 0;

    // Stryker disable next-line EqualityOperator: i===n nao tem pares j>i (j<n falha de imediato), logo o corpo nunca executa
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dotOrig = 0;
        let diffOrigSq = 0;
        for (let c = 0; c < u; c++) {
          const xi = X[i][c];
          const xj = X[j][c];
          dotOrig += xi * xj;
          const d = xi - xj;
          diffOrigSq += d * d;
        }

        const denom = normsX[i] * normsX[j];
        // Stryker disable next-line ConditionalExpression,EqualityOperator: denom===0 exige vetor X nulo, impossivel com amostras gaussianas continuas; guarda defensiva
        let cosTheta = denom > 0 ? dotOrig / denom : 0;
        // Stryker disable next-line ConditionalExpression,EqualityOperator,UnaryOperator: so ativa por erro de arredondamento em angulos ~180 graus, inalcancavel com vetores gaussianos independentes; guarda defensiva
        if (cosTheta < -1) cosTheta = -1;
        // Stryker disable next-line ConditionalExpression,EqualityOperator: so ativa por erro de arredondamento em angulos ~0 graus, inalcancavel com vetores gaussianos independentes; guarda defensiva
        if (cosTheta > 1) cosTheta = 1;
        const thetaDeg = Math.acos(cosTheta) * (180 / Math.PI);
        anglesDeg.push(thetaDeg);

        let binIdx = Math.floor(thetaDeg / 10);
        // Stryker disable next-line ConditionalExpression,EqualityOperator,ArithmeticOperator: so ativa se theta===180 graus exatos, evento de medida nula; guarda defensiva
        if (binIdx >= numBins) binIdx = numBins - 1;
        // Stryker disable next-line ConditionalExpression,EqualityOperator: acos retorna valor >= 0, logo binIdx nunca e negativo; guarda defensiva
        if (binIdx < 0) binIdx = 0;
        counts[binIdx] += 1;

        let diffProjSq = 0;
        for (let k = 0; k < v; k++) {
          const dp = XQ[i][k] - XQ[j][k];
          diffProjSq += dp * dp;
        }
        const origDist = Math.sqrt(diffOrigSq);
        const scaledProjDist = scaleFactorSqrtUOverV * Math.sqrt(diffProjSq);
        // Stryker disable next-line ConditionalExpression,EqualityOperator: origDist===0 exige X[i]===X[j], evento de medida nula com amostras gaussianas
        const ratio = origDist > 0 ? scaledProjDist / origDist : 1;
        // Stryker disable next-line EqualityOperator: <= vs < so difere quando |ratio-1| iguala eps exatamente em ponto flutuante, evento de medida nula
        const withinBand = Math.abs(ratio - 1) <= eps;
        if (withinBand) withinBandCount += 1;

        pairRatios.push({
          i: i,
          j: j,
          origDist: origDist,
          scaledProjDist: scaledProjDist,
          ratio: ratio,
          withinBand: withinBand
        });
      }
    }

    const totalPairs = anglesDeg.length;
    // Stryker disable next-line ConditionalExpression,EqualityOperator: n>=6 validado garante totalPairs>=15; o ramo totalPairs===0 e inalcancavel
    const meanDeg = totalPairs > 0
      ? anglesDeg.reduce(function (a, b) { return a + b; }, 0) / totalPairs
      : 90;
    // Stryker disable next-line ConditionalExpression,EqualityOperator: n>=6 validado garante totalPairs>=15; o ramo totalPairs===0 e inalcancavel
    const varianceDeg = totalPairs > 0
      ? anglesDeg.reduce(function (acc, deg) {
          const diff = deg - meanDeg;
          return acc + diff * diff;
        }, 0) / totalPairs
      : 0;
    const stdDeg = Math.sqrt(varianceDeg);
    // Stryker disable next-line ConditionalExpression,EqualityOperator: n>=6 validado garante totalPairs>=15; o ramo totalPairs===0 e inalcancavel
    const withinBandFraction = totalPairs > 0 ? withinBandCount / totalPairs : 1;

    return {
      params: Object.assign({}, params),
      orthogonalityMaxError: orthogonalityMaxError,
      scaleFactorSqrtUOverV: scaleFactorSqrtUOverV,
      angleHistogram: {
        bins: bins,
        counts: counts,
        meanDeg: meanDeg,
        stdDeg: stdDeg
      },
      pairRatios: pairRatios,
      withinBandFraction: withinBandFraction
    };
  }

  return deepFreeze({
    LIMITS: LIMITS,
    DEFAULTS: DEFAULTS,
    runExperiment: runExperiment
  });
});
