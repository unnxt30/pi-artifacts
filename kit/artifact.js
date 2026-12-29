(() => {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const uniq = (list) => Array.from(new Set(list));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const textW = (s, size) => String(s).length * size * 0.56;

  function node(tag, attrs = {}, text) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    return e;
  }

  function fmt(f = {}) {
    return (v) => {
      if (v == null || Number.isNaN(v)) return "–";
      const compact = f.compact ?? Math.abs(v) >= 1e4;
      const n = new Intl.NumberFormat("en-US", {
        notation: compact ? "compact" : "standard",
        maximumFractionDigits: f.digits ?? (compact ? 1 : 2),
        minimumFractionDigits: f.digits != null && !compact ? f.digits : 0,
      }).format(v);
      return (f.prefix ?? "") + n + (f.suffix ?? "");
    };
  }

  const linear = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);

  function niceTicks(lo, hi, count = 5) {
    if (lo === hi) { lo -= Math.abs(lo) || 1; hi += Math.abs(hi) || 1; }
    const raw = (hi - lo) / count;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const norm = raw / mag;
    const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
    const ticks = [];
    for (let t = Math.floor(lo / step) * step; t < hi + step * 0.999; t += step) ticks.push(+t.toPrecision(12));
    return ticks;
  }

  function logTicks(lo, hi) {
    const ticks = [];
    for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) ticks.push(10 ** e);
    return ticks.length > 1 ? ticks : [ticks[0], ticks[0] * 10];
  }

  const MONTH = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

  function dateTicks(t0, t1, count = 6) {
    const days = (t1 - t0) / 864e5;
    const out = [];
    const a = new Date(t0);
    const b = new Date(t1);
    if (days > 730) {
      const step = Math.max(1, Math.ceil((b.getUTCFullYear() - a.getUTCFullYear()) / count));
      for (let y = a.getUTCFullYear(); y <= b.getUTCFullYear() + 1; y += step) out.push([Date.UTC(y, 0, 1), String(y)]);
    } else if (days > 45) {
      const months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
      const step = [1, 2, 3, 6].find((s) => months / s <= count) ?? 12;
      for (let m = 0; m <= months + step; m += step) {
        const d = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + m, 1));
        const year = d.getUTCMonth() < step || out.length === 0 ? ` ${d.getUTCFullYear()}` : "";
        out.push([d.getTime(), MONTH.format(d) + year]);
      }
    } else {
      const step = Math.max(1, Math.ceil(days / count));
      for (let t = t0; t <= t1; t += step * 864e5) {
        const d = new Date(t);
        out.push([t, `${MONTH.format(d)} ${d.getUTCDate()}`]);
      }
    }
    return out.filter(([t]) => t >= t0 && t <= t1);
  }

  // Maps raw x values (numbers, ISO dates, or categories) onto a numeric axis.
  function xAxis(values, forced) {
    const kind = forced
      || (values.every((v) => typeof v === "number") ? "number"
        : values.every((v) => typeof v === "string" && /^\d{4}(-\d\d){0,2}$/.test(v)) ? "date" : "category");
    if (kind === "category") {
      const cats = uniq(values);
      return { kind, num: (v) => cats.indexOf(v), min: 0, max: Math.max(cats.length - 1, 1), ticks: () => cats.map((c, i) => [i, String(c)]) };
    }
    const num = kind === "date" ? (v) => Date.parse(v) : (v) => v;
    const nums = values.map(num);
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    if (kind === "date") return { kind, num, min, max, ticks: () => dateTicks(min, max) };
    const yearLike = nums.every((n) => Number.isInteger(n) && n >= 1000 && n < 3000);
    const label = yearLike ? String : fmt();
    return {
      kind, num, min, max, label,
      ticks: () => niceTicks(min, max, 6).filter((t) => t >= min && t <= max && (!yearLike || Number.isInteger(t))).map((t) => [t, label(t)]),
    };
  }

  const PALETTE = ["--s1", "--s2", "--s3", "--s4", "--s5", "--s6"];

  // With a highlight list, only highlighted names get a colour; the rest become grey context.
  function colours(names, highlight) {
    const map = new Map();
    let i = 0;
    for (const name of names) {
      const ctx = Array.isArray(highlight) && !highlight.includes(name);
      map.set(name, { ctx, colour: ctx ? "var(--ctx)" : `var(${PALETTE[i++ % PALETTE.length]})` });
    }
    return map;
  }

  let tipEl;
  function showTip(ev, title, rows = []) {
    if (!tipEl) {
      tipEl = document.createElement("div");
      tipEl.className = "tip";
      tipEl.setAttribute("role", "status");
      document.body.append(tipEl);
    }
    tipEl.replaceChildren();
    const head = document.createElement("b");
    head.textContent = title;
    tipEl.append(head);
    for (const [k, v] of rows) {
      const row = document.createElement("div");
      const key = document.createElement("span");
      const val = document.createElement("span");
      key.textContent = k;
      val.textContent = v;
      row.append(key, val);
      tipEl.append(row);
    }
    const box = tipEl.getBoundingClientRect();
    const x = ev.clientX + 14 + box.width > window.innerWidth ? ev.clientX - box.width - 14 : ev.clientX + 14;
    tipEl.style.left = `${Math.max(4, x)}px`;
    tipEl.style.top = `${clamp(ev.clientY + 14, 4, window.innerHeight - box.height - 4)}px`;
    tipEl.classList.add("is-on");
  }
  const hideTip = () => tipEl?.classList.remove("is-on");

  function hover(el, mark, title, rows) {
    mark.addEventListener("pointerenter", () => { el.classList.add("is-hover"); mark.classList.add("is-active"); });
    mark.addEventListener("pointermove", (ev) => showTip(ev, title, rows));
    mark.addEventListener("pointerleave", () => { el.classList.remove("is-hover"); mark.classList.remove("is-active"); hideTip(); });
  }

  function legend(el, map) {
    const list = document.createElement("ul");
    list.className = "legend";
    for (const [name, { colour }] of map) {
      const item = document.createElement("li");
      const dot = document.createElement("span");
      dot.className = "swatch";
      dot.style.setProperty("--c", colour);
      item.append(dot, String(name));
      list.append(item);
    }
    el.append(list);
  }

  function root(el, spec, W, H) {
    const svg = node("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": spec.alt || el.closest("figure")?.querySelector(".fig-title")?.textContent || "Chart" });
    el.append(svg);
    return svg;
  }

  // Shared frame for line, column and scatter: horizontal grid, tick labels above the lines, x ticks below.
  function cartesian(el, spec, W, o) {
    const H = spec.height || clamp(Math.round(W * 0.52), 240, 440);
    const yf = fmt(spec.yFormat);
    const refs = spec.refs || [];
    const vals = o.yValues.concat(refs.map((r) => r.value)).filter(Number.isFinite);
    if (o.yZero && !spec.yLog) vals.push(0);
    const top = spec.yLabel ? 36 : 18;
    const bottom = H - (spec.xLabel ? 46 : 26);
    const ticks = spec.yLog ? logTicks(Math.min(...vals), Math.max(...vals)) : niceTicks(Math.min(...vals), Math.max(...vals), H < 300 ? 4 : 5);
    const ty = spec.yLog ? Math.log10 : (v) => v;
    const sy0 = linear(ty(ticks[0]), ty(ticks.at(-1)), bottom, top);
    const sy = (v) => sy0(ty(v));
    const left = Math.max(...ticks.map((t) => textW(yf(t), 11.5))) + 10;
    const right = W - (o.right ?? 8);
    const pad = o.xPad ?? 6;
    const sx = linear(o.xDomain[0], o.xDomain[1], left + pad, right - pad);
    const svg = root(el, spec, W, H);

    for (const t of ticks) {
      const y = Math.round(sy(t)) + 0.5;
      svg.append(node("line", { x1: 0, x2: right, y1: y, y2: y, class: t === 0 && !spec.yLog ? "c-zero" : "c-grid" }));
      svg.append(node("text", { x: 0, y: y - 5, class: "c-tick" }, yf(t)));
    }
    let lastEdge = -Infinity;
    for (const [n, label] of o.xTicks) {
      const w = textW(label, 11.5);
      const x = clamp(sx(n), w / 2, W - w / 2);
      if (x - w / 2 < lastEdge + 10) continue;
      lastEdge = x + w / 2;
      if (o.xGrid) svg.append(node("line", { x1: sx(n), x2: sx(n), y1: top, y2: bottom, class: "c-grid" }));
      svg.append(node("text", { x, y: bottom + 17, "text-anchor": "middle", class: "c-tick" }, label));
    }
    if (spec.yLabel) svg.append(node("text", { x: 0, y: 11, class: "c-tick" }, spec.yLabel));
    if (spec.xLabel) svg.append(node("text", { x: right, y: H - 6, "text-anchor": "end", class: "c-tick" }, spec.xLabel));
    return { svg, sx, sy, left, right, top, bottom, H, yf };
  }

  function overlays(f, spec, xnum) {
    for (const r of spec.refs || []) {
      const y = Math.round(f.sy(r.value)) + 0.5;
      f.svg.append(node("line", { x1: f.left, x2: f.right, y1: y, y2: y, class: "c-ref" }));
      if (r.label) f.svg.append(node("text", { x: f.right, y: y - 5, "text-anchor": "end", class: "c-reflabel" }, r.label));
    }
    for (const a of spec.annotations || []) {
      const x = f.sx(xnum(a.x));
      const y = f.sy(a.y);
      const anchor = a.align || "start";
      f.svg.append(node("circle", { cx: x, cy: y, r: 4, fill: "none", stroke: "var(--ink)", "stroke-width": 1.25 }));
      f.svg.append(node("text", { x: x + (anchor === "end" ? -8 : anchor === "middle" ? 0 : 8), y: y - 9 + (a.dy || 0), "text-anchor": anchor, class: "c-note" }, a.text));
    }
  }

  function line(el, spec, W) {
    const rows = spec.data.filter((r) => Number.isFinite(r[spec.y]));
    const names = uniq(rows.map((r) => (spec.series ? r[spec.series] : "")));
    const map = colours(names, spec.highlight);
    const ax = xAxis(rows.map((r) => r[spec.x]), spec.xType);
    const labelled = names.filter((n) => n !== "" && (names.length <= 8 || !map.get(n).ctx));
    const right = labelled.length ? Math.min(W * 0.32, Math.max(...labelled.map((n) => textW(n, 12.5))) + 14) : 8;
    const f = cartesian(el, spec, W, { xDomain: [ax.min, ax.max], xTicks: ax.ticks(), yValues: rows.map((r) => r[spec.y]), yZero: spec.zero === true, right });

    const ends = [];
    const ordered = [...names].sort((a, b) => map.get(b).ctx - map.get(a).ctx);
    for (const name of ordered) {
      const { colour, ctx } = map.get(name);
      const pts = rows.filter((r) => (spec.series ? r[spec.series] : "") === name).map((r) => [ax.num(r[spec.x]), r[spec.y]]).sort((a, b) => a[0] - b[0]);
      const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${f.sx(x).toFixed(1)},${f.sy(y).toFixed(1)}`).join("");
      const path = node("path", { d, class: `c-line${ctx ? " is-ctx" : ""}` });
      path.style.stroke = colour;
      f.svg.append(path);
      const [lx, ly] = pts.at(-1);
      if (!ctx) {
        const dot = node("circle", { cx: f.sx(lx), cy: f.sy(ly), r: 3.25 });
        dot.style.fill = colour;
        f.svg.append(dot);
      }
      if (labelled.includes(name)) ends.push({ name, y: f.sy(ly) + 4, colour: ctx ? "var(--muted)" : colour });
    }
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 14);
    for (const e of ends) {
      const t = node("text", { x: f.right + 2, y: e.y, class: "c-series" }, e.name);
      t.style.fill = e.colour;
      f.svg.append(t);
    }
    overlays(f, spec, ax.num);

    const xs = uniq(rows.map((r) => ax.num(r[spec.x]))).sort((a, b) => a - b);
    const cursor = node("line", { y1: f.top, y2: f.bottom, class: "c-cursor", visibility: "hidden" });
    const hit = node("rect", { x: f.left, y: f.top, width: Math.max(0, f.right - f.left), height: f.bottom - f.top, fill: "transparent" });
    f.svg.append(cursor, hit);
    hit.addEventListener("pointermove", (ev) => {
      const box = f.svg.getBoundingClientRect();
      const px = ((ev.clientX - box.left) / box.width) * W;
      const near = xs.reduce((best, x) => (Math.abs(f.sx(x) - px) < Math.abs(f.sx(best) - px) ? x : best), xs[0]);
      const at = rows.filter((r) => ax.num(r[spec.x]) === near).sort((a, b) => b[spec.y] - a[spec.y]);
      cursor.setAttribute("x1", f.sx(near));
      cursor.setAttribute("x2", f.sx(near));
      cursor.setAttribute("visibility", "visible");
      const raw = at[0][spec.x];
      showTip(ev, ax.label ? ax.label(raw) : String(raw), at.slice(0, 10).map((r) => [spec.series ? r[spec.series] : spec.yLabel || spec.y, f.yf(r[spec.y])]));
    });
    hit.addEventListener("pointerleave", () => { cursor.setAttribute("visibility", "hidden"); hideTip(); });
  }

  function column(el, spec, W) {
    const rows = spec.data;
    const cats = rows.map((r) => r[spec.x]);
    const f = cartesian(el, spec, W, {
      xDomain: [-0.5, cats.length - 0.5], xPad: 0, xTicks: cats.map((c, i) => [i, String(c)]),
      yValues: rows.map((r) => r[spec.y]), yZero: true,
    });
    const band = (f.right - f.left) / cats.length;
    const bw = Math.min(band * 0.72, 56);
    const showValues = cats.length <= 14 && band > 30;
    rows.forEach((r, i) => {
      const v = r[spec.y];
      const ctx = Array.isArray(spec.highlight) && !spec.highlight.includes(r[spec.x]);
      const y0 = f.sy(0);
      const y1 = f.sy(v);
      const bar = node("rect", { x: f.sx(i) - bw / 2, y: Math.min(y0, y1), width: bw, height: Math.abs(y1 - y0), class: "c-mark" });
      bar.style.fill = ctx ? "var(--ctx)" : "var(--s1)";
      f.svg.append(bar);
      hover(el, bar, String(r[spec.x]), [[spec.yLabel || spec.y, f.yf(v)]]);
      if (showValues) f.svg.append(node("text", { x: f.sx(i), y: v < 0 ? y1 + 14 : y1 - 5, "text-anchor": "middle", class: "c-val" }, f.yf(v)));
    });
    overlays(f, spec, (v) => cats.indexOf(v));
  }

  function sorted(rows, key, order) {
    if (order !== "asc" && order !== "desc") return rows;
    return [...rows].sort((a, b) => (order === "asc" ? a[key] - b[key] : b[key] - a[key]));
  }

  // Horizontal bars with direct value labels; no grid needed.
  function bar(el, spec, W) {
    const rows = sorted(spec.data, spec.x, spec.sort);
    const xf = fmt(spec.xFormat);
    const refs = spec.refs || [];
    const vals = rows.map((r) => r[spec.x]).concat(refs.map((r) => r.value));
    const lo = Math.min(0, ...vals);
    const hi = Math.max(0, ...vals);
    const labelW = Math.min(W * 0.42, Math.max(...rows.map((r) => textW(r[spec.y], 12.5))) + 12);
    const valW = Math.max(...rows.map((r) => textW(xf(r[spec.x]), 12))) + 8;
    const top = refs.length ? 20 : 2;
    const rowH = 28;
    const H = top + rows.length * rowH + 4;
    const sx = linear(lo, hi, labelW + (lo < 0 ? valW : 0), W - valW);
    const svg = root(el, spec, W, H);
    rows.forEach((r, i) => {
      const v = r[spec.x];
      const y = top + i * rowH;
      const ctx = Array.isArray(spec.highlight) && !spec.highlight.includes(r[spec.y]);
      svg.append(node("text", { x: 0, y: y + 18, class: "c-cat" }, r[spec.y]));
      const rect = node("rect", { x: Math.min(sx(0), sx(v)), y: y + 5, width: Math.abs(sx(v) - sx(0)), height: 17, class: "c-mark" });
      rect.style.fill = ctx ? "var(--ctx)" : "var(--s1)";
      svg.append(rect);
      svg.append(node("text", { x: v < 0 ? sx(v) - 5 : sx(v) + 5, y: y + 18, "text-anchor": v < 0 ? "end" : "start", class: "c-val" }, xf(v)));
    });
    const zx = Math.round(sx(0)) + 0.5;
    svg.append(node("line", { x1: zx, x2: zx, y1: top, y2: H - 2, class: "c-zero" }));
    for (const r of refs) {
      const x = Math.round(sx(r.value)) + 0.5;
      svg.append(node("line", { x1: x, x2: x, y1: top, y2: H - 2, class: "c-ref" }));
      if (r.label) svg.append(node("text", { x, y: 12, "text-anchor": x > W * 0.7 ? "end" : "start", class: "c-reflabel" }, r.label));
    }
  }

  // Dot plot: one row per category, one dot per series, joined by a range line.
  function dot(el, spec, W) {
    const xf = fmt(spec.xFormat);
    const names = uniq(spec.data.map((r) => (spec.series ? r[spec.series] : "")));
    const map = colours(names, spec.highlight);
    let cats = uniq(spec.data.map((r) => r[spec.y]));
    if (spec.sort === "asc" || spec.sort === "desc") {
      const first = (c) => spec.data.find((r) => r[spec.y] === c && (spec.series ? r[spec.series] : "") === names[0])?.[spec.x] ?? 0;
      cats = cats.sort((a, b) => (spec.sort === "asc" ? first(a) - first(b) : first(b) - first(a)));
    }
    const vals = spec.data.map((r) => r[spec.x]).concat((spec.refs || []).map((r) => r.value));
    if (spec.zero) vals.push(0);
    const ticks = niceTicks(Math.min(...vals), Math.max(...vals), W < 480 ? 3 : 5);
    const labelW = Math.min(W * 0.42, Math.max(...cats.map((c) => textW(c, 12.5))) + 14);
    const direct = names.length <= 2;
    const edge = direct ? Math.max(...spec.data.map((r) => textW(xf(r[spec.x]), 12))) + 10 : 12;
    const top = 22;
    const rowH = 30;
    const H = top + cats.length * rowH + 4;
    const sx = linear(ticks[0], ticks.at(-1), labelW + edge, W - edge);
    if (spec.series) legend(el, map);
    const svg = root(el, spec, W, H);
    for (const t of ticks) {
      const x = Math.round(sx(t)) + 0.5;
      svg.append(node("line", { x1: x, x2: x, y1: top, y2: H - 2, class: t === 0 ? "c-zero" : "c-grid" }));
      svg.append(node("text", { x, y: 12, "text-anchor": "middle", class: "c-tick" }, xf(t)));
    }
    for (const r of spec.refs || []) {
      const x = Math.round(sx(r.value)) + 0.5;
      svg.append(node("line", { x1: x, x2: x, y1: top, y2: H - 2, class: "c-ref" }));
    }
    cats.forEach((c, i) => {
      const y = top + i * rowH + rowH / 2;
      const group = spec.data.filter((r) => r[spec.y] === c);
      const xs = group.map((r) => r[spec.x]);
      svg.append(node("text", { x: 0, y: y + 4, class: "c-cat" }, c));
      if (group.length > 1) svg.append(node("line", { x1: sx(Math.min(...xs)), x2: sx(Math.max(...xs)), y1: y, y2: y, class: "c-range" }));
      for (const r of group) {
        const name = spec.series ? r[spec.series] : "";
        const mark = node("circle", { cx: sx(r[spec.x]), cy: y, r: 6, class: "c-dot c-mark" });
        mark.style.fill = map.get(name).colour;
        svg.append(mark);
        hover(el, mark, String(c), [[name || spec.xLabel || spec.x, xf(r[spec.x])]]);
        if (direct) {
          const low = group.length > 1 && r[spec.x] === Math.min(...xs);
          svg.append(node("text", { x: sx(r[spec.x]) + (low ? -10 : 10), y: y + 4, "text-anchor": low ? "end" : "start", class: "c-val" }, xf(r[spec.x])));
        }
      }
    });
  }

  function scatter(el, spec, W) {
    const rows = spec.data;
    const xf = fmt(spec.xFormat);
    const tx = spec.xLog ? Math.log10 : (v) => v;
    const xv = rows.map((r) => r[spec.x]);
    const xt = spec.xLog ? logTicks(Math.min(...xv), Math.max(...xv)) : niceTicks(Math.min(...xv), Math.max(...xv), W < 480 ? 3 : 5);
    const names = uniq(rows.map((r) => (spec.series ? r[spec.series] : "")));
    const map = colours(names, spec.series ? spec.highlight : undefined);
    if (spec.series) legend(el, map);
    const f = cartesian(el, { ...spec, xLabel: spec.xLabel || spec.x, yLabel: spec.yLabel || spec.y }, W, {
      xDomain: [tx(xt[0]), tx(xt.at(-1))], xTicks: xt.map((t) => [tx(t), xf(t)]), xGrid: true,
      yValues: rows.map((r) => r[spec.y]), yZero: spec.zero === true, xPad: 0, right: 14,
    });
    const labelAll = spec.label && rows.length <= 12;
    for (const r of rows) {
      const name = spec.series ? r[spec.series] : "";
      const title = spec.label ? String(r[spec.label]) : String(name);
      const picked = Array.isArray(spec.highlight) && spec.highlight.includes(spec.series ? name : r[spec.label]);
      const cx = f.sx(tx(r[spec.x]));
      const cy = f.sy(r[spec.y]);
      const mark = node("circle", { cx, cy, r: 5, class: "c-dot c-mark" });
      mark.style.fill = !spec.series && Array.isArray(spec.highlight) && !picked ? "var(--ctx)" : map.get(name).colour;
      f.svg.append(mark);
      hover(el, mark, title, [[spec.xLabel || spec.x, xf(r[spec.x])], [spec.yLabel || spec.y, f.yf(r[spec.y])]]);
      if (spec.label && (labelAll || (!spec.series && picked))) {
        const end = cx > W * 0.75;
        f.svg.append(node("text", { x: cx + (end ? -9 : 9), y: cy + 4, "text-anchor": end ? "end" : "start", class: "c-note" }, r[spec.label]));
      }
    }
    overlays(f, spec, tx);
  }

  const RENDER = { line, column, bar, dot, scatter };

  function draw(el) {
    const W = Math.round(el.clientWidth);
    if (!W || W === el.__w) return;
    el.__w = W;
    for (const old of $$(":scope > svg, :scope > .legend, :scope > .chart-error", el)) old.remove();
    try {
      const render = RENDER[el.__spec.type];
      if (!render) throw new Error(`unknown chart type "${el.__spec.type}"`);
      render(el, el.__spec, W);
    } catch (err) {
      const msg = document.createElement("p");
      msg.className = "chart-error muted";
      msg.textContent = `Chart error: ${err.message}`;
      el.append(msg);
    }
  }

  const resize = typeof ResizeObserver === "function" ? new ResizeObserver((entries) => { for (const e of entries) draw(e.target); }) : null;

  function chart(el, spec) {
    if (typeof el === "string") el = document.querySelector(el);
    el.__spec = spec;
    el.__w = 0;
    el.classList.add("chart");
    resize?.observe(el);
    draw(el);
  }

  function initCharts() {
    for (const el of $$("[data-chart]")) {
      const src = el.querySelector('script[type="application/json"]');
      if (!src) continue;
      try { chart(el, JSON.parse(src.textContent)); } catch (err) { chart(el, { type: `invalid JSON (${err.message})` }); }
    }
  }

  function initTheme() {
    const html = document.documentElement;
    let stored = null;
    try { stored = localStorage.getItem("artifact-theme"); } catch { /* storage is unavailable on some file:// and sandboxed hosts */ }
    if (stored === "light" || stored === "dark") html.dataset.theme = stored;
    if (html.hasAttribute("data-no-theme-toggle")) return;
    const btn = document.createElement("button");
    btn.className = "theme-toggle";
    btn.type = "button";
    btn.textContent = "◐";
    btn.setAttribute("aria-label", "Toggle light or dark theme");
    btn.addEventListener("click", () => {
      const now = html.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      html.dataset.theme = now === "dark" ? "light" : "dark";
      try { localStorage.setItem("artifact-theme", html.dataset.theme); } catch { /* see above */ }
    });
    document.body.append(btn);
  }

  function initTabs() {
    for (const tabs of $$("[data-tabs]")) {
      const scope = tabs.closest("[data-tabs-scope]") || tabs.parentElement;
      const btns = $$("button[data-tab]", tabs);
      if (!btns.length) continue;
      const ids = btns.map((b) => b.dataset.tab);
      const panels = $$("[data-panel]", scope).filter((p) => ids.includes(p.dataset.panel));
      tabs.setAttribute("role", "tablist");
      const select = (id) => {
        for (const b of btns) {
          const on = b.dataset.tab === id;
          b.setAttribute("role", "tab");
          b.setAttribute("aria-selected", String(on));
          b.tabIndex = on ? 0 : -1;
        }
        for (const p of panels) p.hidden = p.dataset.panel !== id;
        tabs.dispatchEvent(new CustomEvent("tab", { bubbles: true, detail: { id } }));
      };
      btns.forEach((b, i) => {
        b.addEventListener("click", () => select(b.dataset.tab));
        b.addEventListener("keydown", (ev) => {
          const step = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
          if (!step) return;
          const next = btns[(i + step + btns.length) % btns.length];
          next.focus();
          select(next.dataset.tab);
        });
      });
      select((btns.find((b) => b.getAttribute("aria-selected") === "true") || btns[0]).dataset.tab);
    }
  }

  // data-on="1 3" shows on steps 1 and 3; data-on="2+" shows from step 2 onward.
  function setStep(rootEl, steps, index) {
    rootEl.dataset.step = String(index);
    steps.forEach((s, i) => s.classList.toggle("is-active", i === index));
    for (const n of $$("[data-on]", rootEl)) {
      const on = n.dataset.on.split(/[\s,]+/).some((t) => (t.endsWith("+") ? index >= Number(t.slice(0, -1)) : Number(t) === index));
      n.classList.toggle("is-on", on);
    }
    rootEl.dispatchEvent(new CustomEvent("step", { bubbles: true, detail: { index } }));
  }

  function initSteppers() {
    for (const el of $$(".stepper")) {
      const steps = $$(".step", el);
      if (!steps.length) continue;
      let index = 0;
      const nav = document.createElement("div");
      nav.className = "stepper-nav";
      const prev = document.createElement("button");
      const next = document.createElement("button");
      const count = document.createElement("span");
      prev.className = next.className = "btn";
      prev.type = next.type = "button";
      prev.textContent = "← Back";
      next.textContent = "Next →";
      nav.append(prev, count, next);
      steps.at(-1).after(nav);
      const go = (i) => {
        index = clamp(i, 0, steps.length - 1);
        prev.disabled = index === 0;
        next.disabled = index === steps.length - 1;
        count.textContent = `${index + 1} of ${steps.length}`;
        setStep(el, steps, index);
      };
      prev.addEventListener("click", () => go(index - 1));
      next.addEventListener("click", () => go(index + 1));
      go(0);
    }
  }

  function initScrolly() {
    for (const el of $$(".scrolly")) {
      const steps = $$(".step", el);
      if (!steps.length) continue;
      setStep(el, steps, 0);
      if (typeof IntersectionObserver !== "function") continue;
      const io = new IntersectionObserver((entries) => {
        for (const e of entries) if (e.isIntersecting) setStep(el, steps, steps.indexOf(e.target));
      }, { rootMargin: "-50% 0px -50% 0px" });
      for (const s of steps) io.observe(s);
    }
  }

  function initTables() {
    const key = (cell) => cell?.dataset.value ?? cell?.textContent.trim() ?? "";
    const number = (s) => Number(String(s).replace(/[,$%\s×x]/g, ""));
    for (const table of $$("table[data-sortable]")) {
      const body = table.tBodies[0];
      if (!body) continue;
      $$("thead th", table).forEach((th, col) => {
        th.addEventListener("click", () => {
          const asc = th.getAttribute("aria-sort") !== "ascending";
          const rows = Array.from(body.rows);
          const numeric = rows.every((r) => key(r.cells[col]) === "" || Number.isFinite(number(key(r.cells[col]))));
          rows.sort((a, b) => {
            const x = key(a.cells[col]);
            const y = key(b.cells[col]);
            const d = numeric ? number(x) - number(y) : x.localeCompare(y);
            return asc ? d : -d;
          });
          for (const other of $$("thead th", table)) other.removeAttribute("aria-sort");
          th.setAttribute("aria-sort", asc ? "ascending" : "descending");
          body.append(...rows);
        });
      });
    }
  }

  function initToc() {
    for (const nav of $$("nav[data-toc]")) {
      const list = document.createElement("ol");
      const used = new Set();
      for (const h of $$(".article h2")) {
        if (!h.id) {
          const base = h.textContent.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
          let id = base;
          for (let i = 2; used.has(id) || document.getElementById(id); i++) id = `${base}-${i}`;
          h.id = id;
        }
        used.add(h.id);
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = `#${h.id}`;
        link.textContent = h.textContent;
        item.append(link);
        list.append(item);
      }
      nav.classList.add("toc");
      nav.replaceChildren(list);
    }
  }

  function init() {
    initTheme();
    initToc();
    initTabs();
    initSteppers();
    initScrolly();
    initTables();
    initCharts();
  }

  window.Artifact = { chart, fmt };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
