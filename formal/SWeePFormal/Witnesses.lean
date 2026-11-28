import SWeePFormal.Spec

namespace SWeePFormal.Witnesses

open SWeePFormal.Spec

theorem exists_valid_vigesimal :
    ∃ (r : Nat) (ds : List (Fin 20)), r ≥ 1 ∧ ds.length = r :=
  ⟨2, [⟨12, by decide⟩, ⟨10, by decide⟩], by decide, rfl⟩

theorem exists_valid_fortran :
    ∃ (x y : Nat), 1 ≤ x ∧ x ≤ 400 ∧ 1 ≤ y ∧ y ≤ 400 :=
  ⟨213, 392, by decide, by decide, by decide, by decide⟩

theorem exists_nodup_pair_in_bound :
    ∃ (u : Nat) (a b : List Nat), a.Nodup ∧ b.Nodup ∧ (∀ (x : Nat), x ∈ a ++ b → x < u) := by
  refine ⟨10, [1, 3], [3, 7], by decide, by decide, ?_⟩
  decide

theorem exists_distinct_permuted_proteomes :
    ∃ (p1 p2 : List String), p1 ≠ p2 ∧ (∀ (s : String), p1.count s = p2.count s) := by
  refine ⟨["MLAKVGR", "FPTWYCD"], ["FPTWYCD", "MLAKVGR"], by decide, ?_⟩
  intro s
  simp only [List.count_cons]
  omega

private def swap01 : Fin 20 → Fin 20 := fun x =>
  if x.val = 0 then ⟨1, by decide⟩
  else if x.val = 1 then ⟨0, by decide⟩
  else x

theorem exists_non_identity_vmap_perm :
    ∃ (π πInv : Fin 20 → Fin 20),
      (∀ (x : Fin 20), πInv (π x) = x ∧ π (πInv x) = x) ∧
      π ⟨0, by decide⟩ ≠ ⟨0, by decide⟩ := by
  have hInv : ∀ (x : Fin 20), swap01 (swap01 x) = x := by decide
  exact ⟨swap01, swap01, fun x => ⟨hInv x, hInv x⟩, by decide⟩

theorem exists_nonempty_matrix_and_support :
    ∃ (u v : Nat) (R : Fin u → Fin v → Int) (S : List (Fin u)) (c : Fin v),
      S.Nodup ∧ S ≠ [] ∧ ∃ (r : Fin u), r ∈ S ∧ R r c > 0 := by
  refine ⟨3, 2, (fun r c => (r.val : Int) + (c.val : Int) + 1), [⟨0, by decide⟩, ⟨2, by decide⟩], ⟨1, by decide⟩, ?_, ?_, ⟨0, by decide⟩, ?_, ?_⟩
  · decide
  · decide
  · decide
  · decide

end SWeePFormal.Witnesses
