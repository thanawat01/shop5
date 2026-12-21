/*
 * POST /api/verify
 * body: { token, simulate: true }
 * โหมดทดสอบ: ยังไม่ได้เชื่อมธนาคารจริง จึงใช้ simulate=true เพื่อจำลองว่า "จ่ายแล้ว"
 * เซิร์ฟเวอร์ตรวจลายเซ็น token และเช็กว่ายังไม่เกิน 10 นาที
 * ตอบกลับ: { status: "paid" | "pending" | "expired" | "invalid", orderId, amount }
 */
const { readToken, cors } = require('./_lib');

module.exports = (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'ใช้ POST เท่านั้น' });

  const { token, simulate } = req.body || {};
  const data = readToken(token);
  if (!data) return res.status(400).json({ status: 'invalid' });

  const base = { orderId: data.orderId, amount: data.amount };
  if (Date.now() > data.expiresAt) return res.status(200).json({ status: 'expired', ...base });
  if (simulate) return res.status(200).json({ status: 'paid', paidAt: Date.now(), ...base });
  return res.status(200).json({ status: 'pending', ...base });
};
