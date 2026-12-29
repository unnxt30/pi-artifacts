# Story: from analysis to a page

Distilled from the practice of The Pudding, the Financial Times data team, Our World in Data, Distill, and Bartosz Ciechanowski. The reading list is at the end.

## Start from the finding

- Explore first, design second. The chart you used to find the answer is rarely the chart that explains it.
- Write the finding as a sentence with a subject, a verb, and a number: "The new parser removes 61% of cold-start time." That sentence is the headline or the dek.
- Ask "compared to what?" for each number. Add the comparison.
- Ask "so what?" for the whole page. If there is a decision or a next step, say it.
- Cut every figure that does not support the finding. Move the rest of the analysis to a table or `<details>`.

## Text is part of the chart

- The title carries the conclusion. A reader who reads only titles should get the argument.
- Annotate the point that matters, on the chart, next to the mark: the release date, the outlier, the crossing.
- Label lines and bars directly. A legend makes the reader look twice.
- Use the reader's words. "Requests that failed", not `error_rate_5xx`.

## Guide the eye

- One idea per figure. Two ideas, two figures.
- Highlight the subject, grey the context. Twenty grey lines and one coloured line is a clear chart.
- Order carries meaning: sort bars by value unless the categories have their own order.
- Repeat a form to compare cases (small multiples) instead of stacking everything in one plot.
- Reveal complexity in steps. Show the simple version, then add one thing.

## Make it specific

- Prefer an encoding that comes from the subject: a timeline for a rollout, a request path for latency, a file tree for a refactor, a grid of 100 squares for a rate.
- Make abstract numbers concrete: "one request in forty", "about three working days".
- Stay honest about nuance. State what is true now, what improved, and what is still wrong. Do not hide the inconvenient series.

## Page shapes

Pick the closest shape, then merge or drop sections to fit.

**Engineering report** (PR impact, eval results, benchmark, metrics, incident review)

1. Kicker, headline with the result, dek with scope and date.
2. `.stats`: three or four headline numbers, each with a baseline.
3. Main figure: the comparison that proves the headline.
4. Breakdown: where the change comes from (by component, model, task, percentile).
5. What got worse, risks, or open questions. Do not skip this.
6. Detail table (sortable) for lookup.
7. Method and caveats in `<details>`. Next steps if there are any.

**Explanation** (how a system, an algorithm, or a change works)

1. The question the reader has, and the answer in one sentence.
2. The intuition as one picture.
3. The mechanism in steps: a stepper over one diagram, one change per step.
4. Edge cases and failure modes as small multiples.
5. What to remember: three lines at most.

**Data story** (a trend, a comparison, a survey, an analysis)

1. Headline with the surprise or the tension.
2. The chart that shows it, annotated.
3. Why: one cause per section, each with its own figure.
4. Who or what differs from the pattern.
5. What it means, and what the data cannot say.

**Comparison or decision**

1. Recommendation first.
2. The difference drawn side by side.
3. Trade-offs as a table with status chips.
4. What would change the recommendation.

## Interaction

Use interaction to answer a question the reader already has. Good uses:

- Hover for exact values. All kit charts do this.
- Tabs to switch one figure between views of the same data (absolute and relative, by team and by service).
- A stepper to walk through a mechanism, one state per step.
- A slider that changes one parameter of a live figure, when feeling the parameter is the point.
- A sortable table as the reference at the end.

Avoid: animation on load, charts that need a click to show anything, filters that hide the main finding, more than one scrolly section, anything that breaks when printed.

## Reading list

- The Pudding, "How to Make Dope Shit" parts 1 (data) and 2 (design): https://pudding.cool/process/how-to-make-dope-shit-part-1/ and https://pudding.cool/process/how-to-make-dope-shit-part-2/
- Financial Times, Visual Vocabulary: https://github.com/Financial-Times/chart-doctor/tree/main/visual-vocabulary
- John Burn-Murdoch on data storytelling: https://gijn.org/stories/data-visualization-storytelling-tips-john-burn-murdoch/
- Distill, "The Building Blocks of Interpretability": https://distill.pub/2018/building-blocks/
- Our World in Data, "The world is awful. The world is much better. The world can be much better.": https://ourworldindata.org/much-better-awful-can-be-better
- Bartosz Ciechanowski: https://ciechanow.ski/
