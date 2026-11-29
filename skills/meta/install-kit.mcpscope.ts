// Moves the kit's MCP servers from user scope (loaded into every session of every project, so they cost tokens everywhere) to the
// project (loaded only where chosen). The heavy files stay global in ~/.ai-dev-kit; only the registration moves.
//   node install-kit.cli.js mcp-scope --root <project> [--apply]      list and plan; --apply writes <project>/.mcp.json, saves the entries to the global list and removes them from user scope
//   node install-kit.cli.js mcp-scope --root <project> --servers a,b   register just those servers, from the global list, in this project (removes nothing)
// Never copies a secret: an env or header value that is not already a ${VAR} reference is replaced by ${NAME} and listed, so a
// project file that gets committed carries no key. Never touches a server the kit does not own.
import fs = require('node:fs');
import os = require('node:os');
import path = require('node:path');

export interface McpEntry { type?: string; command?: string; args?: string[]; env?: Record<string, string>; url?: string; headers?: Record<string, string>; [k: string]: unknown }
export interface ScopePlan { kitServers: string[]; userLevel: string[]; inProject: string[]; toMove: string[]; listed: string[] }
export interface ScopeResult extends ScopePlan { applied: boolean; wrote: string | null; removed: string[]; failed: string[]; needEnv: string[]; notes: string[] }

const readJson = (f: string): any => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
export const userConfigFile = (home: string = os.homedir()): string => path.join(home, '.claude.json');

// The servers the kit can register: one companion file per server under skills/mcp, plus the prefilter server of the system1 add-on.
export function kitServerNames(library: string): string[] {
  const names = new Set<string>(['prefilter']);
  try {
    for (const f of fs.readdirSync(path.join(library, 'skills', 'mcp'))) {
      const m = /^mcp-manager\.([a-z0-9-]+)\.md$/.exec(f);
      if (m) names.add(m[1]);
    }
  } catch { /* no mcp folder in this library */ }
  return [...names].sort();
}

export function plan(root: string, library: string, home?: string): ScopePlan {
  const kit = kitServerNames(library);
  const user = Object.keys((readJson(userConfigFile(home)) || {}).mcpServers || {}).filter((n) => kit.includes(n));
  const proj = Object.keys((readJson(path.join(root, '.mcp.json')) || {}).mcpServers || {}).filter((n) => kit.includes(n));
  return { kitServers: kit, userLevel: user, inProject: proj, toMove: user, listed: Object.keys(readCatalog(home)).filter((n) => kit.includes(n) && !proj.includes(n)) };
}

const REF = /^\$\{[^}]+\}$/;
// copy an entry, swapping literal secret values for ${NAME} references; returns the names that now need an environment variable
function scrub(e: McpEntry): { entry: McpEntry; need: string[] } {
  const need: string[] = [];
  const out: McpEntry = JSON.parse(JSON.stringify(e));
  for (const key of ['env', 'headers'] as const) {
    const m = out[key] as Record<string, string> | undefined;
    if (!m) continue;
    for (const [k, v] of Object.entries(m)) {
      if (REF.test(String(v))) continue;
      const name = key === 'headers' ? k.toUpperCase().replace(/[^A-Z0-9]+/g, '_') : k;
      m[k] = `\${${name}}`;
      need.push(name);
    }
  }
  return { entry: out, need };
}

// The global side is a passive list: ~/.ai-dev-kit/mcp/servers.json holds each server's entry (secrets scrubbed) and registers nothing, so
// it costs no tokens anywhere. A project picks from it and the installer writes only those into that project's .mcp.json.
export const catalogFile = (home: string = os.homedir()): string => path.join(process.env.AI_DEV_KIT_HOME || home, '.ai-dev-kit', 'mcp', 'servers.json');
export function readCatalog(home?: string): Record<string, McpEntry> { return (readJson(catalogFile(home)) || {}).servers || {}; }
function saveCatalog(entries: Record<string, McpEntry>, home?: string): void {
  const f = catalogFile(home);
  const cur = readCatalog(home);
  for (const [k, v] of Object.entries(entries)) if (!cur[k]) cur[k] = v; // never overwrite a server already listed
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ servers: cur }, null, 2) + '\n');
}

// Register chosen servers from the list (or, failing that, from user scope) in the project. Removes nothing.
export function register(root: string, library: string, names: string[], home?: string): ScopeResult {
  const p = plan(root, library, home);
  const res: ScopeResult = { ...p, applied: false, wrote: null, removed: [], failed: [], needEnv: [], notes: [] };
  const cat = readCatalog(home);
  const user = (readJson(userConfigFile(home)) || {}).mcpServers || {};
  const file = path.join(root, '.mcp.json');
  const cur = readJson(file) || {};
  cur.mcpServers = cur.mcpServers || {};
  for (const name of names) {
    if (cur.mcpServers[name]) { res.notes.push(`${name}: already in the project, kept as it is`); continue; }
    const src = cat[name] || (user[name] ? scrub(user[name] as McpEntry).entry : null);
    if (!src) { res.failed.push(name); res.notes.push(`${name}: not in the list (${catalogFile(home)}); set it up with mcp-manager first`); continue; }
    const s = scrub(src);
    cur.mcpServers[name] = s.entry;
    res.needEnv.push(...s.need);
  }
  if (Object.keys(cur.mcpServers).length) { fs.writeFileSync(file, JSON.stringify(cur, null, 2) + '\n'); res.wrote = file; res.applied = true; }
  res.needEnv = [...new Set(res.needEnv)];
  if (res.needEnv.length) res.notes.push(`set these environment variables (names only): ${res.needEnv.join(', ')}`);
  return res;
}

export function migrate(root: string, library: string, o: { apply: boolean; remove: (name: string) => boolean; home?: string }): ScopeResult {
  const p = plan(root, library, o.home);
  const res: ScopeResult = { ...p, applied: false, wrote: null, removed: [], failed: [], needEnv: [], notes: [] };
  if (!p.toMove.length) { res.notes.push('no kit MCP server is registered at user level; nothing to move'); return res; }
  if (!o.apply) { res.notes.push('dry run: nothing written or removed; add --apply'); return res; }
  const user = (readJson(userConfigFile(o.home)) || {}).mcpServers || {};
  const file = path.join(root, '.mcp.json');
  const cur = readJson(file) || {};
  cur.mcpServers = cur.mcpServers || {};
  for (const name of p.toMove) {
    if (cur.mcpServers[name]) { res.notes.push(`${name}: already in the project, kept as it is`); continue; }
    const s = scrub(user[name] as McpEntry);
    cur.mcpServers[name] = s.entry;
    res.needEnv.push(...s.need);
  }
  fs.writeFileSync(file, JSON.stringify(cur, null, 2) + '\n');
  res.wrote = file;
  res.applied = true;
  const listed: Record<string, McpEntry> = {};
  for (const name of p.toMove) listed[name] = scrub(user[name] as McpEntry).entry;
  saveCatalog(listed, o.home); // the list keeps every moved server, so removing it from user scope loses nothing
  for (const name of p.toMove) (o.remove(name) ? res.removed : res.failed).push(name);
  res.needEnv = [...new Set(res.needEnv)];
  if (res.needEnv.length) res.notes.push(`set these environment variables (names only, values were not copied): ${res.needEnv.join(', ')}`);
  if (res.failed.length) res.notes.push(`could not remove from user scope: ${res.failed.join(', ')}; run: claude mcp remove <name> --scope user`);
  res.notes.push(`saved to the list ${catalogFile(o.home)}; other projects that used them pick what they need with: mcp-scope --servers <names>`);
  return res;
}
