#!/usr/bin/env python3
"""verify_parity.py — Geração da submatriz R_SUB (--generate) e auditoria de
paridade Python–JavaScript sobre os blocos <pre data-python-module="sweep-ref">
embutidos em index.html.
"""
from __future__ import annotations

import argparse
import html.parser
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.cluster.hierarchy import linkage
from scipy.spatial.distance import pdist, squareform
from scipy.sparse import csr_matrix

ROOT = Path(__file__).resolve().parent
INDEX_HTML = ROOT / "index.html"
SWEEP_ENGINE_JS = ROOT / "js" / "sweep-engine.js"

CURATED_CASES = {
    "SeqA": ["MLAKVGR", "FPTWYCD"],
    "SeqB": ["MLEKVGR", "FPTWYCD"],
    "SeqC": ["FPTWYCD", "MLAKVGR"],
    "SeqD": ["HNQSDCI", "ERHKNQP"],
}
CASE_ORDER = ["SeqA", "SeqB", "SeqC", "SeqD"]
TOLERANCE = 1e-6

# Implementação de referência usada exclusivamente no modo --generate
# (antes de index.html existir na Fase 1).
ALPHABET_REF = "ARNDCQEGHILKMFPSTWYV"
V_MAP_REF = {aa: idx for idx, aa in enumerate(ALPHABET_REF, start=1)}


def _ref_f_vigesimal(subseq: str) -> int:
    if not subseq or any(ch not in V_MAP_REF for ch in subseq):
        raise ValueError(f"Subsequência inválida: {subseq!r}")
    return 1 + sum((V_MAP_REF[ch] - 1) * (20 ** j) for j, ch in enumerate(subseq))


def _ref_extract_spaced_coords(peptides: list[str]) -> list[tuple[int, int]]:
    coords: dict[int, tuple[int, int]] = {}
    for pep in peptides:
        for i in range(len(pep) - 4):
            win = pep[i : i + 5]
            if any(ch not in V_MAP_REF for ch in win):
                continue
            sp = win[:2]
            sq = win[3:5]
            x = _ref_f_vigesimal(sp)
            y = _ref_f_vigesimal(sq)
            fortran_idx = (y - 1) * 400 + (x - 1)
            coords[fortran_idx] = (x, y)
    return [coords[k] for k in sorted(coords)]


def _ref_build_sparse_hdv(proteomes: list[list[str]]) -> csr_matrix:
    rows: list[int] = []
    cols: list[int] = []
    data: list[float] = []
    for row_idx, peptides in enumerate(proteomes):
        for x, y in _ref_extract_spaced_coords(peptides):
            col_idx = (y - 1) * 400 + (x - 1)
            rows.append(row_idx)
            cols.append(col_idx)
            data.append(1.0)
    mat = csr_matrix((data, (rows, cols)), shape=(len(proteomes), 160_000), dtype=np.float64)
    mat.sum_duplicates()
    mat.data[:] = 1.0
    return mat


def _ref_build_srb(u: int = 160_000, v: int = 8, seed: int = 42) -> np.ndarray:
    rng = np.random.default_rng(seed)
    b = rng.standard_normal((u, v))
    u_mat, _, _ = np.linalg.svd(b, full_matrices=False)
    for col in range(v):
        peak_idx = int(np.argmax(np.abs(u_mat[:, col])))
        if u_mat[peak_idx, col] < 0.0:
            u_mat[:, col] *= -1.0
    return u_mat


def run_generate() -> int:
    proteomes = [CURATED_CASES[cid] for cid in CASE_ORDER]
    w_sparse = _ref_build_sparse_hdv(proteomes)
    union_indices = sorted(int(idx) for idx in np.unique(w_sparse.indices))
    r_s = _ref_build_srb(u=160_000, v=8, seed=42)
    r_sub = r_s[union_indices, :]
    w_s = w_sparse @ r_s

    dist_160k = squareform(pdist(w_sparse.toarray(), metric="euclidean"))
    condensed_8d = pdist(w_s, metric="euclidean")
    dist_8d = squareform(condensed_8d)
    z_upgma = linkage(condensed_8d, method="average")

    print("UNION_INDICES = [")
    print("  " + ", ".join(str(idx) for idx in union_indices))
    print("]")
    print()
    print("R_SUB = [")
    for row in r_sub:
        vals = ", ".join(f"{float(val):.17g}" for val in row)
        print(f"  [{vals}],")
    print("]")
    print()
    print("# Conferência 160.000D distâncias:")
    print(dist_160k)
    print("# Conferência 8D distâncias:")
    print(dist_8d)
    print("# Conferência UPGMA Z (col1, col2, dist, size):")
    print(z_upgma)
    return 0


class _SweepPyExtractor(html.parser.HTMLParser):
    """Extrai o texto de blocos <pre data-python-module='sweep-ref'>,
    ignorando spans internos e decodificando entidades HTML.
    """

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._in_target_pre = False
        self._pre_depth = 0
        self._buf: list[str] = []
        self.blocks: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() == "pre":
            attr_map = dict(attrs)
            if self._in_target_pre:
                self._pre_depth += 1
            elif attr_map.get("data-python-module") == "sweep-ref":
                self._in_target_pre = True
                self._pre_depth = 1
                self._buf = []

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "pre" and self._in_target_pre:
            self._pre_depth -= 1
            if self._pre_depth == 0:
                self.blocks.append("".join(self._buf))
                self._in_target_pre = False
                self._buf = []

    def handle_data(self, data: str) -> None:
        if self._in_target_pre:
            self._buf.append(data)


def extract_python_from_html(html_path: Path) -> str:
    if not html_path.is_file():
        raise FileNotFoundError(f"Arquivo HTML não encontrado: {html_path}")
    parser = _SweepPyExtractor()
    parser.feed(html_path.read_text(encoding="utf-8"))
    parser.close()
    if not parser.blocks:
        raise RuntimeError(
            "Nenhum bloco <pre data-python-module='sweep-ref'> encontrado em index.html."
        )
    return "\n\n".join(block.strip("\n") for block in parser.blocks) + "\n"


def load_js_ground_truth() -> dict:
    if not SWEEP_ENGINE_JS.is_file():
        raise FileNotFoundError(f"Motor JS não encontrado: {SWEEP_ENGINE_JS}")
    script = (
        "const eng = require('./js/sweep-engine.js');"
        "const proj = eng.getAllProjected();"
        "const labels = eng.CASE_IDS;"
        "const upgma = eng.computeUpgma(labels, proj.distMatrix);"
        "console.log(JSON.stringify({"
        "  UNION_INDICES: eng.UNION_INDICES,"
        "  R_SUB: eng.R_SUB,"
        "  proj: proj,"
        "  upgma: upgma"
        "}));"
    )
    res = subprocess.run(
        ["node", "-e", script],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=False,
    )
    if res.returncode != 0:
        raise RuntimeError(f"Falha ao executar Node: {res.stderr.strip()}")
    return json.loads(res.stdout)


def run_audit() -> int:
    code = extract_python_from_html(INDEX_HTML)
    ns: dict = {}
    exec(compile(code, str(INDEX_HTML), "exec"), ns)

    required_symbols = [
        "ALPHABET",
        "V_MAP",
        "parse_multifasta",
        "f_vigesimal",
        "f_inverse",
        "extract_spaced_coords",
        "build_sparse_hdv",
        "build_srb",
        "project_sweep",
        "cluster_upgma",
    ]
    missing = [sym for sym in required_symbols if sym not in ns]
    if missing:
        print(f"ERRO: símbolos ausentes nos blocos Python de index.html: {missing}", file=sys.stderr)
        return 1

    # 1. Testes unitários básicos do contrato Python extraído do HTML
    parsed_fasta = ns["parse_multifasta"](">pep1 desc\r\nMLAK\r\nVGR\n\n>pep2\nFPTWYCD\r\n")
    assert parsed_fasta == ["MLAKVGR", "FPTWYCD"], f"parse_multifasta falhou: {parsed_fasta!r}"
    assert ns["f_vigesimal"]("ML") == 213, "f_vigesimal('ML') != 213"
    assert ns["f_inverse"](213, 2) == "ML", "f_inverse(213, 2) != 'ML'"

    # 2. Binarização explícita em janela duplicada ['MLAKVMLAKV'] (6 janelas, 1 repetida -> 5 únicas)
    w_dup = ns["build_sparse_hdv"]([["MLAKVMLAKV"]])
    assert w_dup.shape == (1, 160_000), f"shape inesperado para w_dup: {w_dup.shape}"
    assert w_dup.nnz == 5, f"esperado W_dup.nnz == 5, obtido {w_dup.nnz}"
    assert bool(np.all(w_dup.data == 1.0)), f"M_b não binarizada: {w_dup.data!r}"

    # 3. Execução sobre os 4 casos curados com v=8 e seed=42
    proteomes = [CURATED_CASES[cid] for cid in CASE_ORDER]
    w_sparse = ns["build_sparse_hdv"](proteomes)
    r_s = ns["build_srb"](u=160_000, v=8, seed=42, save_path=None)
    assert r_s.shape == (160_000, 8), f"shape inesperado de R_s: {r_s.shape}"

    w_s = ns["project_sweep"](w_sparse, r_s)
    dist_py, z_py = ns["cluster_upgma"](w_s)
    union_py = sorted(int(idx) for idx in np.unique(w_sparse.indices))
    r_sub_py = r_s[union_py, :]

    # 4. Comparação contra js/sweep-engine.js
    js_data = load_js_ground_truth()
    union_js = js_data["UNION_INDICES"]
    r_sub_js = np.asarray(js_data["R_SUB"], dtype=np.float64)
    w_s_js = np.asarray(
        [js_data["proj"]["cases"][cid]["ws"] for cid in CASE_ORDER],
        dtype=np.float64,
    )
    dist_js = np.asarray(js_data["proj"]["distMatrix"], dtype=np.float64)
    heights_js = np.asarray([m["height"] for m in js_data["upgma"]["merges"]], dtype=np.float64)
    heights_py = np.asarray(z_py[:, 2], dtype=np.float64)

    if union_py != union_js:
        print(f"ERRO: UNION_INDICES divergem: Python={union_py} vs JS={union_js}", file=sys.stderr)
        return 1

    err_rsub = float(np.max(np.abs(r_sub_py - r_sub_js)))
    err_ws = float(np.max(np.abs(w_s - w_s_js)))
    err_dist = float(np.max(np.abs(dist_py - dist_js)))
    err_upgma = float(np.max(np.abs(heights_py - heights_js)))
    max_err = max(err_rsub, err_ws, err_dist, err_upgma)

    print(f"Paridade UNION_INDICES: OK ({len(union_py)} índices)")
    print(f"Erro máximo R_SUB:      {err_rsub:.3e}")
    print(f"Erro máximo W_s (4×8):  {err_ws:.3e}")
    print(f"Erro máximo dist (4×4): {err_dist:.3e}")
    print(f"Erro máximo UPGMA (h):  {err_upgma:.3e}")
    print(f"Binarização W_dup:      OK (nnz={w_dup.nnz}, all==1.0)")

    if max_err > TOLERANCE:
        print(f"FALHA DE PARIDADE: erro máximo {max_err:.3e} > {TOLERANCE:.1e}", file=sys.stderr)
        return 1

    print(f"PARIDADE APROVADA (erro máximo {max_err:.3e} <= {TOLERANCE:.1e})")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Gerador R_SUB e auditor de paridade SWeeP.")
    parser.add_argument(
        "--generate",
        action="store_true",
        help="Gera UNION_INDICES e R_SUB (14x8) em float64 completo para js/sweep-engine.js.",
    )
    args = parser.parse_args()
    if args.generate:
        return run_generate()
    return run_audit()


if __name__ == "__main__":
    raise SystemExit(main())
