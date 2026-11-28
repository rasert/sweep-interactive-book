import SWeePFormal.Spec

namespace SWeePFormal.Proofs

open SWeePFormal.Spec

-- 1. Vigesimal bijection & 2. ml_eq_213

private theorem fVigesimalAux_lt : ∀ (ds : List (Fin 20)), fVigesimalAux ds < 20 ^ ds.length
  | [] => by simp [fVigesimalAux]
  | d :: ds => by
      have ih := fVigesimalAux_lt ds
      have hd := d.isLt
      simp only [fVigesimalAux, List.length_cons, Nat.pow_succ']
      omega

private theorem fInverseAux_length : ∀ (rem r : Nat), (fInverseAux rem r).length = r
  | _, 0 => rfl
  | rem, r + 1 => by
      simp [fInverseAux, fInverseAux_length (rem / 20) r]

private theorem fInverseAux_fVigesimalAux :
    ∀ (ds : List (Fin 20)), fInverseAux (fVigesimalAux ds) ds.length = ds
  | [] => rfl
  | d :: ds => by
      have ih := fInverseAux_fVigesimalAux ds
      have hmod : (d.val + 20 * fVigesimalAux ds) % 20 = d.val := by
        rw [Nat.add_mul_mod_self_left, Nat.mod_eq_of_lt d.isLt]
      have hdiv : (d.val + 20 * fVigesimalAux ds) / 20 = fVigesimalAux ds := by
        rw [Nat.add_mul_div_left _ _ (by decide), Nat.div_eq_of_lt d.isLt, Nat.zero_add]
      simp only [fVigesimalAux, List.length_cons, fInverseAux]
      congr 1
      · apply Fin.ext
        exact hmod
      · rw [hdiv]
        exact ih

private theorem fVigesimalAux_fInverseAux :
    ∀ (r rem : Nat), rem < 20 ^ r → fVigesimalAux (fInverseAux rem r) = rem
  | 0, rem, h => by
      simp only [Nat.pow_zero] at h
      have hz : rem = 0 := by omega
      subst hz
      rfl
  | r + 1, rem, h => by
      have hPow : rem < 20 * 20 ^ r := by
        rw [Nat.pow_succ'] at h
        exact h
      have hDiv : rem / 20 < 20 ^ r := Nat.div_lt_of_lt_mul hPow
      have ih := fVigesimalAux_fInverseAux r (rem / 20) hDiv
      simp only [fInverseAux, fVigesimalAux, ih]
      exact Nat.mod_add_div rem 20

theorem vigesimal_bijection : SWeePFormal.Spec.vigesimal_bijection_stmt := by
  constructor
  · intro r ds _ hLen
    subst hLen
    have hLt := fVigesimalAux_lt ds
    refine ⟨?_, ?_, ?_⟩
    · simp only [fVigesimal]; omega
    · simp only [fVigesimal]; omega
    · simp only [fVigesimal, fInverse, Nat.add_sub_cancel_left]
      exact fInverseAux_fVigesimalAux ds
  · intro r code _ hGe hLe
    refine ⟨fInverseAux_length (code - 1) r, ?_⟩
    have hSub : code - 1 < 20 ^ r := by omega
    have hInv := fVigesimalAux_fInverseAux r (code - 1) hSub
    simp only [fVigesimal, fInverse, hInv]
    omega

theorem ml_eq_213 : SWeePFormal.Spec.ml_eq_213_stmt := by
  simp only [SWeePFormal.Spec.ml_eq_213_stmt, charToAA]
  decide

-- 3. Fortran index bijection & 4. Mask cardinalities

theorem fortran_index_bijection : SWeePFormal.Spec.fortran_index_bijection_stmt := by
  unfold SWeePFormal.Spec.fortran_index_bijection_stmt toFortran fromFortran
  constructor
  · intro x y hx1 hx2 hy1 hy2
    refine ⟨?_, ?_⟩
    · omega
    · ext <;> dsimp <;> omega
  · intro idx hIdx
    dsimp
    refine ⟨?_, ?_, ?_, ?_, ?_⟩ <;> omega

theorem mask_cardinalities : SWeePFormal.Spec.mask_cardinalities_stmt := by
  unfold SWeePFormal.Spec.mask_cardinalities_stmt
  decide

-- Auxiliares genéricos de soma e filtragem

private theorem foldl_gen_init {α : Type} (g : α → Int) :
    ∀ (l : List α) (init : Int),
      l.foldl (fun acc x => acc + g x) init = init + l.foldl (fun acc x => acc + g x) 0
  | [], init => by simp
  | x :: xs, init => by
      simp only [List.foldl_cons, Int.zero_add]
      rw [foldl_gen_init g xs (init + g x), foldl_gen_init g xs (g x)]
      omega

private theorem foldl_gen_append {α : Type} (g : α → Int) (l1 l2 : List α) :
    (l1 ++ l2).foldl (fun acc x => acc + g x) 0 =
      l1.foldl (fun acc x => acc + g x) 0 + l2.foldl (fun acc x => acc + g x) 0 := by
  rw [List.foldl_append, foldl_gen_init g l2]

private theorem foldl_map_int_range_succ (g : Nat → Int) (u : Nat) :
    ((List.range (u + 1)).map g).foldl (· + ·) 0 =
      ((List.range u).map g).foldl (· + ·) 0 + g u := by
  have hfold : ∀ (l : List Nat) (init : Int),
      (l.map g).foldl (· + ·) init = l.foldl (fun acc x => acc + g x) init := by
    intro l init
    induction l generalizing init with
    | nil => rfl
    | cons x xs ih => simp [List.map_cons, List.foldl_cons, ih]
  rw [hfold, List.range_succ, foldl_gen_append g (List.range u) [u]]
  simp [List.foldl_cons, hfold]

private theorem erase_of_not_mem_nat {u : Nat} :
    ∀ {l : List Nat}, u ∉ l → l.erase u = l
  | [], _ => rfl
  | x :: xs, h => by
      have hne : x ≠ u := fun hEq => h (hEq ▸ List.mem_cons_self _ _)
      have hnxs : u ∉ xs := fun hx => h (List.mem_cons_of_mem _ hx)
      have hBeq : (x == u) = false := beq_false_of_ne hne
      simp only [List.erase_cons, hBeq, Bool.false_eq_true, ↓reduceIte]
      exact congrArg (x :: ·) (erase_of_not_mem_nat hnxs)

private theorem nodup_erase_nat {u : Nat} :
    ∀ {l : List Nat}, l.Nodup → (l.erase u).Nodup
  | [], h => h
  | x :: xs, h => by
      simp only [List.erase_cons]
      split
      · exact h.of_cons
      · have hxs : xs.Nodup := h.of_cons
        have hxNotIn : x ∉ xs := (List.nodup_cons.mp h).1
        refine List.nodup_cons.mpr ⟨?_, nodup_erase_nat hxs⟩
        intro hxErase
        exact hxNotIn (List.mem_of_mem_erase hxErase)

private theorem mem_erase_nat_iff {u x : Nat} :
    ∀ {l : List Nat}, l.Nodup → (x ∈ l.erase u ↔ x ∈ l ∧ x ≠ u)
  | [], _ => by simp
  | a :: xs, h => by
      have ha : a ∉ xs := (List.nodup_cons.mp h).1
      have hxs : xs.Nodup := (List.nodup_cons.mp h).2
      simp only [List.erase_cons]
      split
      · rename_i heq
        have hau : a = u := beq_iff_eq.mp heq
        subst hau
        constructor
        · intro hx
          refine ⟨List.mem_cons_of_mem _ hx, ?_⟩
          intro hxa
          subst hxa
          exact ha hx
        · rintro ⟨hx, hne⟩
          rcases List.mem_cons.mp hx with rfl | hx'
          · exact absurd rfl hne
          · exact hx'
      · rename_i hne
        have hau : a ≠ u := fun hEq => hne (beq_iff_eq.mpr hEq)
        rw [List.mem_cons, mem_erase_nat_iff hxs]
        constructor
        · rintro (rfl | ⟨hx, hxu⟩)
          · exact ⟨List.mem_cons_self _ _, hau⟩
          · exact ⟨List.mem_cons_of_mem _ hx, hxu⟩
        · rintro ⟨hx, hxu⟩
          rcases List.mem_cons.mp hx with rfl | hx'
          · exact Or.inl rfl
          · exact Or.inr ⟨hx', hxu⟩

private theorem filter_length_erase_of_mem {u : Nat} (p : Nat → Bool) :
    ∀ {l : List Nat}, l.Nodup → u ∈ l →
      (l.filter p).length = ((l.erase u).filter p).length + (if p u then 1 else 0)
  | [], _, hMem => by simp at hMem
  | x :: xs, hNodup, hMem => by
      have hxs : xs.Nodup := (List.nodup_cons.mp hNodup).2
      simp only [List.erase_cons]
      split
      · rename_i heq
        have hxu : x = u := beq_iff_eq.mp heq
        subst hxu
        cases hpu : p x <;> simp [List.filter_cons, hpu]
      · rename_i hne
        have hxu : x ≠ u := fun hEq => hne (beq_iff_eq.mpr hEq)
        have huInXs : u ∈ xs := by
          rcases List.mem_cons.mp hMem with rfl | h'
          · exact absurd rfl hxu
          · exact h'
        have ih := filter_length_erase_of_mem p hxs huInXs
        cases hpx : p x <;> simp only [List.filter_cons, hpx, ↓reduceIte, Bool.false_eq_true, List.length_cons, ih] <;> omega

private theorem filter_length_ext {α : Type} (p q : α → Bool) :
    ∀ {l : List α}, (∀ x ∈ l, p x = q x) → (l.filter p).length = (l.filter q).length
  | [], _ => rfl
  | x :: xs, h => by
      have hx : p x = q x := h x (List.mem_cons_self _ _)
      have hxs : ∀ y ∈ xs, p y = q y := fun y hy => h y (List.mem_cons_of_mem _ hy)
      have ih := filter_length_ext p q hxs
      simp only [List.filter_cons]
      rw [hx]
      cases q x <;> simp [ih]

private theorem symmDiffCard_nat_eq (a b : List Nat) :
    symmDiffCard a b =
      (a.filter (fun x => decide (x ∉ b))).length +
      (b.filter (fun x => decide (x ∉ a))).length := by
  unfold symmDiffCard
  congr 1 <;> apply filter_length_ext <;> intro x _ <;> simp

private theorem symmDiffCard_step_u (u : Nat) (a b : List Nat) (ha : a.Nodup) (hb : b.Nodup) :
    (symmDiffCard (a.erase u) (b.erase u) : Int) +
      ((if decide (u ∈ a) then (1 : Int) else 0) - (if decide (u ∈ b) then (1 : Int) else 0)) ^ 2 =
    (symmDiffCard a b : Int) := by
  rw [symmDiffCard_nat_eq (a.erase u) (b.erase u), symmDiffCard_nat_eq a b]
  have hFiltA_ext :
      ((a.erase u).filter (fun x => decide (x ∉ b.erase u))).length =
      ((a.erase u).filter (fun x => decide (x ∉ b))).length := by
    apply filter_length_ext
    intro x hx
    have hne : x ≠ u := ((mem_erase_nat_iff ha).mp hx).2
    simp [mem_erase_nat_iff hb, hne]
  have hFiltB_ext :
      ((b.erase u).filter (fun x => decide (x ∉ a.erase u))).length =
      ((b.erase u).filter (fun x => decide (x ∉ a))).length := by
    apply filter_length_ext
    intro x hx
    have hne : x ≠ u := ((mem_erase_nat_iff hb).mp hx).2
    simp [mem_erase_nat_iff ha, hne]
  by_cases hua : u ∈ a <;> by_cases hub : u ∈ b
  · have hA : (a.filter (fun x => decide (x ∉ b))).length = ((a.erase u).filter (fun x => decide (x ∉ b))).length := by
      have h := filter_length_erase_of_mem (fun x => decide (x ∉ b)) ha hua
      simpa [hub] using h
    have hB : (b.filter (fun x => decide (x ∉ a))).length = ((b.erase u).filter (fun x => decide (x ∉ a))).length := by
      have h := filter_length_erase_of_mem (fun x => decide (x ∉ a)) hb hub
      simpa [hua] using h
    simp only [decide_eq_true hua, decide_eq_true hub, ↓reduceIte]
    rw [hFiltA_ext, hFiltB_ext, hA, hB]
    omega
  · have hbEq : b.erase u = b := erase_of_not_mem_nat hub
    have hA : (a.filter (fun x => decide (x ∉ b))).length = ((a.erase u).filter (fun x => decide (x ∉ b))).length + 1 := by
      have h := filter_length_erase_of_mem (fun x => decide (x ∉ b)) ha hua
      simpa [hub] using h
    simp only [decide_eq_true hua, decide_eq_false hub, ↓reduceIte, Bool.false_eq_true]
    have hB2 : (b.filter (fun x => decide (x ∉ a.erase u))).length = (b.filter (fun x => decide (x ∉ a))).length := by
      apply filter_length_ext
      intro x hx
      have hne : x ≠ u := fun hEq => hub (hEq ▸ hx)
      simp [mem_erase_nat_iff ha, hne]
    rw [hbEq, hA, hB2]
    omega
  · have haEq : a.erase u = a := erase_of_not_mem_nat hua
    have hB : (b.filter (fun x => decide (x ∉ a))).length = ((b.erase u).filter (fun x => decide (x ∉ a))).length + 1 := by
      have h := filter_length_erase_of_mem (fun x => decide (x ∉ a)) hb hub
      simpa [hua] using h
    simp only [decide_eq_false hua, decide_eq_true hub, ↓reduceIte, Bool.false_eq_true]
    have hA2 : (a.filter (fun x => decide (x ∉ b.erase u))).length = (a.filter (fun x => decide (x ∉ b))).length := by
      apply filter_length_ext
      intro x hx
      have hne : x ≠ u := fun hEq => hua (hEq ▸ hx)
      simp [mem_erase_nat_iff hb, hne]
    rw [haEq, hB, hA2]
    omega
  · have haEq : a.erase u = a := erase_of_not_mem_nat hua
    have hbEq : b.erase u = b := erase_of_not_mem_nat hub
    simp only [decide_eq_false hua, decide_eq_false hub, Bool.false_eq_true, ↓reduceIte]
    rw [haEq, hbEq]
    omega

private theorem binary_sq_dist_ind :
    ∀ (u : Nat) (a b : List Nat), a.Nodup → b.Nodup → (∀ (x : Nat), x ∈ a ++ b → x < u) →
      ((List.range u).map (fun i =>
        ((if decide (i ∈ a) then (1 : Int) else 0) -
         (if decide (i ∈ b) then (1 : Int) else 0)) ^ 2)).foldl (· + ·) 0
      = (symmDiffCard a b : Int)
  | 0, a, b, _, _, hBound => by
      have ha : a = [] := by
        cases a with
        | nil => rfl
        | cons x _ =>
            have hlt := hBound x (by simp)
            omega
      have hb : b = [] := by
        cases b with
        | nil => rfl
        | cons x _ =>
            have hlt := hBound x (by simp)
            omega
      subst ha; subst hb
      rfl
  | u + 1, a, b, ha, hb, hBound => by
      let fAB : Nat → Int := fun i =>
        ((if decide (i ∈ a) then (1 : Int) else 0) -
         (if decide (i ∈ b) then (1 : Int) else 0)) ^ 2
      have hSplit : ((List.range (u + 1)).map fAB).foldl (· + ·) 0 =
          ((List.range u).map fAB).foldl (· + ·) 0 + fAB u :=
        foldl_map_int_range_succ fAB u
      have ha' : (a.erase u).Nodup := nodup_erase_nat ha
      have hb' : (b.erase u).Nodup := nodup_erase_nat hb
      have hBound' : ∀ (x : Nat), x ∈ (a.erase u) ++ (b.erase u) → x < u := by
        intro x hx
        rcases List.mem_append.mp hx with hxa' | hxb'
        · have hMem := (mem_erase_nat_iff ha).mp hxa'
          have hlt := hBound x (List.mem_append.mpr (Or.inl hMem.1))
          omega
        · have hMem := (mem_erase_nat_iff hb).mp hxb'
          have hlt := hBound x (List.mem_append.mpr (Or.inr hMem.1))
          omega
      have hEqMap :
          ((List.range u).map fAB) =
          ((List.range u).map (fun i =>
            ((if decide (i ∈ a.erase u) then (1 : Int) else 0) -
             (if decide (i ∈ b.erase u) then (1 : Int) else 0)) ^ 2)) := by
        apply List.map_congr_left
        intro i hi
        have hiu : i < u := List.mem_range.mp hi
        have hne : i ≠ u := by omega
        have hInA : decide (i ∈ a.erase u) = decide (i ∈ a) := by
          simp [mem_erase_nat_iff ha, hne]
        have hInB : decide (i ∈ b.erase u) = decide (i ∈ b) := by
          simp [mem_erase_nat_iff hb, hne]
        dsimp [fAB]
        rw [hInA, hInB]
      have ih := binary_sq_dist_ind u (a.erase u) (b.erase u) ha' hb' hBound'
      rw [hEqMap] at hSplit
      rw [ih] at hSplit
      rw [hSplit]
      exact symmDiffCard_step_u u a b ha hb

theorem binary_sq_dist_eq_symm_diff : SWeePFormal.Spec.binary_sq_dist_eq_symm_diff_stmt := by
  exact binary_sq_dist_ind

-- 6. Distâncias SeqA..SeqD

theorem seq_abcd_sq_dists : SWeePFormal.Spec.seq_abcd_sq_dists_stmt := by
  unfold SWeePFormal.Spec.seq_abcd_sq_dists_stmt
  decide

-- 7. Invariância à sintenia em M_b

private theorem mem_dedup_iff {α : Type} [DecidableEq α] (x : α) :
    ∀ (l : List α), x ∈ dedup l ↔ x ∈ l
  | [] => by simp [dedup]
  | a :: xs => by
      have ih := mem_dedup_iff x xs
      simp only [dedup, List.mem_cons, List.mem_filter, decide_eq_true_eq]
      constructor
      · rintro (rfl | ⟨hx, _⟩)
        · exact Or.inl rfl
        · exact Or.inr (ih.mp hx)
      · rintro (rfl | hx)
        · exact Or.inl rfl
        · by_cases hxa : x = a
          · subst hxa; exact Or.inl rfl
          · exact Or.inr ⟨ih.mpr hx, hxa⟩

private theorem extractSpacedChars_fst_eq (n : Nat) :
    ∀ (cs : List Char) (pos1 pos2 : Nat), cs.length ≤ n →
      (extractSpacedChars pos1 cs).map (fun e => e.1) =
      (extractSpacedChars pos2 cs).map (fun e => e.1)
  | [], _, _, _ => rfl
  | [_], _, _, _ => rfl
  | [_, _], _, _, _ => rfl
  | [_, _, _], _, _, _ => rfl
  | [_, _, _, _], _, _, _ => rfl
  | c0 :: c1 :: c2 :: c3 :: c4 :: rest, pos1, pos2, hn => by
      cases n with
      | zero => simp at hn
      | succ m =>
          have hSubM : (c1 :: c2 :: c3 :: c4 :: rest).length ≤ m := by
            simp only [List.length_cons] at hn ⊢
            omega
          have ih := extractSpacedChars_fst_eq m (c1 :: c2 :: c3 :: c4 :: rest) (pos1 + 1) (pos2 + 1) hSubM
          dsimp [extractSpacedChars]
          cases charToAA c0 <;> cases charToAA c1 <;> cases charToAA c2 <;>
            cases charToAA c3 <;> cases charToAA c4 <;>
            simp [List.map_cons, ih]

private theorem mem_extractPepsWindows_fst (idx : Nat) :
    ∀ (peps : List String) (off : Nat),
      idx ∈ (extractPepsWindows off peps).map (fun e => e.1) ↔
      ∃ (pep : String), pep ∈ peps ∧ idx ∈ (extractSpacedChars 0 pep.toList).map (fun e => e.1)
  | [], _ => by simp [extractPepsWindows]
  | pep :: peps, off => by
      have ih := mem_extractPepsWindows_fst idx peps (off + pep.length)
      have hFst := extractSpacedChars_fst_eq pep.toList.length pep.toList off 0 (Nat.le_refl _)
      simp only [extractPepsWindows, List.map_append, List.mem_append, List.mem_cons]
      rw [hFst, ih]
      constructor
      · rintro (h | ⟨p, hp, hin⟩)
        · exact ⟨pep, Or.inl rfl, h⟩
        · exact ⟨p, Or.inr hp, hin⟩
      · rintro ⟨p, rfl | hp, hin⟩
        · exact Or.inl hin
        · exact Or.inr ⟨p, hp, hin⟩

theorem mb_synteny_invariance : SWeePFormal.Spec.mb_synteny_invariance_stmt := by
  intro p1 p2 hCount idx
  simp only [activeSupport11011, mem_dedup_iff, mem_extractPepsWindows_fst]
  have hMem : ∀ (s : String), s ∈ p1 ↔ s ∈ p2 := by
    intro s
    rw [← List.count_pos_iff, hCount s, List.count_pos_iff]
  constructor
  · rintro ⟨pep, hp1, hin⟩
    exact ⟨pep, (hMem pep).mp hp1, hin⟩
  · rintro ⟨pep, hp2, hin⟩
    exact ⟨pep, (hMem pep).mpr hp2, hin⟩

-- 8. Contraexemplo M_r

theorem mr_breaks_synteny_counterexample : SWeePFormal.Spec.mr_breaks_synteny_counterexample_stmt := by
  unfold SWeePFormal.Spec.mr_breaks_synteny_counterexample_stmt
  decide

-- 9. Permutação de V_MAP preserva distância em W

private theorem mapQuad_inj (π πInv : Fin 20 → Fin 20) (h : ∀ x, πInv (π x) = x ∧ π (πInv x) = x) :
    ∀ (a b : Fin 20 × Fin 20 × Fin 20 × Fin 20), mapQuad π a = mapQuad π b → a = b := by
  rintro ⟨a1, a2, a3, a4⟩ ⟨b1, b2, b3, b4⟩ hEq
  dsimp [mapQuad] at hEq
  have h1 := congrArg Prod.fst hEq
  have h2 := congrArg (fun p => p.2.1) hEq
  have h3 := congrArg (fun p => p.2.2.1) hEq
  have h4 := congrArg (fun p => p.2.2.2) hEq
  have e1 : a1 = b1 := by simpa [(h a1).1, (h b1).1] using congrArg πInv h1
  have e2 : a2 = b2 := by simpa [(h a2).1, (h b2).1] using congrArg πInv h2
  have e3 : a3 = b3 := by simpa [(h a3).1, (h b3).1] using congrArg πInv h3
  have e4 : a4 = b4 := by simpa [(h a4).1, (h b4).1] using congrArg πInv h4
  subst e1; subst e2; subst e3; subst e4
  rfl

private theorem filter_map_inj_len {α β : Type} [DecidableEq α] [DecidableEq β]
    (g : α → β) (hg : ∀ x y, g x = g y → x = y) :
    ∀ (xs ys : List α),
      ((xs.map g).filter (fun z => decide (z ∉ ys.map g))).length =
      (xs.filter (fun x => decide (x ∉ ys))).length
  | [], _ => rfl
  | x :: xs, ys => by
      have ih := filter_map_inj_len g hg xs ys
      have hMem : (g x ∈ ys.map g) ↔ (x ∈ ys) := by
        constructor
        · intro h
          rcases List.mem_map.mp h with ⟨y, hy, hyEq⟩
          exact (hg y x hyEq) ▸ hy
        · intro h
          exact List.mem_map.mpr ⟨x, h, rfl⟩
      rw [List.map_cons, List.filter_cons, List.filter_cons]
      by_cases hx : x ∈ ys
      · have hgx : g x ∈ ys.map g := hMem.mpr hx
        have hb1 : decide (x ∉ ys) = false := decide_eq_false (fun hn => hn hx)
        have hb2 : decide (g x ∉ ys.map g) = false := decide_eq_false (fun hn => hn hgx)
        rw [hb1, hb2]
        exact ih
      · have hgx : g x ∉ ys.map g := fun h => hx (hMem.mp h)
        have hb1 : decide (x ∉ ys) = true := decide_eq_true hx
        have hb2 : decide (g x ∉ ys.map g) = true := decide_eq_true hgx
        rw [hb1, hb2]
        simp only [↓reduceIte, List.length_cons, ih]

theorem vmap_permutation_preserves_w_dist : SWeePFormal.Spec.vmap_permutation_preserves_w_dist_stmt := by
  intro π πInv hInv a b _ _
  have hInj := mapQuad_inj π πInv hInv
  unfold symmDiffCard
  rw [filter_map_inj_len (mapQuad π) hInj a b, filter_map_inj_len (mapQuad π) hInj b a]

-- 10. Limite exato Float64 de 53 bits

theorem float64_53bit_prime_threshold : SWeePFormal.Spec.float64_53bit_prime_threshold_stmt := by
  unfold SWeePFormal.Spec.float64_53bit_prime_threshold_stmt
  decide

-- 11. Projeção matricial por soma seletiva de linhas ativas

private theorem foldl_fin_filter {u : Nat} (g : Fin u → Int) (p : Fin u → Bool) :
    ∀ (l : List (Fin u)),
      l.foldl (fun acc r => acc + (if p r then g r else 0)) 0 =
      (l.filter p).foldl (fun acc r => acc + g r) 0
  | [] => rfl
  | x :: xs => by
      have ih := foldl_fin_filter g p xs
      cases hpx : p x
      · simp only [List.foldl_cons, List.filter_cons, hpx, Bool.false_eq_true, ↓reduceIte, Int.add_zero, ih]
      · simp only [List.foldl_cons, List.filter_cons, hpx, ↓reduceIte, Int.zero_add]
        rw [foldl_gen_init (fun r => if p r then g r else 0) xs (g x)]
        rw [foldl_gen_init g (xs.filter p) (g x)]
        rw [ih]

private theorem nodup_append_single {α : Type} (y : α) :
    ∀ {l : List α}, l.Nodup → y ∉ l → (l ++ [y]).Nodup
  | [], _, _ => by simp
  | x :: xs, hNodup, hyNot => by
      have hxNot : x ∉ xs := (List.nodup_cons.mp hNodup).1
      have hxs : xs.Nodup := (List.nodup_cons.mp hNodup).2
      have hne : x ≠ y := fun hEq => hyNot (hEq ▸ List.mem_cons_self _ _)
      have hyXs : y ∉ xs := fun h => hyNot (List.mem_cons_of_mem _ h)
      simp only [List.cons_append, List.nodup_cons, List.mem_append, List.mem_singleton]
      exact ⟨fun h => h.elim hxNot hne, nodup_append_single y hxs hyXs⟩

private theorem allFinAux_props :
    ∀ (k u : Nat) (h : k ≤ u),
      (allFinAux k u h).Nodup ∧ (∀ (x : Fin u), x ∈ allFinAux k u h ↔ x.val < k)
  | 0, _, _ => by
      constructor
      · simp [allFinAux]
      · intro x
        simp [allFinAux]
  | k + 1, u, h => by
      have ih := allFinAux_props k u (Nat.le_of_succ_le h)
      have hkNot : (⟨k, h⟩ : Fin u) ∉ allFinAux k u (Nat.le_of_succ_le h) := by
        intro hMem
        have hlt := (ih.2 ⟨k, h⟩).mp hMem
        dsimp at hlt
        omega
      constructor
      · exact nodup_append_single ⟨k, h⟩ ih.1 hkNot
      · intro x
        simp only [allFinAux, List.mem_append, List.mem_singleton, ih.2]
        constructor
        · rintro (hx | hEq)
          · omega
          · rw [hEq]; dsimp; omega
        · intro hx
          by_cases hxk : x.val = k
          · right; apply Fin.ext; exact hxk
          · left; omega

private theorem foldl_erase_add {α : Type} [DecidableEq α] (g : α → Int) (a : α) :
    ∀ (l : List α), a ∈ l →
      l.foldl (fun acc x => acc + g x) 0 = g a + (l.erase a).foldl (fun acc x => acc + g x) 0
  | [], h => by simp at h
  | x :: xs, h => by
      simp only [List.erase_cons]
      split
      · rename_i heq
        have hxa : x = a := beq_iff_eq.mp heq
        subst hxa
        simp only [List.foldl_cons, Int.zero_add]
        exact foldl_gen_init g xs (g x)
      · rename_i hne
        have hxa : x ≠ a := fun hEq => hne (beq_iff_eq.mpr hEq)
        have haXs : a ∈ xs := by
          rcases List.mem_cons.mp h with rfl | h'
          · exact absurd rfl hxa
          · exact h'
        have ih := foldl_erase_add g a xs haXs
        simp only [List.foldl_cons, Int.zero_add]
        rw [foldl_gen_init g xs (g x), foldl_gen_init g (xs.erase a) (g x), ih]
        omega

private theorem count_erase_self_gen {α : Type} [DecidableEq α] (a x : α) :
    ∀ (l : List α), a ∈ l →
      (l.erase a).count x + (if x = a then 1 else 0) = l.count x
  | [], h => by simp at h
  | y :: ys, h => by
      simp only [List.erase_cons]
      split
      · rename_i heq
        have hya : y = a := beq_iff_eq.mp heq
        subst hya
        rw [List.count_cons]
        by_cases hxy : x = y
        · subst hxy; simp [eq_comm]
        · have hne2 : (y == x) = false := decide_eq_false (fun hEq => hxy hEq.symm)
          simp [hxy, hne2]
      · rename_i hne
        have hya : y ≠ a := fun hEq => hne (beq_iff_eq.mpr hEq)
        have haYs : a ∈ ys := by
          rcases List.mem_cons.mp h with rfl | h'
          · exact absurd rfl hya
          · exact h'
        have ih := count_erase_self_gen a x ys haYs
        rw [List.count_cons, List.count_cons]
        by_cases hxy : x = y
        · subst hxy
          have hxNeA : x ≠ a := hya
          have hxx : (x == x) = true := beq_self_eq_true x
          simp only [hxx, ↓reduceIte, if_neg hxNeA] at ih ⊢
          omega
        · have hyx : (y == x) = false := decide_eq_false (fun hEq => hxy hEq.symm)
          simp only [hyx, Bool.false_eq_true, ↓reduceIte, Int.add_zero] at ih ⊢
          omega

private theorem foldl_eq_of_count_eq {α : Type} [DecidableEq α] (g : α → Int) :
    ∀ (l1 l2 : List α), (∀ x, l1.count x = l2.count x) →
      l1.foldl (fun acc x => acc + g x) 0 = l2.foldl (fun acc x => acc + g x) 0
  | [], l2, h => by
      cases l2 with
      | nil => rfl
      | cons a _ =>
          have hc := h a
          simp [List.count_cons] at hc
  | a :: xs, l2, h => by
      have haPos : 0 < l2.count a := by
        rw [← h a, List.count_cons_self]
        omega
      have haL2 : a ∈ l2 := List.count_pos_iff.mp haPos
      have hCountSub : ∀ x, xs.count x = (l2.erase a).count x := by
        intro x
        have hx := h x
        have hEr := count_erase_self_gen a x l2 haL2
        rw [List.count_cons] at hx
        by_cases hxa : x = a
        · subst hxa
          have haa : (x == x) = true := beq_self_eq_true x
          simp only [haa, ↓reduceIte, if_pos rfl] at hx hEr
          omega
        · have hax : (a == x) = false := decide_eq_false (fun hEq => hxa hEq.symm)
          simp only [hax, Bool.false_eq_true, ↓reduceIte, if_neg hxa] at hx hEr
          omega
      have ih := foldl_eq_of_count_eq g xs (l2.erase a) hCountSub
      rw [foldl_erase_add g a l2 haL2]
      simp only [List.foldl_cons, Int.zero_add]
      rw [foldl_gen_init g xs (g a), ih]

private theorem nodup_count_one {α : Type} [DecidableEq α] {x : α} :
    ∀ {l : List α}, l.Nodup → x ∈ l → l.count x = 1
  | [], _, h => by simp at h
  | y :: ys, hNodup, hMem => by
      have hyNot : y ∉ ys := (List.nodup_cons.mp hNodup).1
      have hys : ys.Nodup := (List.nodup_cons.mp hNodup).2
      rw [List.count_cons]
      rcases List.mem_cons.mp hMem with rfl | hInYs
      · have hZero : ys.count x = 0 := List.count_eq_zero_of_not_mem hyNot
        simp [hZero]
      · have hne : x ≠ y := fun hEq => hyNot (hEq ▸ hInYs)
        have hBeq : (y == x) = false := decide_eq_false (fun hEq => hne hEq.symm)
        simp [hBeq, nodup_count_one hys hInYs]

theorem binary_row_sum_projection_exact : SWeePFormal.Spec.binary_row_sum_projection_exact_stmt := by
  intro u v R S c hNodup
  have h1 := foldl_fin_filter (fun r => R r c) (fun r => decide (r ∈ S)) (allFin u)
  have hEq0 :
      (allFin u).foldl (fun acc r => acc + (if decide (r ∈ S) then (1 : Int) else 0) * R r c) 0 =
      (allFin u).foldl (fun acc r => acc + (if decide (r ∈ S) then R r c else 0)) 0 := by
    congr 1
    funext acc r
    split <;> simp
  rw [hEq0, h1]
  have hAll := allFinAux_props u u (Nat.le_refl u)
  have hFiltNodup : ((allFin u).filter (fun r => decide (r ∈ S))).Nodup := hAll.1.filter _
  apply foldl_eq_of_count_eq (fun r => R r c)
  intro x
  have hxMem : x ∈ ((allFin u).filter (fun r => decide (r ∈ S))) ↔ x ∈ S := by
    simp only [List.mem_filter, decide_eq_true_eq, allFin]
    have hxInAll := (hAll.2 x).mpr x.isLt
    simp [hxInAll]
  by_cases hxS : x ∈ S
  · have hxL : x ∈ ((allFin u).filter (fun r => decide (r ∈ S))) := hxMem.mpr hxS
    rw [nodup_count_one hFiltNodup hxL, nodup_count_one hNodup hxS]
  · have hxNL : x ∉ ((allFin u).filter (fun r => decide (r ∈ S))) := fun h => hxS (hxMem.mp h)
    rw [List.count_eq_zero_of_not_mem hxNL, List.count_eq_zero_of_not_mem hxS]

end SWeePFormal.Proofs
