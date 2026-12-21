// ฟังก์ชันใช้ร่วมกันของ API (ไฟล์ที่ขึ้นต้นด้วย _ จะไม่ถูกเปิดเป็น endpoint บน Vercel)
const crypto = require('crypto');

const CONFIG = {
  // ตั้งค่าใน Vercel > Settings > Environment Variables
  PROMPTPAY_ID: process.env.PROMPTPAY_ID || '0812345678', // เบอร์/เลขบัตรที่ผูกพร้อมเพย์
  SECRET: process.env.PAYMENT_SECRET || 'change-this-test-secret',
  TTL_MS: 10 * 60 * 1000, // อายุ QR = 10 นาที
  MODE: 'test'
};

const b64url = (s) => Buffer.from(s).toString('base64url');
const unb64url = (s) => Buffer.from(s, 'base64url').toString();
const sign = (data) => crypto.createHmac('sha256', CONFIG.SECRET).update(data).digest('base64url');

function makeToken(obj) {
  const body = b64url(JSON.stringify(obj));
  return body + '.' + sign(body);
}

function readToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = sign(body);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try { return JSON.parse(unb64url(body)); } catch { return null; }
}

function maskId(id) {
  const d = String(id).replace(/\D/g, '');
  return d.slice(0, 3) + 'x'.repeat(Math.max(0, d.length - 6)) + d.slice(-3);
}

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

module.exports = { CONFIG, makeToken, readToken, maskId, cors };
