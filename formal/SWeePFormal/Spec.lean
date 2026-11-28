namespace SWeePFormal.Spec

def charToAA (c : Char) : Option (Fin 20) :=
  match c with
  | 'A' => some ⟨0, by decide⟩
  | 'R' => some ⟨1, by decide⟩
  | 'N' => some ⟨2, by decide⟩
  | 'D' => some ⟨3, by decide⟩
  | 'C' => some ⟨4, by decide⟩
  | 'Q' => some ⟨5, by decide⟩
  | 'E' => some ⟨6, by decide⟩
  | 'G' => some ⟨7, by decide⟩
  | 'H' => some ⟨8, by decide⟩
  | 'I' => some ⟨9, by decide⟩
  | 'L' => some ⟨10, by decide⟩
  | 'K' => some ⟨11, by decide⟩
  | 'M' => some ⟨12, by decide⟩
  | 'F' => some ⟨13, by decide⟩
  | 'P' => some ⟨14, by decide⟩
  | 'S' => some ⟨15, by decide⟩
  | 'T' => some ⟨16, by decide⟩
  | 'W' => some ⟨17, by decide⟩
  | 'Y' => some ⟨18, by decide⟩
  | 'V' => some ⟨19, by decide⟩
  | _   => none

def vCode (c : Fin 20) : Nat := c.val + 1

def fVigesimalAux : List (Fin 20) → Nat
  | [] => 0
  | d :: ds => d.val + 20 * fVigesimalAux ds

def fVigesimal (ds : List (Fin 20)) : Nat :=
  1 + fVigesimalAux ds

def fInverseAux : Nat → Nat → List (Fin 20)
  | _, 0 => []
  | rem, r + 1 => ⟨rem % 20, Nat.mod_lt rem (by decide)⟩ :: fInverseAux (rem / 20) r

def fInverse (code r : Nat) : List (Fin 20) :=
  fInverseAux (code - 1) r

def toFortran (x y : Nat) : Nat :=
  (y - 1) * 400 + (x - 1)

def fromFortran (idx : Nat) : Nat × Nat :=
  (idx % 400 + 1, idx / 400 + 1)

def dedup {α : Type} [DecidableEq α] : List α → List α
  | [] => []
  | x :: xs => x :: (dedup xs).filter (fun y => decide (y ≠ x))

def extractSpacedChars (pos : Nat) : List Char → List (Nat × Nat × String)
  | c0 :: c1 :: c2 :: c3 :: c4 :: rest =>
      let tailRes := extractSpacedChars (pos + 1) (c1 :: c2 :: c3 :: c4 :: rest)
      match charToAA c0, charToAA c1, charToAA c2, charToAA c3, charToAA c4 with
      | some a0, some a1, some _, some a3, some a4 =>
          let x := fVigesimal [a0, a1]
          let y := fVigesimal [a3, a4]
          (toFortran x y, pos, String.mk [c0, c1, c2, c3, c4]) :: tailRes
      | _, _, _, _, _ => tailRes
  | _ => []

def extractPepsWindows (offset1 : Nat) : List String → List (Nat × Nat × String)
  | [] => []
  | pep :: peps =>
      extractSpacedChars offset1 pep.toList ++
      extractPepsWindows (offset1 + pep.length) peps

def activeSupport11011 (peps : List String) : List Nat :=
  dedup ((extractPepsWindows 1 peps).map (fun entry => entry.1))

def globalWindowPos11011 (peps : List String) (target : String) : Option Nat :=
  ((extractPepsWindows 1 peps).find? (fun entry => entry.2.2 == target)).map (fun entry => entry.2.1)

def symmDiffCard {α : Type} [DecidableEq α] (a b : List α) : Nat :=
  (a.filter (fun x => decide (x ∉ b))).length + (b.filter (fun x => decide (x ∉ a))).length

def mapQuad (π : Fin 20 → Fin 20) (q : Fin 20 × Fin 20 × Fin 20 × Fin 20) :
    Fin 20 × Fin 20 × Fin 20 × Fin 20 :=
  (π q.1, π q.2.1, π q.2.2.1, π q.2.2.2)

def hasNoDivisor (n : Nat) : Nat → Bool
  | 0 => true
  | d + 1 =>
      if d < 1 then true
      else if n % (d + 1) == 0 then false
      else hasNoDivisor n d

def isPrimeBool (n : Nat) : Bool :=
  if n < 2 then false
  else hasNoDivisor n (n / 2)

def nthPrimeFuel : Nat → Nat → Nat → Nat
  | 0, candidate, _ => candidate
  | fuel + 1, candidate, remaining =>
      match remaining with
      | 0 => candidate
      | k + 1 =>
          let nextCand := candidate + 1
          if isPrimeBool nextCand then
            if k == 0 then nextCand else nthPrimeFuel fuel nextCand k
          else
            nthPrimeFuel fuel nextCand (k + 1)

def nthPrime (m : Nat) : Nat :=
  if m == 0 then 0 else nthPrimeFuel (m * 20 + 20) 1 m

def prodFirstPrimes : Nat → Nat
  | 0 => 1
  | k + 1 => prodFirstPrimes k * nthPrime (k + 1)

def allFinAux : (k u : Nat) → k ≤ u → List (Fin u)
  | 0, _, _ => []
  | k + 1, u, h => allFinAux k u (Nat.le_of_succ_le h) ++ [⟨k, h⟩]

def allFin (u : Nat) : List (Fin u) :=
  allFinAux u u (Nat.le_refl u)

-- 11 declarações Prop congeladas em formal/Spec.sha256

def vigesimal_bijection_stmt : Prop :=
  (∀ (r : Nat) (ds : List (Fin 20)), r ≥ 1 → ds.length = r →
    1 ≤ fVigesimal ds ∧ fVigesimal ds ≤ 20 ^ r ∧ fInverse (fVigesimal ds) r = ds) ∧
  (∀ (r code : Nat), r ≥ 1 → 1 ≤ code → code ≤ 20 ^ r →
    (fInverse code r).length = r ∧ fVigesimal (fInverse code r) = code)

def ml_eq_213_stmt : Prop :=
  match charToAA 'M', charToAA 'L' with
  | some m, some l => fVigesimal [m, l] = 213 ∧ fInverse 213 2 = [m, l]
  | _, _ => False

def fortran_index_bijection_stmt : Prop :=
  (∀ (x y : Nat), 1 ≤ x → x ≤ 400 → 1 ≤ y → y ≤ 400 →
    toFortran x y < 160000 ∧ fromFortran (toFortran x y) = (x, y)) ∧
  (∀ (idx : Nat), idx < 160000 →
    let p := fromFortran idx
    1 ≤ p.1 ∧ p.1 ≤ 400 ∧ 1 ≤ p.2 ∧ p.2 ≤ 400 ∧ toFortran p.1 p.2 = idx)

def mask_cardinalities_stmt : Prop :=
  20 ^ (2 + 2) = 160000 ∧
  20 ^ (2 + 3) = 3200000 ∧
  20 ^ (3 + 2) = 3200000 ∧
  4 ^ (2 + 2) = 256

def binary_sq_dist_eq_symm_diff_stmt : Prop :=
  ∀ (u : Nat) (a b : List Nat), a.Nodup → b.Nodup → (∀ (x : Nat), x ∈ a ++ b → x < u) →
    ((List.range u).map (fun i =>
      ((if decide (i ∈ a) then (1 : Int) else 0) -
       (if decide (i ∈ b) then (1 : Int) else 0)) ^ 2)).foldl (· + ·) 0
    = (symmDiffCard a b : Int)

def seq_abcd_sq_dists_stmt : Prop :=
  let seqA := activeSupport11011 ["MLAKVGR", "FPTWYCD"]
  let seqB := activeSupport11011 ["MLEKVGR", "FPTWYCD"]
  let seqC := activeSupport11011 ["FPTWYCD", "MLAKVGR"]
  let seqD := activeSupport11011 ["HNQSDCI", "ERHKNQP"]
  symmDiffCard seqA seqB = 4 ∧
  symmDiffCard seqA seqC = 0 ∧
  symmDiffCard seqA seqD = 12

def mb_synteny_invariance_stmt : Prop :=
  ∀ (p1 p2 : List String), (∀ (s : String), p1.count s = p2.count s) →
    ∀ (idx : Nat), idx ∈ activeSupport11011 p1 ↔ idx ∈ activeSupport11011 p2

def mr_breaks_synteny_counterexample_stmt : Prop :=
  let pos1 := globalWindowPos11011 ["MLAKVGR", "FPTWYCD"] "FPTWY"
  let pos2 := globalWindowPos11011 ["FPTWYCD", "MLAKVGR"] "FPTWY"
  pos1 = some 8 ∧
  pos2 = some 1 ∧
  nthPrime 8 = 19 ∧
  nthPrime 1 = 2 ∧
  nthPrime 1 ≠ nthPrime 8

def vmap_permutation_preserves_w_dist_stmt : Prop :=
  ∀ (π πInv : Fin 20 → Fin 20),
    (∀ (x : Fin 20), πInv (π x) = x ∧ π (πInv x) = x) →
    ∀ (a b : List (Fin 20 × Fin 20 × Fin 20 × Fin 20)),
      a.Nodup → b.Nodup →
      symmDiffCard (a.map (mapQuad π)) (b.map (mapQuad π)) = symmDiffCard a b

def float64_53bit_prime_threshold_stmt : Prop :=
  prodFirstPrimes 13 < 2 ^ 53 ∧ 2 ^ 53 < prodFirstPrimes 14

def binary_row_sum_projection_exact_stmt : Prop :=
  ∀ (u v : Nat) (R : Fin u → Fin v → Int) (S : List (Fin u)) (c : Fin v),
    S.Nodup →
    (allFin u).foldl (fun acc r => acc + (if decide (r ∈ S) then (1 : Int) else 0) * R r c) 0
    = S.foldl (fun acc r => acc + R r c) 0

end SWeePFormal.Spec
