// Tiny pages that look like the things ManyTweaks changes.
const http = require('http');

// 0.5 seconds of silence, for the autoplay test
function wav() {
  const n = 4000, b = Buffer.alloc(44 + n);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28);
  b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); b.fill(128, 44);
  return b;
}

// 64x64 PNG: a red disc on white (flat=true) or on nothing (flat=false)
function png(flat) {
  const zlib = require('zlib');
  const W = 64, raw = Buffer.alloc((W * 4 + 1) * W);
  for (let y = 0; y < W; y++) {
    raw[y * (W * 4 + 1)] = 0;
    for (let x = 0; x < W; x++) {
      const inside = (x - 32) ** 2 + (y - 32) ** 2 < 18 ** 2;
      const o = y * (W * 4 + 1) + 1 + x * 4;
      if (inside) { raw[o] = 220; raw[o + 1] = 30; raw[o + 2] = 30; raw[o + 3] = 255; }
      else if (flat) { raw[o] = 255; raw[o + 1] = 255; raw[o + 2] = 255; raw[o + 3] = 255; }
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(W, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const pages = {
  '/pics': `<!doctype html><body style="margin:0;background:#eee">
<img id="flat" src="http://img.test:8099/flat.png" style="position:absolute;left:20px;top:20px;width:128px;height:128px">
<div id="cover" style="position:absolute;left:20px;top:20px;width:128px;height:128px"></div>
<img id="logo" src="/logo.png" style="position:absolute;left:200px;top:20px;width:128px;height:128px;pointer-events:none">
<script>window.__rc=0;document.addEventListener('contextmenu',e=>{e.preventDefault();window.__rc++});</script></body>`,
  '/light': `<!doctype html><body style="background:#fff;color:#111;font-family:Arial;margin:0">
<header id="fix" style="position:fixed;top:0;left:0;right:0;height:40px;background:#eee">Fixed bar</header>
<main style="padding:60px 20px;height:2400px"><p id="p">Hello text</p><code id="code" style="font-family:monospace">code()</code>
<i id="icon" class="fa fa-home" style="font-family:'FakeIcons'">x</i>
<img id="img" alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAP8AAAAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==" width="40" height="40">
<div id="logo" style="background:#036;color:#fff;padding:6px">Logo box</div>
<div id="ad" class="sponsor-box">Sponsor</div><div id="keepme">Keep</div></main></body>`,
  '/dark': `<!doctype html><body style="background:#111;color:#eee;margin:0"><main style="padding:30px;min-height:600px"><p id="p">Dark page</p></main></body>`,
  '/yt': `<!doctype html><body><ytd-rich-shelf-renderer is-shorts id="shorts">Shorts</ytd-rich-shelf-renderer>
<div id="chip"><button id="askbtn" aria-label="Ask">Ask</button></div>
<ytd-comments id="comments">Comments</ytd-comments><div id="plain">Plain video</div></body>`,
  '/li': `<!doctype html><body><div class="feed-shared-update-v2" id="post1"><span class="update-components-actor__sub-description">Promoted</span> Buy now</div>
<div class="feed-shared-update-v2" id="post2"><span class="update-components-actor__sub-description">2h</span> Real post</div></body>`,
  '/cookie': `<!doctype html><body style="overflow:hidden"><div id="onetrust-banner-sdk" style="position:fixed;bottom:0;left:0;right:0;height:100px;background:#ccc">Cookies?</div><p id="p">Page</p></body>`,
  '/auto': `<!doctype html><body><audio id="a" autoplay loop src="/a.wav"></audio><button id="go" onclick="document.getElementById('a').play()">go</button></body>`,
  '/search': `<!doctype html><body><p id="p">results</p></body>`,
  '/copy': `<!doctype html><body><p id="p" style="user-select:none">Try to copy me</p>
<script>window.__blocked=0;document.addEventListener('copy',e=>{window.__blocked++;e.preventDefault()});</script></body>`
};

module.exports = http.createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/flat.png') { res.setHeader('content-type', 'image/png'); return res.end(png(true)); }
  if (path === '/logo.png') { res.setHeader('content-type', 'image/png'); return res.end(png(false)); }
  if (path === '/a.wav') { res.setHeader('content-type', 'audio/wav'); return res.end(wav()); }
  const html = pages[path];
  if (!html) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('content-type', 'text/html');
  if (req.headers.host.startsWith('csp.')) res.setHeader('content-security-policy', "default-src 'self'; style-src 'none'");
  res.end(html);
});

if (require.main === module) module.exports.listen(8099, () => console.log('listening on 8099'));
