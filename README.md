# PromptpayTESTQR — Good Days 5 (ร้านค้าทดสอบ)

เว็บร้านค้าตัวอย่าง + API สร้าง **QR พร้อมเพย์ (โหมดทดสอบ)** ที่หมดอายุใน **10 นาที**

ขั้นตอน: หน้าร้าน → ตะกร้า → **Checkout** (ที่อยู่, ขนส่ง, เลือก Pay with QR Cash) → **PLACE ORDER** → หน้า **Payment Gateway** (การ์ด Thai QR Payment + PromptPay, นับถอยหลัง 10 นาที) → หน้า Order received

## โครงสร้าง
| ไฟล์ | หน้าที่ |
|---|---|
| `index.html`, `style.css`, `shop.js` | หน้าแรก, สินค้าทั้งหมด (`#/shop`), ข้อมูลสินค้า (`#/product/p05`), เกี่ยวกับเรา (`#/about`), ติดต่อเรา (`#/contact`), ตะกร้า, ชำระเงิน และหน้า QR (นับถอยหลัง 10 นาที) |
| `images/` | รูปสินค้า (`images/products/`) และรูปแบนเนอร์ — เปลี่ยนเป็นรูปจริงได้ |
| `products.js` | สินค้า (ชื่อ ราคา รายละเอียด ข้อมูลจำเพาะ รูป) ขนส่ง ชื่อร้านบน QR และข้อมูลติดต่อร้าน (แก้ที่นี่ที่เดียว) |
| `promptpay.js` | สร้าง payload Thai QR Payment (EMVCo + CRC16) |
| `api/create-qr.js` | `POST /api/create-qr` สร้าง QR + token ที่หมดอายุใน 10 นาที |
| `api/verify.js` | `POST /api/verify` ตรวจ token / จำลองการชำระเงิน |
| `dev-server.js` | เซิร์ฟเวอร์ทดสอบบนเครื่อง (`node dev-server.js` → http://localhost:3000) — ห้ามตั้งชื่อเป็น server.js เพราะ Vercel จะจับเป็นเซิร์ฟเวอร์หลัก |
| `vendor/qrcode-generator.js` | ไลบรารีวาด QR (MIT) |

## API
```http
POST /api/create-qr
{ "items": [ { "id": "p05", "qty": 1 } ], "shipping": "flash" }
→ { "mode":"test", "orderId":"TEST-...", "amount":35, "payload":"000201...", "expiresAt":1766290000000, "token":"..." }

POST /api/verify
{ "token": "...", "simulate": true }
→ { "status": "paid" | "pending" | "expired" | "invalid" }
```
ราคาคิดที่เซิร์ฟเวอร์จาก `products.js` เสมอ และ token ถูกเซ็นด้วย HMAC จึงแก้ยอดหรือยืดเวลาเองไม่ได้

## Deploy บน Vercel
1. Import repo นี้ใน Vercel (Framework: Other, ไม่ต้องตั้ง build command)
2. Settings → Environment Variables
   - `PROMPTPAY_ID` = เบอร์/เลขบัตรที่ผูกพร้อมเพย์ (ค่าเริ่มต้น 0812345678 เป็นค่าตัวอย่าง)
   - `PAYMENT_SECRET` = ข้อความสุ่มยาว ๆ
3. Redeploy

> ถ้าเปิดบน GitHub Pages หรือเปิดไฟล์ตรง ๆ (ไม่มี API) หน้าเว็บจะสร้าง QR ในเบราว์เซอร์แทนอัตโนมัติ

## ⚠️ โหมดทดสอบ
QR สร้างตามมาตรฐานพร้อมเพย์จริง แอปธนาคารสแกนอ่านได้ **อย่ากดยืนยันโอน** ให้ใช้ปุ่ม “จำลองการชำระเงินสำเร็จ” แทน
การยืนยันการจ่ายจริงต้องเชื่อม API ของธนาคาร/ผู้ให้บริการชำระเงิน (เช่น ตรวจสลิป หรือ webhook) เพิ่มเติม
