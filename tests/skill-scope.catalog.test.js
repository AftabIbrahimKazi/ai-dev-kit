const assert = require('node:assert');
const path = require('node:path');
const { catalog, loadPlain } = require('../skills/meta/skill-scope.catalog.js');
const { rows } = require('./fixtures/feature-requests.json');

const t = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const plain = loadPlain(path.join(__dirname, '..', 'skills', 'meta'));
const all = catalog(path.join(__dirname, '..'), plain);
const names = new Set(all.map((f) => f.name));

t('every feature has an everyday line', () => assert.deepStrictEqual(all.filter((f) => !f.plain).map((f) => f.name), []));
t('no line for a feature that is gone', () => assert.deepStrictEqual(Object.keys(plain).filter((n) => !names.has(n)), []));
t('every expected feature in the test set exists', () => assert.deepStrictEqual(rows.flatMap((r) => r.want).filter((n) => !names.has(n)), []));
t('the test set has no repeats and includes requests that need no feature', () => {
  assert.strictEqual(new Set(rows.map((r) => r.prompt)).size, rows.length);
  assert.ok(rows.filter((r) => !r.want.length).length >= 10);
});
