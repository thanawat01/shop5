/*
 * POST /api/create-qr
 * body: { items: [{ id: "p01", qty: 2 }, ...], shipping: "ems" }
 * ตอบกลับ: { mode, orderId, amount, payload, expiresAt, token, promptpayId }
 * ราคาคำนวณที่เซิร์ฟเวอร์จาก products.js เสมอ (ไม่เชื่อราคาที่ส่งมาจากหน้าเว็บ)
 */
const crypto = require('crypto');
const { generatePayload } = require('../promptpay.js');
const PRODUCTS = require('../products.js');
const { CONFIG, makeToken, maskId, cors } = require('./_lib');

module.exports = (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'ใช้ POST เท่านั้น' });

  const items = Array.isArray(req.body && req.body.items) ? req.body.items : [];
  let amount = 0;
  const lines = [];
  for (const it of items) {
    const p = PRODUCTS.find((x) => x.id === it.id);
    const qty = Math.floor(Number(it.qty));
    if (!p || !(qty > 0) || qty > 99) return res.status(400).json({ error: 'รายการสินค้าไม่ถูกต้อง' });
    amount += p.price * qty;
    lines.push({ id: p.id, name: p.name, qty, price: p.price });
  }
  if (amount <= 0) return res.status(400).json({ error: 'ตะกร้าว่าง' });
  const subtotal = amount;
  const ship = PRODUCTS.shipping.find((s) => s.id === (req.body && req.body.shipping)) || null;
  if (req.body && req.body.shipping && !ship) return res.status(400).json({ error: 'ขนส่งไม่ถูกต้อง' });
  if (ship) amount += ship.price;

  const orderId = 'TEST-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
  const expiresAt = Date.now() + CONFIG.TTL_MS;
  const payload = generatePayload(CONFIG.PROMPTPAY_ID, amount);
  const token = makeToken({ orderId, amount, expiresAt });

  res.status(200).json({
    mode: CONFIG.MODE,
    orderId,
    amount,
    items: lines,
    subtotal,
    shipping: ship,
    merchantName: PRODUCTS.merchantName,
    payload,
    expiresAt,
    ttlSeconds: CONFIG.TTL_MS / 1000,
    token,
    promptpayId: maskId(CONFIG.PROMPTPAY_ID)
  });
};
