// Scores the script shortlist, and Laya re-ranking it when Laya is running, against tests/fixtures/feature-requests.json.
//   node tests/skill-scope.match.eval.js [--verbose]
// Thresholds are chosen on the odd rows and reported on the even rows, so they are not scored on what picked them.
const path = require('node:path');
const c = require('../skills/meta/skill-scope.catalog.js');
const m = require('../skills/meta/skill-scope.match.js');
const { rows } = require('./fixtures/feature-requests.json');

const BASE = `http://127.0.0.1:${process.env.LAYA_PORT || '8000'}`;
const features = c.catalog(path.join(__dirname, '..'), c.loadPlain(path.join(__dirname, '..', 'skills', 'meta')));
const extra = m.loadExtra();
const verbose = process.argv.includes('--verbose');
const pct = (a, b) => `${a}/${b} (${Math.round((100 * a) / b)}%)`;

// One suggestion per request: the best candidate, if it clears the threshold.
function score(set, list, t) {
  let right = 0, wrong = 0, falses = 0, need = 0, none = 0;
  for (const r of set) {
    const top = list.get(r.prompt)[0];
    const said = top && top.score >= t ? top.name : null;
    if (r.want.length) { need++; if (said && r.want.includes(said)) right++; else if (said) wrong++; }
    else { none++; if (said) falses++; }
  }
  return { right, wrong, falses, need, none };
}

function report(label, list, thresholds) {
  const odd = rows.filter((_, i) => i % 2), even = rows.filter((_, i) => !(i % 2));
  const value = (t) => { const s = score(odd, list, t); return s.right - s.wrong - s.falses; };
  const t = thresholds.reduce((best, x) => (value(x) > value(best) ? x : best), thresholds[0]);
  for (const [name, set, th] of [['always suggest, all rows', rows, 0], [`threshold ${t}, unseen half`, even, t]]) {
    const s = score(set, list, th);
    console.log(`${label} | ${name}: right ${pct(s.right, s.need)}, wrong ${pct(s.wrong, s.need)}, suggested when nothing needed ${pct(s.falses, s.none)}`);
  }
}

async function laya(prompt, hits) {
  const questions = {};
  for (const h of hits) questions[h.name] = { type: 'noul', instructions: `Is the user asking for this: ${h.plain}?` };
  const r = await fetch(`${BASE}/v1/systemone/batch`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ states: [`Request: ${prompt}`], questions }),
  });
  const answers = (await r.json()).results[0].answers;
  return hits.map((h) => ({ ...h, score: answers[h.name]?.noul ?? 0 })).sort((a, b) => b.score - a.score);
}

(async () => {
  const need = rows.filter((r) => r.want.length);
  const script = new Map(rows.map((r) => [r.prompt, m.shortlist(r.prompt, features, extra, 10)]));
  for (const n of [1, 3, 5, 10]) console.log(`shortlist | a right feature in the top ${n}: ${pct(need.filter((r) => script.get(r.prompt).slice(0, n).some((h) => r.want.includes(h.name))).length, need.length)}`);
  report('script', script, [0, 4, 6, 8, 10, 12, 14, 16, 20]);
  if (verbose) for (const r of need) if (!script.get(r.prompt).slice(0, 5).some((h) => r.want.includes(h.name))) console.log('  not in top 5:', r.prompt);
  try { if (!(await fetch(`${BASE}/health`)).ok) throw new Error(); } catch { console.log('Laya not running: skipped'); return; }
  for (const n of [5, 10]) {
    const list = new Map();
    const times = [];
    for (const r of rows) {
      const hits = script.get(r.prompt).slice(0, n);
      const start = Date.now();
      list.set(r.prompt, hits.length ? await laya(r.prompt, hits) : []);
      if (hits.length) times.push(Date.now() - start);
    }
    times.sort((a, b) => a - b);
    console.log(`laya top ${n} | time per request: median ${times[times.length >> 1]} ms, 90th percentile ${times[Math.floor(times.length * 0.9)]} ms`);
    report(`laya top ${n}`, list, [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7]);
  }
})();
