#!/usr/bin/env node
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

interface Feature { skill: string; keys: string[]; use: string }

const FEATURES: Feature[] = [
  { skill: 'test-run', keys: ['UNIFIED_API_KEY'], use: 'run tests with it (free router condenses failures)' },
  { skill: 'web-search', keys: ['UNIFIED_API_KEY'], use: 'quick web searches' },
  { skill: 'web-digest', keys: ['UNIFIED_API_KEY'], use: 'questions about one public URL' },
  { skill: 'kaggle', keys: ['KAGGLE_API_KEY', 'KAGGLE_API_TOKEN'], use: 'run a finished plan on a free GPU' },
  { skill: 'mcp-manager', keys: ['GEMINI_API_KEY', 'CLOUDFLARE_API_TOKEN', 'STITCH_API_KEY'], use: 'image generation and design tools' },
];

export function configuredKeys(env: NodeJS.ProcessEnv, envText: string): Set<string> {
  const out = new Set<string>();
  for (const [k, v] of Object.entries(env)) if (v) out.add(k);
  for (const line of envText.split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*["']?[^"'\s#]/.exec(line);
    if (m) out.add(m[1]);
  }
  return out;
}

export function backendsLine(keys: Set<string>, installed: string[], archived: string[]): string {
  const parts: string[] = [];
  for (const f of FEATURES) {
    if (!f.keys.some((k) => keys.has(k))) continue;
    if (installed.includes(f.skill)) parts.push(`${f.skill}: ${f.use}`);
    else if (archived.includes(f.skill)) parts.push(`${f.skill} (archived, /archive restore ${f.skill}): ${f.use}`);
  }
  return parts.length ? `Kit backends configured here; prefer them when the task fits. ${parts.join('; ')}.` : '';
}

function read(file: string): string {
  try { return fs.readFileSync(file, 'utf8'); } catch { return ''; }
}

function main(): void {
  const root = path.resolve(__dirname, '..', '..', '..');
  let manifest: { skills?: object; archived?: object } = {};
  try { manifest = JSON.parse(read(path.join(root, '.ai-dev-kit.json'))); } catch { return; }
  const home = process.env.AI_DEV_KIT_HOME || os.homedir();
  const keys = configuredKeys(process.env, read(path.join(home, '.ai-dev-kit', '.env')));
  const line = backendsLine(keys, Object.keys(manifest.skills ?? {}), Object.keys(manifest.archived ?? {}));
  if (!process.argv.includes('--antigravity')) { if (line) console.log(line); return; }
  console.log(JSON.stringify(line ? { injectSteps: [{ systemMessage: { systemMessage: line } }] } : {}));
}

if (require.main === module) main();
