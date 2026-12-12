import fs = require('node:fs');
import path = require('node:path');

export type ModFlag = 'imageFit' | 'batch' | 'usage' | 'webDigest' | 'webSearch';
export type ModReady = 'laya';
export interface ModSpec {
  auto?: boolean;
  flag?: ModFlag;
  ready?: ModReady;
  needs?: { skills?: string[]; standards?: boolean; marker?: boolean; file?: string };
  touches: string;
}
export type ModTable = Record<string, ModSpec>;

export interface ModCtx {
  skills: Set<string>;
  standards: boolean;
  marker: boolean;
  hasFile: (rel: string) => boolean;
  enabled: (name: string) => boolean;
  declined: Set<string>;
  ready: (what: ModReady) => boolean;
}

export type ModsRequest =
  | { kind: 'none' }
  | { kind: 'recommended' }
  | { kind: 'all' }
  | { kind: 'list'; names: string[] };

export interface ModResolution {
  names: string[];
  pull: string[];
  skipped: { name: string; reason: string }[];
  unknown: string[];
}

export interface ModGap { name: string; reason: string }

export function loadModTable(dir: string): ModTable {
  return (JSON.parse(fs.readFileSync(path.join(dir, 'install-kit.mods.json'), 'utf8')) as { mods: ModTable }).mods;
}

export function parseModsFlag(v: string): ModsRequest {
  const s = v.trim();
  if (s === 'none' || s === 'off' || s === '') return { kind: 'none' };
  if (s === 'recommended') return { kind: 'recommended' };
  if (s === 'all') return { kind: 'all' };
  return { kind: 'list', names: s.split(',').map((x) => x.trim()).filter(Boolean) };
}

export function unmetNeeds(spec: ModSpec, ctx: ModCtx): string[] {
  const out: string[] = [];
  const n = spec.needs || {};
  for (const s of n.skills || []) if (!ctx.skills.has(s)) out.push(`the ${s} skill is not installed`);
  if (n.standards && !ctx.standards) out.push('the kit coding standards are not installed (install with --standards)');
  if (n.marker && !ctx.marker) out.push('no context code is set (pass --context-code or install the standards)');
  if (n.file && !ctx.hasFile(n.file)) out.push(`${n.file} does not exist in the project`);
  return out;
}

export function notReady(spec: ModSpec, ctx: ModCtx): string | undefined {
  if (spec.ready === 'laya' && !ctx.ready('laya')) return 'Laya is not set up (run the install with --laya, or: node skills/addons/system1-prefilter.laya-ctl.js setup)';
  return undefined;
}

export function resolveRequest(table: ModTable, req: ModsRequest, ctx: ModCtx, pullable: (skill: string) => boolean): ModResolution {
  const res: ModResolution = { names: [], pull: [], skipped: [], unknown: [] };
  if (req.kind === 'none') return res;
  if (req.kind === 'list') {
    for (const name of req.names) {
      const spec = table[name];
      if (!spec) { res.unknown.push(name); continue; }
      const missing = (spec.needs?.skills || []).filter((s) => !ctx.skills.has(s));
      const cannot = missing.filter((s) => !pullable(s));
      if (cannot.length) { res.skipped.push({ name, reason: `the ${cannot.join(', ')} skill is not installed (install it first: install-kit install --skills ${cannot.join(',')})` }); continue; }
      const rest = unmetNeeds({ ...spec, needs: { ...spec.needs, skills: [] } }, ctx);
      if (rest.length) { res.skipped.push({ name, reason: rest.join('; ') }); continue; }
      for (const s of missing) if (!res.pull.includes(s)) res.pull.push(s);
      res.names.push(name);
    }
    return res;
  }
  for (const [name, spec] of Object.entries(table)) {
    if (req.kind === 'recommended' && !spec.auto) continue;
    const why = unmetNeeds(spec, ctx);
    if (why.length) { if (req.kind === 'all') res.skipped.push({ name, reason: why.join('; ') }); continue; }
    res.names.push(name);
  }
  return res;
}

export function offerable(table: ModTable, ctx: ModCtx): string[] {
  return Object.entries(table)
    .filter(([name, spec]) => !ctx.enabled(name) && !ctx.declined.has(name) && !unmetNeeds(spec, ctx).length && !notReady(spec, ctx))
    .map(([name]) => name);
}

export function hintList(table: ModTable, ctx: ModCtx, core: string[]): string[] {
  return offerable(table, ctx).filter((name) => {
    const spec = table[name];
    const skills = spec.needs?.skills || [];
    return spec.auto || (skills.length > 0 && skills.some((s) => !core.includes(s)));
  });
}

export function gaps(table: ModTable, ctx: ModCtx): ModGap[] {
  const out: ModGap[] = [];
  for (const [name, spec] of Object.entries(table)) {
    if (!ctx.enabled(name)) continue;
    const why = unmetNeeds(spec, ctx);
    if (why.length) out.push({ name, reason: why.join('; ') });
  }
  return out;
}

export function skillsNeededBy(table: ModTable, names: string[]): string[] {
  const out = new Set<string>();
  for (const n of names) for (const s of table[n]?.needs?.skills || []) out.add(s);
  return [...out];
}
