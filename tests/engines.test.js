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
  assert.equal(Object.isFrozen(SWeePEngine.R_SUB[0]), true);
  assert.equal(Object.isFrozen(SWeePEngine.CASES), true);
  assert.equal(Object.isFrozen(SWeePEngine.CASES.SeqA.peptides), true);
  assert.equal(SWeePEngine.ALPHABET, 'ARNDCQEGHILKMFPSTWYV');
  assert.equal(SWeePEngine.UNION_INDICES.length, 14);
  assert.equal(SWeePEngine.R_SUB.length, 14);
  assert.equal(SWeePEngine.R_SUB[0].length, 8);
  assert.equal(SWeePEngine.MAX_STEP, 12);

  assert.equal(Object.isFrozen(SWeePEngine.MASK_PRESETS), true);
  assert.equal(Object.isFrozen(SWeePEngine.MASK_PRESETS['11011']), true);
  assert.equal(Object.isFrozen(SWeePEngine.ALPHABET_SPECS), true);
  assert.equal(Object.isFrozen(SWeePEngine.ALPHABET_SPECS.protein), true);
  assert.equal(Object.isFrozen(SWeePEngine.ORGANISM_BASELINES), true);
  assert.equal(Object.isFrozen(SWeePEngine.ORGANISM_BASELINES.protein), true);
  assert.equal(Object.isFrozen(SWeePEngine.ORGANISM_BASELINES.protein.viral), true);
  assert.equal(Object.isFrozen(SWeePEngine.ORGANISM_BASELINES.nucleic), true);
});

test('SWeePEngine: fronteiras RangeError nas funções puras e máquina de estados', () => {
  assert.throws(() => SWeePEngine.fVigesimal(''), RangeError);
  assert.throws(() => SWeePEngine.fVigesimal('MX'), RangeError);
  assert.throws(() => SWeePEngine.fVigesimal(123), RangeError);
  assert.throws(() => SWeePEngine.fInverse(0, 2), RangeError);
  assert.throws(() => SWeePEngine.fInverse(401, 2), RangeError);
  assert.throws(() => SWeePEngine.fInverse(1, 0), RangeError);
  assert.throws(() => SWeePEngine.fInverse(1, -1), RangeError);
  assert.throws(() => SWeePEngine.fInverse(1, 1.5), RangeError);
  assert.throws(() => SWeePEngine.fInverse(1, true), RangeError);
  assert.throws(() => SWeePEngine.fInverse(true, 2), RangeError);
  assert.throws(() => SWeePEngine.toFortranIndex(0, 1), RangeError);
  assert.throws(() => SWeePEngine.toFortranIndex(1, 0), RangeError);
  assert.throws(() => SWeePEngine.toFortranIndex(401, 1), RangeError);
  assert.throws(() => SWeePEngine.toFortranIndex(1, 401), RangeError);
  assert.throws(() => SWeePEngine.toFortranIndex(1.5, 1), RangeError);
  assert.throws(() => SWeePEngine.toFortranIndex(1, 1.5), RangeError);
  assert.throws(() => SWeePEngine.extractSpacedCoords(null), RangeError);
  assert.throws(() => SWeePEngine.extractSpacedCoords([123]), RangeError);
  assert.deepEqual(SWeePEngine.extractSpacedCoords([]), { occurrences: [], activeCoords: [] });
  assert.throws(() => SWeePEngine.extractContiguous5mers(null), RangeError);
  assert.throws(() => SWeePEngine.extractContiguous5mers([123]), RangeError);
  assert.deepEqual(SWeePEngine.extractContiguous5mers([]), []);
  assert.throws(() => SWeePEngine.computeDistanceMatrix(null), RangeError);
  assert.throws(() => SWeePEngine.computeDistanceMatrix([]), RangeError);
  assert.throws(() => SWeePEngine.computeDistanceMatrix([[1, 2], [1]]), RangeError);
  assert.throws(() => SWeePEngine.computeDistanceMatrix([[1], null]), RangeError);
  assert.throws(() => SWeePEngine.computeUpgma(null, [[0]]), RangeError);
  assert.throws(() => SWeePEngine.computeUpgma(['A'], [[0]]), RangeError);
  assert.throws(() => SWeePEngine.computeUpgma(['A', 'B'], null), RangeError);
  assert.throws(() => SWeePEngine.computeUpgma(['A', 'B'], [[0]]), RangeError);
  assert.throws(() => SWeePEngine.getCase('invalid'), RangeError);
  assert.throws(() => SWeePEngine.getStepState('SeqA', -1), RangeError);
  assert.throws(() => SWeePEngine.getStepState('SeqA', 13), RangeError);
  assert.throws(() => SWeePEngine.getStepState('SeqA', 1.5), RangeError);
});

test('SWeePEngine: fVigesimal("ML") === 213, fInverse e toFortranIndex', () => {
  assert.equal(SWeePEngine.fVigesimal('ML'), 213);
  assert.equal(SWeePEngine.fInverse(213), 'ML');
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

test('SWeePEngine: invariantes SeqA..SeqD, passos 0..12, árvore UPGMA e cloneDeep', () => {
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

  // Etapas intermediárias: 6..12
  const s6 = SWeePEngine.getStepState('SeqA', 6);
  assert.equal(s6.stage, 'matrix');
  assert.equal(s6.window5, null);
  assert.equal(s6.ws, null);

  const s7 = SWeePEngine.getStepState('SeqA', 7);
  assert.equal(s7.stage, 'hdv');
  assert.equal(s7.wActiveIndices.length, 6);
  assert.equal(s7.ws, null);

  const s8 = SWeePEngine.getStepState('SeqA', 8);
  assert.equal(s8.stage, 'project');
  assert.equal(s8.ws.length, 8);
  assert.equal(s8.distMatrix, null);

  const s9 = SWeePEngine.getStepState('SeqA', 9);
  assert.equal(s9.stage, 'distances');
  assert.equal(s9.distMatrix.length, 4);
  assert.equal(s9.upgmaMergesShown.length, 0);

  const s10 = SWeePEngine.getStepState('SeqA', 10);
  assert.equal(s10.stage, 'upgma');
  assert.equal(s10.upgmaMergesShown.length, 1);
  assert.equal(s10.upgmaTree, null);

  const s11 = SWeePEngine.getStepState('SeqA', 11);
  assert.equal(s11.stage, 'upgma');
  assert.equal(s11.upgmaMergesShown.length, 2);
  assert.equal(s11.upgmaTree, null);

  const s12 = SWeePEngine.getStepState('SeqA', 12);
  assert.equal(s12.stage, 'upgma');
  assert.equal(s12.upgmaMergesShown.length, 3);
  assert.ok(s12.upgmaTree !== null);
  assert.equal(s12.upgmaTree.id, 'C3');
  assert.deepEqual(s12.upgmaTree.members, ['SeqA', 'SeqC', 'SeqB', 'SeqD']);
  assert.equal(s12.upgmaTree.left.id, 'C2');
  assert.equal(s12.upgmaTree.left.left.id, 'C1');
  assert.equal(s12.upgmaTree.right.id, 'SeqD');
  assert.equal(s12.upgmaTree.right.left, null);
  const heights = s12.upgmaMergesShown.map((m) => m.height);
  assert.ok(Math.abs(heights[0] - 0) <= 1e-6);
  assert.ok(Math.abs(heights[1] - 0.01571804) <= 1e-6);
  assert.ok(Math.abs(heights[2] - 0.03732991) <= 1e-6);

  // Isolamento cloneDeep
  const cMut = SWeePEngine.getCase('SeqA');
  cMut.peptides[0] = 'CHANGED';
  assert.equal(SWeePEngine.getCase('SeqA').peptides[0], 'MLAKVGR');
  const pMut = SWeePEngine.getAllProjected();
  pMut.distMatrix[0][1] = 999;
  assert.ok(Math.abs(SWeePEngine.getAllProjected().distMatrix[0][1] - 0.01571804) <= 1e-6);
  const stMut = SWeePEngine.getStepState('SeqA', 12);
  stMut.ws[0] = 999;
  stMut.upgmaTree.left.members[0] = 'X';
  assert.notEqual(SWeePEngine.getStepState('SeqA', 12).ws[0], 999);
  assert.equal(SWeePEngine.getStepState('SeqA', 12).upgmaTree.left.members[0], 'SeqA');
});

test('SWeePEngine: computeMaskOccupancy, classifyMaskAlert e computeMaskMetrics', () => {
  assert.equal(SWeePEngine.computeMaskOccupancy(0), 0);
  const tiny = SWeePEngine.computeMaskOccupancy(1e-12);
  assert.ok(Math.abs(tiny - 1e-12) < 1e-22);
  assert.throws(() => SWeePEngine.computeMaskOccupancy(-1), RangeError);
  assert.throws(() => SWeePEngine.computeMaskOccupancy(NaN), RangeError);
  assert.throws(() => SWeePEngine.computeMaskOccupancy(Infinity), RangeError);
  assert.throws(() => SWeePEngine.computeMaskOccupancy('0'), RangeError);

  assert.equal(SWeePEngine.classifyMaskAlert(0.14, 500), 'ok');
  assert.equal(SWeePEngine.classifyMaskAlert(0.15, 500), 'warn');
  assert.equal(SWeePEngine.classifyMaskAlert(0.49, 500), 'warn');
  assert.equal(SWeePEngine.classifyMaskAlert(0.5, 500), 'critical');
  assert.equal(SWeePEngine.classifyMaskAlert(0, 1024), 'warn');
  assert.throws(() => SWeePEngine.classifyMaskAlert(-0.1, 0), RangeError);
  assert.throws(() => SWeePEngine.classifyMaskAlert(0, -1), RangeError);
  assert.throws(() => SWeePEngine.classifyMaskAlert(NaN, 0), RangeError);

  assert.throws(() => SWeePEngine.computeMaskMetrics('invalid', '11011', 'viral'), RangeError);
  assert.throws(() => SWeePEngine.computeMaskMetrics('protein', 'invalid', 'viral'), RangeError);
  assert.throws(() => SWeePEngine.computeMaskMetrics('protein', '11011', 'invalid'), RangeError);

  const mViral = SWeePEngine.computeMaskMetrics('protein', '11011', 'viral');
  assert.equal(mViral.k, 5);
  assert.equal(mViral.u, 160000);
  assert.equal(mViral.nWindows, 4740);
  assert.equal(mViral.bMatrixMiB, 732.421875);
  assert.equal(mViral.matrixRows, 400);
  assert.equal(mViral.matrixCols, 400);
  assert.ok(mViral.occupancyFraction < 0.15);
  assert.equal(mViral.alertLevel, 'ok');

  const mBact = SWeePEngine.computeMaskMetrics('protein', '11011', 'bacterial');
  assert.equal(mBact.nWindows, 1264000);
  assert.equal(mBact.loadRatio, 7.9);
  assert.ok(mBact.occupancyFraction > 0.999);
  assert.equal(mBact.alertLevel, 'critical');

  const mDna = SWeePEngine.computeMaskMetrics('dna', '11011', 'bacterial');
  assert.equal(mDna.u, 256);
  assert.ok(Math.abs(mDna.occupancyFraction - 1) < 1e-12);
  assert.equal(mDna.alertLevel, 'critical');

  const mGapLong = SWeePEngine.computeMaskMetrics('protein', '111000011', 'bacterial');
  assert.equal(mGapLong.k, 9);
  assert.equal(mGapLong.u, 3200000);
  assert.equal(mGapLong.loadRatio, 0.39);
  assert.ok(mGapLong.bMatrixMiB >= 1024);
  assert.equal(mGapLong.alertLevel, 'warn');

  const mEukHi = SWeePEngine.computeMaskMetrics('protein', '1110111', 'eukaryotic');
  assert.equal(mEukHi.u, 64000000);
  assert.ok(mEukHi.occupancyFraction < 0.15);
  assert.ok(mEukHi.bMatrixMiB >= 1024);
  assert.equal(mEukHi.alertLevel, 'warn');

  const mRna = SWeePEngine.computeMaskMetrics('rna', '11011', 'viral');
  assert.equal(mRna.alphabetSize, 4);
  assert.equal(mRna.u, 256);

  const m11111 = SWeePEngine.computeMaskMetrics('protein', '11111', 'viral');
  assert.equal(m11111.k, 5);
  assert.equal(m11111.alpha, 2);
  assert.equal(m11111.beta, 3);
  assert.equal(m11111.gamma, 0);
  assert.equal(m11111.u, 3200000);

  const m110011 = SWeePEngine.computeMaskMetrics('protein', '110011', 'viral');
  assert.equal(m110011.k, 6);
  assert.equal(m110011.gamma, 2);
  assert.equal(m110011.u, 160000);
});

test('SWeePEngine: computeMrCoords e getMrEpsilonState', () => {
  assert.throws(() => SWeePEngine.computeMrCoords(null, 0), RangeError);
  assert.throws(() => SWeePEngine.computeMrCoords([], 0), RangeError);
  assert.throws(() => SWeePEngine.computeMrCoords([''], 0), RangeError);
  assert.throws(() => SWeePEngine.computeMrCoords(['MLAKV', ''], 0), RangeError);
  assert.throws(() => SWeePEngine.computeMrCoords([123], 0), RangeError);
  assert.throws(() => SWeePEngine.computeMrCoords(['MLAKV'], -0.1), RangeError);
  assert.throws(() => SWeePEngine.computeMrCoords(['MLAKV'], 1.1), RangeError);
  assert.throws(() => SWeePEngine.computeMrCoords(['MLAKV'], NaN), RangeError);
  assert.throws(() => SWeePEngine.computeMrCoords(['MLAKV'], true), RangeError);
  assert.throws(() => SWeePEngine.computeMrCoords(['MLAKV'], '0.5'), RangeError);
  assert.throws(() => SWeePEngine.computeMrCoords(['MLAKV'], Infinity), RangeError);

  assert.deepEqual(SWeePEngine.computeMrCoords(['MLAK'], 0.5), { epsPrime: 0.5, totalResidues: 4, coords: [] });
  assert.deepEqual(SWeePEngine.computeMrCoords(['XMLAK'], 0.5), { epsPrime: 0.5, totalResidues: 5, coords: [] });
  assert.deepEqual(SWeePEngine.computeMrCoords(['MLXKV'], 0.5), { epsPrime: 0.5, totalResidues: 5, coords: [] });

  const dupZero = SWeePEngine.computeMrCoords(['MLAKVMLAKV'], 0);
  assert.equal(dupZero.totalResidues, 10);
  const mlKvZero = dupZero.coords.find((c) => c.x === 213 && c.y === 392);
  assert.deepEqual(mlKvZero.positions, [1, 6]);
  assert.equal(mlKvZero.lambda, 2);
  assert.equal(mlKvZero.value, 1);

  const dupHalf = SWeePEngine.computeMrCoords(['MLAKVMLAKV'], 0.5);
  const mlKvHalf = dupHalf.coords.find((c) => c.x === 213 && c.y === 392);
  assert.deepEqual(mlKvHalf.positions, [1, 6]);
  assert.equal(mlKvHalf.lambda, 2);
  assert.ok(Math.abs(mlKvHalf.value - Math.pow(2 * 13, 0.5 / 2)) <= 1e-12);

  const multi = SWeePEngine.computeMrCoords(['MLAKVGR', 'FPTWYCD'], 1.0);
  const secondPepFirst = multi.coords.find((c) => c.positions.includes(8));
  assert.ok(secondPepFirst !== undefined);
  assert.ok(Math.abs(secondPepFirst.value - 19) <= 1e-12);

  assert.throws(() => SWeePEngine.getMrEpsilonState(-0.1), RangeError);
  assert.throws(() => SWeePEngine.getMrEpsilonState(1.1), RangeError);
  assert.throws(() => SWeePEngine.getMrEpsilonState(true), RangeError);
  assert.throws(() => SWeePEngine.getMrEpsilonState(NaN), RangeError);
  assert.throws(() => SWeePEngine.getMrEpsilonState(Infinity), RangeError);

  const mr0 = SWeePEngine.getMrEpsilonState(0);
  const base = SWeePEngine.getAllProjected();
  assert.deepEqual(mr0.distMatrix, base.distMatrix);
  assert.equal(mr0.distMatrix[0][2], 0);
  for (const cid of SWeePEngine.CASE_IDS) {
    assert.deepEqual(mr0.cases[cid].ws, base.cases[cid].ws);
    assert.equal(mr0.cases[cid].activeCount, base.cases[cid].activeCount);
  }

  const mr05 = SWeePEngine.getMrEpsilonState(0.5);
  const mr10 = SWeePEngine.getMrEpsilonState(1.0);
  assert.ok(mr05.distMatrix[0][2] > 0);
  assert.ok(mr10.distMatrix[0][2] > 0);
  assert.ok(mr05.upgma.merges[0].height > 0);
  assert.ok(mr10.upgma.merges[0].height > 0);
});

test('JLLabEngine: imutabilidade, defaults, null e determinismo', () => {
  assert.equal(Object.isFrozen(JLLabEngine), true);
  assert.equal(Object.isFrozen(JLLabEngine.LIMITS), true);
  assert.equal(Object.isFrozen(JLLabEngine.DEFAULTS), true);

  const r1 = JLLabEngine.runExperiment();
  const rNull = JLLabEngine.runExperiment(null);
  const r2 = JLLabEngine.runExperiment({ ...JLLabEngine.DEFAULTS });
  assert.deepEqual(r1, r2);
  assert.deepEqual(r1, rNull);
  assert.equal(r1.angleHistogram.bins.length, 18);
  assert.equal(r1.pairRatios.length, (20 * 19) / 2);

  const rSeedZero = JLLabEngine.runExperiment({ seed: 0 });
  assert.equal(rSeedZero.params.seed, 0);

  // Isolamento do retorno
  const rMut = JLLabEngine.runExperiment();
  rMut.params.u = 999;
  assert.equal(JLLabEngine.runExperiment().params.u, 200);
});

test('JLLabEngine: RangeError em parâmetros inválidos', () => {
  assert.throws(() => JLLabEngine.runExperiment([]), RangeError);
  assert.throws(() => JLLabEngine.runExperiment('bad'), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ u: 2, v: 2 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ u: 2 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ u: 501 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ v: 1 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ v: 49 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ u: 10, v: 10 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ n: 5 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ n: 31 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ eps: 0.6 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ eps: 0.04 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ eps: 0.51 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ eps: NaN }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ eps: '0.25' }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ u: 10.5 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ seed: -1 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ seed: 0.5 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ seed: '0' }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ seed: 4294967296 }), RangeError);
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

// ---------------------------------------------------------------------------
// Referência independente (implementada no teste, em outra estrutura de dados:
// colunas como arrays, Gram-Schmidt por colunas) para o experimento JL.
// ---------------------------------------------------------------------------
function referenceJl(p) {
  let s = p.seed >>> 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let spare = null;
  const gauss = () => {
    if (spare !== null) { const v = spare; spare = null; return v; }
    const u1 = Math.max(rand(), 1e-12);
    const u2 = rand();
    const r = Math.sqrt(-2 * Math.log(u1));
    spare = r * Math.sin(2 * Math.PI * u2);
    return r * Math.cos(2 * Math.PI * u2);
  };
  const X = [];
  for (let i = 0; i < p.n; i++) {
    X.push([]);
    for (let c = 0; c < p.u; c++) X[i].push(gauss());
  }
  spare = null;
  const cols = Array.from({ length: p.v }, () => []);
  for (let r = 0; r < p.u; r++) for (let k = 0; k < p.v; k++) cols[k].push(gauss());
  const dot = (a, b) => a.reduce((acc, x, i) => acc + x * b[i], 0);
  const Q = [];
  for (let k = 0; k < p.v; k++) {
    let w = cols[k].slice();
    for (const q of Q) {
      const d = dot(w, q);
      w = w.map((x, i) => x - d * q[i]);
    }
    const nrm = Math.sqrt(dot(w, w));
    let peak = 0;
    for (const x of w) if (Math.abs(x) > Math.abs(peak)) peak = x;
    const sg = peak < 0 ? -1 : 1;
    Q.push(w.map((x) => (sg * x) / nrm));
  }
  let orth = 0;
  for (let a = 0; a < p.v; a++) {
    for (let b = a; b < p.v; b++) orth = Math.max(orth, Math.abs(dot(Q[a], Q[b]) - (a === b ? 1 : 0)));
  }
  const proj = X.map((x) => Q.map((q) => dot(x, q)));
  const scale = Math.sqrt(p.u / p.v);
  const pairs = [];
  const angles = [];
  const counts = new Array(18).fill(0);
  for (let i = 0; i < p.n; i++) {
    for (let j = i + 1; j < p.n; j++) {
      const cos = dot(X[i], X[j]) / (Math.sqrt(dot(X[i], X[i])) * Math.sqrt(dot(X[j], X[j])));
      const deg = (Math.acos(cos) * 180) / Math.PI;
      angles.push(deg);
      counts[Math.min(17, Math.floor(deg / 10))] += 1;
      const od = Math.sqrt(dot(X[i].map((x, c) => x - X[j][c]), X[i].map((x, c) => x - X[j][c])));
      const dp = proj[i].map((x, k) => x - proj[j][k]);
      const sd = scale * Math.sqrt(dot(dp, dp));
      pairs.push({ i, j, origDist: od, scaledProjDist: sd, ratio: sd / od, withinBand: Math.abs(sd / od - 1) <= p.eps });
    }
  }
  const mean = angles.reduce((a, b) => a + b, 0) / angles.length;
  const std = Math.sqrt(angles.reduce((a, d) => a + (d - mean) ** 2, 0) / angles.length);
  return { orth, scale, angles, counts, mean, std, pairs, frac: pairs.filter((x) => x.withinBand).length / pairs.length };
}

function assertNear(actual, expected, tol, label) {
  assert.ok(Math.abs(actual - expected) <= tol, label + ': ' + actual + ' vs ' + expected);
}

for (const cfg of [
  { u: 60, v: 7, n: 9, eps: 0.25, seed: 42 },
  { u: 3, v: 2, n: 6, eps: 0.5, seed: 0 },
  { u: 500, v: 48, n: 30, eps: 0.05, seed: 4294967295 },
  { u: 25, v: 24, n: 12, eps: 0.3, seed: 7 },
  { u: 31, v: 5, n: 7, eps: 0.2, seed: 11 }
]) {
  test('JLLabEngine: paridade com referência independente ' + JSON.stringify(cfg), () => {
    const r = JLLabEngine.runExperiment(cfg);
    const ref = referenceJl(cfg);
    assert.deepEqual(r.params, cfg);
    assertNear(r.scaleFactorSqrtUOverV, ref.scale, 1e-12, 'scale');
    assert.ok(r.orthogonalityMaxError < 1e-9 && ref.orth < 1e-9);
    assertNear(r.orthogonalityMaxError, ref.orth, 1e-9, 'orth');
    assert.deepEqual(r.angleHistogram.counts, ref.counts);
    assert.equal(r.angleHistogram.counts.reduce((a, b) => a + b, 0), r.pairRatios.length);
    assertNear(r.angleHistogram.meanDeg, ref.mean, 1e-9, 'mean');
    assertNear(r.angleHistogram.stdDeg, ref.std, 1e-9, 'std');
    assertNear(r.withinBandFraction, ref.frac, 1e-12, 'fraction');
    assert.equal(r.pairRatios.length, (cfg.n * (cfg.n - 1)) / 2);
    r.pairRatios.forEach((pr, idx) => {
      const e = ref.pairs[idx];
      assert.deepEqual(Object.keys(pr).sort(), ['i', 'j', 'origDist', 'ratio', 'scaledProjDist', 'withinBand']);
      assert.equal(pr.i, e.i);
      assert.equal(pr.j, e.j);
      assertNear(pr.origDist, e.origDist, 1e-9, 'origDist');
      assertNear(pr.scaledProjDist, e.scaledProjDist, 1e-9, 'scaledProjDist');
      assertNear(pr.ratio, e.ratio, 1e-9, 'ratio');
      assert.equal(pr.withinBand, e.withinBand);
    });
  });
}

test('JLLabEngine: estrutura exata dos bins de ângulo', () => {
  const h = JLLabEngine.runExperiment({ u: 20, v: 5, n: 6, seed: 1 }).angleHistogram;
  assert.equal(h.bins.length, 18);
  assert.equal(h.counts.length, 18);
  h.bins.forEach((b, k) => {
    assert.deepEqual(b, { minDeg: 10 * k, maxDeg: 10 * k + 10, centerDeg: 10 * k + 5 });
  });
});

test('JLLabEngine: limites inclusivos de parâmetros são aceitos', () => {
  assert.equal(JLLabEngine.runExperiment({ eps: 0.05 }).params.eps, 0.05);
  assert.equal(JLLabEngine.runExperiment({ eps: 0.5 }).params.eps, 0.5);
  assert.equal(JLLabEngine.runExperiment({ n: 6 }).pairRatios.length, 15);
  assert.equal(JLLabEngine.runExperiment({ n: 30 }).pairRatios.length, 435);
  assert.equal(JLLabEngine.runExperiment({ u: 3, v: 2 }).params.u, 3);
  assert.equal(JLLabEngine.runExperiment({ u: 500, v: 48 }).params.v, 48);
  assert.equal(JLLabEngine.runExperiment({ v: 23, u: 24 }).params.v, 23);
  assert.throws(() => JLLabEngine.runExperiment({ u: 24, v: 24 }), RangeError);
  assert.throws(() => JLLabEngine.runExperiment({ u: 24, v: 25 }), RangeError);
});

test('JLLabEngine: Q ortonormal com v = u - 1 (colunas quase dependentes ainda válidas)', () => {
  const r = JLLabEngine.runExperiment({ u: 12, v: 11, n: 6, seed: 3 });
  assert.ok(r.orthogonalityMaxError < 1e-9);
  // v = u-1 => fator de escala sqrt(12/11) exato
  assertNear(r.scaleFactorSqrtUOverV, Math.sqrt(12 / 11), 1e-15, 'scale');
});

test('JLLabEngine: erro de ortogonalidade é o máximo (não o último) e é residual positivo', () => {
  // Com v=3, Q^T Q tem 6 entradas triangulares; o erro numérico é de arredondamento (>0, <1e-14)
  // e o máximo deve contemplar todas as entradas, não apenas a última (diagonal v-1).
  const cfg = { u: 6, v: 3, n: 6, seed: 1 };
  const r = JLLabEngine.runExperiment(cfg);
  const ref = referenceJl(cfg);
  assert.ok(r.orthogonalityMaxError > 0, 'orth=' + r.orthogonalityMaxError);
  assert.ok(r.orthogonalityMaxError < 1e-14, 'orth=' + r.orthogonalityMaxError);
  assert.ok(ref.orth < 1e-14);
  const big = JLLabEngine.runExperiment({ u: 500, v: 48, n: 6, seed: 5 });
  assert.ok(big.orthogonalityMaxError > 0 && big.orthogonalityMaxError < 1e-13);
});

test('JLLabEngine: deepFreeze congela apenas dados, não a função runExperiment', () => {
  assert.equal(typeof JLLabEngine.runExperiment, 'function');
  assert.equal(Object.isFrozen(JLLabEngine.runExperiment), false);
  assert.throws(() => { 'use strict'; JLLabEngine.LIMITS.uMax = 1; }, TypeError);
  assert.throws(() => { 'use strict'; JLLabEngine.DEFAULTS.u = 1; }, TypeError);
});
