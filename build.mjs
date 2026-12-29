#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const KIT_DIR = join(dirname(fileURLToPath(import.meta.url)), "kit");
const SIZE_WARN_BYTES = 3 * 1024 * 1024;

const MIME = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".webp": "image/webp", ".svg": "image/svg+xml", ".avif": "image/avif",
};

// Fields that must be numeric in every row, per chart type.
const CHART_VALUE_FIELDS = { line: ["y"], column: ["y"], bar: ["x"], dot: ["x"], scatter: ["x", "y"] };

const isRemote = (url) => /^(?:https?:)?\/\//i.test(url);
const isLocalFile = (url) => url && !isRemote(url) && !/^(?:data:|blob:|#|mailto:|javascript:)/i.test(url);
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"))?.slice(1).find((v) => v !== undefined);

export function outputNameFor(sourcePath) {
  return `${basename(sourcePath).replace(/(?:\.src)?\.html?$/i, "")}.html`;
}

function checkChart(json, index, errors) {
  const where = `chart ${index + 1}`;
  let spec;
  try {
    spec = JSON.parse(json);
  } catch (err) {
    errors.push(`${where}: invalid JSON (${err.message})`);
    return;
  }
  const required = CHART_VALUE_FIELDS[spec.type];
  if (!required) {
    errors.push(`${where}: unknown type "${spec.type}"; use ${Object.keys(CHART_VALUE_FIELDS).join(", ")}`);
    return;
  }
  if (!Array.isArray(spec.data) || spec.data.length === 0) {
    errors.push(`${where}: "data" must be a non-empty array of row objects`);
    return;
  }
  for (const key of ["x", "y", "series", "label"]) {
    const field = spec[key];
    if (field === undefined && (key === "series" || key === "label")) continue;
    if (typeof field !== "string") errors.push(`${where}: "${key}" must name a field in data`);
    else if (!spec.data.some((row) => row && field in row)) errors.push(`${where}: no row has the "${key}" field "${field}"`);
  }
  for (const key of required) {
    const field = spec[key];
    if (typeof field !== "string") continue;
    const bad = spec.data.find((row) => row?.[field] != null && typeof row[field] !== "number");
    if (bad) errors.push(`${where}: "${field}" must be a number in every row (found ${JSON.stringify(bad[field])})`);
  }
  if (spec.type === "column" && spec.series) errors.push(`${where}: column charts take one series; use a line or dot chart to compare series`);
}

function lint(source) {
  const errors = [];
  const warnings = [];
  const noComments = source.replace(/<!--[\s\S]*?-->/g, "");

  const charts = [...noComments.matchAll(/<[a-z][\w-]*\b[^>]*\bdata-chart\b[^>]*>\s*<script\b[^>]*type\s*=\s*["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  charts.forEach((m, i) => checkChart(m[1], i, errors));
  const declared = (noComments.match(/<[a-z][\w-]*\b[^>]*\sdata-chart\b/gi) || []).length;
  if (declared > charts.length) errors.push(`${declared - charts.length} data-chart element(s) lack a <script type="application/json"> spec as first child`);

  // Tag checks ignore script and style bodies.
  const markup = noComments.replace(/(<(script|style)\b[^>]*>)[\s\S]*?(<\/\2>)/gi, "$1$3");
  if (!/<html[\s>]/i.test(markup) || !/<\/html>/i.test(markup)) errors.push("source must be a complete HTML document (<html>…</html>)");
  if (!/<head[\s>]/i.test(markup)) errors.push("source needs a <head>");
  if (!/<title>\s*[^<\s][^<]*<\/title>/i.test(markup)) errors.push("add a non-empty <title>");
  const h1 = (markup.match(/<h1[\s>]/gi) || []).length;
  if (h1 !== 1) errors.push(`use exactly one <h1> (found ${h1})`);

  const figures = markup.match(/<figure[\s>][\s\S]*?<\/figure>/gi) || [];
  const uncaptioned = figures.filter((f) => !/<figcaption[\s>]/i.test(f)).length;
  if (uncaptioned) errors.push(`${uncaptioned} <figure> without a <figcaption> (state the source or how to read it)`);
  const untitled = figures.filter((f) => !/class\s*=\s*["'][^"']*\bfig-title\b/i.test(f)).length;
  if (untitled) warnings.push(`${untitled} figure(s) without a .fig-title stating the takeaway`);

  const noAlt = (markup.match(/<img\b[^>]*>/gi) || []).filter((t) => attr(t, "alt") === undefined).length;
  if (noAlt) warnings.push(`${noAlt} <img> without alt text`);

  const remote = new Set();
  for (const tag of markup.match(/<(?:script|link|img|video|audio|source|iframe)\b[^>]*>/gi) || []) {
    const url = attr(tag, "src") ?? attr(tag, "href");
    if (url && isRemote(url)) remote.add(url.replace(/^(?:https?:)?\/\//i, "").split("/")[0]);
  }
  for (const m of noComments.matchAll(/(?:url\(\s*["']?|@import\s+["'])(?:https?:)?\/\/([^/"')\s]+)/gi)) remote.add(m[1]);
  if (remote.size) warnings.push(`not self-contained: loads from ${[...remote].join(", ")} (needs network; some hosts block it)`);

  const words = markup.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  return { errors, warnings, stats: { figures: figures.length, charts: charts.length, words, selfContained: remote.size === 0 } };
}

function inlineLocal(source, baseDir, errors) {
  const read = (url, encoding) => {
    const path = resolve(baseDir, decodeURIComponent(url.split(/[?#]/)[0]));
    if (!existsSync(path)) {
      errors.push(`missing local file: ${url}`);
      return null;
    }
    return readFileSync(path, encoding);
  };
  let html = source.replace(/<link\b[^>]*>/gi, (tag) => {
    const href = attr(tag, "href");
    if (!/\brel\s*=\s*["']?stylesheet/i.test(tag) || !isLocalFile(href)) return tag;
    const css = read(href, "utf8");
    return css === null ? tag : `<style>\n${css}\n</style>`;
  });
  html = html.replace(/<script\b[^>]*\bsrc\s*=[^>]*>\s*<\/script>/gi, (tag) => {
    const src = attr(tag, "src");
    if (!isLocalFile(src)) return tag;
    const js = read(src, "utf8");
    return js === null ? tag : `<script>\n${js.replace(/<\/script/gi, "<\\/script")}\n</script>`;
  });
  return html.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = attr(tag, "src");
    if (!isLocalFile(src)) return tag;
    const mime = MIME[extname(src.split(/[?#]/)[0]).toLowerCase()];
    if (!mime) {
      errors.push(`cannot inline image type: ${src}`);
      return tag;
    }
    const data = read(src);
    return data === null ? tag : tag.replace(/\bsrc\s*=\s*(?:"[^"]*"|'[^']*')/i, () => `src="data:${mime};base64,${data.toString("base64")}"`);
  });
}

function injectKit(html) {
  const css = readFileSync(join(KIT_DIR, "artifact.css"), "utf8");
  const js = readFileSync(join(KIT_DIR, "artifact.js"), "utf8").replace(/<\/script/gi, "<\\/script");
  const meta = [
    /<meta\b[^>]*\bcharset\b/i.test(html) ? "" : '<meta charset="utf-8">',
    /<meta\b[^>]*name\s*=\s*["']viewport/i.test(html) ? "" : '<meta name="viewport" content="width=device-width, initial-scale=1">',
  ].join("");
  const kit = `${meta}<style data-artifact-kit>\n${css}</style>\n<script data-artifact-kit>\n${js}</script>\n`;
  return html.replace(/<head\b[^>]*>/i, (head) => head + kit);
}

/** Lints a source document and returns one self-contained HTML string. Any error means `html` is null. */
export function buildArtifact(source, { baseDir = process.cwd() } = {}) {
  // A built artifact can be passed back in: drop the kit it already carries.
  const clean = source.replace(/<(style|script)\b[^>]*\bdata-artifact-kit\b[^>]*>[\s\S]*?<\/\1>\s*/gi, "");
  const { errors, warnings, stats } = lint(clean);
  let html = inlineLocal(clean, baseDir, errors);
  if (errors.length) return { html: null, errors, warnings, stats };
  if (!/<html\b[^>]*\bdata-no-kit\b/i.test(html)) html = injectKit(html);
  if (!/^\s*<!doctype/i.test(html)) html = `<!doctype html>\n${html}`;
  const bytes = Buffer.byteLength(html);
  if (bytes > SIZE_WARN_BYTES) warnings.push(`large file: ${(bytes / 1048576).toFixed(1)} MB (some upload targets cap attachments)`);
  return { html, errors, warnings, stats: { ...stats, bytes } };
}

export function buildFile(sourcePath, outputPath) {
  const source = resolve(sourcePath);
  const output = resolve(outputPath ?? join(dirname(source), outputNameFor(source)));
  if (source === output) throw new Error(`output would overwrite the source; name the source <name>.src.html or pass an output path`);
  const result = buildArtifact(readFileSync(source, "utf8"), { baseDir: dirname(source) });
  if (result.html !== null) {
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, result.html);
  }
  return { ...result, output };
}

export function formatReport({ html, errors, warnings, stats, output }) {
  const lines = [];
  if (html === null) {
    lines.push("Nothing written. Fix these in the source and build again:", ...errors.map((e) => `✗ ${e}`));
  } else {
    lines.push(`Wrote ${output} (${(stats.bytes / 1024).toFixed(0)} KB, ${stats.selfContained ? "self-contained" : "needs network"}).`);
    lines.push(`Page: ${stats.figures} figure(s), ${stats.charts} chart(s), ${stats.words} words.`);
  }
  lines.push(...warnings.map((w) => `! ${w}`));
  return lines.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [src, out] = process.argv.slice(2);
  if (!src) {
    console.error("usage: node build.mjs <name>.src.html [output.html]");
    process.exit(2);
  }
  const result = buildFile(src, out);
  console.log(formatReport(result));
  process.exit(result.html === null ? 1 : 0);
}
