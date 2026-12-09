# Clipboard hardening and release gate

**Keep this in private preview.** The three failures reported from the prior
audit were reproduced and fixed. Broader checks substantially improved,
but a clean physical phone trial and fresh publisher captures are still
needed before making this the default.

## Changes
- Choose corroborated recipe cards over navigation and photo captions.
- Measured ingredient lines stay in Ingredients. Prefer a real explicit
  Method fragment over a weakly inferred method, whichever part arrives
  first. A Method-only paste cannot adopt a second recipe from its footer.
- Conflicts get an explicit review gate. An incomplete pasted recipe
  cannot be saved as though complete.
- Treat notes, detached preparation text, shopping links and component
  names as non-grocery content. When the source specifies alternatives
  as a group, pick one to save; it is the only option added to Shopping.
- Respect explicitly stated metric equivalents for mixed measures.
  Ambiguous yields and mixed measures are not converted by assumption.

## Verification
- Across iterations: 96 real clipboard scenarios from 28 recipe pages
  (22 known, then new cohorts of 35, 28 and 11 trials). Selected recipe
  sections were copied in both orders, with several repeats and two
  separate Fill form actions. Used actual browser text and rich clipboard,
  not fabricated recipe strings for these trials. Static HTML snapshots
  do not test all JavaScript ads or actual Android selection behaviour.
- 50 previous recipe regression flows completed on the penultimate
  multi-site candidate. The later scoped browser checks reran the
  original 22 and 11 recent cases: the original set had 17 Cook/Shopping
  completions plus five safe refusals to guess the serving range; the 11
  recent cases all reached the end. Completion is not a semantic pass.
- Independent scaling checks: lemon squares gave 446 g sugar at 32
  portions, chilli gave four cans of tomatoes at 12 portions, and
  schnitzel gave 1,200 g of one selected chicken option at eight portions.
- 522 automated tests plus lint and both builds. Protected preview only.

Before release, require zero silent missing critical ingredients/method
instructions and zero invented yields or extra groceries on a new
untouched set. Record ambiguous inputs separately, and check both the
phone copy menu and actual cooking usability. For the proposed Android
Share menu and eventual link import, see SHARE_RECIPE_PROPOSAL.md.
