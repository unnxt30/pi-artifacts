import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildArtifact, buildFile, outputNameFor } from "../build.mjs";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const page = (body, head = "<title>T</title>") => `<html><head>${head}</head><body><main class="article"><h1>H</h1>${body}</main></body></html>`;
const chart = (spec) => `<figure><p class="fig-title">t</p><div data-chart><script type="application/json">${JSON.stringify(spec)}</script></div><figcaption>c</figcaption></figure>`;

test("builds the example into one self-contained file", () => {
  const out = join(mkdtempSync(join(tmpdir(), "art-")), "out.html");
  const result = buildFile(join(ROOT, "examples/eval-report.src.html"), out);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
  const html = readFileSync(out, "utf8");
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<style data-artifact-kit>/);
  assert.match(html, /window\.Artifact = /);
  assert.equal(result.stats.selfContained, true);
  assert.equal(result.stats.charts, 5);
});

test("rebuilding a built artifact does not duplicate the kit", () => {
  const once = buildArtifact(page("<p>x</p>")).html;
  const twice = buildArtifact(once).html;
  assert.equal(twice.match(/data-artifact-kit/g).length, 2);
  assert.equal(twice.length, once.length);
});

test("rejects pages that break the page rules and writes nothing", () => {
  const dir = mkdtempSync(join(tmpdir(), "art-"));
  const src = join(dir, "bad.src.html");
  writeFileSync(src, "<html><head></head><body><h1>a</h1><h1>b</h1><figure><svg></svg></figure></body></html>");
  const result = buildFile(src);
  assert.equal(result.html, null);
  assert.equal(existsSync(join(dir, "bad.html")), false);
  const text = result.errors.join("\n");
  assert.match(text, /<title>/);
  assert.match(text, /exactly one <h1> \(found 2\)/);
  assert.match(text, /without a <figcaption>/);
});

test("validates chart specs", () => {
  const errors = (spec) => buildArtifact(page(chart(spec))).errors.join("\n");
  assert.match(errors({ type: "pie", data: [{ a: 1 }], x: "a", y: "a" }), /unknown type "pie"/);
  assert.match(errors({ type: "bar", data: [], x: "v", y: "k" }), /non-empty array/);
  assert.match(errors({ type: "bar", data: [{ k: "a", v: "12%" }], x: "v", y: "k" }), /"v" must be a number/);
  assert.match(errors({ type: "line", data: [{ d: 1, v: 2 }], x: "d", y: "missing" }), /no row has the "y" field "missing"/);
  assert.match(errors({ type: "column", data: [{ d: "a", v: 2, s: "x" }], x: "d", y: "v", series: "s" }), /one series/);
  assert.equal(errors({ type: "line", data: [{ d: "2026-01", v: 2, s: "a" }], x: "d", y: "v", series: "s" }), "");
  assert.match(buildArtifact(page("<figure><div data-chart>{bad</div><figcaption>c</figcaption></figure>")).errors.join(), /lack a <script/);
  assert.match(buildArtifact(page('<figure><div data-chart><script type="application/json">{bad</script></div><figcaption>c</figcaption></figure>')).errors.join(), /invalid JSON/);
});

test("inlines local css, js and images; reports missing files", () => {
  const dir = mkdtempSync(join(tmpdir(), "art-"));
  writeFileSync(join(dir, "a.css"), ".x{color:red}");
  writeFileSync(join(dir, "a.js"), 'document.title = "</script>$&";');
  writeFileSync(join(dir, "p.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const src = page('<img src="p.png" alt="p"><script src="a.js"></script>', '<title>T</title><link rel="stylesheet" href="a.css">');
  const { html, errors } = buildArtifact(src, { baseDir: dir });
  assert.deepEqual(errors, []);
  assert.match(html, /<style>\n\.x\{color:red\}/);
  assert.match(html, /src="data:image\/png;base64,iVBORw=="/);
  assert.ok(html.includes('document.title = "<\\/script>$&";'));
  assert.doesNotMatch(html, /a\.css|a\.js|p\.png/);
  assert.match(buildArtifact(page('<img src="nope.png" alt="">'), { baseDir: dir }).errors.join(), /missing local file: nope\.png/);
});

test("warns about network resources, missing alt text and untitled figures", () => {
  const src = page('<img src="https://example.com/a.png"><figure><svg></svg><figcaption>c</figcaption></figure>', '<title>T</title><script src="https://cdn.example.org/d3.js"></script>');
  const { html, warnings, stats } = buildArtifact(src);
  assert.ok(html);
  assert.equal(stats.selfContained, false);
  const text = warnings.join("\n");
  assert.match(text, /not self-contained: loads from .*cdn\.example\.org/);
  assert.match(text, /without alt text/);
  assert.match(text, /without a \.fig-title/);
});

test("data-no-kit skips the kit; output names drop .src", () => {
  assert.doesNotMatch(buildArtifact(page("<p>x</p>").replace("<html>", "<html data-no-kit>")).html, /data-artifact-kit/);
  assert.equal(outputNameFor("/a/b/report.src.html"), "report.html");
  assert.equal(outputNameFor("report.html"), "report.html");
  assert.throws(() => buildFile(join(ROOT, "examples/eval-report.src.html"), join(ROOT, "examples/eval-report.src.html")), /overwrite the source/);
});

test("extension registers the tool and command, and the tool builds to PI_ARTIFACTS_DIR", async () => {
  const dir = mkdtempSync(join(tmpdir(), "art-"));
  process.env.PI_ARTIFACTS_DIR = dir;
  const { default: extension } = await import("../extension.ts");
  const tools = new Map();
  const commands = new Map();
  const sent = [];
  extension({
    registerTool: (t) => tools.set(t.name, t),
    registerCommand: (name, c) => commands.set(name, c),
    sendUserMessage: (...args) => sent.push(args),
  });
  const tool = tools.get("artifact");
  const ctx = { cwd: join(ROOT, "examples"), hasUI: false };

  const ok = await tool.execute("1", { source: "eval-report.src.html" }, undefined, undefined, ctx);
  assert.equal(ok.details.path, join(dir, "eval-report.html"));
  assert.ok(existsSync(ok.details.path));
  assert.match(ok.content[0].text, /self-contained/);

  writeFileSync(join(dir, "bad.src.html"), "<html><head><title>x</title></head><body></body></html>");
  await assert.rejects(tool.execute("2", { source: join(dir, "bad.src.html") }, undefined, undefined, ctx), /Nothing written[\s\S]*exactly one <h1>/);
  await assert.rejects(tool.execute("3", { source: "missing.src.html" }, undefined, undefined, ctx), /source not found/);

  const notes = [];
  const cmdCtx = { hasUI: false, isIdle: () => true, ui: { notify: (m) => notes.push(m) } };
  await commands.get("artifacts").handler("weekly latency", cmdCtx);
  assert.match(sent[0][0], /Create an artifact: weekly latency[\s\S]*SKILL\.md/);
  assert.equal(sent[0][1], undefined);
  await commands.get("artifacts").handler("x", { ...cmdCtx, isIdle: () => false });
  assert.deepEqual(sent[1][1], { deliverAs: "followUp" });
  await commands.get("artifacts").handler("", cmdCtx);
  assert.match(notes[0], /eval-report\.html/);
  assert.doesNotMatch(notes[0], /\.src\.html/);
});
