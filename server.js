'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const files = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/mark.svg', 'mark.svg'],
  ['/style.css', 'style.css'],
  ['/engine.js', 'engine.js'],
  ['/replay.js', 'replay.js'],
  ['/squads.js', 'squads.js'],
  ['/clubs.js', 'clubs.js'],
  ['/finishing.js', 'finishing.js'],
  ['/analytics.js', 'analytics.js'],
  ['/analysis-ui.js', 'analysis-ui.js'],
  ['/analysis.css', 'analysis.css'],
  ['/planning.js', 'planning.js'],
  ['/pieces.js', 'pieces.js'],
  ['/rules.js', 'rules.js'],
  ['/restarts.js', 'restarts.js'],
  ['/restarts.css', 'restarts.css'],
  ['/board.js', 'board.js'],
  ['/board.css', 'board.css'],
  ['/tactics.js', 'tactics.js'],
  ['/rotations.js', 'rotations.js'],
  ['/spacing.js', 'spacing.js'],
  ['/runs.js', 'runs.js'],
  ['/defence.js', 'defence.js'],
  ['/app.js', 'app.js'],
  ['/field.js', 'field.js'],
  ['/fonts/manrope.woff2', 'fonts/manrope.woff2'],
  ['/fonts/inter.woff2', 'fonts/inter.woff2'],
]);
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
};
function resolveFile(url) {
  if (files.has(url)) return files.get(url);
  if (url === '/data/clubs.json') return 'data/clubs.json';
  const squad = /^\/data\/squads\/(\d+)\.json$/.exec(url);
  if (squad) return 'data/squads/' + squad[1] + '.json';
  return null;
}
const port = Number(process.env.PORT || 5226);
const server = http.createServer((req, res) => {
  const file = resolveFile(req.url.split('?')[0]);
  if (!file || !['HEAD', 'GET'].includes(req.method)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  fs.readFile(path.join(__dirname, file), (err, data) => {
    if (err) {
      res.writeHead(500);
      res.end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': mime[path.extname(file)],
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});
server.listen(port, '127.0.0.1', () =>
  console.log('PitchLab is available at http://127.0.0.1:' + port + '/'),
);
