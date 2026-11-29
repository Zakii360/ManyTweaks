// Zips src/ into dist/ManyTweaks-<version>.zip (manifest.json at the zip root).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const src = path.resolve(__dirname, '../src');
const dist = path.resolve(__dirname, '../dist');
const version = JSON.parse(fs.readFileSync(path.join(src, 'manifest.json'), 'utf8')).version;
fs.mkdirSync(dist, { recursive: true });
const out = path.join(dist, `ManyTweaks-${version}.zip`);
fs.rmSync(out, { force: true });

if (process.platform === 'win32') {
  execFileSync('powershell', ['-NoProfile', '-Command',
    `Compress-Archive -Path '${src}\\*' -DestinationPath '${out}'`], { stdio: 'inherit' });
} else {
  execFileSync('zip', ['-qr', out, '.'], { cwd: src, stdio: 'inherit' });
}
console.log('Wrote ' + out);
