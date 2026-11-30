# Ideas Navigator

The public navigator is https://sunayjoshi.github.io/ideas/.

## Data

- `ideas.json` contains the canonical public idea text and feasibility/impact assessments.
- `taxonomy.json` organizes ideas by topic; `semantic-index.json` supports search.
- `rankings.json` contains the separate AI assessments for Originality and Startup potential, dated in its `updated` field.

Originality uses **conceptual surprise**: how unexpected is the central move to someone familiar with the field? Scores run from 1 to 10. This is not a claim of scholarly novelty.

Startup potential combines buyer demand, first-product feasibility, and competitive edge, each scored from 1 to 10:

`total = 4 * demand + 3.5 * product + 2.5 * edge`

The total runs from 10 to 100, retaining half points. These are judgments before customer validation. All rankings are provisional AI assessments, not objective measures of an idea's value.

Each ranking has 310 scored assessments covering 309 canonical ideas. `N06-E` assesses the exposition claim within `N06` separately; its `idea_id` points to `N06`, and it does not create a new canonical entry. Eleven other canonical entries remain unscored in these two rankings. Equal scores share a global competition rank; topic and search filters preserve those ranks.

## Direct views

- `?view=pareto` — feasibility and impact
- `?view=originality` — conceptual surprise
- `?view=startup` — startup potential

Filters can be combined with `q` and `topic`. Existing `#N14`-style links open the canonical idea.

For maintenance, follow `AGENTS.md`, including the current saved visibility preferences. Ranking records must be filtered by `idea_id` when a canonical idea is hidden. Assessment data belongs in `rankings.json`; personal review feedback is separate.
