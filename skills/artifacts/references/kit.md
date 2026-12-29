# Kit: what the source can use

The build adds the kit's CSS and JS to the page. The source is a complete HTML document that uses the classes and attributes below. Do not add a `<link>` or `<script>` for the kit.

## Skeleton

```html
<!doctype html>
<html lang="en">
<head>
  <title>v2 parser halves cold-start time</title>
  <style>/* page-specific CSS only, using kit variables */</style>
</head>
<body>
<main class="article">
  <p class="kicker">Performance report</p>
  <h1>The v2 parser halves cold-start time</h1>
  <p class="dek">Median start-up fell from 1.9 s to 0.9 s across 1,204 CI runs, with no change in memory.</p>
  <p class="byline">Repo: acme/app · PR #482 · 12 May 2026</p>

  <div class="stats">
    <div class="stat"><div class="stat-value">0.9 s</div><div class="stat-label">Median cold start</div><div class="stat-note">was 1.9 s <span class="down">−53%</span></div></div>
  </div>

  <figure class="wide">
    <p class="fig-title">Cold start drops on the day v2 ships</p>
    <p class="fig-sub">Median start-up time, seconds, daily</p>
    <div data-chart><script type="application/json">{ "type": "line", "x": "day", "y": "seconds", "data": [] }</script></div>
    <figcaption>Source: CI runs on main, n = 1,204.</figcaption>
  </figure>

  <h2>Most of the gain comes from lazy imports</h2>
  <p>…</p>
</main>
</body>
</html>
```

The build requires: a complete document with `<head>`, a non-empty `<title>`, exactly one `<h1>`, and a `<figcaption>` in every `<figure>`. It warns about figures with no `.fig-title`, images with no `alt`, and anything loaded from the network.

## Layout

| Class | Effect |
|---|---|
| `main.article` | Page grid. Direct children sit in a 42rem text column. |
| `.wide` | A direct child that extends into both margins. Use for most charts and tables. |
| `.full` | A direct child that spans the full window. Rare. |
| `.cols` | Auto-fit columns for small multiples or side-by-side figures. Combine with `.wide`. |
| `.margin-note` | A direct child placed in the right margin on wide screens; inline on small ones. Put it right after the paragraph or heading it annotates; it sits beside that element. |

## Text

| Class | Use |
|---|---|
| `.kicker` | Small label above the headline: the kind of page or the subject. |
| `.dek` | One or two sentences under the headline that state the finding. |
| `.byline` | Scope, source, date. |
| `.hl` | Highlight a phrase in running text. Use once or twice per page. |
| `.muted`, `.num` | Secondary text; tabular numerals. |
| `.callout` (+ `.callout-title`) | A caveat or a definition, set apart. |
| `blockquote.pull` (+ `cite`) | A pull quote. |
| `.footer` | Closing line: generated date, data source. |
| `nav[data-toc]` | Filled with links to every `<h2>`. Only for pages with five or more sections; place it after the first figure. |

`<details><summary>` is styled for method notes. `<pre><code>` and inline `<code>` are styled; long code scrolls horizontally.

## Numbers

```html
<div class="stats">
  <div class="stat">
    <div class="stat-value">38%</div>
    <div class="stat-label">Tasks solved</div>
    <div class="stat-note">baseline 31% <span class="up">+7 pts</span></div>
  </div>
</div>
```

Three or four stats at most. `.up` and `.down` colour a change as good or bad: choose by meaning, not by sign (lower latency is `.up`).

## Figures

```html
<figure class="wide">
  <p class="fig-title">The takeaway, as a sentence</p>
  <p class="fig-sub">What is measured, unit, period</p>
  <!-- a chart, an inline SVG, a table, or an <img alt="…"> -->
  <figcaption>Source, sample size, caveat.</figcaption>
</figure>
```

Local images (`<img src="shot.png">`, relative to the source file) are inlined by the build.

## Charts

```html
<div data-chart><script type="application/json">
{ "type": "bar", "x": "ms", "y": "service", "sort": "desc", "data": [ { "service": "auth", "ms": 120 } ] }
</script></div>
```

The JSON script must be the first child. `data` is an array of flat row objects ("long" form: one row per mark). `x` and `y` name fields. The build rejects unknown types, missing fields, and non-numeric values.

| Type | `x` | `y` | Notes |
|---|---|---|---|
| `line` | number, ISO date string (`2026`, `2026-05`, `2026-05-12`), or category | number | `series` names the field that splits lines. Lines are labelled at their right end. Hover shows all values at the nearest x. |
| `column` | category (drawn in data order) | number | One series. Starts at zero. Values are printed on the bars when there are 14 or fewer. |
| `bar` | number | category | Horizontal. `sort`: `"desc"` or `"asc"`. Negative values diverge from zero. Values are printed at the bar ends. |
| `dot` | number | category | One dot per row; rows that share a category share a line and are joined by a range. `series` colours the dots and adds a legend. With one or two series the values are printed. `sort` orders rows by the first series. `zero: true` forces the axis to include zero. |
| `scatter` | number | number | `label` names a field shown on hover, and printed when there are 12 or fewer points or the point is highlighted. `series` colours groups. `xLog` for a log x-axis. Axis names come from `xLabel` and `yLabel`. |

Options for every type unless noted:

| Option | Meaning |
|---|---|
| `highlight` | Array of names to colour; everything else turns grey. Names are series values (`line`, `dot`, `scatter` with `series`), categories (`bar`, `column`), or labels (`scatter` without `series`). |
| `xFormat`, `yFormat` | Format for the numeric axis: `{ "prefix": "$", "suffix": "%", "digits": 1, "compact": true }`. All keys optional. Values of 10,000 or more are shortened (`12K`) unless `compact` is `false`. |
| `xLabel`, `yLabel` | Axis names. Usually leave them out and put the unit in `.fig-sub`. |
| `refs` | Reference lines on the value axis: `[{ "value": 200, "label": "Target" }]`. |
| `annotations` | `line`, `column`, `scatter`: `[{ "x": "2026-03", "y": 410, "text": "v2 ships", "align": "start" }]`. `x` uses the same values as the data. `align`: `start`, `middle`, `end`. `dy` nudges the text vertically. |
| `zero` | `line`, `scatter`, `dot`: include zero on the value axis. Default `false`. |
| `yLog` | `line`, `scatter`: log y-axis. Values must be positive. |
| `height` | Height in px for `line`, `column`, `scatter`. Default follows the width. |
| `alt` | Text alternative. Defaults to the figure title. |

Colours are assigned in order from `--s1` to `--s6`. Charts redraw to fit their width and follow the theme.

To change a chart from page script (a slider, a select), call `Artifact.chart(element, spec)` with a new spec. `Artifact.fmt(format)` returns the number formatter used by the charts.

```html
<label class="control">Cache TTL <input type="range" id="ttl" min="1" max="60" value="10"> <span id="ttl-out" class="num">10 s</span></label>
<div id="hits"></div>
<script>
  const el = document.getElementById("hits");
  const ttl = document.getElementById("ttl");
  const render = () => {
    document.getElementById("ttl-out").textContent = `${ttl.value} s`;
    Artifact.chart(el, { type: "bar", x: "share", y: "result", xFormat: { suffix: "%" }, data: model(+ttl.value) });
  };
  ttl.addEventListener("input", render);
  render();
</script>
```

Page scripts run after the kit is defined, so `Artifact` is available in any inline `<script>` in the body.

## Diagrams

Draw architecture, sequences, and state as inline SVG inside a `<figure>`. Give the SVG a `viewBox`, `role="img"`, and an `aria-label`. Use kit variables so themes work:

```html
<svg viewBox="0 0 720 220" role="img" aria-label="Request path through the cache" font-family="var(--sans)" font-size="13">
  <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--muted)"/></marker></defs>
  <rect x="20" y="80" width="140" height="56" fill="var(--surface)" stroke="var(--ink)"/>
  <text x="90" y="113" text-anchor="middle" fill="var(--ink)">API gateway</text>
  <line x1="160" y1="108" x2="290" y2="108" stroke="var(--muted)" marker-end="url(#arrow)"/>
  <text x="225" y="100" text-anchor="middle" fill="var(--muted)" font-size="12">reads key</text>
</svg>
```

Square corners, 1px strokes, `--surface` fills, `--accent` for the one path the claim is about. Text at 12px or larger at full width. Wrap a wide diagram in `<div class="scroll-x">` so it scrolls on a phone instead of shrinking until the text is unreadable.

## Tables

```html
<div class="table-wrap wide">
<table data-sortable>
  <thead><tr><th>Suite</th><th class="num">Pass rate</th><th>Status</th></tr></thead>
  <tbody><tr><td>auth</td><td class="num" data-value="0.98">98%</td><td><span class="chip good">Stable</span></td></tr></tbody>
</table>
</div>
```

`data-sortable` makes headers sort on click. `data-value` on a cell sets its sort key. Chips: `.chip` with `.good`, `.warn`, or `.bad`. Always pair the colour with a word.

## Tabs

```html
<figure class="wide">
  <p class="fig-title">…</p>
  <div class="tabs" data-tabs>
    <button data-tab="abs">Absolute</button>
    <button data-tab="rel">Relative</button>
  </div>
  <div data-panel="abs"><div data-chart>…</div></div>
  <div data-panel="rel"><div data-chart>…</div></div>
  <figcaption>…</figcaption>
</figure>
```

Panels are matched by name inside the tabs' parent element. The first tab is selected unless one has `aria-selected="true"`. A `tab` event (`detail.id`) fires on the tabs element.

## Stepper

One step shows at a time, with Back and Next buttons. Elements with `data-on` inside the stepper are emphasised on the listed steps (zero-based): `data-on="0"`, `data-on="1 2"`, `data-on="2+"` (from step 2 on).

```html
<figure class="wide stepper">
  <p class="fig-title">How a write reaches the replica</p>
  <svg viewBox="0 0 720 200" role="img" aria-label="Write path">
    <g data-on="0+">…client and primary…</g>
    <g data-on="1+">…log shipping…</g>
    <g data-on="2">…replica applies…</g>
  </svg>
  <div class="step"><p><strong>1.</strong> The client writes to the primary.</p></div>
  <div class="step"><p><strong>2.</strong> The primary ships the log record.</p></div>
  <div class="step"><p><strong>3.</strong> The replica applies it.</p></div>
  <figcaption>…</figcaption>
</figure>
```

A `step` event (`detail.index`) fires on the stepper, so page script can redraw a chart per step.

## Scrolly

A graphic stays in view while steps scroll past. Same `data-on` and `step` event as the stepper. At most one per page.

```html
<section class="scrolly wide">
  <figure class="scrolly-graphic">…svg or chart… <figcaption>…</figcaption></figure>
  <div class="scrolly-steps">
    <div class="step"><p>…</p></div>
    <div class="step"><p>…</p></div>
  </div>
</section>
```

## Theme and print

The page follows the system theme and adds a small toggle. Put `data-no-theme-toggle` on `<html>` to remove the toggle. In print, all steps and tab panels are shown.

## Variables

`--bg`, `--surface`, `--ink`, `--muted`, `--rule`, `--accent`; series `--s1`…`--s6`; context grey `--ctx`; status `--good`, `--warn`, `--bad`; fonts `--serif`, `--sans`, `--mono`.
