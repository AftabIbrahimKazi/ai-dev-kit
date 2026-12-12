// Manifest and archive/unarchive mechanics shared by install-kit.cli and skill-scope.auto. Lives with
// skill-scope so a project that never gets install-kit still has everything archiving needs.
// Moves a skill folder between the skill root and <tool-dir>/archived-skills/ and keeps .ai-dev-kit.json in step.
// No network, no dependencies.

import * as fs from 'node:fs';
import * as path from 'node:path';

// <tool-dir>/archived-skills/; an install made before the rename keeps its skills-archive/ folder.
function archiveRootFor(root: string, skillRoot: string): string {
  const toolDir = path.join(root, path.dirname(skillRoot));
  const legacy = !fs.existsSync(path.join(toolDir, 'archived-skills')) && fs.existsSync(path.join(toolDir, 'skills-archive'));
  return path.join(toolDir, legacy ? 'skills-archive' : 'archived-skills');
}

export const MANIFEST_NAME = '.ai-dev-kit.json';

export interface MoveArgs { root?: string; skills: string[]; all?: boolean; by?: 'auto' | 'manual' }

// One line per move, newest last, capped, so /wrap-up and /pickup can report what changed without asking the model.
export interface ScopeEvent { t: string; a: 'archive' | 'restore'; n: string[]; by: 'auto' | 'manual' }

export interface SkillRecord { dir: string; companions: string[] }
export interface Manifest {
  version: number;
  tool: string | null;
  skillRoot?: string;
  protocolFile?: string;
  standards: boolean;
  commentStyleLevel: string | null;
  contextCode: string | null;
  skills: Record<string, SkillRecord>;
  archived: Record<string, SkillRecord>;
  // Slash-command templates the kit copied: file (project-relative) and the sha1 of what it wrote, so an edit is detected.
  commands?: Record<string, { file: string; sha: string }>;
  updatedAt?: string;
  // Date of the newest CHANGELOG.md section this project has been told about; `update` reports what is newer.
  lastSeen?: string;
  // Set once the lean start (per-session archivable skills archived) has been applied; an update does it once for older installs.
  lean?: boolean;
  // Company standards (coding-standards/company/): see install-kit.company.ts. Present only while the feature is installed.
  company?: { mode: "keep" | "drop" | "auto"; dropped: string[]; restore: string[]; rows: Record<string, string>; skill: string | null; files: number; generatedAt: string };
  // Project signature chosen at install (2 to 6 letters): the watermark in selectors, data attributes and component names. See install-kit.signature.ts.
  signature?: { alias: string; row?: string };
  scopeLog?: ScopeEvent[];
  // Timestamp of the last `report --mark` (run by /wrap-up); the report lists events after it.
  scopeMark?: string;
  // Claude Code mods the installer put in place (name to scope) and mods the user turned down, so they are not offered again.
  mods?: { installed?: Record<string, 'user' | 'project'>; declined?: string[] };
}

function logScope(manifest: Manifest, a: ScopeEvent['a'], n: string[], by: 'auto' | 'manual' | undefined): void {
  const names = n.filter((x) => !x.startsWith('('));
  if (!names.length) return;
  manifest.scopeLog = [...(manifest.scopeLog ?? []), { t: new Date().toISOString(), a, n: names, by: by ?? 'auto' }].slice(-60);
}

export function readManifest(root: string): Manifest {
  const p = path.join(root, MANIFEST_NAME);
  if (!fs.existsSync(p)) return { version: 1, tool: null, standards: false, commentStyleLevel: null, contextCode: null, skills: {}, archived: {} };
  const m: Manifest = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (!m.archived) m.archived = {};
  return m;
}

export function writeManifest(root: string, manifest: Manifest): void {
  manifest.updatedAt = new Date().toISOString();
  fs.writeFileSync(path.join(root, MANIFEST_NAME), JSON.stringify(manifest, null, 2) + '\n');
}

function skillRootHasJs(absSkillRoot: string): boolean {
  if (!fs.existsSync(absSkillRoot)) return false;
  for (const name of fs.readdirSync(absSkillRoot)) {
    const abs = path.join(absSkillRoot, name);
    if (fs.statSync(abs).isDirectory()) {
      for (const f of walkFiles(abs)) if (f.endsWith('.js')) return true;
    }
  }
  return false;
}

export function* walkFiles(dir: string): Generator<string> {
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name);
    if (fs.statSync(abs).isDirectory()) yield* walkFiles(abs);
    else yield abs;
  }
}

export function ensureShield(absSkillRoot: string): boolean {
  const pkg = path.join(absSkillRoot, 'package.json');
  if (fs.existsSync(pkg)) {
    const body = fs.readFileSync(pkg, 'utf8');
    if (/"type"\s*:\s*"commonjs"/.test(body)) return false;
  }
  fs.mkdirSync(absSkillRoot, { recursive: true });
  fs.writeFileSync(pkg, '{\n  "type": "commonjs"\n}\n');
  return true;
}

export function removeShieldIfUnneeded(absSkillRoot: string): boolean {
  if (skillRootHasJs(absSkillRoot)) return false;
  const pkg = path.join(absSkillRoot, 'package.json');
  if (!fs.existsSync(pkg)) return false;
  const body = fs.readFileSync(pkg, 'utf8');
  if (!/"type"\s*:\s*"commonjs"/.test(body)) return false;
  fs.rmSync(pkg);
  return true;
}


export interface ArchiveResult { archived: string[]; kept: string[] }

// Moves a skill out of the active skill root into <tool-dir>/archived-skills/, keeping it on disk but
// invisible to the tool -- the mechanical half of handover's per-session archive decision.
export function doArchive(args: MoveArgs): ArchiveResult {
  const manifest = readManifest(args.root!);
  if (!manifest.tool) throw new Error('no install manifest found at ' + path.join(args.root!, MANIFEST_NAME) + ' -- run install first');
  const absSkillRoot = path.join(args.root!, manifest.skillRoot!);
  const archiveRoot = archiveRootFor(args.root!, manifest.skillRoot!);
  const names = args.all ? Object.keys(manifest.skills) : (args.skills || []);

  const archived: string[] = [];
  const kept: string[] = [];
  for (const name of names) {
    if (!manifest.skills[name]) { kept.push(`${name}: not tracked as installed, left alone`); continue; }
    const src = path.join(absSkillRoot, name);
    const dest = path.join(archiveRoot, name);
    if (fs.existsSync(src)) { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.rmSync(dest, { recursive: true, force: true }); fs.renameSync(src, dest); }
    manifest.archived[name] = manifest.skills[name];
    delete manifest.skills[name];
    archived.push(name);
  }
  if (removeShieldIfUnneeded(absSkillRoot)) archived.push('(shield removed, no longer needed)');

  logScope(manifest, 'archive', archived, args.by);
  writeManifest(args.root!, manifest);
  return { archived, kept };
}

export interface UnarchiveResult { restored: string[]; kept: string[] }

// Reverses doArchive: moves a skill back from archived-skills/ into the active skill root.
export function doUnarchive(args: MoveArgs): UnarchiveResult {
  const manifest = readManifest(args.root!);
  if (!manifest.tool) throw new Error('no install manifest found at ' + path.join(args.root!, MANIFEST_NAME) + ' -- run install first');
  const absSkillRoot = path.join(args.root!, manifest.skillRoot!);
  const archiveRoot = archiveRootFor(args.root!, manifest.skillRoot!);
  const names = args.all ? Object.keys(manifest.archived) : (args.skills || []);

  const restored: string[] = [];
  const kept: string[] = [];
  for (const name of names) {
    if (!manifest.archived[name]) { kept.push(`${name}: not archived, left alone`); continue; }
    const src = path.join(archiveRoot, name);
    const dest = path.join(absSkillRoot, name);
    if (fs.existsSync(src)) { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.rmSync(dest, { recursive: true, force: true }); fs.renameSync(src, dest); }
    manifest.skills[name] = manifest.archived[name];
    delete manifest.archived[name];
    restored.push(name);
  }
  ensureShield(absSkillRoot);

  logScope(manifest, 'restore', restored, args.by);
  writeManifest(args.root!, manifest);
  return { restored, kept };
}

