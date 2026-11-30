#!/usr/bin/env node
// Copies this extension into every editor's extensions folder found; no build, no marketplace. Logic: ../install-common.js
//   node install.js            install or update, verified byte for byte
//   node install.js --remove   uninstall
const code = require('../install-common.js').run(__dirname, ['package.json', 'extension.js', 'lib.js', 'media/icon.svg']);
if (code === 0 && !process.argv.includes('--remove')) console.log('Fully quit and reopen the editor (or run Developer: Reload Window). The buttons appear at the right of the status bar.');
process.exit(code);
