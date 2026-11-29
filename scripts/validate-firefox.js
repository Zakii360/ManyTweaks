// Static checks for the Firefox package produced by build-firefox.js.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const DIST = path.resolve(__dirname, '../dist-firefox');
const read = (f) => fs.readFileSync(path.join(DIST, f), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
function assert(ok, message) { if (!ok) throw new Error(message); }
assert(manifest.manifest_version === 3, 'Expected Manifest V3');
assert(manifest.background?.scripts?.includes('background.js'), 'Firefox background script missing');
assert(!manifest.background?.service_worker, 'Firefox package should not use a service worker');
assert(manifest.browser_specific_settings?.gecko?.id === '{71fab557-4862-4ecc-b909-92cdf0b777ba}', 'Gecko add-on ID missing');
assert(manifest.browser_specific_settings.gecko.strict_min_version === '140.0', 'Expected Firefox 140 minimum');
assert(JSON.stringify(manifest.browser_specific_settings.gecko.data_collection_permissions) === JSON.stringify({ required: ['none'] }), 'Data collection declaration must say none');
for (const icon of Object.values(manifest.icons || {})) assert(fs.existsSync(path.join(DIST, icon)), `Missing icon ${icon}`);
for (const entry of manifest.content_scripts || []) for (const file of entry.js || []) assert(fs.existsSync(path.join(DIST, file)), `Missing content script ${file}`);
assert(fs.existsSync(path.join(DIST, manifest.action.default_popup)), 'Popup file missing');
assert(fs.existsSync(path.join(DIST, manifest.options_ui.page)), 'Options page missing');
console.log('Firefox package checks passed.');
