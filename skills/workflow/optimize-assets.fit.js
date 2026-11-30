#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.XHEIGHT = exports.EDGE_PAD = exports.Unsupported = exports.DEFAULTS = void 0;
exports.seenTokens = seenTokens;
exports.peekSize = peekSize;
exports.decodePng = decodePng;
exports.encodePng = encodePng;
exports.analyze = analyze;
exports.shrink = shrink;
exports.plan = plan;
exports.fit = fit;
// Fits a screenshot to the smallest size that keeps its smallest text readable, so an AI model reads it for fewer tokens.
// Plain Node, no dependencies. It never edits the original: the fitted copy goes to a cache folder, and an image that cannot
// be made smaller (or cannot be read safely) is passed through untouched. It only ever shrinks: the output is never larger than the input.
//
//   node fit.js <image>...            prints the path to read for each image (the original when nothing was gained)
//   node fit.js <image>... --json     one JSON object per image: path, from/to size, estimated tokens, reason, notes
//   node fit.js <image> --tiles       a tall or wide image whose text would be too small as one image is cut into overlapping tiles
// Options: --min-feature N (smallest text size to keep, in rendered px; default 6.5), --max-edge N (default 1568), --out DIR, --dry-run, --keep-alpha.
//
// How it decides: it finds glyph-sized shapes by edge detection, takes the small end of their heights as the smallest text, and picks
// the smallest scale that keeps that text at --min-feature pixels. It never goes above what the model would downscale to anyway.
// PNG is decoded natively. Other formats (jpg, webp, gif, bmp, tiff) go through ImageMagick, or ffmpeg, when installed, else pass through.
const childProcess = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const zlib = require("node:zlib");
exports.DEFAULTS = { minFeature: 6.5, maxEdge: 1568, maxPixels: 64e6, maxArea: 1.15e6, out: null, dryRun: false, tiles: false, keepAlpha: false };
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const tokens = (w, h) => Math.round((w * h) / 750);
// What the model is charged for an image as it is: the model fits it inside a long-edge box and a pixel budget first, so a huge image costs about as much as a capped one.
function seenTokens(w, h, o = exports.DEFAULTS) {
    const k = Math.min(1, o.maxEdge / Math.max(w, h), Math.sqrt(o.maxArea / (w * h)));
    return tokens(Math.round(w * k), Math.round(h * k));
}
// ---------------------------------------------------------------- reading dimensions without decoding
function peekSize(buf) {
    if (buf.length >= 24 && buf.subarray(0, 8).equals(PNG_SIG))
        return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), kind: 'png' };
    if (buf.length >= 10 && buf.toString('latin1', 0, 3) === 'GIF')
        return { w: buf.readUInt16LE(6), h: buf.readUInt16LE(8), kind: 'gif' };
    if (buf.length >= 26 && buf.toString('latin1', 0, 2) === 'BM')
        return { w: Math.abs(buf.readInt32LE(18)), h: Math.abs(buf.readInt32LE(22)), kind: 'bmp' };
    if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
        let i = 2;
        while (i + 9 < buf.length) {
            if (buf[i] !== 0xff) {
                i++;
                continue;
            }
            const m = buf[i + 1];
            if (m === 0xff) {
                i++;
                continue;
            }
            if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01) {
                i += 2;
                continue;
            }
            const len = buf.readUInt16BE(i + 2);
            if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc)
                return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5), kind: 'jpg' };
            i += 2 + len;
        }
        return null;
    }
    if (buf.length >= 30 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') {
        const t = buf.toString('latin1', 12, 16);
        if (t === 'VP8X')
            return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3), kind: 'webp' };
        if (t === 'VP8L') {
            const b = buf.readUInt32LE(21);
            return { w: 1 + (b & 0x3fff), h: 1 + ((b >> 14) & 0x3fff), kind: 'webp' };
        }
        if (t === 'VP8 ')
            return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff, kind: 'webp' };
    }
    return null;
}
// ---------------------------------------------------------------- PNG decode (all colour types, 1-16 bit; interlaced is refused)
class Unsupported extends Error {
}
exports.Unsupported = Unsupported;
function decodePng(buf, maxPixels) {
    if (buf.length < 33 || !buf.subarray(0, 8).equals(PNG_SIG))
        throw new Unsupported('not-png');
    let pos = 8;
    let w = 0, h = 0, depth = 0, ctype = 0, interlace = 0;
    let plte = null;
    let trns = null;
    const idat = [];
    let sawEnd = false;
    while (pos + 8 <= buf.length) {
        const len = buf.readUInt32BE(pos);
        const type = buf.toString('latin1', pos + 4, pos + 8);
        const body = buf.subarray(pos + 8, pos + 8 + len);
        if (body.length < len)
            throw new Error('truncated');
        if (type === 'IHDR') {
            w = body.readUInt32BE(0);
            h = body.readUInt32BE(4);
            depth = body[8];
            ctype = body[9];
            interlace = body[12];
        }
        else if (type === 'PLTE')
            plte = body;
        else if (type === 'tRNS')
            trns = body;
        else if (type === 'IDAT')
            idat.push(body);
        else if (type === 'IEND') {
            sawEnd = true;
            break;
        }
        pos += 12 + len;
    }
    if (!w || !h)
        throw new Error('no-header');
    if (!sawEnd || !idat.length)
        throw new Error('truncated');
    if (interlace)
        throw new Unsupported('interlaced');
    if (w * h > maxPixels)
        throw new Unsupported('too-large');
    const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ctype];
    if (!channels || ![1, 2, 4, 8, 16].includes(depth))
        throw new Error('bad-header');
    const bpp = Math.max(1, (channels * depth) >> 3); // bytes per pixel, for filtering
    const stride = (w * channels * depth + 7) >> 3;
    const raw = zlib.inflateSync(Buffer.concat(idat), { maxOutputLength: (stride + 1) * h + 16 });
    if (raw.length < (stride + 1) * h)
        throw new Error('truncated');
    // unfilter in place, row by row
    const pix = Buffer.allocUnsafe(stride * h);
    for (let y = 0; y < h; y++) {
        const f = raw[y * (stride + 1)];
        const src = y * (stride + 1) + 1;
        const dst = y * stride;
        const up = y ? dst - stride : -1;
        for (let i = 0; i < stride; i++) {
            const a = i >= bpp ? pix[dst + i - bpp] : 0;
            const b = up >= 0 ? pix[up + i] : 0;
            const c = up >= 0 && i >= bpp ? pix[up + i - bpp] : 0;
            let v = raw[src + i];
            if (f === 1)
                v += a;
            else if (f === 2)
                v += b;
            else if (f === 3)
                v += (a + b) >> 1;
            else if (f === 4) {
                const p = a + b - c;
                const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
                v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
            }
            else if (f !== 0)
                throw new Error('bad-filter');
            pix[dst + i] = v & 255;
        }
    }
    // to RGBA8
    const out = new Uint8Array(w * h * 4);
    let alpha = false;
    const sample = (row, idx) => {
        if (depth === 8)
            return pix[row + idx];
        if (depth === 16)
            return (pix[row + idx * 2] << 8) | pix[row + idx * 2 + 1];
        const per = 8 / depth;
        const byte = pix[row + Math.floor(idx / per)];
        return (byte >> (8 - depth * ((idx % per) + 1))) & ((1 << depth) - 1);
    };
    const to8 = (v) => (depth === 8 ? v : depth === 16 ? v >> 8 : Math.round((v * 255) / ((1 << depth) - 1)));
    const key = trns && ctype === 0 ? trns.readUInt16BE(0) : -1;
    const keyRgb = trns && ctype === 2 ? [trns.readUInt16BE(0), trns.readUInt16BE(2), trns.readUInt16BE(4)] : null;
    for (let y = 0; y < h; y++) {
        const row = y * stride;
        for (let x = 0; x < w; x++) {
            const o = (y * w + x) * 4;
            let r = 0, g = 0, b = 0, a = 255;
            if (ctype === 0) {
                const s = sample(row, x);
                r = g = b = to8(s);
                if (s === key)
                    a = 0;
            }
            else if (ctype === 2) {
                const sr = sample(row, x * 3), sg = sample(row, x * 3 + 1), sb = sample(row, x * 3 + 2);
                r = to8(sr);
                g = to8(sg);
                b = to8(sb);
                if (keyRgb && sr === keyRgb[0] && sg === keyRgb[1] && sb === keyRgb[2])
                    a = 0;
            }
            else if (ctype === 3) {
                const i = sample(row, x);
                if (!plte || i * 3 + 2 >= plte.length)
                    throw new Error('bad-palette');
                r = plte[i * 3];
                g = plte[i * 3 + 1];
                b = plte[i * 3 + 2];
                if (trns && i < trns.length)
                    a = trns[i];
            }
            else if (ctype === 4) {
                r = g = b = to8(sample(row, x * 2));
                a = to8(sample(row, x * 2 + 1));
            }
            else {
                r = to8(sample(row, x * 4));
                g = to8(sample(row, x * 4 + 1));
                b = to8(sample(row, x * 4 + 2));
                a = to8(sample(row, x * 4 + 3));
            }
            if (a !== 255)
                alpha = true;
            out[o] = r;
            out[o + 1] = g;
            out[o + 2] = b;
            out[o + 3] = a;
        }
    }
    return { w, h, data: out, alpha };
}
// ---------------------------------------------------------------- PNG encode
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++)
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
} return t; })();
function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++)
    c = CRC_TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, body) {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length, 0);
    head.write(type, 4, 'latin1');
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0);
    return Buffer.concat([head, body, tail]);
}
function encodePng(r, withAlpha) {
    const ch = withAlpha ? 4 : 3;
    const stride = r.w * ch;
    const rows = Buffer.allocUnsafe((stride + 1) * r.h);
    const line = Buffer.allocUnsafe(stride);
    const prev = Buffer.alloc(stride);
    const cand = [0, 1, 2, 3, 4].map(() => Buffer.allocUnsafe(stride));
    for (let y = 0; y < r.h; y++) {
        for (let x = 0; x < r.w; x++) {
            const s = (y * r.w + x) * 4;
            const d = x * ch;
            line[d] = r.data[s];
            line[d + 1] = r.data[s + 1];
            line[d + 2] = r.data[s + 2];
            if (withAlpha)
                line[d + 3] = r.data[s + 3];
        }
        const sums = [0, 0, 0, 0, 0];
        for (let i = 0; i < stride; i++) {
            const a = i >= ch ? line[i - ch] : 0, b = prev[i], c = i >= ch ? prev[i - ch] : 0, v = line[i];
            const p = a + b - c;
            const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
            const fv = [v, v - a, v - b, v - ((a + b) >> 1), v - (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)];
            for (let f = 0; f < 5; f++) {
                const q = fv[f] & 255;
                cand[f][i] = q;
                sums[f] += q < 128 ? q : 256 - q;
            }
        }
        let best = 0;
        for (let f = 1; f < 5; f++)
            if (sums[f] < sums[best])
                best = f;
        rows[y * (stride + 1)] = best;
        cand[best].copy(rows, y * (stride + 1) + 1);
        line.copy(prev);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(r.w, 0);
    ihdr.writeUInt32BE(r.h, 4);
    ihdr[8] = 8;
    ihdr[9] = withAlpha ? 6 : 2;
    return Buffer.concat([PNG_SIG, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
// ---------------------------------------------------------------- finding the smallest text
// A line of text is a band of rows that carry edges. The picture is cut into narrow vertical strips so a sidebar, a table and a footer
// are measured apart; in each strip a run of consecutive edge rows is a band, and its height is the height of that line of text.
// Borders and rules (one or two rows), photos (bands that never end) and lone marks (too little ink) are not text and are dropped.
// Banding needs no per-glyph shapes, so it holds up for tiny text whose letters touch.
const STRIP = 96;
exports.EDGE_PAD = 2; // rows of anti-aliased edge counted on top of the glyph itself
exports.XHEIGHT = 0.55; // x-height as a share of font size for UI fonts: the measured core is about this share of the size, plus the edge
const MIN_BAND = 5, MAX_BAND = 48, MIN_ROW_MEDIAN = 5; // per-row edge count a text band must reach in its middle // rows: under 5 is a rule or a speck, over 48 is a graphic or a block of rows with no gaps
function analyze(r) {
    const { w, h } = r;
    const luma = new Uint8Array(w * h);
    for (let i = 0, p = 0; i < luma.length; i++, p += 4) {
        const a = r.data[p + 3] / 255; // transparent areas read as white, as a viewer would show them on a page
        luma[i] = ((r.data[p] * 77 + r.data[p + 1] * 150 + r.data[p + 2] * 29) >> 8) * a + 255 * (1 - a);
    }
    const T = 22; // gradient needed to count as an edge: low enough for light grey on white, high enough to ignore smooth gradients
    const strips = Math.max(1, Math.floor(w / STRIP));
    const bands = [];
    const counts = [];
    let edges = 0, activeRows = 0, rowsTotal = 0;
    for (let s = 0; s < strips; s++) {
        const xa = s * STRIP + 1, xb = s === strips - 1 ? w - 1 : (s + 1) * STRIP;
        let start = -1, gap = 0, ink = 0;
        counts.length = 0;
        const close = (end) => {
            const bh = end - start + 1;
            const mid = counts.slice().sort((p, q) => p - q)[counts.length >> 1] || 0; // a corner or a rule has a thin tail of edges; text has a body
            if (start >= 0 && bh >= MIN_BAND && ink >= 40 && mid >= MIN_ROW_MEDIAN) {
                const top = Math.max(...counts); // the x-height rows of a line are its densest; ascenders and descenders are sparse
                bands.push({ row: start, h: bh, core: counts.filter((n) => n >= top * 0.5).length, ink });
            }
            start = -1;
            ink = 0;
            gap = 0;
            counts.length = 0;
        };
        for (let y = 1; y < h - 1; y++) {
            let c = 0;
            for (let x = xa; x < xb; x++) {
                const i = y * w + x;
                if (Math.abs(luma[i + 1] - luma[i - 1]) + Math.abs(luma[i + w] - luma[i - w]) >= T)
                    c++;
            }
            edges += c;
            rowsTotal++;
            if (c >= (xb - xa) * 0.9) {
                if (start >= 0)
                    close(y - 1 - gap);
                gap = 0;
                continue;
            } // a rule: a border or divider, never text
            if (c >= 2) {
                activeRows++;
                if (start < 0)
                    start = y;
                gap = 0;
                ink += c;
                counts.push(c);
            }
            else if (start >= 0 && ++gap > 1)
                close(y - gap); // a one-row dip inside a line (the gap in a lowercase 'e') does not end it
        }
        if (start >= 0)
            close(h - 2 - gap);
    }
    const edgeShare = edges / (w * h);
    // The same line shows up in several strips, each seeing only some of its letters; its true height is the tallest of those views.
    const text = bands.filter((b) => b.h <= MAX_BAND).sort((p, q) => p.row - q.row);
    const lines = [];
    for (const b of text) {
        const l = lines[lines.length - 1];
        if (l && b.row <= l.end + 3) {
            l.h = Math.max(l.h, b.core);
            l.end = Math.max(l.end, b.row + b.h - 1);
            l.n++;
        }
        else
            lines.push({ row: b.row, end: b.row + b.h - 1, h: b.core, n: 1 });
    }
    const busy = edgeShare > 0.3 || activeRows / Math.max(1, rowsTotal) > 0.85; // edges on nearly every row of every strip: a photo or a pattern
    const detail = lines.map((l) => ({ row: l.row, n: l.n, h: l.h }));
    if (busy || lines.length < 3)
        return { feature: null, glyphs: lines.length, edgeShare, busy, detail };
    const hs = lines.map((l) => l.h).sort((p, q) => p - q);
    return { feature: hs[0], glyphs: lines.length, edgeShare, busy: false, lines: hs, detail };
}
// ---------------------------------------------------------------- shrink (exact area average; never enlarges)
function shrink(r, nw, nh) {
    nw = Math.max(1, Math.min(nw, r.w));
    nh = Math.max(1, Math.min(nh, r.h));
    if (nw === r.w && nh === r.h)
        return r;
    const { w, h } = r;
    const kx = w / nw, ky = h / nh;
    // horizontal pass -> float rows of premultiplied RGBA
    const mid = new Float32Array(nw * h * 4);
    for (let ox = 0; ox < nw; ox++) {
        const a = ox * kx, b = a + kx;
        const first = Math.floor(a), last = Math.min(w - 1, Math.ceil(b) - 1);
        for (let y = 0; y < h; y++) {
            let R = 0, G = 0, B = 0, A = 0, W = 0;
            for (let sx = first; sx <= last; sx++) {
                const wt = Math.min(b, sx + 1) - Math.max(a, sx);
                if (wt <= 0)
                    continue;
                const p = (y * w + sx) * 4;
                const al = r.data[p + 3] / 255;
                R += r.data[p] * al * wt;
                G += r.data[p + 1] * al * wt;
                B += r.data[p + 2] * al * wt;
                A += al * wt;
                W += wt;
            }
            const o = (y * nw + ox) * 4;
            mid[o] = R / W;
            mid[o + 1] = G / W;
            mid[o + 2] = B / W;
            mid[o + 3] = A / W;
        }
    }
    const out = new Uint8Array(nw * nh * 4);
    for (let oy = 0; oy < nh; oy++) {
        const a = oy * ky, b = a + ky;
        const first = Math.floor(a), last = Math.min(h - 1, Math.ceil(b) - 1);
        for (let x = 0; x < nw; x++) {
            let R = 0, G = 0, B = 0, A = 0, W = 0;
            for (let sy = first; sy <= last; sy++) {
                const wt = Math.min(b, sy + 1) - Math.max(a, sy);
                if (wt <= 0)
                    continue;
                const p = (sy * nw + x) * 4;
                R += mid[p] * wt;
                G += mid[p + 1] * wt;
                B += mid[p + 2] * wt;
                A += mid[p + 3] * wt;
                W += wt;
            }
            const o = (oy * nw + x) * 4;
            const al = A / W;
            out[o] = al > 0 ? Math.round(R / W / al) : 0;
            out[o + 1] = al > 0 ? Math.round(G / W / al) : 0;
            out[o + 2] = al > 0 ? Math.round(B / W / al) : 0;
            out[o + 3] = Math.round(al * 255);
        }
    }
    return { w: nw, h: nh, data: out, alpha: r.alpha };
}
function crop(r, y, hh) {
    return { w: r.w, h: hh, data: r.data.subarray(y * r.w * 4, (y + hh) * r.w * 4), alpha: r.alpha };
}
function plan(w, h, a, o) {
    const long = Math.max(w, h);
    // what the model would do to this image on its own: it fits it in a long-edge box and a pixel budget
    const apiScale = Math.min(1, o.maxEdge / long, Math.sqrt(o.maxArea / (w * h)));
    // not enough text-like shapes (a photo, a chart, an icon sheet): there is no text height to protect, so use a mid size
    if (a.feature === null) {
        const photo = Math.min(1, 1024 / long);
        return { scale: Math.min(apiScale, photo), apiScale, neededScale: null, detailLimited: false, mode: a.busy ? 'busy' : 'no-text' };
    }
    const needed = Math.min(1, (o.minFeature * exports.XHEIGHT) / Math.max(1, a.feature - exports.EDGE_PAD));
    const floor = Math.min(1, 320 / long); // never shrink a long edge below 320 px
    const scale = Math.max(floor, Math.min(apiScale, needed));
    return { scale, apiScale, neededScale: needed, detailLimited: needed > apiScale + 1e-9, mode: 'text' };
}
// ---------------------------------------------------------------- decoding any supported file into a Raster
function magickBin() {
    for (const bin of ['magick', 'convert']) {
        const r = childProcess.spawnSync(bin, ['-version'], { encoding: 'utf8', timeout: 8000, windowsHide: true });
        if (!r.error && r.status === 0 && /ImageMagick/i.test(r.stdout))
            return bin;
    }
    return null;
}
function viaMagick(file, maxPixels) {
    const bin = magickBin();
    if (!bin)
        return null;
    const tmp = path.join(os.tmpdir(), `fit-${process.pid}-${Date.now()}.png`);
    try {
        // [0]: first frame only (animated gif/webp). Resized down first when huge, so memory stays bounded.
        const r = childProcess.spawnSync(bin, [file + '[0]', '-auto-orient', '-resize', `${Math.floor(Math.sqrt(maxPixels))}x${Math.floor(Math.sqrt(maxPixels))}>`, `PNG32:${tmp}`], { timeout: 60000, windowsHide: true });
        if (r.status !== 0 || !fs.existsSync(tmp))
            return null;
        return decodePng(fs.readFileSync(tmp), maxPixels);
    }
    catch {
        return null;
    }
    finally {
        try {
            fs.unlinkSync(tmp);
        }
        catch { /* nothing to clean */ }
    }
}
// Second decoder for jpg, webp, gif, bmp, tiff and avif when ImageMagick is absent: the first frame only, to a temporary PNG.
function viaFfmpeg(file, maxPixels) {
    const probe = childProcess.spawnSync('ffmpeg', ['-version'], { encoding: 'utf8', timeout: 8000, windowsHide: true });
    if (probe.error || probe.status !== 0)
        return null;
    const tmp = path.join(os.tmpdir(), `fit-ff-${process.pid}-${Date.now()}.png`);
    try {
        const r = childProcess.spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-frames:v', '1', '-pix_fmt', 'rgba', tmp], { timeout: 60000, windowsHide: true });
        if (r.status !== 0 || !fs.existsSync(tmp))
            return null;
        return decodePng(fs.readFileSync(tmp), maxPixels);
    }
    catch {
        return null;
    }
    finally {
        try {
            fs.unlinkSync(tmp);
        }
        catch { /* nothing to clean */ }
    }
}
function pass(input, reason, size, notes, t0) {
    const tk = size ? seenTokens(size.w, size.h) : null;
    return { input, path: input, paths: [input], changed: false, reason, from: size, to: size, tokensBefore: tk, tokensAfter: tk, feature: null, notes, ms: Date.now() - t0 };
}
function cacheDir(o) { return o.out || path.join(os.tmpdir(), 'ai-dev-kit-fit'); }
function sweep(dir) {
    try {
        const cut = Date.now() - 864e5;
        for (const f of fs.readdirSync(dir)) {
            const p = path.join(dir, f);
            if (fs.statSync(p).mtimeMs < cut)
                fs.unlinkSync(p);
        }
    }
    catch { /* a missing or busy folder is fine */ }
}
function writeAtomic(file, data) {
    const tmp = `${file}.${process.pid}.${crypto.randomBytes(3).toString('hex')}.tmp`;
    fs.writeFileSync(tmp, data);
    try {
        fs.renameSync(tmp, file);
    } // two runs on one image cannot leave a half-written file
    catch (e) { // Windows refuses to replace a file another run has open; that run already wrote the same bytes
        try {
            fs.unlinkSync(tmp);
        }
        catch { /* already gone */ }
        if (!fs.existsSync(file))
            throw e;
    }
}
function fit(input, opts = {}) {
    const o = { ...exports.DEFAULTS, ...opts };
    const t0 = Date.now();
    const notes = [];
    let st;
    try {
        st = fs.statSync(input);
    }
    catch {
        return pass(input, 'missing', null, ['file not found'], t0);
    }
    if (!st.isFile())
        return pass(input, 'not-a-file', null, [], t0);
    if (st.size === 0)
        return pass(input, 'empty', null, ['zero-byte file'], t0);
    let buf;
    try {
        buf = fs.readFileSync(input);
    }
    catch (e) {
        return pass(input, 'unreadable', null, [e.message], t0);
    }
    const peek = peekSize(buf);
    if (!peek)
        return pass(input, 'not-an-image', null, ['no image header found'], t0);
    const size = { w: peek.w, h: peek.h };
    if (!(size.w > 0 && size.h > 0))
        return pass(input, 'bad-size', null, [], t0);
    if (peek.kind !== path.extname(input).slice(1).toLowerCase().replace('jpeg', 'jpg'))
        notes.push(`file is ${peek.kind} though named ${path.extname(input)}`);
    const key = crypto.createHash('sha1').update([path.resolve(input), st.mtimeMs, st.size, o.minFeature, o.maxEdge, o.tiles, o.keepAlpha].join('|')).digest('hex').slice(0, 10);
    const dir = cacheDir(o);
    const base = path.basename(input, path.extname(input)).replace(/[^\w.-]+/g, '_').slice(0, 40);
    const single = path.join(dir, `${base}-${key}.png`);
    if (!o.dryRun && fs.existsSync(single) && !o.tiles) { // same file, same settings: reuse
        const c = peekSize(fs.readFileSync(single).subarray(0, 64));
        if (c)
            return { input, path: single, paths: [single], changed: true, reason: 'cached', from: size, to: { w: c.w, h: c.h }, tokensBefore: seenTokens(size.w, size.h, o), tokensAfter: tokens(c.w, c.h), feature: null, notes, ms: Date.now() - t0 };
    }
    let raster = null;
    try {
        if (peek.kind === 'png')
            raster = decodePng(buf, o.maxPixels);
    }
    catch (e) {
        const m = e.message;
        if (!(e instanceof Unsupported))
            return pass(input, 'corrupt', size, [`png did not decode: ${m}`], t0);
        notes.push(`native decoder: ${m}`);
    }
    if (!raster)
        raster = viaMagick(input, o.maxPixels) || viaFfmpeg(input, o.maxPixels);
    if (!raster)
        return pass(input, peek.kind === 'png' ? 'undecodable' : 'no-decoder', size, [...notes, peek.kind === 'png' ? 'could not be decoded here' : 'install ImageMagick or ffmpeg to fit ' + peek.kind], t0);
    const a = analyze(raster);
    const p = plan(raster.w, raster.h, a, o);
    if (raster.w !== size.w || raster.h !== size.h)
        notes.push(`decoded at ${raster.w}x${raster.h} (source ${size.w}x${size.h})`);
    const beforeSeen = seenTokens(size.w, size.h, o);
    const before = beforeSeen;
    let nw = Math.max(1, Math.round(raster.w * p.scale)), nh = Math.max(1, Math.round(raster.h * p.scale));
    if (p.detailLimited)
        notes.push(`smallest text is about ${((a.feature - exports.EDGE_PAD) / exports.XHEIGHT).toFixed(0)}px; this size keeps it near ${(((a.feature - exports.EDGE_PAD) / exports.XHEIGHT) * p.scale).toFixed(1)}px (wanted ${o.minFeature}px)`);
    // an image too long or wide to keep its text at one size: cut it, with overlap, when asked
    if (o.tiles && p.detailLimited) {
        const s = p.neededScale;
        const sw = Math.round(raster.w * s), sh = Math.round(raster.h * s);
        const scaled = shrink(raster, sw, sh);
        const vertical = scaled.h >= scaled.w;
        const src = vertical ? scaled : transpose(scaled);
        const tileH = Math.max(64, Math.min(o.maxEdge, Math.floor(o.maxArea / src.w)));
        const overlap = Math.max(16, Math.round(tileH * 0.05));
        const count = Math.max(1, Math.ceil((src.h - overlap) / (tileH - overlap)));
        if (count > 1 && !o.dryRun) {
            fs.mkdirSync(dir, { recursive: true });
            sweep(dir);
            const paths = [];
            let total = 0;
            for (let i = 0; i < count; i++) {
                const y = Math.min(i * (tileH - overlap), src.h - tileH);
                const hh = Math.min(tileH, src.h);
                const tile = crop(src, Math.max(0, y), hh);
                const out = vertical ? tile : transpose(tile);
                const file = path.join(dir, `${base}-${key}.tile${i + 1}of${count}.png`);
                writeAtomic(file, encodePng(out, raster.alpha && o.keepAlpha));
                paths.push(file);
                total += tokens(out.w, out.h);
            }
            notes.push(`cut into ${count} overlapping tiles of about ${vertical ? src.w + 'x' + tileH : tileH + 'x' + src.w}; read them in order`);
            return { input, path: paths[0], paths, changed: true, reason: 'tiled', from: size, to: { w: sw, h: sh }, tokensBefore: before, tokensAfter: total, feature: a.feature, notes, ms: Date.now() - t0, detailLimited: true };
        }
    }
    // nothing gained: keep the original (a smaller-pixel file that is not smaller in tokens buys nothing)
    const afterTok = tokens(nw, nh);
    if (nw >= size.w && nh >= size.h)
        return { ...pass(input, 'already-small', size, notes, t0), feature: a.feature, detailLimited: p.detailLimited };
    if (afterTok >= beforeSeen * 0.97 && p.mode === 'text')
        return { ...pass(input, 'no-gain', size, notes, t0), feature: a.feature, detailLimited: p.detailLimited };
    if (o.dryRun)
        return { input, path: input, paths: [input], changed: false, reason: `would-fit-${p.mode}`, from: size, to: { w: nw, h: nh }, tokensBefore: before, tokensAfter: afterTok, feature: a.feature, notes, ms: Date.now() - t0, detailLimited: p.detailLimited };
    const small = shrink(raster, nw, nh);
    nw = small.w;
    nh = small.h;
    fs.mkdirSync(dir, { recursive: true });
    sweep(dir);
    writeAtomic(single, encodePng(small, raster.alpha && o.keepAlpha));
    if (raster.alpha && !o.keepAlpha)
        notes.push('transparency flattened onto white');
    return { input, path: single, paths: [single], changed: true, reason: p.mode, from: size, to: { w: nw, h: nh }, tokensBefore: before, tokensAfter: tokens(nw, nh), feature: a.feature, notes, ms: Date.now() - t0, detailLimited: p.detailLimited };
}
function transpose(r) {
    const out = new Uint8Array(r.data.length);
    for (let y = 0; y < r.h; y++)
        for (let x = 0; x < r.w; x++) {
            const s = (y * r.w + x) * 4, d = (x * r.h + y) * 4;
            out[d] = r.data[s];
            out[d + 1] = r.data[s + 1];
            out[d + 2] = r.data[s + 2];
            out[d + 3] = r.data[s + 3];
        }
    return { w: r.h, h: r.w, data: out, alpha: r.alpha };
}
// ---------------------------------------------------------------- command line
function main() {
    const argv = process.argv.slice(2);
    const files = [];
    let json = false;
    const o = {};
    for (let i = 0; i < argv.length; i++) {
        const t = argv[i];
        if (t === '--json')
            json = true;
        else if (t === '--tiles')
            o.tiles = true;
        else if (t === '--dry-run')
            o.dryRun = true;
        else if (t === '--keep-alpha')
            o.keepAlpha = true;
        else if (t === '--min-feature')
            o.minFeature = Number(argv[++i]);
        else if (t === '--max-edge')
            o.maxEdge = Number(argv[++i]);
        else if (t === '--out')
            o.out = argv[++i];
        else if (t.startsWith('--')) {
            console.error(`unknown option ${t}`);
            process.exit(2);
        }
        else
            files.push(t);
    }
    if (!files.length || [o.minFeature, o.maxEdge].some((n) => n !== undefined && !(n > 0))) {
        console.error('usage: fit.js <image>... [--json] [--tiles] [--min-feature N] [--max-edge N] [--out DIR] [--dry-run] [--keep-alpha]');
        process.exit(2);
    }
    for (const f of files) {
        let r;
        try {
            r = fit(f, o);
        }
        catch (e) {
            r = pass(f, 'error', null, [e.message], Date.now());
        } // never let this break the caller
        if (json)
            console.log(JSON.stringify(r));
        else
            for (const p of r.paths)
                console.log(p);
    }
}
if (require.main === module)
    main();
