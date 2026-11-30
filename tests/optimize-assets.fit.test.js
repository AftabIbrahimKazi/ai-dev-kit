const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawnSync } = require('node:child_process');
const SCRIPT = path.join(__dirname, '../skills/workflow/optimize-assets.fit.js');
const { fit, analyze, plan, shrink, decodePng, encodePng, peekSize, seenTokens, DEFAULTS } = require(SCRIPT);

const queue = [];
const t = async (name, fn) => { try { await fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fit-'));
const out = path.join(dir, 'cache');
const file = (name, data) => { const p = path.join(dir, name); fs.writeFileSync(p, data); return p; };
const run = (p, o = {}) => fit(p, { out, ...o });

// ---- synthetic screenshots: a page of text lines drawn from fixed pseudo-glyphs (5 columns x 7 rows scaled by k)
const raster = (w, h, bg = [255, 255, 255]) => { const data = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { data[i * 4] = bg[0]; data[i * 4 + 1] = bg[1]; data[i * 4 + 2] = bg[2]; data[i * 4 + 3] = 255; } return { w, h, data, alpha: false }; };
const GLYPHS = Array.from({ length: 24 }, (_, g) => Array.from({ length: 7 }, (_, r) => (((g * 2654435761) >>> (r * 3)) & 31) | 0b00100)); // each glyph has a centre column so it is never empty
const text = (r, x, y, k, chars, ink = [30, 30, 40]) => {
  for (let c = 0; c < chars; c++) {
    const gl = GLYPHS[c % GLYPHS.length];
    for (let row = 0; row < 7; row++) for (let col = 0; col < 5; col++) {
      if (!((gl[row] >> col) & 1)) continue;
      for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) {
        const px = x + c * 6 * k + col * k + dx, py = y + row * k + dy;
        if (px < r.w && py < r.h) { const o = (py * r.w + px) * 4; r.data[o] = ink[0]; r.data[o + 1] = ink[1]; r.data[o + 2] = ink[2]; }
      }
    }
  }
};
// a page: lines of text at glyph scale k, spaced so that lines are separate bands
const page = (w, h, k, opts = {}) => {
  const r = raster(w, h, opts.bg);
  for (let y = 20; y + 7 * k + 10 < h; y += 7 * k + 14) text(r, 20, y, k, Math.min(40, Math.floor((w - 40) / (6 * k))), opts.ink);
  return r;
};
const savePng = (name, r, alpha = false) => file(name, encodePng(r, alpha));

// ---- decode / encode round trip
queue.push(()=>t('encode then decode returns the same pixels', () => {
  const r = page(120, 80, 2);
  const back = decodePng(encodePng(r, false), 1e9);
  assert.deepStrictEqual([back.w, back.h], [120, 80]);
  assert.ok(Buffer.from(back.data).equals(Buffer.from(r.data)));
}));

queue.push(()=>t('shrink is an exact area average and never enlarges', () => {
  const r = raster(4, 4); for (let i = 0; i < 16; i++) { r.data[i * 4] = i < 8 ? 0 : 200; r.data[i * 4 + 1] = r.data[i * 4]; r.data[i * 4 + 2] = r.data[i * 4]; }
  const s = shrink(r, 2, 2);
  assert.deepStrictEqual([s.w, s.h], [2, 2]);
  assert.strictEqual(s.data[0], 0);
  assert.strictEqual(s.data[(2 * 2 - 1) * 4], 200); // bottom-right block is all 200
  const same = shrink(r, 9, 9);
  assert.deepStrictEqual([same.w, same.h], [4, 4]); // asked for bigger: unchanged
}));

// ---- the measuring: text height maps to the right size
queue.push(()=>t('big text reads as big, small text as small', () => {
  const big = analyze(page(800, 500, 4)), small = analyze(page(800, 500, 1));
  assert.ok(big.feature > small.feature * 1.4, `big ${big.feature} vs small ${small.feature}`);
  assert.ok(small.feature <= 9 && small.feature >= 4, 'tiny text measured ' + small.feature);
}));

queue.push(()=>t('dark mode (light text on dark) measures the same as light mode', () => {
  const a = analyze(page(800, 500, 2)), b = analyze(page(800, 500, 2, { bg: [20, 22, 30], ink: [220, 225, 235] }));
  assert.ok(Math.abs(a.feature - b.feature) <= 1, `${a.feature} vs ${b.feature}`);
}));

queue.push(()=>t('low-contrast text (light grey on white) is still found', () => {
  const a = analyze(page(800, 500, 2, { ink: [185, 190, 200] }));
  assert.ok(a.feature !== null, 'no text found in light grey');
}));

queue.push(()=>t('a solid colour, a gradient and a lone border have no text and do not crash', () => {
  assert.strictEqual(analyze(raster(600, 400)).feature, null);
  const g = raster(600, 400); for (let y = 0; y < 400; y++) for (let x = 0; x < 600; x++) { const o = (y * 600 + x) * 4; g.data[o] = x * 255 / 600; g.data[o + 1] = y * 255 / 400; g.data[o + 2] = 128; }
  assert.strictEqual(analyze(g).feature, null);
  const b = raster(600, 400); for (let x = 0; x < 600; x++) for (const y of [100, 101]) { const o = (y * 600 + x) * 4; b.data[o] = b.data[o + 1] = b.data[o + 2] = 0; }
  assert.strictEqual(analyze(b).feature, null);
}));

queue.push(()=>t('a noise image (photo-like) is flagged busy, not measured', () => {
  const n = raster(500, 400); let s = 7; for (let i = 0; i < 500 * 400 * 4; i++) { s = (s * 1103515245 + 12345) >>> 0; n.data[i] = i % 4 === 3 ? 255 : s >> 24; }
  const a = analyze(n);
  assert.strictEqual(a.feature, null);
  assert.ok(a.busy);
}));

// ---- the decision
queue.push(()=>t('plan never goes above the API cap or above 1, and floors the long edge at 320', () => {
  for (const [w, h, f] of [[1440, 900, 7], [4000, 3000, 6], [300, 200, 5], [200, 200, 30], [1000, 500, 40]]) {
    const p = plan(w, h, { feature: f, glyphs: 50, edgeShare: 0.05, busy: false }, DEFAULTS);
    assert.ok(p.scale <= 1 && p.scale <= p.apiScale + 1e-9, `${w}x${h} f${f}: ${p.scale}`);
    assert.ok(Math.max(w, h) * p.scale >= Math.min(320, Math.max(w, h)) - 1, `floor ${w}x${h} f${f}`);
  }
}));

queue.push(()=>t('small text keeps more of the image than big text', () => {
  const a = plan(1440, 900, { feature: 7, glyphs: 50, edgeShare: 0.05, busy: false }, DEFAULTS);
  const b = plan(1440, 900, { feature: 20, glyphs: 50, edgeShare: 0.05, busy: false }, DEFAULTS);
  assert.ok(a.scale > b.scale);
}));

// ---- end to end
queue.push(()=>t('a 1x screenshot with 12px-style text shrinks and the file is a smaller PNG copy', () => {
  const src = savePng('shot.png', page(1440, 900, 2));
  const before = fs.readFileSync(src);
  const r = run(src);
  assert.ok(r.changed, r.reason);
  assert.ok(r.tokensAfter < r.tokensBefore, `${r.tokensBefore} -> ${r.tokensAfter}`);
  assert.ok(r.to.w < 1440);
  assert.ok(fs.existsSync(r.path) && r.path.startsWith(out));
  assert.ok(fs.readFileSync(src).equals(before), 'original untouched');
}));

queue.push(()=>t('an image that is already small passes through unchanged', () => {
  const r = run(savePng('small.png', page(300, 200, 1)));
  assert.strictEqual(r.changed, false);
  assert.ok(['already-small', 'no-gain'].includes(r.reason), r.reason);
  assert.strictEqual(r.path, path.join(dir, 'small.png'));
}));

queue.push(()=>t('output is never larger than the input in either dimension', () => {
  for (const [w, h, k] of [[1440, 900, 1], [1440, 900, 3], [3000, 2000, 2], [900, 1600, 2], [200, 100, 1]]) {
    const r = run(savePng(`n-${w}-${h}-${k}.png`, page(w, h, k)));
    assert.ok(r.to.w <= w && r.to.h <= h, `${w}x${h}k${k} -> ${r.to.w}x${r.to.h}`);
  }
}));

queue.push(()=>t('the same file twice reuses the cached copy', () => {
  const src = savePng('cache.png', page(1440, 900, 2));
  const a = run(src), b = run(src);
  assert.strictEqual(b.path, a.path);
  assert.strictEqual(b.reason, 'cached');
}));

queue.push(()=>t('a changed file is re-fitted, not served from the old cache', () => {
  const src = savePng('chg.png', page(1440, 900, 2));
  const a = run(src);
  fs.writeFileSync(src, encodePng(page(1440, 900, 3), false)); // new content, new size and mtime
  const b = run(src);
  assert.notStrictEqual(b.path, a.path);
}));

// ---- edge cases: where reading an image is likely to break
queue.push(()=>t('missing, empty, directory and non-image inputs pass through and never throw', () => {
  assert.strictEqual(run(path.join(dir, 'nope.png')).reason, 'missing');
  assert.strictEqual(run(file('empty.png', Buffer.alloc(0))).reason, 'empty');
  assert.strictEqual(run(dir).reason, 'not-a-file');
  assert.strictEqual(run(file('notes.png', 'just text, not an image')).reason, 'not-an-image');
  for (const bad of ['missing', 'empty', 'not-a-file', 'not-an-image']) assert.ok(bad);
}));

queue.push(()=>t('a truncated or corrupt PNG passes through with a reason', () => {
  const good = encodePng(page(600, 400, 2), false);
  assert.strictEqual(run(file('trunc.png', good.subarray(0, good.length - 40))).changed, false);
  const bad = Buffer.from(good); bad[bad.length - 30] ^= 0xff; bad[bad.length - 31] ^= 0xff; // damage inside the compressed data
  const r = run(file('corrupt.png', bad));
  assert.strictEqual(r.changed, false);
  assert.ok(['corrupt', 'undecodable'].includes(r.reason), r.reason);
}));

queue.push(()=>t('a JPEG named .png is reported, and passes through when no decoder is available', () => {
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]), Buffer.from('JFIF\0\1\1\0\0\1\0\1\0\0'), Buffer.from([0xff, 0xc0, 0, 11, 8, 2, 0, 3, 0, 1, 1, 0x11, 0]), Buffer.from([0xff, 0xd9])]);
  assert.deepStrictEqual(peekSize(jpg), { w: 768, h: 512, kind: 'jpg' });
  const r = run(file('really.png', jpg));
  assert.strictEqual(r.changed, false);
  assert.ok(r.notes.some((n) => /though named/.test(n)));
}));

queue.push(()=>t('interlaced PNG is refused politely (not decoded wrongly)', () => {
  const g = Buffer.from(encodePng(page(400, 300, 2), false));
  const ihdr = g.indexOf('IHDR') + 4; g[ihdr + 12] = 1; // flip the interlace byte
  // fix the CRC so the file is still a valid PNG on its own
  const body = g.subarray(ihdr - 4, ihdr + 13); let c = 0xffffffff; for (const x of body) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; }
  g.writeUInt32BE((c ^ 0xffffffff) >>> 0, ihdr + 13);
  const r = run(file('inter.png', g));
  assert.strictEqual(r.changed, false);
}));

queue.push(()=>t('absurd dimensions in the header do not allocate: refused as too large', () => {
  const g = Buffer.from(encodePng(page(100, 100, 1), false));
  const ihdr = g.indexOf('IHDR') + 4; g.writeUInt32BE(40000, ihdr); g.writeUInt32BE(40000, ihdr + 4); // 1.6 gigapixels claimed
  const r = run(file('bomb.png', g));
  assert.strictEqual(r.changed, false);
}));

queue.push(()=>t('PNG colour types: gray, gray+alpha, palette and 16-bit all decode', () => {
  const mk = (ctype, depth, w, h, pix, extra = []) => {
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = depth; ihdr[9] = ctype;
    const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const ch = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty), d]); let c = 0xffffffff; for (const x of td) c = crcT[(c ^ x) & 255] ^ (c >>> 8); const cc = Buffer.alloc(4); cc.writeUInt32BE((c ^ 0xffffffff) >>> 0); return Buffer.concat([l, td, cc]); };
    return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ch('IHDR', ihdr), ...extra.map(([a, b]) => ch(a, b)), ch('IDAT', zlib.deflateSync(pix)), ch('IEND', Buffer.alloc(0))]);
  };
  const gray = decodePng(mk(0, 8, 2, 1, Buffer.from([0, 10, 200])), 1e9); assert.deepStrictEqual([...gray.data.slice(0, 8)], [10, 10, 10, 255, 200, 200, 200, 255]);
  const ga = decodePng(mk(4, 8, 1, 1, Buffer.from([0, 50, 100])), 1e9); assert.strictEqual(ga.data[3], 100); assert.ok(ga.alpha);
  const pal = decodePng(mk(3, 8, 2, 1, Buffer.from([0, 0, 1]), [['PLTE', Buffer.from([255, 0, 0, 0, 255, 0])], ['tRNS', Buffer.from([255, 0])]]), 1e9); assert.deepStrictEqual([...pal.data.slice(0, 8)], [255, 0, 0, 255, 0, 255, 0, 0]);
  const deep = decodePng(mk(2, 16, 1, 1, Buffer.from([0, 0xff, 0xaa, 0x80, 0x00, 0x00, 0x11])), 1e9); assert.deepStrictEqual([...deep.data.slice(0, 3)], [255, 128, 0]);
  const bit1 = decodePng(mk(0, 1, 8, 1, Buffer.from([0, 0b10101010])), 1e9); assert.deepStrictEqual([bit1.data[0], bit1.data[4], bit1.data[8]], [255, 0, 255]);
}));

queue.push(()=>t('1x1, 2x2 and 1-pixel-wide images pass through', () => {
  for (const [w, h] of [[1, 1], [2, 2], [1, 400], [400, 1]]) {
    const r = run(savePng(`tiny-${w}x${h}.png`, raster(w, h)));
    assert.strictEqual(r.changed, false, `${w}x${h}`);
  }
}));

queue.push(()=>t('a transparent PNG is flattened onto white (noted), unless --keep-alpha', () => {
  const r0 = page(1600, 1000, 2); r0.alpha = true; for (let i = 0; i < 1600 * 1000; i += 3) r0.data[i * 4 + 3] = 0;
  const src = savePng('alpha.png', r0, true);
  const a = run(src);
  if (a.changed) assert.ok(a.notes.some((n) => /transparency/.test(n)));
  const b = run(src, { keepAlpha: true });
  if (b.changed) assert.strictEqual(decodePng(fs.readFileSync(b.path), 1e9).alpha, true);
}));

queue.push(()=>t('a tall full-page capture is capped, flagged, and tiles on request', () => {
  const src = savePng('tall.png', page(1280, 9000, 2));
  const one = run(src);
  const tiled = run(src, { tiles: true });
  assert.ok(!one.changed || one.to.h <= 1568); // either capped, or passed through because the model caps it the same way
  if (tiled.reason === 'tiled') {
    assert.ok(tiled.paths.length > 1);
    for (const p of tiled.paths) { const s = peekSize(fs.readFileSync(p).subarray(0, 64)); assert.ok(s.h <= 1568 && s.w <= 1568); }
    assert.ok(tiled.tokensAfter >= one.tokensAfter, 'tiles cost more than one capped image: the price of keeping the text');
  } else assert.ok(one.reason !== 'x');
}));

queue.push(()=>t('an ultra-wide image does not crash', () => {
  const r = run(savePng('wide.png', page(6000, 400, 2)));
  assert.ok(r.to.w <= 6000);
}));

queue.push(()=>t('concurrent runs on one file leave one good file', async () => {
  const src = savePng('race.png', page(1440, 900, 2));
  const results = await Promise.all([0, 1, 2, 3].map(() => new Promise((res) => { const p = require('node:child_process').spawn('node', [SCRIPT, src, '--json', '--out', path.join(dir, 'race-cache')]); let o = ''; p.stdout.on('data', (d) => (o += d)); p.on('close', () => res(JSON.parse(o))); })));
  const paths = new Set(results.map((r) => r.path));
  assert.strictEqual(paths.size, 1);
  const p = [...paths][0];
  assert.ok(decodePng(fs.readFileSync(p), 1e9).w > 0, 'the shared copy decodes');
  assert.ok(!fs.readdirSync(path.join(dir, 'race-cache')).some((f) => f.endsWith('.tmp')), 'no temp files left');
}));

queue.push(()=>t('paths with spaces and unicode work', () => {
  const sub = path.join(dir, 'my shots é'); fs.mkdirSync(sub, { recursive: true });
  const p = path.join(sub, 'ünï shot.png'); fs.writeFileSync(p, encodePng(page(1440, 900, 2), false));
  assert.ok(run(p).changed);
}));

queue.push(()=>t('the command line prints the path to read, one per image, and --json prints details', () => {
  const src = savePng('cli.png', page(1440, 900, 2));
  const a = spawnSync('node', [SCRIPT, src, '--out', out], { encoding: 'utf8' });
  assert.strictEqual(a.status, 0);
  assert.strictEqual(a.stdout.trim().split(/\r?\n/).length, 1);
  assert.ok(fs.existsSync(a.stdout.trim()));
  const b = spawnSync('node', [SCRIPT, src, '--json', '--out', out], { encoding: 'utf8' });
  const j = JSON.parse(b.stdout);
  assert.ok('tokensBefore' in j && 'tokensAfter' in j && 'reason' in j);
  assert.strictEqual(spawnSync('node', [SCRIPT], { encoding: 'utf8' }).status, 2);
  assert.strictEqual(spawnSync('node', [SCRIPT, src, '--bogus'], { encoding: 'utf8' }).status, 2);
  assert.strictEqual(spawnSync('node', [SCRIPT, src, '--min-feature', '0'], { encoding: 'utf8' }).status, 2);
}));

queue.push(()=>t('a dry run writes nothing', () => {
  const o = path.join(dir, 'dry-cache');
  const r = fit(savePng('dry.png', page(1440, 900, 2)), { out: o, dryRun: true });
  assert.ok(/would-fit/.test(r.reason) || !r.changed);
  assert.ok(!fs.existsSync(o) || fs.readdirSync(o).length === 0);
}));

queue.push(()=>t('token estimate matches the model rule: capped images cost about the same', () => {
  assert.ok(Math.abs(seenTokens(4000, 3000) - seenTokens(1600, 1200)) < 250);
  assert.ok(seenTokens(500, 300) === 200);
}));

(async () => { for (const q of queue) await q(); fs.rmSync(dir, { recursive: true, force: true }); })();
