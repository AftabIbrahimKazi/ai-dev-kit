#!/usr/bin/env node
// Pre-push safety scan: nothing sensitive may go live from `main` or `site`.
// Scans every file git tracks in a checkout (default: this site worktree) for secrets, personal data,
// local paths and private files. Exit 1 on any finding, so a push can be stopped before it happens.
//   node .claude/skills/doc-site-sync/scan.js [--dir <checkout>] [--staged]
//   --staged  scan only what is staged or committed but unpushed, not the whole tree
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const i = process.argv.indexOf('--dir');
const dir = i > 0 ? path.resolve(process.argv[i + 1]) : path.resolve(__dirname, '..', '..', '..');
const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter(Boolean);

let files;
if (process.argv.includes('--staged')) {
  const up = (() => { try { return git('rev-parse', '--abbrev-ref', '@{u}')[0]; } catch { return 'origin/HEAD'; } })();
  files = [...new Set([...git('diff', '--name-only', '--cached'), ...git('diff', '--name-only', up + '..HEAD')])];
} else files = git('ls-files');

// private files that must never be tracked on either branch
const PRIVATE_NAME = [/(^|\/)\.env(\.|$)/, /^handover\.md$/, /(^|\/)settings\.local\.json$/, /\.(pem|key|p12|pfx)$/, /(^|\/)project-context\//, /(^|\/)memory\/MEMORY\.md$/, /(^|\/)id_(rsa|ed25519)/, /(^|\/)\.npmrc$/];
const CONTENT = [
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['key-shaped string', /\b(sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|xox[bp]-[A-Za-z0-9-]{10,}|hf_[A-Za-z0-9]{20,})/],
  ['secret assignment', /(api[_-]?key|token|secret|password|bearer)["']?\s*[:=]\s*["'](?![-.$<{])[^"'\s]{12,}["']/i],
  ['email address', /\b[A-Za-z0-9._%+-]+@(?!anthropic\.com|users\.noreply\.github\.com|example\.|localhost)[A-Za-z0-9-]+\.[A-Za-z]{2,}\b/],
  ['local user path', /(C:\\Users\\|C:\/Users\/|(?<![\w.\/-])\/Users\/|(?<![\w.\/-])\/home\/)[A-Za-z0-9._-]+/],
  ['private account name', /\b(ibrah|kazi3052)\b/i],
];
// text that looks like a hit but is documentation: the scan rules themselves and well-known placeholders
const IS_TEST = /(^|\/)(tests?|__tests__)\//;
const FAKE = /(abc|xxx|1234|fake|dummy|sekret|example|placeholder|never-be|must-never)/i;
const ALLOW = [/skill-scope\.explain\.(js|ts)$/,/(^|\/)\.claude\/skills\/doc-site-sync\/(scan\.js|SKILL\.md)$/, /(^|\/)package-lock\.json$/];
const BINARY = /\.(png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|mp4|webm|glb|gltf|wav|mp3|zip|pdf|svg)$/i;

let bad = 0;
const hit = (f, what, extra) => { bad++; console.log('FOUND ' + what.padEnd(20) + ' ' + f + (extra ? '  ' + extra : '')); };
for (const f of files) {
  if (PRIVATE_NAME.some((re) => re.test(f))) { hit(f, 'private file'); continue; }
  if (ALLOW.some((re) => re.test(f)) || BINARY.test(f)) continue;
  let text; try { text = fs.readFileSync(path.join(dir, f), 'utf8'); } catch { continue; }
  if (text.length > 3e6) continue;
  const lines = text.split(/\r?\n/);
  for (const [name, re] of CONTENT) {
    // test files hold fake keys and paths on purpose; there only a key-shaped string or an email that is not obviously fake still fails
    const n = lines.findIndex((l) => re.test(l) && !(IS_TEST.test(f) && (FAKE.test(l) || name === 'local user path' || name === 'secret assignment')));
    if (n >= 0) hit(f, name, 'line ' + (n + 1) + ': ' + lines[n].trim().slice(0, 90).replace(re, (m) => m.slice(0, 4) + '***'));
  }
}
console.log(bad ? bad + ' finding(s) in ' + files.length + ' file(s): do not push until each is removed or confirmed harmless' : 'clean: ' + files.length + ' file(s) scanned in ' + dir);
process.exit(bad ? 1 : 0);
