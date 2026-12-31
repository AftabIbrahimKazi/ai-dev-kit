// Script shortlist for the feature catalog: which features might do what a request asks, by word overlap. Rare words count
// for more (IDF), and a hit in a name or trigger word counts for more than one in a long description. No model, no network.
//
//   node skill-scope.match.js [-n 5] <request words...>
//
// Exit codes: 0 done (no lines = nothing matches), 2 no request given.

import * as fs from 'node:fs';
import * as path from 'node:path';
import type * as CatalogModule from './skill-scope.catalog';
import type { Feature } from './skill-scope.catalog';

const STOP = new Set(('a an and any are as at be before by can could do does for from has have how i if in into is it its just me my no not now of off on one or our out ' +
  'please so some that the their them then there these this those to too up us use used using want was we what when where which who why will with would you your ' +
  'add make change get put set need new feature project file kit claude skill mod command load trigger user').split(' '));

export function words(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? [])
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w.replace(/s$/, '')));
}

export interface Hit { name: string; score: number; plain: string }

export function shortlist(request: string, features: Feature[], extra: Record<string, string[]> = {}, n = 5): Hit[] {
  const docs = features.map((f) => {
    const weight = new Map<string, number>();
    const put = (text: string, w: number): void => { for (const t of words(text)) weight.set(t, Math.max(weight.get(t) ?? 0, w)); };
    put(f.about, 1);
    put(f.plain, 2);
    put([f.name, ...(extra[f.name] ?? [])].join(' '), 3);
    return { f, weight };
  });
  const seen = new Map<string, number>();
  for (const d of docs) for (const t of d.weight.keys()) seen.set(t, (seen.get(t) ?? 0) + 1);
  const asked = [...new Set(words(request))];
  return docs
    .map(({ f, weight }) => ({ name: f.name, plain: f.plain, score: asked.reduce((s, t) => s + (weight.get(t) ?? 0) * Math.log(docs.length / (seen.get(t) ?? docs.length)), 0) }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, n);
}

// Installed, companions lose the skill prefix; in the library they keep it.
const sibling = (installed: string, library: string): string => path.join(__dirname, fs.existsSync(path.join(__dirname, installed)) ? installed : library);

export function loadExtra(): Record<string, string[]> {
  try {
    const t = JSON.parse(fs.readFileSync(sibling('triggers.json', 'skill-scope.triggers.json'), 'utf8')) as { skills: Record<string, string[] | { triggers: string[] }> };
    return Object.fromEntries(Object.entries(t.skills).map(([k, v]) => [k, Array.isArray(v) ? v : v.triggers]));
  } catch { return {}; }
}

function main(): void {
  const args = process.argv.slice(2);
  let n = 5;
  const i = args.indexOf('-n');
  if (i >= 0) { n = Number(args[i + 1]) || 5; args.splice(i, 2); }
  if (!args.length) { console.error('usage: node skill-scope.match.js [-n 5] <request words...>'); process.exitCode = 2; return; }
  const c = require(sibling('catalog.js', 'skill-scope.catalog.js')) as typeof CatalogModule;
  const up = path.basename(__dirname) === 'skill-scope' ? ['..', '..', '..'] : ['..', '..'];
  for (const h of shortlist(args.join(' '), c.catalog(path.join(__dirname, ...up), c.loadPlain()), loadExtra(), n)) console.log(`${h.name}\t${h.score.toFixed(1)}\t${h.plain}`);
}

if (require.main === module) main();
