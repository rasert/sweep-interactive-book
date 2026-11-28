import Lake
open Lake DSL

package «sweep_formal» where
  leanOptions := #[⟨`autoImplicit, false⟩, ⟨`relaxedAutoImplicit, false⟩]

@[default_target]
lean_lib «SWeePFormal» where
  roots := #[`SWeePFormal]
