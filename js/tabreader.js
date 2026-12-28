// Reads guitar tab out of a PDF whose notes are stored as text and lines, so the app can play it.
// It works on numbers and shapes only. Each bar is checked: its note lengths must add up to the time signature.
const REST = { 0xe4e3: 4, 0xe4e4: 2, 0xe4e5: 1, 0xe4e6: 0.5, 0xe4e7: 0.25, 0xe4e8: 0.125 };
const FLAG = { 0xe240: 1, 0xe241: 1, 0xe242: 2, 0xe243: 2, 0xe244: 3, 0xe245: 3 };
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];

// Every character and shape on the page, with its position.
async function shapes(page, OPS) {
  const list = await page.getOperatorList(), chars = [], strokes = [], fills = [];
  let ctm = [1, 0, 0, 1, 0, 0], tm = ctm, x = 0, size = 1, spacing = 0, lead = 0, lx = 0, ly = 0; const stack = [];
  list.fnArray.forEach((f, i) => {
    const a = list.argsArray[i];
    if (f === OPS.save) stack.push(ctm); else if (f === OPS.restore) ctm = stack.pop() || ctm;
    else if (f === OPS.transform) ctm = mul(ctm, a);
    else if (f === OPS.beginText) { tm = [1, 0, 0, 1, 0, 0]; x = lx = ly = 0; }
    else if (f === OPS.setTextMatrix) { tm = [...(a.length === 1 ? a[0] : a)]; x = lx = ly = 0; }
    else if (f === OPS.setFont) size = a[1]; else if (f === OPS.setCharSpacing) spacing = a[0]; else if (f === OPS.setLeading) lead = a[0];
    else if (f === OPS.moveText || f === OPS.setLeadingMoveText) { lx += a[0]; ly += a[1]; x = lx; }
    else if (f === OPS.nextLine) { ly -= lead; x = lx; }
    else if (f === OPS.showText) {
      for (const g of a[0]) {
        if (typeof g === 'number') { x -= (g * size) / 1000; continue; }
        if (!g) continue;
        const m = mul(ctm, mul(tm, [1, 0, 0, 1, x, ly])), w = (g.width * size) / 1000, k = Math.hypot(m[0], m[1]);
        if (g.unicode && g.unicode.trim()) chars.push({ c: g.unicode, code: g.unicode.codePointAt(0), x: m[4], y: m[5], w: w * k, size: size * k });
        x += w + spacing;
      }
    } else if (f === OPS.constructPath) {
      const b = a[2]; if (!b) return;
      const p = [[b[0], b[1]], [b[2], b[3]]].map(([u, v]) => [ctm[0] * u + ctm[2] * v + ctm[4], ctm[1] * u + ctm[3] * v + ctm[5]]);
      const s = { x0: Math.min(p[0][0], p[1][0]), x1: Math.max(p[0][0], p[1][0]), y0: Math.min(p[0][1], p[1][1]), y1: Math.max(p[0][1], p[1][1]), n: a[1]?.[0]?.length || 0 };
      if (a[0] === OPS.stroke) strokes.push(s); else if (a[0] === OPS.fill || a[0] === OPS.eoFill) fills.push(s);
    }
  });
  return { chars, strokes, fills };
}

// Six evenly spaced lines with the same ends are one bar of tab.
function findBars(strokes) {
  const groups = new Map();
  for (const s of strokes) if (s.y1 - s.y0 < 0.6 && s.x1 - s.x0 > 60) { const k = Math.round(s.x0) + ':' + Math.round(s.x1); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s.y0); }
  const bars = [];
  for (const [k, ys0] of groups) {
    const ys = [...new Set(ys0.map((y) => Math.round(y * 10) / 10))].sort((a, b) => b - a), [x0, x1] = k.split(':').map(Number);
    for (let i = 0; i + 5 < ys.length;) {
      const g = ys[i] - ys[i + 1];
      if ([1, 2, 3, 4].every((j) => Math.abs(ys[i + j] - ys[i + j + 1] - g) < g * 0.05)) { bars.push({ x0, x1, top: ys[i], low: ys[i + 5], g }); i += 6; } else i++;
    }
  }
  // Lines from separate rows can also be evenly spaced down the page. Real tab has the closest lines, so drop anything much wider.
  const least = Math.min(...bars.map((b) => b.g)), real = bars.filter((b) => b.g < least * 1.6);
  return real.sort((a, b) => (Math.abs(a.top - b.top) > a.g ? b.top - a.top : a.x0 - b.x0));
}

function readBar(bar, all, state) {
  const { g, x0, x1, top, low } = bar, inX = (o) => o.x >= x0 - g * 0.3 && o.x < x1 - g * 0.05;
  const chars = all.chars.filter((c) => inX(c) && c.y > low - g * 4 && c.y < top + g * 3);
  // Time signature: two numbers, one above the other. At the end of a line it only announces the next bar.
  const frets = [], digits = chars.filter((c) => /[\dX()]/.test(c.c) && c.size > g * 0.95 && c.size < g * 1.5).map((c) => ({ ...c, mid: c.y + c.size * 0.355 })).sort((a, b) => a.x - b.x);
  for (const c of digits) {
    const line = Math.round((top - c.mid) / g); if (line < 0 || line > 5 || Math.abs(top - line * g - c.mid) > g * 0.3) continue;
    const last = frets.findLast((f) => f.string === line + 1);
    if (last && c.x - last.x1 < g * 0.18) { last.text += c.c; last.x1 = c.x + c.w; } else frets.push({ string: line + 1, text: c.c, x: c.x, x1: c.x + c.w });
  }
  const sig = chars.filter((c) => c.code >= 0xe080 && c.code <= 0xe089 && c.y > low - g && c.y < top + g).sort((a, b) => a.x - b.x);
  const first = Math.min(...frets.map((f) => f.x), Infinity);
  const lead = sig.filter((c) => c.x < first && c.x < x0 + (x1 - x0) * 0.6), head = lead.filter((c) => c.x - lead[0].x < g * 1.4), mid = (top + low) / 2;
  if (head.length > 1) { const num = (up) => Number(head.filter((c) => c.y + g * 0.02 > mid - g * 0.3 === up).map((c) => c.code - 0xe080).join('')); const a = num(true), b = num(false); if (a && b) state.time = [a, b]; }
  const want = (state.time[0] * 4) / state.time[1];
  // Stems hang under the tab. Beams, flags and dots on a stem give the length.
  const stems = all.strokes.filter((s) => s.x1 - s.x0 < 1 && s.x0 > x0 && s.x0 < x1 && s.y1 < low - g * 0.2 && s.y1 > low - g * 1.95 && s.y1 - s.y0 > g * 0.6 && s.y1 - s.y0 < g * 3.2)
    .map((s) => ({ x: s.x0, y0: s.y0, y1: s.y1, h: s.y1 - s.y0 })).sort((a, b) => a.x - b.x).filter((s, i, l) => !i || s.x - l[i - 1].x > g * 0.1);
  const beams = all.fills.filter((f) => f.y1 - f.y0 < g * 0.9 && f.x1 > x0 && f.x0 < x1 && f.y1 < low - g * 0.75 && f.y1 > low - g * 4 && f.n < 16);
  const events = [];
  for (const s of stems) {
    const n = beams.filter((b) => b.x0 - 3 <= s.x && b.x1 + 3 >= s.x && b.y1 > s.y0 - g * 0.2 && b.y0 < s.y1).length;
    const flag = chars.find((c) => FLAG[c.code] && Math.abs(c.x - s.x) < g * 0.35 && c.y < low);
    let len = s.h < g * 1.4 && !n && !flag ? 2 : 1 / 2 ** (n || (flag ? FLAG[flag.code] : 0));
    const dots = chars.filter((c) => c.code === 0xe1e7 && c.y < low && c.x > s.x && c.x - s.x < g * 1.1).length;
    len *= dots ? 2 - 1 / 2 ** dots : 1;
    // A small flag is a grace note: a quick extra note that takes no time of its own.
    const grace = !!flag && flag.size < g * 2.2;
    events.push({ x: s.x, len: grace ? 0 : len, grace, notes: [] });
  }
  for (const c of chars) if (REST[c.code] && c.y > low - g && c.y < top + g) { const dots = chars.filter((d) => d.code === 0xe1e7 && d.y > low && d.x > c.x && d.x - c.x < g * 1.6).length; events.push({ x: c.x + g * 0.3, len: c.code === 0xe4e3 ? want : REST[c.code] * (dots ? 1.5 : 1), rest: true, notes: [] }); }
  for (const f of frets) {
    const cx = (f.x + f.x1) / 2, text = f.text.replace(/[()]/g, ''); let e = events.filter((v) => !v.rest).reduce((m, v) => (!m || Math.abs(v.x - cx) < Math.abs(m.x - cx) ? v : m), null);
    if (!e || Math.abs(e.x - cx) > g * 0.75) { e = events.find((v) => v.bare && Math.abs(v.x - cx) < g * 0.75); if (!e) { e = { x: cx, len: 4, bare: true, notes: [] }; events.push(e); } }
    e.notes.push({ string: f.string, fret: text === 'X' ? null : Number(text), dead: text === 'X', x0: f.x, x1: f.x1, held: f.text.includes('(') });
  }
  for (const v of events.filter((e) => e.grace)) for (const c of chars) {
    const mid = c.y + c.size * 0.355, line = Math.round((top - mid) / g);
    if (/\d/.test(c.c) && c.size > g * 0.5 && c.size <= g * 0.95 && Math.abs(c.x + c.w / 2 - v.x) < g * 0.6 && line >= 0 && line <= 5 && Math.abs(top - line * g - mid) < g * 0.3) v.notes.push({ string: line + 1, fret: Number(c.c), dead: false, x0: c.x, x1: c.x + c.w, held: false });
  }
  events.sort((a, b) => a.x - b.x);
  // Tuplets with a bracket: a number under the stems with a line on each side, which shows the notes it covers.
  const flats = all.strokes.filter((s) => s.y1 - s.y0 < 1 && s.y0 < low - g * 1.5 && s.y0 > low - g * 6);
  for (const c of all.chars) {
    if (!/[3567]/.test(c.c) || c.code > 255 || !inX(c) || c.y > low - g * 1.5 || c.y < low - g * 6) continue;
    const level = flats.filter((s) => s.y0 > c.y - g * 0.2 && s.y0 < c.y + c.size), n = Number(c.c);
    const l = level.find((s) => s.x1 <= c.x + 2 && c.x - s.x1 < g * 0.8), r = level.find((s) => s.x0 >= c.x + c.w - 2 && s.x0 - c.x - c.w < g * 0.8);
    if (l && r) for (const e of events) if (!e.tup && e.x > l.x0 - g * 0.5 && e.x < r.x1 + g * 0.5) { e.len *= n === 3 ? 2 / 3 : 4 / n; e.tup = n; }
  }
  // Tuplets: a small number under or over a group.
  for (const c of chars) {
    const n = c.code >= 0xe880 && c.code <= 0xe889 ? c.code - 0xe880 : 0; if (n !== 3 && n !== 6 && n !== 5) continue;
    const cx = c.x + c.w / 2, near = beams.filter((b) => b.x0 - g < cx && b.x1 + g > cx).sort((a, b) => b.x1 - b.x0 - (a.x1 - a.x0))[0];
    const group = near ? events.filter((e) => e.x >= near.x0 - 4 && e.x <= near.x1 + 4) : [...events].sort((a, b) => Math.abs(a.x - cx) - Math.abs(b.x - cx)).slice(0, n);
    for (const e of group) if (!e.tup) { e.len *= n === 3 ? 2 / 3 : n === 6 ? 2 / 3 : 4 / 5; e.tup = n; }
  }
  if (!events.length) events.push({ x: (x0 + x1) / 2, len: want, rest: true, notes: [] }); // an empty bar is a bar of silence
  const total = (l) => l.reduce((t, e) => t + e.len, 0), sum = total(events), done = { ...bar, time: [...state.time], want, sum, ok: Math.abs(sum - want) < 0.01, events, seen: frets.length };
  const both = done.ok ? null : twoParts(bar, all, chars, events, want, total);
  return both ? { ...done, sum: want, ok: true, events: both } : done;
}

// Two parts at once: one has its stems above the tab, the other below. Each part must fill the bar by itself.
// Gives one list of events in the order they sound, or null when the bar is not written this way.
function twoParts({ g, x0, x1, top }, all, chars, events, want, total) {
  const stems = all.strokes.filter((s) => s.x1 - s.x0 < 1 && s.x0 > x0 && s.x0 < x1 && s.y0 > top + g * 0.2 && s.y0 < top + g * 1.95 && s.y1 - s.y0 > g * 0.6 && s.y1 - s.y0 < g * 3.2);
  if (!stems.length) return null;
  const beams = all.fills.filter((f) => f.y1 - f.y0 < g * 0.9 && f.x1 > x0 && f.x0 < x1 && f.y0 > top + g && f.y0 < top + g * 4 && f.n < 16), upper = [], lower = [], rests = events.filter((e) => e.rest);
  for (const e of events) {
    if (e.rest) continue;
    const s = e.bare && stems.find((v) => Math.abs(v.x0 - e.x) < g * 0.75); if (!s) { if (e.bare) return null; lower.push(e); continue; }
    const n = beams.filter((b) => b.x0 - 3 <= s.x0 && b.x1 + 3 >= s.x0 && b.y1 > s.y0 && b.y0 < s.y1 + g * 0.2).length, flag = chars.find((c) => FLAG[c.code] && c.y > top && Math.abs(c.x - s.x0) < g * 0.35);
    const dots = chars.filter((c) => c.code === 0xe1e7 && c.y > top && c.x > s.x0 && c.x - s.x0 < g * 1.1).length;
    upper.push({ ...e, bare: false, len: (s.y1 - s.y0 < g * 1.4 && !n && !flag ? 2 : 1 / 2 ** (n || (flag ? FLAG[flag.code] : 0))) * (dots ? 2 - 1 / 2 ** dots : 1) });
  }
  const flats = all.strokes.filter((s) => s.y1 - s.y0 < 1 && s.y0 > top + g * 1.5 && s.y0 < top + g * 6), groups = [];
  for (const c of all.chars) {
    if (!/[3567]/.test(c.c) || c.code > 255 || c.x < x0 || c.x > x1 || c.y < top + g * 1.5 || c.y > top + g * 6) continue;
    const level = flats.filter((s) => s.y0 > c.y - g * 0.2 && s.y0 < c.y + c.size), l = level.find((s) => s.x1 <= c.x + 2 && c.x - s.x1 < g * 0.8), r = level.find((s) => s.x0 >= c.x + c.w - 2 && s.x0 - c.x - c.w < g * 0.8);
    if (l && r) groups.push({ from: l.x0 - g * 0.5, to: r.x1 + g * 0.5, by: Number(c.c) === 3 ? 2 / 3 : 4 / Number(c.c) });
  }
  // A rest belongs to whichever part it completes.
  const line = (l) => l.sort((a, b) => a.x - b.x), fills = (l) => Math.abs(total(l) - want) < 0.01;
  for (let pick = 0; pick < 2 ** Math.min(rests.length, 6); pick++) {
    const mine = (i) => !(pick >> i & 1), high = line([...upper, ...rests.filter((_, i) => mine(i))]).map((e) => { const t = groups.find((q) => e.x > q.from && e.x < q.to); return t ? { ...e, len: e.len * t.by } : e; }), low = line([...lower, ...rests.filter((_, i) => !mine(i))]);
    if (!fills(high) || (low.length && !fills(low))) continue;
    const at = new Map();
    for (const part of [low, high]) { let t = 0; for (const e of part) { const k = Math.round(t * 1000), was = at.get(k); t += e.len; if (e.grace) continue; if (!was || was.rest) at.set(k, { ...e, notes: [...e.notes] }); else if (!e.rest) was.notes.push(...e.notes); } }
    const keys = [...at.keys()].sort((a, b) => a - b).filter((k, i) => !i || !at.get(k).rest);
    return keys.map((k, i) => ({ ...at.get(k), len: ((keys[i + 1] ?? want * 1000) - k) / 1000 }));
  }
  return null;
}

// A curve joins two notes on one string: the same fret means keep holding, a different one is a hammer-on or pull-off.
// A short slanted line between two notes is a slide.
function joinNotes(bars, all) {
  const flat = bars.flatMap((b) => b.events.flatMap((e) => e.notes.map((n) => ({ n, b, y: b.top - (n.string - 1) * b.g }))));
  const row = (b) => Math.round(b.top), pairs = [];
  for (let s = 1; s <= 6; s++) { const on = flat.filter((f) => f.n.string === s); on.forEach((f, i) => { const p = on[i - 1]; if (p) pairs.push({ a: p, z: f, split: row(p.b) !== row(f.b) }); }); }
  // Tall narrow curves are brackets around quiet notes, not ties.
  const bent = all.fills.filter((f) => f.n === 18), tall = (f) => f.x1 - f.x0 < (bars[0]?.g || 0) && f.y1 - f.y0 > (f.x1 - f.x0) * 1.2, curves = bent.filter((f) => !tall(f));
  for (const c of bent.filter(tall)) for (const { n, b, y } of flat) if (y > c.y0 && y < c.y1 && ((c.x1 <= n.x0 + b.g * 0.2 && n.x0 - c.x1 < b.g * 0.5))) n.held = true;
  const slants = all.strokes.filter((s) => s.x1 - s.x0 > 4 && s.y1 - s.y0 > 2);
  const fits = (c, { a, z, split }) => {
    const g = z.b.g, near = c.y1 > z.y - g * 1.1 && c.y0 < z.y + g * 1.5 && c.y0 > z.y - g * 1.3; if (!near) return false;
    const end = c.x1 > z.n.x0 - g * 0.9 && c.x1 < z.n.x1 + g * 0.4;
    // A note held through several beats has a chain of ties, so the last curve can start well after the note itself.
    const chain = z.n.held && a.n.fret === z.n.fret;
    return split ? end && c.x0 > z.b.x0 - g && c.x1 - c.x0 < g * 4 : end && c.x0 > a.n.x0 - g * 0.4 && (chain || c.x0 < a.n.x1 + g * 0.9);
  };
  for (const c of curves) {
    const best = pairs.filter((p) => fits(c, p)).sort((p, q) => (p.a.n.fret === p.z.n.fret ? 0 : 1) - (q.a.n.fret === q.z.n.fret ? 0 : 1) || Math.abs((c.y0 + c.y1) / 2 - p.z.y) - Math.abs((c.y0 + c.y1) / 2 - q.z.y))[0];
    if (!best) continue;
    if (best.a.n.fret === best.z.n.fret) best.z.n.tied = true; else if (!best.split) best.z.n.soft = true;
  }
  for (const s of slants) { const p = pairs.find(({ a, z, split }) => !split && a.n.fret !== z.n.fret && s.x0 > a.n.x0 && s.x1 < z.n.x1 && (s.y0 + s.y1) / 2 > z.y - z.b.g * 0.6 && (s.y0 + s.y1) / 2 < z.y + z.b.g * 0.6); if (p) { p.z.n.soft = true; p.z.n.from = p.a.n.fret; } }
}

export async function readTab(doc, OPS) {
  const state = { time: [4, 4] }, bars = []; let tempo = null, tuning = null, capo = 0, swing = false;
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), all = await shapes(page, OPS), found = findBars(all.strokes);
    if (n === 1) {
      const text = [...all.chars].map((c) => c.c).join('');
      // The first tempo on the page, top line first.
      for (const q of all.chars.filter((c) => c.c === '=').sort((a, b) => (Math.abs(a.y - b.y) > a.size ? b.y - a.y : a.x - b.x))) {
        const t = all.chars.filter((c) => Math.abs(c.y - q.y) < 2 && c.x > q.x && c.x < q.x + q.size * 4).sort((a, b) => a.x - b.x).map((c) => c.c).join('').match(/^\d{2,3}/);
        if (t) { tempo = Number(t[0]); break; }
      }
      const u = /Tuning:((?:[A-G][#b♯♭]?){6})/.exec(text); if (u) tuning = u[1].match(/[A-G][#b♯♭]?/g);
      const codes = new Set(all.chars.map((c) => c.code)); swing = codes.has(0xe1f0) && codes.has(0xe1ff) && codes.has(0xe1d7); // two eighths = long, short
      const k = /Capo\D{0,12}(\d{1,2})/i.exec(text); if (k) capo = Number(k[1]);
    }
    const here = found.map((b) => ({ page: n, ...readBar(b, all, state) }));
    // A new tempo is written over the bar where it starts: a small note, an equals sign and a number.
    for (const b of here) {
      const q = all.chars.find((c) => c.c === '=' && c.x > b.x0 - b.g && c.x < b.x1 && c.y > b.top + b.g * 0.4 && c.y < b.top + b.g * 4.5 && all.chars.some((m) => m.code === 0xeca5 && Math.abs(m.y - c.y) < b.g && c.x > m.x && c.x - m.x < b.g * 2));
      const t = q && all.chars.filter((c) => Math.abs(c.y - q.y) < 2 && c.x > q.x && c.x < q.x + q.size * 4).sort((c, d) => c.x - d.x).map((c) => c.c).join('').match(/^\d{2,3}/);
      if (t) state.tempo = Number(t[0]);
      b.tempo = state.tempo || null;
    }
    joinNotes(here, all);
    const view = page.getViewport({ scale: 1 }), at = (x, y) => { const [u, v] = view.convertToViewportPoint(x, y); return [u / view.width, v / view.height]; };
    for (const b of here) { const [l, t] = at(b.x0, b.top + b.g), [r, m] = at(b.x1, b.low - b.g * 2.2); b.box = { l, t, r, b: m }; for (const e of b.events) e.at = at(e.x, 0)[0]; }
    bars.push(...here);
    if (n >= 4 && !bars.some((b) => b.ok && b.seen)) break; // not a tab this can read, so do not work through a whole book
  }
  const full = bars.filter((b) => b.seen), good = full.filter((b) => b.ok).length;
  return { bars, tempo, tuning, capo, swing, playable: full.length >= 4 && good / full.length >= 0.9 };
}
export { shapes };

// What the player needs. Every beat is cut in 24, which fits eighths, sixteenths and triplets.
const PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, STANDARD = [40, 45, 50, 55, 59, 64];
export function tabSong(tab) {
  const open = {};
  STANDARD.forEach((m, i) => {
    let p = m; const t = tab.tuning && tab.tuning[i];
    if (t) { const pc = PITCH[t[0]] + (/[#\u266f]/.test(t) ? 1 : /.[b\u266d]/.test(t) ? -1 : 0); p = m + ((((pc - m) % 12) + 18) % 12) - 6; }
    open[6 - i] = p + tab.capo;
  });
  // The tempo shown is the one used for most of the song. Bars with another tempo play that much faster or slower.
  const beats = {}; for (const b of tab.bars) if (b.tempo) beats[b.tempo] = (beats[b.tempo] || 0) + b.want;
  const usual = Number(Object.keys(beats).sort((a, b) => beats[b] - beats[a])[0]) || tab.tempo || 90;
  const eighths = tab.bars.every((b) => b.time[1] === 8 && b.time[0] === 6);
  const bars = tab.bars.map((b) => {
    const slots = Math.round(b.want * 24), steps = Array(slots).fill(null), fit = b.ok || !b.sum ? 1 : b.want / b.sum; let t = 0;
    for (const e of b.events) {
      const i = Math.max(0, Math.min(slots - 1, Math.round(t * 24) - (e.grace ? 2 : 0))); t += e.len * fit;
      if (e.grace && (steps[i] || !e.notes.length)) continue;
      const live = e.notes.filter((n) => !n.dead && !n.tied), dead = e.notes.length > 0 && e.notes.every((n) => n.dead);
      if (dead) steps[i] = { slap: true, notes: [], vel: 0.6, at: e.at };
      else if (e.rest) steps[i] = { hush: true, notes: [], at: e.at };
      else steps[i] = { up: false, spread: live.length >= 3 ? 0.012 : 0, vel: (live.length >= 3 ? 0.55 : live.length === 2 ? 0.7 : 0.85) * (i ? 1 : 1.1), at: e.at,
        notes: live.map((n) => ({ string: n.string, fret: n.fret, midi: open[n.string] + n.fret, soft: !!n.soft, gain: n.held ? 0.6 : 1, slideFrom: n.from === undefined ? null : open[n.string] + n.from })) };
    }
    return { beats: eighths ? 2 : b.want, slots, swing: tab.swing, rate: (b.tempo || usual) / usual, steps };
  });
  // In 6/8 the player counts two slow beats to a bar.
  return { song: { compound: eighths, bars }, tempo: Math.max(30, Math.min(200, Math.round(usual * (eighths ? 2 / 3 : 1)))) };
}
