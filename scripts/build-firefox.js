// Build the Firefox-only AMO upload archive without changing the Chrome source.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist-firefox');
const sourceManifest = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8'));

fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync(SRC, DIST, { recursive: true });

const manifestPath = path.join(DIST, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
// Firefox MV3 uses non-persistent background scripts/event pages, not Chrome's worker.
manifest.background = { scripts: ['background.js'] };
delete manifest.minimum_chrome_version;
manifest.browser_specific_settings = {
  gecko: {
    id: '{71fab557-4862-4ecc-b909-92cdf0b777ba}',
    strict_min_version: '140.0',
    data_collection_permissions: { required: ['none'] }
  }
};
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

const version = sourceManifest.version;
const archive = path.join(ROOT, 'dist', `ManyTweaks-Firefox-${version}.zip`);
fs.mkdirSync(path.dirname(archive), { recursive: true });
fs.rmSync(archive, { force: true });

if (process.platform === 'win32') {
  execFileSync('powershell', ['-NoProfile', '-Command',
    `Compress-Archive -Path '${DIST}\\*' -DestinationPath '${archive}'`], { stdio: 'inherit' });
} else {
  execFileSync('zip', ['-qr', archive, '.'], { cwd: DIST, stdio: 'inherit' });
}

console.log(`Wrote ${archive}`);
