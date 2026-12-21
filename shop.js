/* shop.js — หน้าร้าน → Checkout → Payment Gateway (Thai QR Payment, หมดอายุ 10 นาที) → Order received */
(function () {
  'use strict';

  // ถ้าหน้าเว็บกับ API อยู่คนละโดเมน (เช่น หน้าเว็บบน GitHub Pages, API บน Vercel)
  // ให้ใส่ URL ของ API ตรงนี้ เช่น 'https://promptpay-testqr.vercel.app'
  var API_BASE = '';
  // ใช้เฉพาะตอนเรียก API ไม่ได้ (เปิดไฟล์ตรง ๆ / GitHub Pages) — สร้าง QR ในเบราว์เซอร์แทน
  var FALLBACK_PROMPTPAY_ID = '0812345678';
  var TTL_SECONDS = 10 * 60;

  var PROVINCES = ['กรุงเทพมหานคร','กระบี่','กาญจนบุรี','กาฬสินธุ์','กำแพงเพชร','ขอนแก่น','จันทบุรี','ฉะเชิงเทรา','ชลบุรี','ชัยนาท','ชัยภูมิ','ชุมพร','เชียงราย','เชียงใหม่','ตรัง','ตราด','ตาก','นครนายก','นครปฐม','นครพนม','นครราชสีมา','นครศรีธรรมราช','นครสวรรค์','นนทบุรี','นราธิวาส','น่าน','บึงกาฬ','บุรีรัมย์','ปทุมธานี','ประจวบคีรีขันธ์','ปราจีนบุรี','ปัตตานี','พระนครศรีอยุธยา','พะเยา','พังงา','พัทลุง','พิจิตร','พิษณุโลก','เพชรบุรี','เพชรบูรณ์','แพร่','ภูเก็ต','มหาสารคาม','มุกดาหาร','แม่ฮ่องสอน','ยโสธร','ยะลา','ร้อยเอ็ด','ระนอง','ระยอง','ราชบุรี','ลพบุรี','ลำปาง','ลำพูน','เลย','ศรีสะเกษ','สกลนคร','สงขลา','สตูล','สมุทรปราการ','สมุทรสงคราม','สมุทรสาคร','สระแก้ว','สระบุรี','สิงห์บุรี','สุโขทัย','สุพรรณบุรี','สุราษฎร์ธานี','สุรินทร์','หนองคาย','หนองบัวลำภู','อ่างทอง','อำนาจเจริญ','อุดรธานี','อุตรดิตถ์','อุทัยธานี','อุบลราชธานี'];
  var METHOD_NAME = { qr: 'Thai QR Payment', bank: 'โอนเงินผ่านธนาคาร', cod: 'เก็บเงินปลายทาง' };

  var $ = function (id) { return document.getElementById(id); };
  var baht = function (n) { return '฿' + Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var products = window.PRODUCTS || [];
  var SHIPPING = products.shipping || [];
  var MERCHANT = products.merchantName || 'TEST SHOP';
  var cart = load();
  var shipId = SHIPPING.length ? SHIPPING[0].id : null;
  var session = null; // { orderId, amount, payload, expiresAt, token, source }
  var timer = null;
  var filter = { cat: 'all', q: '' };

  // ---------- ตะกร้า ----------
  function load() { try { return JSON.parse(localStorage.getItem('testshop-cart')) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem('testshop-cart', JSON.stringify(cart)); } catch (e) {} }
  function cartLines() {
    return Object.keys(cart).map(function (id) {
      var p = products.find(function (x) { return x.id === id; });
      return p ? { p: p, qty: cart[id] } : null;
    }).filter(Boolean);
  }
  function subtotal() { return cartLines().reduce(function (s, l) { return s + l.p.price * l.qty; }, 0); }
  function shipping() { return SHIPPING.find(function (s) { return s.id === shipId; }) || { price: 0 }; }
  function grandTotal() { return subtotal() + shipping().price; }

  function changeQty(id, d) {
    cart[id] = (cart[id] || 0) + d;
    if (cart[id] <= 0) delete cart[id];
    if (cart[id] > 99) cart[id] = 99;
    save(); renderCart(); renderCheckout();
  }

  // ---------- หน้าร้าน ----------
  function card(p) {
    return '<article class="product">' +
      '<div class="thumb" style="background:' + p.color + '">' + (p.list === 'new' ? '<span class="tag">NEW</span>' : '') + p.icon + '</div>' +
      '<div class="body"><h3>' + esc(p.name) + '</h3>' +
      '<div class="row"><span class="price">' + baht(p.price) + '</span>' +
      '<button class="btn primary small" data-add="' + p.id + '">+ ใส่ตะกร้า</button></div></div></article>';
  }
  function renderProducts() {
    var q = filter.q.trim().toLowerCase();
    var shown = products.filter(function (p) {
      return (filter.cat === 'all' || p.cat === filter.cat) && (!q || p.name.toLowerCase().indexOf(q) !== -1);
    });
    var nw = shown.filter(function (p) { return p.list === 'new'; });
    var best = shown.filter(function (p) { return p.list === 'best'; });
    $('gridNew').innerHTML = nw.map(card).join('');
    $('gridBest').innerHTML = best.map(card).join('');
    $('newTitle').classList.toggle('hidden', !nw.length);
    $('bestTitle').classList.toggle('hidden', !best.length);
    $('noResult').classList.toggle('hidden', shown.length > 0);
    document.querySelectorAll('#filterBar .chip').forEach(function (c) { c.classList.toggle('active', c.dataset.cat === filter.cat); });
  }

  function renderCart() {
    var lines = cartLines();
    $('cartCount').textContent = lines.reduce(function (s, l) { return s + l.qty; }, 0);
    $('cartTotal').textContent = baht(subtotal());
    $('checkoutBtn').disabled = lines.length === 0;
    $('cartItems').innerHTML = lines.length ? lines.map(function (l) {
      return '<div class="ci"><div class="ico" style="background:' + l.p.color + '">' + l.p.icon + '</div>' +
        '<div><div class="name">' + esc(l.p.name) + '</div><div class="sub">' + baht(l.p.price) + ' × ' + l.qty + '</div></div>' +
        '<div class="qty"><button data-dec="' + l.p.id + '">−</button><span>' + l.qty + '</span><button data-inc="' + l.p.id + '">+</button></div></div>';
    }).join('') : '<div class="cart-empty">ยังไม่มีสินค้าในตะกร้า</div>';
  }

  // ---------- Checkout ----------
  function renderCheckout() {
    var lines = cartLines();
    $('coItems').innerHTML = lines.length ? lines.map(function (l) {
      return '<tr><td>' + esc(l.p.name) + '<span class="qty-x">× ' + l.qty + '</span></td><td>' + baht(l.p.price * l.qty) + '</td></tr>';
    }).join('') : '<tr><td colspan="2">ตะกร้าว่าง — <a href="#" data-go="shop">กลับไปเลือกสินค้า</a></td></tr>';
    $('shipList').innerHTML = SHIPPING.map(function (s) {
      return '<li><label><input type="radio" name="ship" value="' + s.id + '"' + (s.id === shipId ? ' checked' : '') + ' /> ' + esc(s.name) + ': <b>' + baht(s.price) + '</b></label></li>';
    }).join('');
    $('coSubtotal').textContent = baht(subtotal());
    $('coTotal').textContent = baht(grandTotal());
    $('placeOrder').disabled = lines.length === 0;
  }

  function validateForm() {
    var form = $('checkoutForm'), ok = true, first = null;
    Array.prototype.forEach.call(form.querySelectorAll('input[required], select[required]'), function (el) {
      var bad = !el.checkValidity();
      el.classList.toggle('invalid', bad);
      if (bad && !first) first = el;
      ok = ok && !bad;
    });
    $('formErr').textContent = ok ? '' : 'กรุณากรอกข้อมูลที่มีเครื่องหมาย * ให้ครบและถูกต้อง';
    $('formErr').classList.toggle('hidden', ok);
    if (first) first.focus();
    return ok;
  }

  function placeOrder(e) {
    e.preventDefault();
    if (!cartLines().length || !validateForm()) return;
    var method = ($('checkoutForm').querySelector('input[name="pay"]:checked') || {}).value || 'qr';
    if (method === 'qr') return startGateway();
    // โอนธนาคาร / ปลายทาง → แสดงหน้า order received ทันที
    var order = { orderId: 'TEST-' + Date.now().toString(36).toUpperCase(), amount: grandTotal() };
    finishOrder(order, method);
  }

  // ---------- API ----------
  function post(path, body) {
    return fetch(API_BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) {
        var ct = r.headers.get('content-type') || '';
        if (ct.indexOf('application/json') === -1) throw new Error('NO_API');
        return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'API error'); return j; });
      });
  }
  function createLocalSession() {
    var amount = grandTotal();
    return {
      orderId: 'LOCAL-' + Date.now().toString(36).toUpperCase(),
      amount: amount,
      payload: PromptPay.generatePayload(FALLBACK_PROMPTPAY_ID, amount),
      expiresAt: Date.now() + TTL_SECONDS * 1000,
      promptpayId: FALLBACK_PROMPTPAY_ID.replace(/^(\d{3})\d+(\d{3})$/, '$1xxxx$2'),
      merchantName: MERCHANT,
      source: 'local'
    };
  }

  // ---------- Payment Gateway ----------
  function startGateway() {
    var btn = $('placeOrder');
    btn.disabled = true; btn.textContent = 'กำลังเชื่อมต่อ Payment Gateway...';
    stopTimer();
    var items = cartLines().map(function (l) { return { id: l.p.id, qty: l.qty }; });
    post('/api/create-qr', { items: items, shipping: shipId })
      .then(function (r) { r.source = 'api'; return r; })
      .catch(function (err) {
        if (err.message === 'NO_API' || err instanceof TypeError) return createLocalSession();
        throw err;
      })
      .then(function (s) { showGateway(s); })
      .catch(function (err) { $('formErr').textContent = err.message; $('formErr').classList.remove('hidden'); })
      .then(function () { btn.disabled = false; btn.textContent = 'PLACE ORDER'; });
  }

  function showGateway(s) {
    session = s;
    var qr = qrcode(0, 'H'); // ระดับ H เพื่อให้ยังสแกนได้แม้มีโลโก้ตรงกลาง
    qr.addData(s.payload); qr.make();
    $('qrBox').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
    var merchant = s.merchantName || MERCHANT;
    $('gwMerchant').textContent = merchant;
    $('gwMerchant2').textContent = merchant;
    $('tqrMerchant').textContent = merchant;
    $('gwOrder').textContent = s.orderId;
    $('gwDate').textContent = new Date().toLocaleString('th-TH');
    $('gwAmount').textContent = baht(s.amount);
    $('tqrAmount').textContent = baht(s.amount);
    $('ppId').textContent = s.promptpayId || '';
    $('apiNote').textContent = s.source === 'api' ? 'QR สร้างโดย API /api/create-qr' : 'ไม่พบ API — สร้าง QR ในเบราว์เซอร์ (ออฟไลน์)';
    $('qrExpired').classList.add('hidden');
    setStatus('wait');
    $('simulateBtn').disabled = false;
    go('gateway');
    startTimer();
  }

  function setStatus(st) {
    var el = $('gwStatus');
    el.className = 'tqr-status' + (st === 'wait' ? '' : ' ' + st);
    el.lastChild.textContent = st === 'paid' ? ' ชำระเงินสำเร็จ' : st === 'expired' ? ' QR Code หมดอายุ' : ' รอการชำระเงิน...';
  }

  function startTimer() {
    stopTimer();
    var total = TTL_SECONDS * 1000;
    function tick() {
      var left = Math.max(0, session.expiresAt - Date.now());
      var sec = Math.ceil(left / 1000);
      $('countdown').textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      $('progressBar').style.width = (left / total * 100) + '%';
      $('timerWrap').classList.toggle('urgent', sec <= 60);
      if (left <= 0) { stopTimer(); expire(); }
    }
    tick();
    timer = setInterval(tick, 1000);
  }
  function stopTimer() { if (timer) clearInterval(timer); timer = null; }
  function expire() {
    $('qrExpired').classList.remove('hidden');
    $('simulateBtn').disabled = true;
    setStatus('expired');
  }

  function simulatePay() {
    if (!session) return;
    $('simulateBtn').disabled = true;
    var done = function (status) {
      if (status === 'paid') {
        stopTimer(); setStatus('paid');
        setTimeout(function () { finishOrder(session, 'qr'); }, 900);
      } else if (status === 'expired') {
        stopTimer(); expire(); toast('QR หมดอายุแล้ว');
      } else {
        $('simulateBtn').disabled = false; toast('ตรวจสอบไม่ผ่าน: ' + status);
      }
    };
    if (session.source === 'api') {
      post('/api/verify', { token: session.token, simulate: true })
        .then(function (r) { done(r.status); })
        .catch(function (e) { $('simulateBtn').disabled = false; toast(e.message); });
    } else {
      done(Date.now() > session.expiresAt ? 'expired' : 'paid');
    }
  }

  // ---------- Order received ----------
  function finishOrder(order, method) {
    $('tOrder').textContent = order.orderId;
    $('tDate').textContent = new Date().toLocaleDateString('th-TH');
    $('tAmount').textContent = baht(order.amount);
    $('tMethod').textContent = METHOD_NAME[method];
    var paid = method === 'qr';
    $('thanksIcon').className = 'big-icon ' + (paid ? 'ok' : 'wait');
    $('thanksIcon').textContent = paid ? '✓' : '⏳';
    $('thanksTitle').textContent = paid ? 'ชำระเงินสำเร็จ ขอบคุณสำหรับคำสั่งซื้อ' : 'ขอบคุณ คำสั่งซื้อของคุณได้รับแล้ว';
    $('tNote').textContent = paid ? 'ร้านได้รับการชำระเงินแล้ว (ทดสอบ) และจะจัดส่งสินค้าโดยเร็ว'
      : method === 'bank' ? 'กรุณาโอนเงินและใช้เลขคำสั่งซื้อเป็นข้อมูลอ้างอิง (ทดสอบ)' : 'ชำระเงินสดเมื่อได้รับสินค้า (ทดสอบ)';
    session = null; stopTimer();
    cart = {}; save(); renderCart(); renderCheckout();
    $('checkoutForm').reset();
    go('thanks');
  }

  // ---------- เปลี่ยนหน้า ----------
  var VIEWS = { shop: 'viewShop', checkout: 'viewCheckout', gateway: 'viewGateway', thanks: 'viewThanks' };
  function go(name) {
    if (name !== 'gateway') stopTimer();
    Object.keys(VIEWS).forEach(function (k) { $(VIEWS[k]).classList.toggle('hidden', k !== name); });
    document.body.classList.toggle('gateway-mode', name === 'gateway');
    if (name === 'checkout') renderCheckout();
    closeDrawer();
    window.scrollTo(0, 0);
  }

  function openDrawer() { $('cartDrawer').classList.add('open'); $('backdrop').classList.add('show'); }
  function closeDrawer() { $('cartDrawer').classList.remove('open'); $('backdrop').classList.remove('show'); }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  // ---------- events ----------
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-add],[data-inc],[data-dec],[data-close],[data-cat],[data-go],[data-open-cart]');
    if (!t) return;
    if (t.hasAttribute('data-open-cart')) { e.preventDefault(); return openDrawer(); }
    if (t.dataset.go) {
      if (t.getAttribute('href') !== '#shop') e.preventDefault();
      go(t.dataset.go);
      if (t.getAttribute('href') === '#shop') setTimeout(function () { $('shop').scrollIntoView(); }, 0);
      return;
    }
    if (t.dataset.cat) {
      filter.cat = t.dataset.cat; renderProducts();
      if (t.classList.contains('collection')) $('filterBar').scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (t.dataset.add) { changeQty(t.dataset.add, 1); toast('เพิ่มลงตะกร้าแล้ว'); }
    if (t.dataset.inc) changeQty(t.dataset.inc, 1);
    if (t.dataset.dec) changeQty(t.dataset.dec, -1);
    if (t.dataset.close) closeDrawer();
  });
  document.addEventListener('change', function (e) {
    if (e.target.name === 'ship') { shipId = e.target.value; renderCheckout(); }
    if (e.target.classList.contains('invalid') && e.target.checkValidity()) e.target.classList.remove('invalid');
    if (!document.querySelector('#checkoutForm .invalid')) $('formErr').classList.add('hidden');
  });
  $('backdrop').onclick = closeDrawer;
  $('checkoutBtn').onclick = function () { go('checkout'); };
  $('checkoutForm').addEventListener('submit', placeOrder);
  $('simulateBtn').onclick = simulatePay;
  $('regenBtn').onclick = function () { go('checkout'); startGateway(); };
  $('cancelPay').onclick = function () {
    if (session && !confirm('ยกเลิกการชำระเงินใช่ไหม?')) return;
    session = null; go('shop');
  };
  $('copyPayload').onclick = function () {
    if (!session) return;
    (navigator.clipboard ? navigator.clipboard.writeText(session.payload) : Promise.reject())
      .then(function () { toast('คัดลอก Payload แล้ว'); }, function () { prompt('Payload', session.payload); });
  };
  $('search').addEventListener('input', function (e) {
    filter.q = e.target.value;
    if (!$('viewShop').classList.contains('hidden')) { renderProducts(); }
    else { go('shop'); renderProducts(); }
    if (filter.q) $('filterBar').scrollIntoView({ block: 'start' });
  });

  $('provinceSel').innerHTML = '<option value="">เลือกจังหวัด</option>' + PROVINCES.map(function (p) { return '<option>' + p + '</option>'; }).join('');
  renderProducts();
  renderCart();
  renderCheckout();
})();
