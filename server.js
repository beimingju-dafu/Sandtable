const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname);
const PORT = parseInt(process.env.PORT || process.argv[2], 10) || 3000;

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

// Only serve from these two directories — project sources are not exposed
const ALLOWED_PREFIXES = [
  path.join(ROOT, 'dashboard'),
  path.join(ROOT, 'data'),
];

function isAllowed(filePath) {
  if (!filePath.startsWith(ROOT)) return false;
  for (const prefix of ALLOWED_PREFIXES) {
    if (filePath.startsWith(prefix)) return true;
  }
  return false;
}

http.createServer((req, res) => {
  let url = req.url === '/' ? '/dashboard/dashboard.html' : req.url;
  url = url.replace(/^\/(css|js)\//, '/dashboard/$1/');

  const filePath = path.join(ROOT, url);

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
}).listen(PORT, () => {
  console.log('Sandtable: http://localhost:' + PORT);
  console.log('Project:', ROOT);
});
