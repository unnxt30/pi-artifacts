# pi-artifacts

A Pi package that turns results into artifacts: editorial, self-contained HTML pages for engineering reports, data stories, and technical explanations.

It contains:

- **`artifact` tool** – builds `<name>.src.html` into one HTML file. It lints the page, inlines the design kit and any local CSS, JS, and images, writes the file, and opens it in the browser.
- **`/artifacts` command** – `/artifacts <what to show>` asks the agent to make one; `/artifacts` alone lists built artifacts and opens the one you pick.
- **`artifacts` skill** – the editorial guidance the agent follows: how to find the finding, choose a chart, structure the page, and use the kit.
- **Kit** (`kit/`) – the stylesheet and a small script: five chart types (line, column, bar, dot, scatter), tabs, a stepper, a scrolly section, sortable tables, light and dark themes, print styles. No dependencies and no network requests.

## Install

```bash
pi install /path/to/pi-artifacts     # or: pi -e /path/to/pi-artifacts for one run
```

Artifacts are written to `~/.pi/artifacts/`. Set `PI_ARTIFACTS_DIR` to change that, or pass `output` to the tool.

## Use without Pi

```bash
node build.mjs report.src.html [report.html]
```

See `examples/eval-report.src.html` for a source that uses every chart type.

## Test

```bash
npm test
```

## Credits

The workflow (write a source, build, fix what the build reports) follows [visual-explainer](https://github.com/nicobailon/visual-explainer). The editorial approach draws on the Financial Times Visual Vocabulary, The Pudding, Distill, Our World in Data, and Bartosz Ciechanowski; links are in `skills/artifacts/references/story.md`.
