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

const pages = {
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
  if (path === '/a.wav') { res.setHeader('content-type', 'audio/wav'); return res.end(wav()); }
  const html = pages[path];
  if (!html) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('content-type', 'text/html');
  if (req.headers.host.startsWith('csp.')) res.setHeader('content-security-policy', "default-src 'self'; style-src 'none'");
  res.end(html);
});

if (require.main === module) module.exports.listen(8099, () => console.log('listening on 8099'));
