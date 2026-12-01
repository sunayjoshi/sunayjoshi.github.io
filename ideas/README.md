# Ideas Navigator

The public navigator is https://sunayjoshi.github.io/ideas/.

## Data

- `ideas.json` contains the canonical public idea text and feasibility/impact assessments.
- `taxonomy.json` organizes ideas by topic; `semantic-index.json` supports search.
- `ranking-inputs.json` contains frozen component judgments, reasons, source excerpts and fingerprints, evidence status, and prior scores.
- `ranking-method.json` records the versioned rubric, anchors, weights, and sensitivity scenarios.
- `rebuild-rankings.py` deterministically calculates `rankings.json` from those files and validates the research-score formulas. It makes no model or network calls.
- `methodology.html` explains the method, limitations, and a worked example.

Originality uses **conceptual surprise**: departure from a named baseline and unexpected consequence, each an integer from 0 to 4. `score = round_half_up(1 + 9 * (departure + consequence) / 8, 1)`. Scores run from 1 to 10. This is not a claim of scholarly novelty.

Startup potential combines hypothesized buyer value (`demand`), pilot readiness (`product`), and potential advantage (`edge`), each scored from 1 to 10:

`total = 4 * demand + 3.5 * product + 2.5 * edge`

The total runs from 10 to 100, retaining half points. The fixed weights express planning preferences; they were not fitted from outcome data. The inputs are documented AI judgments, not measured demand or success probabilities. Full notes and stated scope were reviewed; existing citations are explicitly marked as carried forward unless rechecked. The December 1 review used two new papers to revisit seven related entries. Each disclosure records the sources checked. No new customer interviews or experiments were conducted.

The originality and startup rankings each have 312 scored assessments covering 311 of the 323 canonical ideas. `N06-E` assesses the exposition claim within `N06` separately; its `idea_id` points to `N06`, and it does not create a new canonical entry. Twelve canonical entries remain unscored. The research rubric covers 270 ideas. Equal rounded scores share a global competition rank; topic and search filters preserve those ranks. Weight-sensitivity ranges use fixed judgments and are not confidence intervals.

To reproduce and verify the published file, run `python ideas/rebuild-rankings.py --check` from the repository root. To regenerate it after an authorized input update, omit `--check`. Unchanged source fingerprints and rubric retain their frozen inputs. New content, evidence, or an explicit reassessment requires a dated explanation and retained prior scores; rubric changes require a versioned review of affected entries. Adding one idea can shift ranks without rerating older ideas.

## Direct views

- `?view=feasibility` — ranked product of feasibility and impact (also accepts `?view=pareto`)
- `?view=originality` — conceptual surprise
- `?view=startup` — startup potential

Filters can be combined with `q` and `topic`. Existing `#N14`-style links open the canonical idea.

For maintenance, follow `AGENTS.md`, including the current saved visibility preferences. Ranking inputs must be filtered by `idea_id` when a canonical idea is hidden, then the output rebuilt. Edit frozen inputs only through the documented review process; never hand-edit calculated scores or ranks. Personal review feedback is separate.
