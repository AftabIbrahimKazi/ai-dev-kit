const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { activePersona, faithful, restyle } = require('../skills/addons/narrate.persona.js');

const t = async (name, fn) => { try { await fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } };
const persona = { name: 'female-pro', text: '# Vera - precise colleague' };
const fake = (handlers) => async (url, init) => {
  for (const [k, v] of Object.entries(handlers)) if (url.endsWith(k)) return typeof v === 'function' ? v(init) : v;
  throw new Error('no handler for ' + url);
};
const ok = (json) => ({ ok: true, json: async () => json });

(async () => {
  await t('faithful: keeps numbers and identifiers, rejects a changed number, a dropped path and a size blow-up or collapse', () => {
    const orig = 'The build passed with 34 tests. See skills/workflow/bump.js for the script.';
    assert.ok(faithful(orig, 'Build passed, 34 tests. The script is skills/workflow/bump.js.'));
    assert.ok(!faithful(orig, 'Build passed, 43 tests. The script is skills/workflow/bump.js.'));
    assert.ok(!faithful(orig, 'Build passed, 34 tests. See the bump script.'));
    assert.ok(!faithful(orig, 'Passed.'));
    assert.ok(!faithful(orig, orig + ' ' + orig));
    assert.ok(!faithful(orig, ''));
  });

  await t('restyle: a faithful rewrite is returned, tidied of markdown', async () => {
    const f = fake({ '/api/tags': ok({ models: [{ name: 'nomic-embed-text' }, { name: 'qwen2.5:1.5b' }] }), '/api/generate': (init) => { assert.strictEqual(JSON.parse(init.body).model, 'qwen2.5:1.5b'); return ok({ response: '**Build** passed, 34 tests.\n' }); } });
    assert.strictEqual(await restyle('The build passed with 34 tests.', persona, { fetch: f }), 'Build passed, 34 tests.');
  });

  await t('restyle: an unfaithful rewrite, a server error, no model and an unreachable server all return null (speak the original)', async () => {
    const piece = 'Exit code 2 in src/app.js.';
    assert.strictEqual(await restyle(piece, persona, { model: 'm', fetch: fake({ '/api/generate': ok({ response: 'Exit code 3 in src/app.js.' }) }) }), null);
    assert.strictEqual(await restyle(piece, persona, { model: 'm', fetch: fake({ '/api/generate': { ok: false } }) }), null);
    assert.strictEqual(await restyle(piece, persona, { fetch: fake({ '/api/tags': ok({ models: [] }) }) }), null);
    assert.strictEqual(await restyle(piece, persona, { fetch: async () => { throw new Error('ECONNREFUSED'); } }), null);
  });

  await t('restyle: the prompt carries the persona and the wording-only rules, and the text', async () => {
    let body;
    const f = fake({ '/api/generate': (init) => { body = JSON.parse(init.body); return ok({ response: 'Done.' }); } });
    await restyle('All done.', persona, { model: 'm', fetch: f });
    assert.ok(body.prompt.includes('Vera') && body.prompt.includes('keep every fact') && body.prompt.includes('All done.'));
    assert.strictEqual(body.stream, false);
  });

  await t('activePersona: null with no personality choice, the chosen persona text with one, custom from the user folder', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'nap-'));
    assert.strictEqual(activePersona(home), null);
    fs.writeFileSync(path.join(home, 'personality.json'), JSON.stringify({ gender: 'female', level: 'pro' }));
    const p = activePersona(home);
    assert.ok(p && p.name === 'female-pro' && p.text.length > 20);
    fs.mkdirSync(path.join(home, 'personas'), { recursive: true });
    fs.writeFileSync(path.join(home, 'personas', 'custom.md'), '# Captain - short orders');
    fs.writeFileSync(path.join(home, 'personality.json'), JSON.stringify({ custom: true }));
    assert.ok(activePersona(home).text.includes('Captain'));
    fs.writeFileSync(path.join(home, 'personality.json'), JSON.stringify({ gender: 'robot', level: 'pro' }));
    assert.strictEqual(activePersona(home), null);
    fs.writeFileSync(path.join(home, 'personality.json'), JSON.stringify({ gender: 'female', level: 'pro', everywhere: true }));
    assert.ok(activePersona(home), 'the session-injection switch does not affect the spoken persona');
  });
})();
