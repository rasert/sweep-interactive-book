#!/usr/bin/env bash
set -euo pipefail

export PATH="$HOME/.elan/bin:$PATH"
cd "$(dirname "$0")/.."

echo "▸ Verificando digest da especificação congelada (Spec.sha256)..."
sha256sum -c Spec.sha256

echo "▸ Compilando pacote Lean 4 puro (lake build)..."
lake build SWeePFormal SWeePFormal.Mutations

echo "▸ Varredura léxica com estado (comentários/strings) contra tokens proibidos..."
python3 - <<'PY'
import pathlib, re, sys

FILES = [
    "lakefile.lean",
    "SWeePFormal.lean",
    "SWeePFormal/Spec.lean",
    "SWeePFormal/Witnesses.lean",
    "SWeePFormal/Proofs.lean",
    "SWeePFormal/Mutations.lean",
]
FORBIDDEN = re.compile(r"\b(sorry|axiom|native_decide|Lean\.ofReduceBool|Lean\.trustCompiler|sorryAx)\b")

def strip_lean_comments_and_strings(src: str) -> str:
    out = []
    i = 0
    n = len(src)
    block_depth = 0
    in_string = False
    while i < n:
        ch = src[i]
        nxt = src[i + 1] if i + 1 < n else ""
        if block_depth > 0:
            if ch == "/" and nxt == "-":
                block_depth += 1
                i += 2
            elif ch == "-" and nxt == "/":
                block_depth -= 1
                i += 2
            else:
                if ch == "\n":
                    out.append("\n")
                i += 1
        elif in_string:
            if ch == "\\" and i + 1 < n:
                i += 2
            elif ch == '"':
                in_string = False
                out.append(" ")
                i += 1
            else:
                if ch == "\n":
                    out.append("\n")
                i += 1
        else:
            if ch == "-" and nxt == "-":
                while i < n and src[i] != "\n":
                    i += 1
            elif ch == "/" and nxt == "-":
                block_depth = 1
                i += 2
            elif ch == '"':
                in_string = True
                i += 1
            else:
                out.append(ch)
                i += 1
    return "".join(out)

bad = []
for rel in FILES:
    raw = pathlib.Path(rel).read_text(encoding="utf-8")
    cleaned = strip_lean_comments_and_strings(raw)
    for lineno, line in enumerate(cleaned.splitlines(), start=1):
        m = FORBIDDEN.search(line)
        if m:
            bad.append(f"{rel}:{lineno}: token proibido '{m.group(1)}'")

if bad:
    for item in bad:
        print(f"✗ {item}", file=sys.stderr)
    sys.exit(1)
print("✓ Nenhum token proibido nos 6 arquivos formais.")
PY

echo "▸ Validando ligação Spec <-> Proofs (#check) e axiomas (#print axioms) via stdin..."
python3 - <<'PY'
import re, subprocess, sys

PROOFS = [
    ("vigesimal_bijection", "vigesimal_bijection_stmt"),
    ("ml_eq_213", "ml_eq_213_stmt"),
    ("fortran_index_bijection", "fortran_index_bijection_stmt"),
    ("mask_cardinalities", "mask_cardinalities_stmt"),
    ("binary_sq_dist_eq_symm_diff", "binary_sq_dist_eq_symm_diff_stmt"),
    ("seq_abcd_sq_dists", "seq_abcd_sq_dists_stmt"),
    ("mb_synteny_invariance", "mb_synteny_invariance_stmt"),
    ("mr_breaks_synteny_counterexample", "mr_breaks_synteny_counterexample_stmt"),
    ("vmap_permutation_preserves_w_dist", "vmap_permutation_preserves_w_dist_stmt"),
    ("float64_53bit_prime_threshold", "float64_53bit_prime_threshold_stmt"),
    ("binary_row_sum_projection_exact", "binary_row_sum_projection_exact_stmt"),
]

REFUTATIONS = [
    "SWeePFormal.Mutations.vigesimal_without_lower_bound_refuted",
    "SWeePFormal.Mutations.ml_eq_213_no_plus1_refuted",
    "SWeePFormal.Mutations.binary_row_sum_without_nodup_refuted",
    "SWeePFormal.Mutations.vmap_non_injective_refuted",
    "SWeePFormal.Mutations.mb_synteny_without_perm_refuted",
]

lines = ["import SWeePFormal", "import SWeePFormal.Mutations"]
for thm, stmt in PROOFS:
    lines.append(f"example : SWeePFormal.Spec.{stmt} := SWeePFormal.Proofs.{thm}")
    lines.append(f"#print axioms SWeePFormal.Proofs.{thm}")
for ref in REFUTATIONS:
    lines.append(f"#print axioms {ref}")

res = subprocess.run(
    ["lake", "env", "lean", "--stdin"],
    input="\n".join(lines) + "\n",
    text=True,
    capture_output=True,
    check=False,
)
if res.returncode != 0:
    print(res.stdout, file=sys.stderr)
    print(res.stderr, file=sys.stderr)
    sys.exit(res.returncode)

allowed_axioms = {"propext", "Classical.choice", "Quot.sound"}
expected = [f"SWeePFormal.Proofs.{thm}" for thm, _ in PROOFS] + REFUTATIONS

# Agrupa blocos de saída iniciados por `'NomeDoTeorema' ...`
blocks = []
for raw_line in res.stdout.splitlines():
    if re.match(r"^'[^']+'\s+", raw_line):
        blocks.append(raw_line)
    elif blocks and not re.match(r"^<stdin>:", raw_line):
        blocks[-1] += " " + raw_line.strip()

axiom_blocks = [b for b in blocks if ("depends on" in b or "does not depend on any axioms" in b)]

for name in expected:
    matching = [b for b in axiom_blocks if f"'{name}'" in b]
    if len(matching) != 1:
        print(f"✗ Saída de #print axioms ausente ou duplicada para {name}: {matching}", file=sys.stderr)
        sys.exit(1)
    blk = matching[0]
    if "does not depend on any axioms" in blk:
        continue
    m = re.search(r"depends on axioms:\s*\[([^\]]+)\]", blk)
    if not m:
        print(f"✗ Formato inesperado de axiomas para {name}: {blk}", file=sys.stderr)
        sys.exit(1)
    used = {ax.strip() for ax in m.group(1).split(",") if ax.strip()}
    extra = used - allowed_axioms
    if extra:
        print(f"✗ Axiomas proibidos em {name}: {sorted(extra)}", file=sys.stderr)
        sys.exit(1)

print(f"✓ {len(PROOFS)} teoremas + {len(REFUTATIONS)} refutações verificados (Spec ligado e axiomas válidos).")
PY

echo "▸ Validando SWeePFormal/Mutations.lean com -DwarningAsError=true..."
lake env lean -DwarningAsError=true SWeePFormal/Mutations.lean

echo "✓ AUDITORIA FORMAL LEAN 4 APROVADA."
