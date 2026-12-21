/*
 * products.js — รายการสินค้า (ใช้ร่วมกันทั้งหน้าเว็บและ API เพื่อให้ฝั่งเซิร์ฟเวอร์คิดราคาเอง)
 * cat: camping | water | electronics   list: new | best
 * แก้ชื่อ / ราคา / ไอคอนได้ที่นี่ที่เดียว
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PRODUCTS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var list = [
    { id: 'p01', name: 'แท่งไฟเรืองแสง 6 นิ้ว', price: 60, icon: '🪄', cat: 'camping', list: 'new', color: '#e9f5e1' },
    { id: 'p02', name: 'เรือคายัคพับได้ สีน้ำเงิน', price: 100000, icon: '🛶', cat: 'water', list: 'new', color: '#dcefff' },
    { id: 'p03', name: 'อุปกรณ์ปีนเขา คาราบิเนอร์ 10 ซม.', price: 56, icon: '🧗', cat: 'camping', list: 'new', color: '#fff1d6' },
    { id: 'p04', name: 'กระดานโต้คลื่นแบบเป่าลม', price: 700, icon: '🏄', cat: 'water', list: 'new', color: '#d9f3f7' },
    { id: 'p05', name: 'ไฟฉายคาดหัว 5 โหมด ชาร์จได้', price: 35, icon: '🔦', cat: 'camping', list: 'best', color: '#fdebd3' },
    { id: 'p06', name: 'บอร์ดยืนพาย SUP เป่าลม', price: 4000, icon: '🌊', cat: 'water', list: 'best', color: '#dcefff' },
    { id: 'p07', name: 'กระเป๋าชุดหม้อแคมป์ปิ้ง', price: 101, icon: '🍳', cat: 'camping', list: 'best', color: '#f3e5d8' },
    { id: 'p08', name: 'ชุดเดินทางแคมป์ปิ้ง', price: 103, icon: '🏕️', cat: 'camping', list: 'best', color: '#e4f6e8' },
    { id: 'p09', name: 'คายัคไฟเบอร์กลาส 2 ที่นั่ง', price: 18000, icon: '🚣', cat: 'water', list: 'best', color: '#d9f3f7' },
    { id: 'p10', name: 'สมอบกเต็นท์เหล็กหล่อ 5 ชิ้น', price: 65, icon: '⛺', cat: 'camping', list: 'new', color: '#efe8dc' },
    { id: 'p11', name: 'โน้ตบุ๊กเกมมิ่ง RTX3050', price: 25000, icon: '💻', cat: 'electronics', list: 'best', color: '#e8e2ff' },
    { id: 'p12', name: 'คายัคใส มองเห็นใต้น้ำ', price: 10000, icon: '🫧', cat: 'water', list: 'new', color: '#e0f7ff' },
    { id: 'p13', name: 'พาวเวอร์แบงก์โซลาร์ 20000mAh', price: 890, icon: '🔋', cat: 'electronics', list: 'new', color: '#fff6cc' },
    { id: 'p14', name: 'สินค้าทดสอบระบบ 1 บาท', price: 1, icon: '🧪', cat: 'electronics', list: 'best', color: '#ffe3e3' }
  ];
  // ตัวเลือกขนส่ง (ราคาคิดที่เซิร์ฟเวอร์เช่นกัน)
  list.shipping = [
    { id: 'ems', name: 'EMS', price: 1 },
    { id: 'jnt', name: 'J&T', price: 2 },
    { id: 'flash', name: 'Flash Express', price: 3 },
    { id: 'spx', name: 'Shopee Express', price: 4 },
    { id: 'dhl', name: 'DHL', price: 5 }
  ];
  list.merchantName = 'TRAILPEAK OUTDOOR (TEST)';
  return list;
});
