// Spoken persona for the narrate add-on: when a persona is chosen, a LOCAL model rewrites each piece of a reply in that voice
// right before it is spoken; with no persona the text is spoken verbatim. The session text is never touched and no Claude
// tokens are spent: this runs in the detached speech worker, after the reply has already been shown.
// Fails open: no model answering, a slow model, or a rewrite that changes a number or a name all fall back to the original text.
// Plain Node, no dependencies; the model is a local Ollama server (default http://127.0.0.1:11434).
import fs = require('node:fs');
import os = require('node:os');
import path = require('node:path');
import crypto = require('node:crypto');

const HOME = path.join(os.homedir(), '.claude');

export interface Persona { text: string; name: string }
export interface Opts { url?: string; model?: string; timeoutMs?: number; fetch?: (url: string, init?: any) => Promise<any> }

const RULES = 'Rewrite for speech only: keep every fact, number, name, path and instruction exactly; add nothing; never longer than the original; plain sentences, no lists, no markdown, no emoji. Output only the rewritten text.';

const read = (f: string): any => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const GENDERS = ['female', 'male'];
const LEVELS = ['novice', 'mid', 'pro'];

// The persona chosen with the personality add-on (~/.claude/personality.json), or null when it is off.
export function activePersona(home: string = HOME): Persona | null {
  const c = read(path.join(home, 'personality.json'));
  if (!c) return null;
  const file = c.custom === true ? 'custom.md' : GENDERS.includes(c.gender) && LEVELS.includes(c.level) ? `${c.gender}-${c.level}.md` : '';
  if (!file) return null;
  const dirs = [path.join(home, 'personas'), path.join(home, 'skills', 'personality', 'personas'), path.join(__dirname, '..', 'personality', 'personas'), path.join(__dirname, 'personality.personas')];
  for (const d of dirs) {
    try {
      const text = fs.readFileSync(path.join(d, file), 'utf8').trim();
      if (text) return { text, name: file.replace(/\.md$/, '') };
    } catch { /* next folder */ }
  }
  return null;
}

const nums = (s: string): string[] => s.match(/\d+(?:[.,]\d+)?/g) || [];
const idents = (s: string): string[] => (s.match(/[A-Za-z0-9_]+(?:[._/\\][A-Za-z0-9_]+)+|[a-z]+[A-Z][A-Za-z0-9]*/g) || []).filter((t) => t.length >= 3);

// A rewrite is only used when it keeps every number and identifier-like token and stays about the same size.
export function faithful(orig: string, out: string): boolean {
  if (!out || !out.trim()) return false;
  const ratio = out.length / Math.max(1, orig.length);
  if (ratio < 0.4 || ratio > 1.4) return false;
  const low = out.toLowerCase();
  return nums(orig).every((n) => out.includes(n)) && idents(orig).every((t) => low.includes(t.toLowerCase()));
}

const tidy = (s: string): string => s.replace(/[*_`#>]+/g, '').replace(/\s*\n+\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();

async function pickModel(url: string, f: NonNullable<Opts['fetch']>, timeoutMs: number): Promise<string | null> {
  try {
    const r = await f(`${url}/api/tags`, { signal: AbortSignal.timeout(Math.min(timeoutMs, 3000)) });
    const j: any = await r.json();
    const names: string[] = (j.models || []).map((m: any) => String(m.name));
    return names.find((n) => /instruct|qwen|llama|phi|gemma|mistral/i.test(n) && !/embed|vision|vl/i.test(n)) || names[0] || null;
  } catch { return null; }
}

// One piece of speech text rewritten in the persona's voice, or null to speak the original.
export async function restyle(piece: string, persona: Persona, o: Opts = {}): Promise<string | null> {
  const f = o.fetch || (globalThis as any).fetch;
  if (!f) return null;
  const url = (o.url || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  const timeoutMs = o.timeoutMs || 20000;
  const model = o.model || (await pickModel(url, f, timeoutMs));
  if (!model) return null;
  const prompt = `${persona.text}\n\n${RULES}\n\nText:\n${piece}\n\nRewritten:`;
  try {
    const r = await f(`${url}/api/generate`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({ model, prompt, stream: false, options: { temperature: 0.3, num_predict: Math.max(64, Math.round(piece.length / 2)) } }),
    });
    if (!r.ok) return null;
    const j: any = await r.json();
    const out = tidy(String(j.response || ''));
    return faithful(piece, out) ? out : null;
  } catch { return null; }
}

// restyle with a small on-disk cache so a replay does not run the model again
const CACHE = path.join(HOME, 'narrate-persona-cache.json');
export async function restyleCached(piece: string, persona: Persona, o: Opts = {}): Promise<string | null> {
  const key = crypto.createHash('sha1').update(persona.name + '\0' + persona.text + '\0' + piece).digest('hex');
  const cache: Record<string, string> = read(CACHE) || {};
  if (cache[key]) return cache[key];
  const out = await restyle(piece, persona, o);
  if (out) {
    const keys = Object.keys(cache);
    if (keys.length >= 60) for (const k of keys.slice(0, keys.length - 59)) delete cache[k];
    cache[key] = out;
    try { fs.mkdirSync(HOME, { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify(cache)); } catch { /* cache is optional */ }
  }
  return out;
}
