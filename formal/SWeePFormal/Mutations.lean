import SWeePFormal.Spec

namespace SWeePFormal.Mutations

open SWeePFormal.Spec

-- 1. Omitir o limite inferior 1 <= code invalida a inversa vigesimal (contraexemplo code = 0, r = 1)
theorem vigesimal_without_lower_bound_refuted :
    ¬ (∀ (r code : Nat), r ≥ 1 → code ≤ 20 ^ r →
        (fInverse code r).length = r ∧ fVigesimal (fInverse code r) = code) := by
  intro h
  have hBad := (h 1 0 (by decide) (by decide)).2
  have hVal : fVigesimal (fInverse 0 1) = 1 := rfl
  rw [hVal] at hBad
  exact absurd hBad (by decide)

-- 2. Omitir + 1 na codificação fVigesimal torna ML != 213
theorem ml_eq_213_no_plus1_refuted :
    ¬ (match charToAA 'M', charToAA 'L' with
       | some m, some l => fVigesimalAux [m, l] = 213
       | _, _ => False) := by
  simp only [charToAA]
  decide

private def mutR : Fin 1 → Fin 1 → Int := fun _ _ => 1
private def mutS : List (Fin 1) := [⟨0, by decide⟩, ⟨0, by decide⟩]

-- 3. Omitir S.Nodup invalida a soma seletiva por linhas de R (contraexemplo S = [0, 0])
theorem binary_row_sum_without_nodup_refuted :
    ¬ (∀ (u v : Nat) (R : Fin u → Fin v → Int) (S : List (Fin u)) (c : Fin v),
        (allFin u).foldl (fun acc r => acc + (if decide (r ∈ S) then (1 : Int) else 0) * R r c) 0
        = S.foldl (fun acc r => acc + R r c) 0) := by
  intro h
  have hBad := h 1 1 mutR mutS ⟨0, by decide⟩
  have h1 : (allFin 1).foldl (fun acc r => acc + (if decide (r ∈ mutS) then (1 : Int) else 0) * mutR r ⟨0, by decide⟩) 0 = 1 := rfl
  have h2 : mutS.foldl (fun acc r => acc + mutR r ⟨0, by decide⟩) 0 = 2 := rfl
  rw [h1, h2] at hBad
  exact absurd hBad (by decide)

private def constZero : Fin 20 → Fin 20 := fun _ => ⟨0, by decide⟩
private def q0 : Fin 20 × Fin 20 × Fin 20 × Fin 20 := (⟨0, by decide⟩, ⟨0, by decide⟩, ⟨0, by decide⟩, ⟨0, by decide⟩)
private def q1 : Fin 20 × Fin 20 × Fin 20 × Fin 20 := (⟨1, by decide⟩, ⟨0, by decide⟩, ⟨0, by decide⟩, ⟨0, by decide⟩)

-- 4. Omitir bijetividade da permutação de V_MAP quebra preservação de distância (função constante 0)
theorem vmap_non_injective_refuted :
    ¬ (∀ (π : Fin 20 → Fin 20) (a b : List (Fin 20 × Fin 20 × Fin 20 × Fin 20)),
        a.Nodup → b.Nodup →
        symmDiffCard (a.map (mapQuad π)) (b.map (mapQuad π)) = symmDiffCard a b) := by
  intro h
  have hBad := h constZero [q0] [q1] (by decide) (by decide)
  have hLHS : symmDiffCard ([q0].map (mapQuad constZero)) ([q1].map (mapQuad constZero)) = 0 := by decide
  have hRHS : symmDiffCard [q0] [q1] = 2 := by decide
  rw [hLHS, hRHS] at hBad
  exact absurd hBad (by decide)

-- 5. Omitir igualdade de multiconjunto em mb_synteny_invariance_stmt torna falsa a invariância
theorem mb_synteny_without_perm_refuted :
    ¬ (∀ (p1 p2 : List String) (idx : Nat),
        idx ∈ activeSupport11011 p1 ↔ idx ∈ activeSupport11011 p2) := by
  intro h
  have hBad := (h ["MLAKV"] ["HNQSD"] 156612).mp (by decide)
  have hFalse : ¬ (156612 ∈ activeSupport11011 ["HNQSD"]) := by decide
  exact hFalse hBad

end SWeePFormal.Mutations
