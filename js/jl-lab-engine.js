/*
 * jl-lab-engine.js — Motor matemático puro (UMD) para o Laboratório Interativo
 * de Alta Dimensão (Vetores Ortogonais, Base Aleatória Quase-Ortonormal via
 * Gram-Schmidt Modificado e Lema de Johnson-Lindenstrauss).
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (typeof window !== 'undefined') {
    root.JLLabEngine = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function deepFreeze(obj) {
    if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
      Object.freeze(obj);
      Object.getOwnPropertyNames(obj).forEach(function (k) {
        deepFreeze(obj[k]);
      });
    }
    return obj;
  }

  function cloneDeep(v) {
    if (Array.isArray(v)) return v.map(cloneDeep);
    if (v && typeof v === 'object') {
      const out = {};
      Object.keys(v).forEach(function (k) {
        out[k] = cloneDeep(v[k]);
      });
      return out;
    }
    return v;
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

    for (let k = 0; k < v; k++) {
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
      let peakAbs = -1;
      let peakVal = 0;
      for (let r = 0; r < u; r++) {
        const val = Q[r][k];
        normSq += val * val;
        const absVal = Math.abs(val);
        if (absVal > peakAbs) {
          peakAbs = absVal;
          peakVal = val;
        }
      }
      const norm = Math.sqrt(normSq);
      if (norm < 1e-12) {
        throw new Error('Coluna numericamente dependente encontrada durante Gram-Schmidt Modificado.');
      }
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
    for (let a = 0; a < v; a++) {
      for (let b = a; b < v; b++) {
        let dot = 0;
        for (let r = 0; r < u; r++) {
          dot += Q[r][a] * Q[r][b];
        }
        const target = a === b ? 1 : 0;
        const err = Math.abs(dot - target);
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
      for (let k = 0; k < v; k++) {
        let acc = 0;
        for (let c = 0; c < u; c++) {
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
        let cosTheta = denom > 0 ? dotOrig / denom : 0;
        if (cosTheta < -1) cosTheta = -1;
        if (cosTheta > 1) cosTheta = 1;
        const thetaDeg = Math.acos(cosTheta) * (180 / Math.PI);
        anglesDeg.push(thetaDeg);

        let binIdx = Math.floor(thetaDeg / 10);
        if (binIdx >= numBins) binIdx = numBins - 1;
        if (binIdx < 0) binIdx = 0;
        counts[binIdx] += 1;

        let diffProjSq = 0;
        for (let k = 0; k < v; k++) {
          const dp = XQ[i][k] - XQ[j][k];
          diffProjSq += dp * dp;
        }
        const origDist = Math.sqrt(diffOrigSq);
        const scaledProjDist = scaleFactorSqrtUOverV * Math.sqrt(diffProjSq);
        const ratio = origDist > 0 ? scaledProjDist / origDist : 1;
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
    const meanDeg = totalPairs > 0
      ? anglesDeg.reduce(function (a, b) { return a + b; }, 0) / totalPairs
      : 90;
    const varianceDeg = totalPairs > 0
      ? anglesDeg.reduce(function (acc, deg) {
          const diff = deg - meanDeg;
          return acc + diff * diff;
        }, 0) / totalPairs
      : 0;
    const stdDeg = Math.sqrt(varianceDeg);
    const withinBandFraction = totalPairs > 0 ? withinBandCount / totalPairs : 1;

    return cloneDeep({
      params: params,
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
    });
  }

  return deepFreeze({
    LIMITS: LIMITS,
    DEFAULTS: DEFAULTS,
    runExperiment: runExperiment
  });
});
