/*
 * sweep-engine.js — Motor matemático puro (UMD) do Simulador SWeeP Passo a Passo
 * (Spaced Words Projection + UPGMA integrado) sobre 4 casos curados fixos.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (typeof window !== 'undefined') {
    root.SWeePEngine = api;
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

  const ALPHABET = 'ARNDCQEGHILKMFPSTWYV';
  const V_MAP = (function () {
    const map = {};
    for (let i = 0; i < ALPHABET.length; i++) {
      map[ALPHABET[i]] = i + 1;
    }
    return deepFreeze(map);
  })();

  const CASE_IDS = deepFreeze(['SeqA', 'SeqB', 'SeqC', 'SeqD']);
  const MAX_STEP = 12;
  const V_SIM = 8;
  const SVD_SEED = 42;

  // Índices 0-based (order='F') da união das 14 coordenadas ativas dos 4 casos curados.
  const UNION_INDICES = deepFreeze([
    11020, 11026, 20426, 25956, 30048, 33302, 39534,
    40961, 63610, 63730, 73905, 114228, 151093, 156612
  ]);

  // Submatriz exata 14×8 recortada de R_s = U (SVD econômica sobre B ~ N(0,1)^{160000×8}, seed=42).
  const R_SUB = deepFreeze([
    [-0.003053238256955556, -0.0057939503458065327, 0.0010571697717992276, 0.00089232825463192553, -0.00029891178929648392, 0.0027166855917063414, 0.00012550027453810339, 0.00340955109048754],
    [0.00088483142193523012, 0.00048439879646665801, -0.0019731801992602352, -0.0013261051071315432, -0.0026417337661786746, -0.00044120441726936652, 0.00028170640198246018, -0.0033170267615798064],
    [0.0061677538381063072, -0.0023643466160244366, 0.00020258322108945178, -0.0008802184202829663, 0.003313279400927318, -0.0013952757419491595, -0.0032245654895025578, -0.0043464427579696773],
    [-0.00008342252832405081, -0.0022603472335214043, 0.00086941767253988222, 0.0020424666772039381, 0.0013204385720409517, -0.0026712993881984112, 0.0034918720244673765, 0.0032225938073788692],
    [-0.0032612957470595778, -0.0040906373741451509, 0.0032559358264626476, 0.0037260651299489671, 0.0015735402244943693, 0.0023196062901938898, -0.0036001684753478322, -0.00089097142148984179],
    [-0.0028610579435988967, -0.0018538207305219591, 0.000026077307116837818, -0.0019538309338272219, 0.0022810248961782969, -0.00072444626395234111, 0.0040796914478542874, -0.0035972500852351004],
    [-0.0011821651014659077, -0.0014779806198395409, -0.0014596050933754837, -0.0011361454886633993, -0.0031986368896464693, 0.0026382446174332283, 0.0040840109585684823, 0.0047282526719642781],
    [-0.0021292874709369176, -0.0014530033905367755, -0.00063295081473453436, -0.00023231523769517114, 0.0031564984723464135, -0.0048107211353510338, 0.0017428621514594205, 0.0019053519722343258],
    [0.0015409787058177867, -0.0035203996345253381, -0.00023305126442707154, -0.0012001709829435176, -0.0013164285889930099, 0.0038788287205267706, 0.0054730740596953369, -0.00066675267062876568],
    [0.00099694857408725332, 0.0013380495407370511, 0.00093364135672904249, 0.0078513094474784943, -0.00004131748507985163, 0.00071170742828090576, 0.0017500463318415073, 0.0033253850860253957],
    [-0.0045891528744389423, 0.00356844510869414, 0.0038542043143312585, 0.002379044245022892, -0.00090917097083822041, 0.00042846260106048454, -0.00057683354320206082, 0.0014851486440812627],
    [0.00012342139772362955, 0.0026955242140351567, 0.0010454436160190913, -0.0048641658527919327, -0.0005115409060596597, -0.0025496551930904942, 0.0006353090926430996, -0.0015275832984312919],
    [0.0048456244101752815, -0.00043005661101994515, 0.0012175900834918822, 0.002084172895486648, -0.0032398110154597112, 0.00040231200593211699, -0.000079712612351979668, -0.00097891621218989524],
    [0.00012646019201058403, 0.0017665996865316724, -0.0018266578222557598, -0.00061484964202178382, 0.00041999993431447231, 0.0025104460291347657, 0.0028677868071721245, 0.004708078416538107]
  ]);

  const R_SUB_ROW_BY_INDEX = (function () {
    const lookup = Object.create(null);
    for (let i = 0; i < UNION_INDICES.length; i++) {
      lookup[UNION_INDICES[i]] = R_SUB[i];
    }
    return lookup;
  })();

  const CASES = deepFreeze({
    SeqA: {
      id: 'SeqA',
      label: 'Seq A',
      role: 'Referência',
      fasta: '>pep1\nMLAKVGR\n>pep2\nFPTWYCD',
      peptides: ['MLAKVGR', 'FPTWYCD'],
      description: 'Proteoma de referência com dois peptídeos e 6 janelas únicas, iniciando pelo exemplo clássico f(ML) = 213.'
    },
    SeqB: {
      id: 'SeqB',
      label: 'Seq B',
      role: 'Mutação no bit 0',
      fasta: '>pep1\nMLEKVGR\n>pep2\nFPTWYCD',
      peptides: ['MLEKVGR', 'FPTWYCD'],
      description: 'Mutação pontual A→E na posição central ignorada (bit 0) da primeira janela: preserva 4/6 palavras espaçadas vs. 3/6 contíguas.'
    },
    SeqC: {
      id: 'SeqC',
      label: 'Seq C',
      role: 'Sintenia invertida',
      fasta: '>pep2\nFPTWYCD\n>pep1\nMLAKVGR',
      peptides: ['FPTWYCD', 'MLAKVGR'],
      description: 'Mesmos peptídeos de Seq A com ordem invertida no multiFASTA; produz matriz Mb idêntica e distância d(A, C) = 0.'
    },
    SeqD: {
      id: 'SeqD',
      label: 'Seq D',
      role: 'Outgroup',
      fasta: '>pep1\nHNQSDCI\n>pep2\nERHKNQP',
      peptides: ['HNQSDCI', 'ERHKNQP'],
      description: 'Proteoma evolutivamente distante com 6 janelas disjuntas, atuando como grupo externo (outgroup) no dendrograma.'
    }
  });

  function isValidWindow5(win) {
    for (let k = 0; k < 5; k++) {
      if (V_MAP[win[k]] === undefined) return false;
    }
    return true;
  }

  function fVigesimal(subseq) {
    if (typeof subseq !== 'string' || subseq.length === 0) {
      throw new RangeError('fVigesimal exige uma string não vazia de aminoácidos canônicos.');
    }
    let acc = 1;
    let basePow = 1;
    for (let j = 0; j < subseq.length; j++) {
      const rank = V_MAP[subseq[j]];
      if (rank === undefined) {
        throw new RangeError('Aminoácido não-canônico "' + subseq[j] + '" em "' + subseq + '".');
      }
      acc += (rank - 1) * basePow;
      basePow *= 20;
    }
    return acc;
  }

  function fInverse(code, length) {
    const len = length === undefined ? 2 : length;
    if (!Number.isInteger(len) || len < 1) {
      throw new RangeError('Comprimento inválido em fInverse: ' + len);
    }
    const maxCode = Math.pow(20, len);
    if (!Number.isInteger(code) || code < 1 || code > maxCode) {
      throw new RangeError('Código "' + code + '" fora da faixa [1, ' + maxCode + '] para comprimento ' + len + '.');
    }
    let rem = code - 1;
    let out = '';
    for (let j = 0; j < len; j++) {
      const digit = rem % 20;
      out += ALPHABET[digit];
      rem = (rem - digit) / 20;
    }
    return out;
  }

  function toFortranIndex(x, y) {
    if (!Number.isInteger(x) || x < 1 || x > 400 || !Number.isInteger(y) || y < 1 || y > 400) {
      throw new RangeError('Coordenadas (x, y) fora da faixa 1..400: (' + x + ', ' + y + ').');
    }
    return (y - 1) * 400 + (x - 1);
  }

  function extractSpacedCoords(peptides) {
    if (!Array.isArray(peptides)) {
      throw new RangeError('extractSpacedCoords espera um array de strings de peptídeos.');
    }
    const occurrences = [];
    const coordMap = new Map();

    for (let pIdx = 0; pIdx < peptides.length; pIdx++) {
      const pep = peptides[pIdx];
      if (typeof pep !== 'string') {
        throw new RangeError('Peptídeo no índice ' + pIdx + ' deve ser string.');
      }
      for (let start = 0; start <= pep.length - 5; start++) {
        const win = pep.slice(start, start + 5);
        if (!isValidWindow5(win)) continue;
        const sp = win.slice(0, 2);
        const sq = win.slice(3, 5);
        const x = fVigesimal(sp);
        const y = fVigesimal(sq);
        const fortranIndex = toFortranIndex(x, y);
        occurrences.push({
          peptideIndex: pIdx,
          start: start,
          window5: win,
          sp: sp,
          sq: sq,
          x: x,
          y: y,
          fortranIndex: fortranIndex
        });
        if (!coordMap.has(fortranIndex)) {
          coordMap.set(fortranIndex, { x: x, y: y, fortranIndex: fortranIndex });
        }
      }
    }

    const activeCoords = Array.from(coordMap.values()).sort(function (a, b) {
      return a.fortranIndex - b.fortranIndex;
    });

    return {
      occurrences: occurrences,
      activeCoords: activeCoords
    };
  }

  function extractContiguous5mers(peptides) {
    if (!Array.isArray(peptides)) {
      throw new RangeError('extractContiguous5mers espera um array de strings de peptídeos.');
    }
    const seen = new Set();
    for (let pIdx = 0; pIdx < peptides.length; pIdx++) {
      const pep = peptides[pIdx];
      if (typeof pep !== 'string') {
        throw new RangeError('Peptídeo no índice ' + pIdx + ' deve ser string.');
      }
      for (let start = 0; start <= pep.length - 5; start++) {
        const win = pep.slice(start, start + 5);
        if (!isValidWindow5(win)) continue;
        seen.add(win);
      }
    }
    return Array.from(seen).sort();
  }

  function computeDistanceMatrix(vectors) {
    if (!Array.isArray(vectors) || vectors.length === 0) {
      throw new RangeError('computeDistanceMatrix espera array não vazio de vetores.');
    }
    const n = vectors.length;
    const dim = vectors[0].length;
    const matrix = Array.from({ length: n }, function () {
      return new Array(n).fill(0);
    });
    for (let i = 0; i < n; i++) {
      if (!vectors[i] || vectors[i].length !== dim) {
        throw new RangeError('Todos os vetores devem ter a mesma dimensão.');
      }
      for (let j = i + 1; j < n; j++) {
        let sumSq = 0;
        for (let d = 0; d < dim; d++) {
          const diff = vectors[i][d] - vectors[j][d];
          sumSq += diff * diff;
        }
        const dist = Math.sqrt(sumSq);
        matrix[i][j] = dist;
        matrix[j][i] = dist;
      }
    }
    return matrix;
  }

  function computeUpgma(labels, distMatrix) {
    if (!Array.isArray(labels) || labels.length < 2) {
      throw new RangeError('computeUpgma exige pelo menos 2 rótulos.');
    }
    if (!Array.isArray(distMatrix) || distMatrix.length !== labels.length) {
      throw new RangeError('Dimensão da matriz de distâncias não coincide com labels.');
    }
    const n = labels.length;
    let nextClusterNum = 1;

    const clusters = labels.map(function (lbl, idx) {
      return {
        id: lbl,
        label: lbl,
        members: [lbl],
        leafIndices: [idx],
        size: 1,
        height: 0,
        left: null,
        right: null
      };
    });

    const merges = [];

    while (clusters.length > 1) {
      let bestI = 0;
      let bestJ = 1;
      let bestDist = Infinity;

      for (let i = 0; i < clusters.length; i++) {
        for (let j = i + 1; j < clusters.length; j++) {
          let total = 0;
          let pairs = 0;
          const li = clusters[i].leafIndices;
          const lj = clusters[j].leafIndices;
          for (let a = 0; a < li.length; a++) {
            for (let b = 0; b < lj.length; b++) {
              total += distMatrix[li[a]][lj[b]];
              pairs += 1;
            }
          }
          const avgDist = total / pairs;
          if (avgDist < bestDist - 1e-15) {
            bestDist = avgDist;
            bestI = i;
            bestJ = j;
          }
        }
      }

      const leftNode = clusters[bestI];
      const rightNode = clusters[bestJ];
      const mergedMembers = leftNode.members.concat(rightNode.members);
      const mergedLeafIndices = leftNode.leafIndices.concat(rightNode.leafIndices);
      const clusterId = 'C' + nextClusterNum;
      const stepNum = nextClusterNum;
      nextClusterNum += 1;

      const mergedNode = {
        id: clusterId,
        label: clusterId,
        members: mergedMembers,
        leafIndices: mergedLeafIndices,
        size: mergedMembers.length,
        height: bestDist,
        left: {
          id: leftNode.id,
          label: leftNode.label,
          members: leftNode.members,
          height: leftNode.height,
          left: leftNode.left,
          right: leftNode.right
        },
        right: {
          id: rightNode.id,
          label: rightNode.label,
          members: rightNode.members,
          height: rightNode.height,
          left: rightNode.left,
          right: rightNode.right
        }
      };

      merges.push({
        step: stepNum,
        clusterId: clusterId,
        leftId: leftNode.id,
        rightId: rightNode.id,
        height: bestDist,
        size: mergedMembers.length,
        members: mergedMembers.slice()
      });

      clusters.splice(bestJ, 1);
      clusters.splice(bestI, 1, mergedNode);
    }

    const rootRaw = clusters[0];
    function stripInternal(node) {
      return {
        id: node.id,
        label: node.label,
        members: node.members.slice(),
        height: node.height,
        left: node.left ? stripInternal(node.left) : null,
        right: node.right ? stripInternal(node.right) : null
      };
    }

    return {
      merges: merges,
      root: stripInternal(rootRaw)
    };
  }

  // Pré-cálculo determinístico sobre os 4 casos curados em v_sim = 8.
  const PRECOMPUTED = (function () {
    const byId = {};
    const wsVectors = [];
    const refCoords = extractSpacedCoords(CASES.SeqA.peptides).activeCoords.map(function (c) {
      return c.fortranIndex;
    });
    const refContig = new Set(extractContiguous5mers(CASES.SeqA.peptides));

    for (let i = 0; i < CASE_IDS.length; i++) {
      const cid = CASE_IDS[i];
      const def = CASES[cid];
      const spaced = extractSpacedCoords(def.peptides);
      const contig = extractContiguous5mers(def.peptides);
      const activeIndices = spaced.activeCoords.map(function (c) {
        return c.fortranIndex;
      });

      const ws = new Array(V_SIM).fill(0);
      for (let k = 0; k < activeIndices.length; k++) {
        const fIdx = activeIndices[k];
        const row = R_SUB_ROW_BY_INDEX[fIdx];
        if (!row) {
          throw new Error('Índice fora de R_SUB para caso curado: ' + fIdx);
        }
        for (let d = 0; d < V_SIM; d++) {
          ws[d] += row[d];
        }
      }

      const activeSet = new Set(activeIndices);
      let sharedSpaced = 0;
      for (let k = 0; k < refCoords.length; k++) {
        if (activeSet.has(refCoords[k])) sharedSpaced += 1;
      }
      let sharedContig = 0;
      for (let k = 0; k < contig.length; k++) {
        if (refContig.has(contig[k])) sharedContig += 1;
      }

      byId[cid] = {
        spaced: spaced,
        contig: contig,
        activeIndices: activeIndices,
        ws: ws,
        preservedSpacedRatio: sharedSpaced / refCoords.length,
        preservedContigRatio: sharedContig / refContig.size
      };
      wsVectors.push(ws);
    }

    const distMatrix = computeDistanceMatrix(wsVectors);
    const upgma = computeUpgma(CASE_IDS, distMatrix);

    return {
      byId: byId,
      distMatrix: distMatrix,
      upgma: upgma
    };
  })();

  function getCase(caseId) {
    if (typeof caseId !== 'string' || CASES[caseId] === undefined) {
      throw new RangeError('caseId inválido: "' + caseId + '". Use SeqA, SeqB, SeqC ou SeqD.');
    }
    return cloneDeep(CASES[caseId]);
  }

  function getAllProjected() {
    const casesOut = {};
    for (let i = 0; i < CASE_IDS.length; i++) {
      const cid = CASE_IDS[i];
      casesOut[cid] = {
        ws: PRECOMPUTED.byId[cid].ws.slice(),
        activeCount: PRECOMPUTED.byId[cid].activeIndices.length
      };
    }
    return {
      cases: casesOut,
      distMatrix: cloneDeep(PRECOMPUTED.distMatrix)
    };
  }

  function getStepState(caseId, step) {
    const def = getCase(caseId);
    if (!Number.isInteger(step) || step < 0 || step > MAX_STEP) {
      throw new RangeError('Passo inválido: ' + step + '. Esperado inteiro em [0, ' + MAX_STEP + '].');
    }
    const info = PRECOMPUTED.byId[caseId];
    const occs = info.spaced.occurrences;

    let stage = 'scan';
    if (step <= 5) stage = 'scan';
    else if (step === 6) stage = 'matrix';
    else if (step === 7) stage = 'hdv';
    else if (step === 8) stage = 'project';
    else if (step === 9) stage = 'distances';
    else stage = 'upgma';

    const occ = step <= 5 ? occs[step] : null;

    return cloneDeep({
      caseId: def.id,
      label: def.label,
      step: step,
      stage: stage,
      activeWindowIndex: step <= 5 ? step : null,
      window5: occ ? occ.window5 : null,
      sp: occ ? occ.sp : null,
      sq: occ ? occ.sq : null,
      x: occ ? occ.x : null,
      y: occ ? occ.y : null,
      fortranIndex: occ ? occ.fortranIndex : null,
      preservedSpacedRatio: info.preservedSpacedRatio,
      preservedContigRatio: info.preservedContigRatio,
      activeCoords: info.spaced.activeCoords,
      wActiveIndices: step >= 7 ? info.activeIndices : [],
      ws: step >= 8 ? info.ws : null,
      distMatrix: step >= 9 ? PRECOMPUTED.distMatrix : null,
      upgmaMergesShown: step >= 10 ? PRECOMPUTED.upgma.merges.slice(0, step - 9) : [],
      upgmaTree: step === 12 ? PRECOMPUTED.upgma.root : null
    });
  }

  return deepFreeze({
    ALPHABET: ALPHABET,
    V_MAP: V_MAP,
    CASE_IDS: CASE_IDS,
    MAX_STEP: MAX_STEP,
    V_SIM: V_SIM,
    SVD_SEED: SVD_SEED,
    UNION_INDICES: UNION_INDICES,
    R_SUB: R_SUB,
    CASES: CASES,
    fVigesimal: fVigesimal,
    fInverse: fInverse,
    toFortranIndex: toFortranIndex,
    extractSpacedCoords: extractSpacedCoords,
    extractContiguous5mers: extractContiguous5mers,
    computeDistanceMatrix: computeDistanceMatrix,
    computeUpgma: computeUpgma,
    getCase: getCase,
    getAllProjected: getAllProjected,
    getStepState: getStepState
  });
});
