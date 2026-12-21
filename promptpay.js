/*
 * promptpay.js — สร้าง payload QR พร้อมเพย์ (มาตรฐาน EMVCo / Thai QR Payment)
 * ใช้ได้ทั้งในเบราว์เซอร์ (window.PromptPay) และใน Node (require('./promptpay'))
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PromptPay = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ID(2) + LENGTH(2) + VALUE
  function field(id, value) {
    return id + String(value.length).padStart(2, '0') + value;
  }

  // CRC16-CCITT (poly 0x1021, init 0xFFFF)
  function crc16(str) {
    var crc = 0xffff;
    for (var i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) << 8;
      for (var j = 0; j < 8; j++) {
        crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
        crc &= 0xffff;
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  // เบอร์มือถือ (10 หลัก) / เลขบัตรประชาชน-นิติบุคคล (13 หลัก) / e-Wallet ID (15 หลัก)
  function target(id) {
    var d = String(id).replace(/\D/g, '');
    if (d.length >= 15) return { tag: '03', value: d };
    if (d.length >= 13) return { tag: '02', value: d };
    var phone = d.replace(/^0/, '66');
    return { tag: '01', value: ('0000000000000' + phone).slice(-13) };
  }

  function generatePayload(promptpayId, amount) {
    var t = target(promptpayId);
    var merchant = field('00', 'A000000677010111') + field(t.tag, t.value);
    var p =
      field('00', '01') +
      field('01', amount ? '12' : '11') + // 12 = QR ใช้ครั้งเดียว (มียอด), 11 = ใช้ซ้ำได้
      field('29', merchant) +
      field('58', 'TH') +
      field('53', '764'); // THB
    if (amount) p += field('54', Number(amount).toFixed(2));
    p += '6304';
    return p + crc16(p);
  }

  return { generatePayload: generatePayload, crc16: crc16 };
});
