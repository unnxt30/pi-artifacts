---
name: artifacts
description: Create an artifact, a self-contained editorial HTML page that explains a result with charts, diagrams, and short prose. Use for engineering reports (PR impact, eval or benchmark results, metrics, incident reviews), explanations of code or architecture, and data stories, or when the user asks for an artifact, a visual report, a visualization, or a shareable page.
---

# Artifacts

An artifact is a short digital publication, not a dashboard. A dashboard leaves the reader to find the insight. An artifact states the insight and then proves it with figures.

It is one HTML file that works offline and can be attached to a ticket, a wiki page, or a chat message.

## Workflow

1. **Find the finding.** Collect the real numbers and facts first. Write the main finding as one sentence a busy reader could repeat. If you cannot, you are not ready to design. Never invent or round data to make a point; say what is missing.
2. **Outline.** Pick a page shape from `references/story.md`. List the figures: each proves one claim.
3. **Choose each figure** from the relationship in the data, using `references/charts.md`.
4. **Write the source** as `<name>.src.html` in the artifacts directory (`~/.pi/artifacts/` unless the tool guidelines say otherwise). Use the kit described in `references/kit.md`. Do not link the kit or copy its CSS; the build adds it.
5. **Build** with the `artifact` tool (`source: "<path>.src.html"`). Without that tool: `node <package root>/build.mjs <name>.src.html`. Errors mean nothing was written: fix the source with small edits and build again.
6. **Report** the output path in one line, with the finding. Do not paste the page into the chat.

Read `references/kit.md` before writing any HTML. Read the other two when choosing shape and charts.

## Page rules

- **The first screen is the answer:** kicker, headline that states the finding, a one-sentence dek, then the key numbers or the main figure. No decorative hero, no table of contents above the finding.
- **One claim per figure.** The figure title states the takeaway ("Cache hits cut p95 latency by half"), the subtitle states what is measured and its unit, the caption states the source and any caveat.
- **Prose connects figures.** One to three short paragraphs between figures. If a sentence only describes the picture, make it an annotation or a label in the picture.
- **Colour is for emphasis.** Colour the series the claim is about; leave the rest grey (`highlight`). Never use a legend where a direct label fits.
- **Give numbers context:** a baseline, a target, last period, or a peer. A number alone says nothing.
- **Show uncertainty and limits** where they exist: sample size, range, what was not measured. Put method detail in `<details>` at the end.
- **Interaction must earn its place.** Hover to read exact values, tabs to switch a view, a stepper to walk a mechanism, a sortable table to look things up. The page must still make its point if the reader never clicks. Use at most one scrolly section, and only for a process that unfolds in stages.
- **Length follows content.** A PR impact note may be one screen. Do not pad to fill a template; drop sections that have nothing to say.

## Look

The kit sets the look: a warm paper background, serif text in a narrow column, restrained sans-serif figures, one clay accent, light and dark themes. Keep it.

- Add page CSS only for something the kit lacks, and use the kit's variables (`--ink`, `--muted`, `--rule`, `--surface`, `--accent`, `--s1`…`--s6`, `--ctx`) so both themes work.
- Draw diagrams as inline SVG with those variables. Label every arrow with a verb. Draw the mechanism, not a box with its name.
- Never: gradients, drop shadows, glass effects, emoji as icons, rounded "cards" in a grid, pie or donut charts, 3D, dual axes, rainbow palettes, centred body text, web fonts or icon fonts from a CDN.

## Words

Plain and exact. Headings state findings, not topics. Short sentences, active voice, present tense for findings. One term per concept. Round to the precision that matters (`38%`, not `37.92%`) and keep units on every number. No hype, no filler, no hedging beyond the real uncertainty.

## Self-contained

Everything is inlined by the build: kit, local CSS and JS, local images. Do not load fonts, scripts, or images from the network. If the content truly needs a library the kit cannot replace (for example a map), tell the user the file will need network access; the build reports it.

## Before you finish

- The build printed no `✗` and no `!` you have not considered.
- Headline, dek, and first figure alone give the finding.
- Every figure has a takeaway title and a source caption.
- Every number in the prose matches the data in the figures.
