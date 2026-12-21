/*
 * dev-server.js — เซิร์ฟเวอร์สำหรับทดสอบบนเครื่องตัวเอง (ไม่ต้องติดตั้งแพ็กเกจเพิ่ม)
 * วิธีใช้:  node dev-server.js   แล้วเปิด http://localhost:3000
 * บน Vercel ไม่ได้ใช้ไฟล์นี้ (Vercel เรียก /api/*.js ให้เอง)
 * ห้ามเปลี่ยนชื่อเป็น server.js / app.js / index.js — Vercel จะเข้าใจว่าเป็นเซิร์ฟเวอร์หลักและเว็บจะพัง
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const API = { '/api/create-qr': require('./api/create-qr'), '/api/verify': require('./api/verify') };

function wrap(res) {
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (o) => { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); return res; };
  return res;
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const handler = API[url.pathname];
  if (handler) {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 1e5) req.destroy(); });
    req.on('end', () => {
      try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = {}; }
      handler(req, wrap(res));
    });
    return;
  }
  const file = path.join(ROOT, url.pathname === '/' ? 'index.html' : path.normalize(url.pathname));
  if (!file.startsWith(ROOT) || file.includes(`${path.sep}api${path.sep}`)) { res.statusCode = 404; return res.end('Not found'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.statusCode = 404; return res.end('Not found'); }
    res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.end(data);
  });
}).listen(PORT, () => console.log(`TrailPeak test shop: http://localhost:${PORT}`));
