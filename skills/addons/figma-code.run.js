#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseArgs = parseArgs;
exports.collect = collect;
exports.place = place;
exports.main = main;
// figma-code run: the one entry point behind /figma. Give it a path (a folder, a file or several files) and a variant:
//   code       script only: build, standards, adapt (or place), pixel gate. No model, no tokens. Runs the same from a terminal.
//   code|kit   the script first, then a model pass that cleans the result up to the kit's standards (the default)
//   kit        a model writes the page from the intake report, guided by the kit's standards; the script only gates it
// Plain Node, no dependencies. The heavy lifting stays in cli.js (build, standards, adapt, diff); this file only routes.
//
//   node run.js [path...] [code|kit|code|kit] [--download-fonts] [--fonts DIR] [--root D] [--name N] [--force] [--dry-run]
//   node run.js verify <design.svg> <page.html> [--root D]      pixel-check a page you or the model edited against its SVG
// No path: the SVGs in project-context/screens/figma/, else project-context/design/. PNG and other files are listed, never converted.
// Results go where the project keeps such files: a Next, Astro or Laravel project gets a component through `adapt`; a plain
// project gets <page>.html, css/<name>.css and assets/figma/<name>/ in public/ (or the project root). Nothing is overwritten
// without --force. Exit codes: 0 done, 1 a gate failed, 2 bad usage, 3 no browser.
const fs = require("node:fs");
const path = require("node:path");
const cp = require("node:child_process");
const norm = (p) => p.split(path.sep).join('/');
const VARIANT = /^(code|kit)(\|(code|kit))?$/i;
function parseArgs(argv) {
    const flags = {};
    const pos = [];
    const takes = new Set(['fonts', 'root', 'name']);
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a.startsWith('--')) {
            const k = a.slice(2);
            flags[k] = takes.has(k) ? argv[++i] : true;
        }
        else
            pos.push(a);
    }
    const verify = pos[0] === 'verify';
    if (verify)
        pos.shift();
    let variant = { code: true, kit: true };
    const vi = pos.findIndex((p) => VARIANT.test(p));
    if (vi >= 0) {
        const parts = pos.splice(vi, 1)[0].toLowerCase().split('|');
        variant = { code: parts.includes('code'), kit: parts.includes('kit') };
    }
    return { paths: pos, variant, flags, verify };
}
function svgsIn(dir, depth = 0) {
    const out = [];
    let es = [];
    try {
        es = fs.readdirSync(dir, { withFileTypes: true });
    }
    catch {
        return out;
    }
    for (const e of es) {
        const full = path.join(dir, e.name);
        if (e.isDirectory() && depth < 2 && !e.name.startsWith('.') && e.name !== 'node_modules')
            out.push(...svgsIn(full, depth + 1));
        else if (/\.svg$/i.test(e.name))
            out.push(full);
    }
    return out.sort();
}
function collect(paths, root) {
    const where = paths.length ? paths : ['project-context/screens/figma', 'project-context/design'];
    const svgs = [];
    const others = [];
    let from = '';
    for (const p of where) {
        const abs = path.resolve(root, p);
        if (!fs.existsSync(abs)) {
            if (paths.length)
                throw new Error('not found: ' + p);
            continue;
        }
        if (fs.statSync(abs).isDirectory()) {
            const found = svgsIn(abs);
            if (found.length && !from)
                from = norm(path.relative(root, abs));
            svgs.push(...found);
            if (!paths.length && found.length)
                break;
        }
        else if (/\.svg$/i.test(abs))
            svgs.push(abs);
        else
            others.push(abs);
    }
    return { svgs: [...new Set(svgs)], others, from };
}
function sibling(installed, library) {
    return path.join(__dirname, fs.existsSync(path.join(__dirname, installed)) ? installed : library);
}
function cli(args) {
    const r = cp.spawnSync(process.execPath, [sibling('cli.js', 'figma-code.cli.js'), ...args, '--json', '--no-fail'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    let json = null;
    try {
        json = JSON.parse(r.stdout);
    }
    catch { /* not JSON: an error message */ }
    return { ok: r.status === 0 && !!json, json, text: (r.stderr || r.stdout || '').trim(), status: r.status ?? 1 };
}
// Plain projects: put the page where such files live instead of leaving it in figma-code-out/.
function place(outDir, root, name, force, dry) {
    const web = fs.existsSync(path.join(root, 'public')) ? path.join(root, 'public') : root;
    const cssDir = ['css', 'styles', path.join('assets', 'css')].map((d) => path.join(web, d)).find((d) => fs.existsSync(d)) || path.join(web, 'css');
    const assetDir = path.join(web, 'assets', 'figma', name);
    const htmlOut = path.join(web, name + '.html');
    const cssOut = path.join(cssDir, name + '.css');
    const targets = [htmlOut, cssOut];
    const clash = targets.filter((t) => fs.existsSync(t));
    if (clash.length && !force)
        throw new Error(`${clash.map((c) => norm(path.relative(root, c))).join(', ')} already exists; pass --force to overwrite`);
    const rel = (from, to) => norm(path.relative(from, to)) || '.';
    let html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
    let css = fs.readFileSync(path.join(outDir, 'styles.css'), 'utf8');
    html = html.split('href="styles.css"').join(`href="${rel(web, cssOut)}"`).split('"assets/').join(`"${rel(web, assetDir)}/`);
    css = css.split('url(assets/').join(`url(${rel(cssDir, assetDir)}/`).split('url("assets/').join(`url("${rel(cssDir, assetDir)}/`);
    const files = [norm(path.relative(root, htmlOut)), norm(path.relative(root, cssOut))];
    const assets = fs.existsSync(path.join(outDir, 'assets')) ? fs.readdirSync(path.join(outDir, 'assets')) : [];
    for (const a of assets)
        files.push(norm(path.relative(root, path.join(assetDir, a))));
    if (!dry) {
        fs.mkdirSync(path.dirname(htmlOut), { recursive: true });
        fs.mkdirSync(cssDir, { recursive: true });
        fs.writeFileSync(htmlOut, html);
        fs.writeFileSync(cssOut, css);
        if (assets.length) {
            fs.mkdirSync(assetDir, { recursive: true });
            for (const a of assets)
                fs.copyFileSync(path.join(outDir, 'assets', a), path.join(assetDir, a));
        }
    }
    return { files, html: htmlOut };
}
const dim = (svgFile) => {
    const head = fs.readFileSync(svgFile, 'utf8').slice(0, 4000);
    const w = /\swidth="([\d.]+)/.exec(head), h = /\sheight="([\d.]+)/.exec(head);
    if (w && h)
        return { w: Math.round(Number(w[1])), h: Math.round(Number(h[1])) };
    const vb = /viewBox="[\d.\-]+[ ,]+[\d.\-]+[ ,]+([\d.]+)[ ,]+([\d.]+)/.exec(head);
    return vb ? { w: Math.round(Number(vb[1])), h: Math.round(Number(vb[2])) } : null;
};
function verify(svg, html, root) {
    const d = dim(path.resolve(root, svg));
    if (!d)
        return { lines: [`verify: could not read the size of ${svg}`], ok: false };
    const r = cli(['diff', path.resolve(root, html), path.resolve(root, svg), '--width', String(d.w), '--height', String(d.h)]);
    if (!r.ok)
        return { lines: [`verify: ${r.text}`], ok: false };
    const g = r.json;
    return { lines: [`verify ${html} against ${svg}: ${g.ok ? 'PASS' : 'FAIL'} (${g.diff.percent}% of pixels differ, limit ${g.maxDiff}%)`], ok: !!g.ok };
}
function main(argv) {
    const a = parseArgs(argv);
    const root = path.resolve(String(a.flags.root || process.cwd()));
    const dry = !!a.flags['dry-run'];
    if (a.verify) {
        if (a.paths.length !== 2) {
            console.error('usage: node run.js verify <design.svg> <page.html> [--root D]');
            return 2;
        }
        const v = verify(a.paths[0], a.paths[1], root);
        console.log(v.lines.join('\n'));
        return v.ok ? 0 : 1;
    }
    let found;
    try {
        found = collect(a.paths, root);
    }
    catch (e) {
        console.error(e.message);
        return 2;
    }
    const L = [];
    const variantName = a.variant.code && a.variant.kit ? 'code|kit' : a.variant.code ? 'code' : 'kit';
    if (!found.svgs.length) {
        console.error('no SVG found. Pass a file or folder: /figma <path> [code | code|kit | kit]. In Figma export the frame as SVG with "Outline text" unchecked.' + (found.others.length ? `\nignored (not SVG, the script cannot convert these): ${found.others.map((o) => norm(path.relative(root, o))).join(', ')}` : ''));
        return 2;
    }
    if (a.flags.name && found.svgs.length > 1) {
        console.error('--name works with one SVG only');
        return 2;
    }
    L.push(`figma ${variantName}: ${found.svgs.length} SVG(s)${found.from ? ` from ${found.from}` : ''}`);
    if (found.others.length)
        L.push(`not converted (not SVG): ${found.others.map((o) => norm(path.relative(root, o))).join(', ')}; open one only if a layout question needs it`);
    let failed = false;
    const placed = [];
    for (const svg of found.svgs) {
        const name = String(a.flags.name || path.basename(svg, '.svg')).replace(/[^A-Za-z0-9._-]+/g, '-');
        const rel = norm(path.relative(root, svg));
        if (a.variant.code) {
            const outDir = path.join(root, 'figma-code-out', name);
            const bargs = ['build', svg, '--name', name, '--out', outDir, '--root', root];
            if (a.flags['download-fonts'])
                bargs.push('--download-fonts');
            if (a.flags.fonts)
                bargs.push('--fonts', String(a.flags.fonts));
            const b = cli(bargs);
            if (!b.ok) {
                L.push(`${rel}: build failed: ${b.text}`);
                failed = true;
                continue;
            }
            const miss = b.json.fonts.missing.length ? ` | fonts missing: ${b.json.fonts.missing.join(', ')}` : '';
            L.push(`${rel}: built, diff ${b.json.gate.diff.percent}% ${b.json.gate.ok ? 'PASS' : 'FAIL'}${miss}`);
            if (!b.json.gate.ok)
                failed = true;
            if (dry)
                continue;
            const s = cli(['standards', outDir]);
            L.push(`  standards: ${s.ok ? `${s.json.baseline}% -> ${s.json.final}%, ${s.json.results.filter((r) => r.outcome === 'applied').length} rule(s) applied` : s.text}`);
            const ad = cli(['adapt', outDir, '--root', root, ...(a.flags.force ? ['--force'] : [])]);
            if (ad.ok && ad.json.framework !== 'plain') {
                L.push(`  ${ad.json.framework} component: ${ad.json.component}; wrote ${ad.json.files.join(', ')}`);
                placed.push(...ad.json.files);
            }
            else if (ad.ok) {
                try {
                    const p = place(outDir, root, name, !!a.flags.force, false);
                    L.push(`  placed: ${p.files.join(', ')}`);
                    placed.push(...p.files);
                }
                catch (e) {
                    L.push(`  not placed: ${e.message}; the build is in figma-code-out/${name}/`);
                }
            }
            else
                L.push(`  adapt: ${ad.text}`);
        }
    }
    if (a.variant.kit) {
        const intake = fs.existsSync(path.join(__dirname, '..', 'project-context', 'figma.js')) ? path.join(__dirname, '..', 'project-context', 'figma.js') : path.join(__dirname, 'project-context.figma.js');
        if (!a.variant.code && fs.existsSync(intake)) {
            const r = cp.spawnSync(process.execPath, [intake, ...found.svgs, '--cwd', root], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
            L.push('', '--- intake (colors, fonts, text, matched to the project tokens) ---', (r.stdout || r.stderr).trim());
        }
        L.push('', '--- KIT PASS (the model does this part) ---');
        if (a.variant.code)
            L.push(`Clean up ${placed.length ? placed.join(', ') : 'the generated files in figma-code-out/'}: semantic elements for the text that is a heading, link, button or list, alt text, labels, the kit's html and css standards, tokens in place of repeated values, the responsive zones. Do not paste the SVG. Keep the visual result: after editing run  node <skill-root>/figma-code/run.js verify <design.svg> <page.html>  and report PASS or the percent.`);
        else
            L.push('Write the page from the intake above, following the kit html and css standards, into the places a plain or framework project keeps such files. Do not paste the SVG. Then run  node <skill-root>/figma-code/run.js verify <design.svg> <page.html>  and report PASS or the percent.');
    }
    console.log(L.join('\n'));
    return failed && !a.flags['no-fail'] ? 1 : 0;
}
if (require.main === module)
    process.exitCode = main(process.argv.slice(2));
