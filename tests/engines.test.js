'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const SWeePEngine = require('../js/sweep-engine.js');
const JLLabEngine = require('../js/jl-lab-engine.js');

function dist160kFromActiveIndices(idxA, idxB) {
  const setA = new Set(idxA);
  const setB = new Set(idxB);
  let symDiff = 0;
  for (const a of setA) if (!setB.has(a)) symDiff += 1;
  for (const b of setB) if (!setA.has(b)) symDiff += 1;
  return Math.sqrt(symDiff);
}

test('SWeePEngine: constantes exportadas congeladas e dimensões exatas', () => {
  assert.equal(Object.isFrozen(SWeePEngine), true);
  assert.equal(Object.isFrozen(SWeePEngine.ALPHABET), true);
  assert.equal(Object.isFrozen(SWeePEngine.V_MAP), true);
  assert.equal(Object.isFrozen(SWeePEngine.UNION_INDICES), true);
  assert.equal(Object.isFrozen(SWeePEngine.R_SUB), true);
  assert.equal(Object.isFrozen(SWeePEngine.CASES), true);
  assert.equal(SWeePEngine.ALPHABET, 'ARNDCQEGHILKMFPSTWYV');
  assert.equal(SWeePEngine.UNION_INDICES.length, 14);
  assert.equal(SWeePEngine.R_SUB.length, 14);
  assert.equal(SWeePEngine.R_SUB[0].length, 8);
  assert.equal(SWeePEngine.MAX_STEP, 12);
});

test('SWeePEngine: fronteiras RangeError nas funções puras e máquina de estados', () => {
  assert.throws(() => SWeePEngine.fVigesimal(''), RangeError);
  assert.throws(() => SWeePEngine.fVigesimal('MX'), RangeError);
  assert.throws(() => SWeePEngine.fInverse(0, 2), RangeError);
  assert.throws(() => SWeePEngine.fInverse(401, 2), RangeError);
  assert.throws(() => SWeePEngine.toFortranIndex(0, 1), RangeError);
  assert.throws(() => SWeePEngine.toFortranIndex(401, 1), RangeError);
  assert.throws(() => SWeePEngine.getCase('invalid'), RangeError);
  assert.throws(() => SWeePEngine.getStepState('SeqA', -1), RangeError);
  assert.throws(() => SWeePEngine.getStepState('SeqA', 13), RangeError);
  assert.throws(() => SWeePEngine.getStepState('SeqA', 1.5), RangeError);
});

test('SWeePEngine: fVigesimal("ML") === 213, fInverse e toFortranIndex', () => {
  assert.equal(SWeePEngine.fVigesimal('ML'), 213);
  assert.equal(SWeePEngine.fInverse(213, 2), 'ML');
  assert.equal(SWeePEngine.fVigesimal('AA'), 1);
  assert.equal(SWeePEngine.fInverse(1, 2), 'AA');
  assert.equal(SWeePEngine.fVigesimal('VV'), 400);
  assert.equal(SWeePEngine.fInverse(400, 2), 'VV');
  assert.equal(SWeePEngine.fVigesimal('KV'), 392);
  assert.equal(SWeePEngine.toFortranIndex(213, 392), (392 - 1) * 400 + (213 - 1));
});

test('SWeePEngine: descarte de não-canônicos (X, *) inclusive no bit 0 (índice 2)', () => {
  const onlyBit0X = SWeePEngine.extractSpacedCoords(['MLXKV']);
  assert.equal(onlyBit0X.occurrences.length, 0);
  assert.equal(onlyBit0X.activeCoords.length, 0);

  const positions = [
    ['XLAKV'],
    ['MXAKV'],
    ['MLXKV'],
    ['MLAXV'],
    ['MLAK*']
  ];
  for (const p of positions) {
    assert.equal(SWeePEngine.extractSpacedCoords(p).occurrences.length, 0);
    assert.equal(SWeePEngine.extractContiguous5mers(p).length, 0);
  }
});

test('SWeePEngine: binarização M_b para janela repetida ["MLAKVMLAKV"]', () => {
  const res = SWeePEngine.extractSpacedCoords(['MLAKVMLAKV']);
  assert.equal(res.occurrences.length, 6);
  assert.equal(res.activeCoords.length, 5);
});

test('SWeePEngine: invariantes SeqA..SeqD (4/6 vs 3/6, sintenia 0, 160kD, 8D e UPGMA)', () => {
  const sA = SWeePEngine.getStepState('SeqA', 0);
  const sB = SWeePEngine.getStepState('SeqB', 0);
  assert.equal(sB.preservedSpacedRatio, 4 / 6);
  assert.equal(sB.preservedContigRatio, 3 / 6);
  assert.equal(sA.window5, 'MLAKV');
  assert.equal(sA.x, 213);
  assert.equal(sA.y, 392);

  // Distâncias 160.000D exatas
  const idxA = SWeePEngine.extractSpacedCoords(SWeePEngine.CASES.SeqA.peptides).activeCoords.map((c) => c.fortranIndex);
  const idxB = SWeePEngine.extractSpacedCoords(SWeePEngine.CASES.SeqB.peptides).activeCoords.map((c) => c.fortranIndex);
  const idxC = SWeePEngine.extractSpacedCoords(SWeePEngine.CASES.SeqC.peptides).activeCoords.map((c) => c.fortranIndex);
  const idxD = SWeePEngine.extractSpacedCoords(SWeePEngine.CASES.SeqD.peptides).activeCoords.map((c) => c.fortranIndex);

  assert.equal(dist160kFromActiveIndices(idxA, idxC), 0);
  assert.equal(dist160kFromActiveIndices(idxA, idxB), 2);
  assert.equal(dist160kFromActiveIndices(idxB, idxC), 2);
  assert.ok(Math.abs(dist160kFromActiveIndices(idxA, idxD) - Math.sqrt(12)) < 1e-12);

  // Distâncias 8D (W_s) e UPGMA
  const proj = SWeePEngine.getAllProjected();
  const d = proj.distMatrix;
  assert.equal(d[0][2], 0);
  assert.ok(Math.abs(d[0][1] - 0.01571804) <= 1e-6);
  assert.ok(Math.abs(d[1][2] - 0.01571804) <= 1e-6);
  assert.ok(Math.abs(d[0][3] - 0.0382488) <= 1e-6);
  assert.ok(Math.abs(d[2][3] - 0.0382488) <= 1e-6);
  assert.ok(Math.abs(d[1][3] - 0.03549212) <= 1e-6);

  const s12 = SWeePEngine.getStepState('SeqA', 12);
  assert.equal(s12.stage, 'upgma');
  assert.equal(s12.upgmaMergesShown.length, 3);
  assert.ok(s12.upgmaTree !== null);
  const heights = s12.upgmaMergesShown.map((m) => m.height);
  assert.ok(Math.abs(heights[0] - 0) <= 1e-6);
  assert.ok(Math.abs(heights[1] - 0.01571804) <= 1e-6);
  assert.ok(Math.abs(heights[2] - 0.03732991) <= 1e-6);

  // Etapas intermediárias: nulos esperados em matrix/hdv
  const s6 = SWeePEngine.getStepState('SeqA', 6);
  assert.equal(s6.stage, 'matrix');
  assert.equal(s6.window5, null);
  assert.equal(s6.ws, null);

  const s7 = SWeePEngine.getStepState('SeqA', 7);
  assert.equal(s7.stage, 'hdv');
  assert.equal(s7.wActiveIndices.length, 6);
  assert.equal(s7.ws, null);
});

test('JLLabEngine: imutabilidade, defaults e determinismo', () => {
  assert.equal(Object.isFrozen(JLLabEngine.LIMITS), true);
  assert.equal(Object.isFrozen(JLLabEngine.DEFAULTS), true);

  const r1 = JLLabEngine.runExperiment();
  const r2 = JLLabEngine.runExperiment({ ...JLLabEngine.DEFAULTS });
  assert.deepEqual(r1, r2);
  assert.equal(r1.angleHistogram.bins.length, 18);
  assert.equal(r1.pairRatios.length, (20 * 19) / 2);
});

test('JLLabEngine: RangeError em parâmetros inválidos', () => {
  assert.throws(() => JLLabEngine.runExperiment({ u: 2, v: 2 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ u: 10, v: 10 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ n: 5 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ eps: 0.6 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ u: 10.5 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ seed: -1 }), RangeError);
});

test('JLLabEngine: ortogonalidade Q^T Q ≈ I, concentração em 90° e monotonicidade JL', () => {
  const highDim = JLLabEngine.runExperiment({ u: 500, v: 24, n: 25, seed: 42 });
  assert.ok(highDim.orthogonalityMaxError < 1e-10, 'orthogonalityMaxError=' + highDim.orthogonalityMaxError);
  assert.ok(Math.abs(highDim.angleHistogram.meanDeg - 90) < 2.0, 'meanDeg=' + highDim.angleHistogram.meanDeg);

  const lowV = JLLabEngine.runExperiment({ u: 300, v: 4, n: 25, eps: 0.15, seed: 42 });
  const highV = JLLabEngine.runExperiment({ u: 300, v: 40, n: 25, eps: 0.15, seed: 42 });
  assert.ok(
    highV.withinBandFraction > lowV.withinBandFraction,
    'esperado v=40 (' + highV.withinBandFraction + ') > v=4 (' + lowV.withinBandFraction + ')'
  );
});
