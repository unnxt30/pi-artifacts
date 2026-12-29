# Charts: choose by the relationship

Name the relationship the claim is about, then pick the form. The grouping follows the Financial Times Visual Vocabulary. "Kit" means a `data-chart` type from `kit.md`; "SVG" means draw it by hand as inline SVG; "CSS" means a grid of elements.

| The claim is about | Use | How |
|---|---|---|
| **Change over time**, one or several series | Line | Kit `line` |
| Change over time, few periods, one series | Columns | Kit `column` |
| Before and after for many items | Dumbbell | Kit `dot` with `series` = before/after |
| **Ranking** or **magnitude** across categories | Sorted horizontal bars | Kit `bar` with `sort` |
| Ranking where the gap between two groups matters | Dot plot | Kit `dot` |
| **Deviation** from zero, a target, or a baseline | Diverging bars | Kit `bar` with negative values, or `refs` for the target |
| **Correlation** between two measures | Scatter | Kit `scatter` |
| **Distribution** of one measure | Strip plot or histogram | Kit `dot` (one row per group) or `column` over bins |
| Spread across percentiles (p50, p95, p99) | Dot plot, one dot per percentile | Kit `dot` with `series` = percentile |
| **Part of a whole**, one total | One stacked bar, or a 10×10 unit grid | SVG or CSS |
| Part of a whole across categories | Stacked bars, the key part first | SVG |
| Many parts with hierarchy | Treemap | SVG, only if sizes are the point |
| **Flow** between stages (funnel, pipeline) | Bars per stage, or a Sankey for real branching | Kit `bar` or SVG |
| **Structure**: architecture, sequence, state | Diagram | SVG |
| **Place** | Map | Needs a library; ask before adding one |
| Exact values for lookup | Table | `<table data-sortable>` |
| One number | Big number with its baseline | `.stats` |

## Rules

- **Bars and columns start at zero.** Lines may use a narrower range when the change is the point; say so in the subtitle if the axis does not start at zero.
- **Sort bars by value** unless the categories have a natural order (time, size class, pipeline stage).
- **No more than about six coloured series.** With more, colour the one or two that matter and pass the rest as grey context with `highlight`.
- **Use a log scale** only for data that spans orders of magnitude or grows by a rate, and say "log scale" in the subtitle.
- **Do not use two y-axes.** Use two charts stacked with the same x-axis, or index both series to 100.
- **Do not use pie or donut charts.** A sorted bar chart or one stacked bar reads faster.
- **Prefer a rate to a count** when group sizes differ. Give the denominator in the caption.
- **Show the sample size** when it is small enough to matter (roughly under 100), and do not draw a trend through three points.
- **Mark the reference:** a target, a baseline, or last period, with `refs`.
- **Annotate the event** that explains a change (release, incident, config change) with `annotations`.
- **Horizontal labels only.** If column labels would need rotating, use horizontal bars.
- **Round for reading:** tick labels and value labels use the fewest digits that keep the differences visible.
- **Small multiples** share the same scales, so the reader compares shape and size correctly. Put them in `.cols`.

## Titles for charts

| Weak | Strong |
|---|---|
| Latency by version | v2 cuts p95 latency from 840 ms to 410 ms |
| Test results | Nine of ten failures come from two flaky suites |
| Model comparison | The smaller model matches the larger one on 6 of 8 tasks |

Subtitle: the measure, the unit, the period ("p95 response time, ms, weekly, Jan–Jun 2026").
Caption: the source, the sample, the caveat ("Source: CI runs on main, n = 1,204. Excludes retried jobs.").
