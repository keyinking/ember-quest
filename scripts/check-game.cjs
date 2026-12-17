'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'js/game.js'), 'utf8');

assert.match(html, /<link rel="stylesheet" href="\.\/styles\.css">/, 'HTML must load the external stylesheet');
assert.match(html, /<script src="\.\/js\/game\.js" defer><\/script>/, 'HTML must load the external game runtime');
assert.doesNotMatch(html, /<style[\s>]/i, 'No inline/nested style blocks are allowed in the shell');
assert.doesNotMatch(html, /<script(?![^>]*src=)[^>]*>/i, 'No inline scripts are allowed in the shell');
assert.match(html, /Content-Security-Policy/, 'A content security policy must be present');
assert.match(html, /assets\/ember-quest\.svg/, 'A project favicon must be referenced');

assert.match(html, /id="settings"/, 'A dedicated settings screen must exist');
assert.match(js, /function playSfx\(/, 'Procedural sound feedback must exist');
assert.match(js, /function bindSettings\(/, 'Settings controls must be wired');
assert.match(js, /SETTINGS_KEY='emberQuestSettings_v1'/, 'Settings must have an independent persistence key');

assert.match(css, /prefers-reduced-motion/, 'Motion preferences must be respected');
assert.match(css, /\.card\.playing/, 'Card launch feedback must exist');
assert.match(js, /function resolveEndTurn\\(\\)\\{let c=s&&s\\.combat;/, 'Enemy turn resolver must exist independently of the animation lock');
const resolverStart = js.indexOf('function resolveEndTurn()');
const resolverEnd = js.indexOf('function rarityLabel', resolverStart);
assert.ok(resolverStart >= 0 && resolverEnd > resolverStart, 'Enemy turn resolver must be a complete function');
assert.doesNotMatch(js.slice(resolverStart, resolverEnd), /cardActionBusy/, 'Enemy turn resolution must not reject its own animation lock');
assert.match(js, /if\\(s\\.combat&&s\\.combat\\.phase==='resolving-enemy-turn'\\)s\\.combat\\.phase='enemy-turn-pending'/, 'Interrupted enemy turn resolution must be resumable after loading');
assert.match(js, /function renderPendingReward\(/, 'Pending reward recovery must exist');
assert.match(js, /activeNode=s\.activeNodeId\?s\.route\.flatMap/, 'Active battle node must be restored from a save');
assert.match(js, /gameStorage=window\.emberQuestDesktop\?\.storage\|\|localStorage/, 'Browser and desktop storage must share one interface');
new Function(js);

const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
const dynamicIds = new Set(['forgeToast', 'devDeleteCard']);
const referenced = new Set([...js.matchAll(/\$\('([^']+)'\)/g)].map(match => match[1]));
const missing = [...referenced].filter(id => !ids.has(id) && !dynamicIds.has(id));
assert.deepEqual(missing, [], 'All statically referenced DOM ids must exist');

const expectedFiles = ['electron/main.cjs', 'electron/preload.cjs', 'assets/ember-quest.svg'];
for (const file of expectedFiles) {
  assert.ok(fs.existsSync(path.join(root, file)), `Missing required project file: ${file}`);
}
process.stdout.write('Static game checks passed.\n');
