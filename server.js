const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname);
const PORT = parseInt(process.env.PORT || process.argv[2], 10) || 5199;

// Parse --host and --token from CLI args (safe by default: 127.0.0.1)
let HOST = '127.0.0.1';
let TOKEN = '';
for (let i = 0; i < process.argv.length; i++) {
  if (process.argv[i] === '--host' && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) {
    HOST = process.argv[i + 1];
    i++;
  } else if (process.argv[i] === '--token') {
    if (process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) {
      TOKEN = process.argv[i + 1];
      i++;
    } else {
      TOKEN = require('crypto').randomBytes(16).toString('hex');
    }
  }
}
if ((HOST === '0.0.0.0' || HOST === '::') && !TOKEN) {
  TOKEN = require('crypto').randomBytes(16).toString('hex');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jsonl': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

// Only serve from these directories — project sources are not exposed
const ALLOWED_PREFIXES = [
  path.join(ROOT, 'dashboard'),
  path.join(ROOT, 'data'),
  path.join(ROOT, 'docs'),
];

// Root-level files that are safe to serve (documentation, config)
const ROOT_ALLOWED = new Set([
  'AGENTS.md', 'CLAUDE.md', 'README.md', 'INSTALL.md',
  'CHANGELOG.md', 'CONTRIBUTING.md',
]);

function isAllowed(filePath) {
  if (!filePath.startsWith(ROOT)) return false;
  for (const prefix of ALLOWED_PREFIXES) {
    if (filePath.startsWith(prefix)) return true;
  }
  // Allow specific root-level documentation files
  if (ROOT_ALLOWED.has(path.relative(ROOT, filePath))) return true;
  return false;
}

http.createServer((req, res) => {
  // Token authentication (when binding to public interface)
  if (TOKEN) {
    let qIdx = req.url.indexOf('?');
    let hasToken = false;
    if (qIdx !== -1) {
      let qs = req.url.substring(qIdx + 1);
      let pairs = qs.split('&');
      for (let pi = 0; pi < pairs.length; pi++) {
        let kv = pairs[pi].split('=');
        if (decodeURIComponent(kv[0]) === 'token' && kv[1] && TOKEN) {
          const tokBuf = Buffer.from(TOKEN, 'utf8');
          const inputBuf = Buffer.from(kv[1], 'utf8');
          if (tokBuf.length === inputBuf.length && crypto.timingSafeEqual(tokBuf, inputBuf)) {
            hasToken = true;
            break;
          }
        }
      }
    }
    if (!hasToken) {
      res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('401 Unauthorized — 请提供有效的 token 参数');
    }
  }

  let url = req.url === '/' ? '/dashboard/dashboard.html' : req.url;
  // Strip query string and hash
  url = url.split('?')[0].split('#')[0];
  url = url.replace(/^\/(css|js)\//, '/dashboard/$1/');

  // Strip line-number suffix from source references (e.g., "docs/foo.md:10-15")
  url = url.replace(/:\d+(-\d+)?$/,'');

  // Detect absolute Windows paths sent as /D:/path/to/file → D:/path/to/file
  var filePath;
  if (/^\/[A-Za-z]:\//.test(url)) {
    filePath = url.substring(1); // strip leading / → D:/path/...
  } else {
    filePath = path.join(ROOT, url);
  }

  if (!isAllowed(filePath)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    return res.end('403 Forbidden');
  }

  const ext = path.extname(filePath);
  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'text/plain' });
      res.end(fs.readFileSync(filePath));
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
    }
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('500: ' + e.message);
  }
}).listen(PORT, HOST, () => {
  console.log('Sandtable: http://' + HOST + ':' + PORT);
  if (TOKEN) console.log('Token: ' + TOKEN.substring(0, 4) + '****  (访问需携带 ?token= 参数)');
  console.log('Project:', ROOT);
});
