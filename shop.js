/* shop.js — หน้าร้าน (หน้าแรก / สินค้าทั้งหมด / ข้อมูลสินค้า / เกี่ยวกับเรา / ติดต่อเรา)
 * → Checkout → Payment Gateway (Thai QR Payment, หมดอายุ 10 นาที) → Order received
 * เปลี่ยนหน้าด้วย URL แบบ #/shop, #/product/p05, #/about, #/contact, #/checkout */
(function () {
  'use strict';

  // ถ้าหน้าเว็บกับ API อยู่คนละโดเมน ให้ใส่ URL ของ API ตรงนี้ เช่น 'https://promptpay-testqr.vercel.app'
  var API_BASE = '';
  // ใช้เฉพาะตอนเรียก API ไม่ได้ (เปิดไฟล์ตรง ๆ / GitHub Pages) — สร้าง QR ในเบราว์เซอร์แทน
  var FALLBACK_PROMPTPAY_ID = '0812345678';
  var TTL_SECONDS = 10 * 60;

  var PROVINCES = ['กรุงเทพมหานคร','กระบี่','กาญจนบุรี','กาฬสินธุ์','กำแพงเพชร','ขอนแก่น','จันทบุรี','ฉะเชิงเทรา','ชลบุรี','ชัยนาท','ชัยภูมิ','ชุมพร','เชียงราย','เชียงใหม่','ตรัง','ตราด','ตาก','นครนายก','นครปฐม','นครพนม','นครราชสีมา','นครศรีธรรมราช','นครสวรรค์','นนทบุรี','นราธิวาส','น่าน','บึงกาฬ','บุรีรัมย์','ปทุมธานี','ประจวบคีรีขันธ์','ปราจีนบุรี','ปัตตานี','พระนครศรีอยุธยา','พะเยา','พังงา','พัทลุง','พิจิตร','พิษณุโลก','เพชรบุรี','เพชรบูรณ์','แพร่','ภูเก็ต','มหาสารคาม','มุกดาหาร','แม่ฮ่องสอน','ยโสธร','ยะลา','ร้อยเอ็ด','ระนอง','ระยอง','ราชบุรี','ลพบุรี','ลำปาง','ลำพูน','เลย','ศรีสะเกษ','สกลนคร','สงขลา','สตูล','สมุทรปราการ','สมุทรสงคราม','สมุทรสาคร','สระแก้ว','สระบุรี','สิงห์บุรี','สุโขทัย','สุพรรณบุรี','สุราษฎร์ธานี','สุรินทร์','หนองคาย','หนองบัวลำภู','อ่างทอง','อำนาจเจริญ','อุดรธานี','อุตรดิตถ์','อุทัยธานี','อุบลราชธานี'];
  var METHOD_NAME = { qr: 'Thai QR Payment', bank: 'โอนเงินผ่านธนาคาร', cod: 'เก็บเงินปลายทาง' };

  var $ = function (id) { return document.getElementById(id); };
  var baht = function (n) { return '฿' + Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var bahtShort = function (n) { return '฿' + Number(n).toLocaleString('th-TH'); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var products = window.PRODUCTS || [];
  var CATS = products.categories || {};
  var SHIPPING = products.shipping || [];
  var MERCHANT = products.merchantName || 'TEST SHOP';
  var STORE = products.store || {};
  var byId = function (id) { return products.find(function (p) { return p.id === id; }); };

  var cart = load();
  var shipId = SHIPPING.length ? SHIPPING[0].id : null;
  var session = null; // { orderId, amount, payload, expiresAt, token, source }
  var timer = null;
  var shopState = { cat: 'all', q: '', sort: 'default' };
  var pdState = { id: null, idx: 0 };

  // ---------- ตะกร้า ----------
  function load() { try { return JSON.parse(localStorage.getItem('testshop-cart')) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem('testshop-cart', JSON.stringify(cart)); } catch (e) {} }
  function cartLines() {
    return Object.keys(cart).map(function (id) { var p = byId(id); return p ? { p: p, qty: cart[id] } : null; }).filter(Boolean);
  }
  function subtotal() { return cartLines().reduce(function (s, l) { return s + l.p.price * l.qty; }, 0); }
  function shipping() { return SHIPPING.find(function (s) { return s.id === shipId; }) || { price: 0 }; }
  function grandTotal() { return subtotal() + shipping().price; }
  function addToCart(id, n) {
    cart[id] = Math.min(99, (cart[id] || 0) + n);
    save(); renderCart(); renderCheckout();
  }
  function changeQty(id, d) {
    cart[id] = (cart[id] || 0) + d;
    if (cart[id] <= 0) delete cart[id];
    if (cart[id] > 99) cart[id] = 99;
    save(); renderCart(); renderCheckout();
  }

  // ---------- การ์ดสินค้า ----------
  function card(p) {
    var alt = p.images && p.images[1] ? '<img class="alt" src="' + p.images[1] + '" alt="" loading="lazy" />' : '';
    return '<a class="card" href="#/product/' + p.id + '">' +
      '<div class="tile">' + (p.list === 'new' ? '<span class="tag">ใหม่</span>' : '') +
      '<img src="' + p.image + '" alt="' + esc(p.name) + '" loading="lazy" />' + alt +
      '<button class="quick" data-add="' + p.id + '" aria-label="ใส่ตะกร้า ' + esc(p.name) + '">+ ใส่ตะกร้า</button></div>' +
      '<div class="meta"><p class="sub">' + esc(p.sub || CATS[p.cat] || '') + '</p><h3>' + esc(p.name) + '</h3>' +
      '<span class="price">' + bahtShort(p.price) + '</span></div></a>';
  }

  // ---------- หน้าแรก ----------
  function renderHome() {
    var picks = ['p01', 'p13', 'p07', 'p10'].map(byId).filter(Boolean);
    $('gridPicks').innerHTML = picks.map(card).join('');
    $('gridNew').innerHTML = products.filter(function (p) { return p.list === 'new'; }).slice(0, 4).map(card).join('');
  }

  // ---------- สินค้าทั้งหมด ----------
  function renderShop() {
    var q = shopState.q.trim().toLowerCase();
    var shown = products.filter(function (p) {
      return (shopState.cat === 'all' || p.cat === shopState.cat) &&
        (!q || (p.name + ' ' + (CATS[p.cat] || '') + ' ' + p.desc).toLowerCase().indexOf(q) !== -1);
    });
    var s = shopState.sort;
    if (s === 'price-asc') shown.sort(function (a, b) { return a.price - b.price; });
    if (s === 'price-desc') shown.sort(function (a, b) { return b.price - a.price; });
    if (s === 'name') shown.sort(function (a, b) { return a.name.localeCompare(b.name, 'th'); });
    if (s === 'new') shown.sort(function (a, b) { return (b.list === 'new') - (a.list === 'new'); });
    $('gridAll').innerHTML = shown.map(card).join('');
    $('noResult').classList.toggle('hidden', shown.length > 0);
    $('shopCount').textContent = shown.length + ' รายการ';
    var title = q ? 'ผลการค้นหา “' + shopState.q.trim() + '”' : (shopState.cat === 'all' ? 'สินค้าทั้งหมด' : CATS[shopState.cat]);
    $('shopTitle').textContent = title;
    $('shopCrumb').textContent = title;
    $('catChips').innerHTML = [['all', 'ทั้งหมด']].concat(Object.keys(CATS).map(function (k) { return [k, CATS[k]]; }))
      .map(function (c) { return '<a class="chip' + (c[0] === shopState.cat ? ' active' : '') + '" href="#/shop' + (c[0] === 'all' ? '' : '/' + c[0]) + '">' + esc(c[1]) + '</a>'; }).join('');
  }

  // ---------- ข้อมูลสินค้า ----------
  function renderProduct(id) {
    var p = byId(id);
    if (!p) { location.hash = '#/shop'; return false; }
    if (pdState.id !== id) { pdState = { id: id, idx: 0 }; $('pdQty').value = 1; }
    document.title = p.name + ' · Good Days 5';
    $('pdCrumb').textContent = p.name;
    $('pdCat').textContent = CATS[p.cat] || '';
    $('pdTitle').textContent = p.name;
    $('pdPrice').textContent = baht(p.price);
    $('pdSku').textContent = p.sku || '-';
    $('pdDesc').innerHTML = '<p>' + esc(p.desc || '') + '</p>';
    $('pdSpec').innerHTML = (p.specs || []).map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('') || '<tr><td>-</td></tr>';
    $('pdThumbs').innerHTML = p.images.map(function (src, i) {
      return '<button data-thumb="' + i + '" aria-label="รูปที่ ' + (i + 1) + '"><img src="' + src + '" alt="" /></button>';
    }).join('');
    showPhoto(pdState.idx);
    var related = products.filter(function (x) { return x.cat === p.cat && x.id !== p.id; });
    if (related.length < 4) related = related.concat(products.filter(function (x) { return x.cat !== p.cat && x.id !== p.id; }));
    $('gridRelated').innerHTML = related.slice(0, 4).map(card).join('');
    return true;
  }
  function showPhoto(i) {
    var p = byId(pdState.id); if (!p) return;
    var n = p.images.length;
    pdState.idx = (i + n) % n;
    $('pdImg').src = p.images[pdState.idx];
    $('pdImg').alt = p.name;
    $('pdCount').textContent = (pdState.idx + 1) + ' / ' + n;
    $('pdPrev').classList.toggle('hidden', n < 2);
    $('pdNext').classList.toggle('hidden', n < 2);
    Array.prototype.forEach.call($('pdThumbs').children, function (b, k) { b.classList.toggle('active', k === pdState.idx); });
  }
  function pdQty() { var q = Math.floor(Number($('pdQty').value)); return q >= 1 && q <= 99 ? q : 1; }

  // ---------- ติดต่อเรา ----------
  function renderContact() {
    $('ctEmailBig').textContent = STORE.email || ''; $('ctEmailBig').href = 'mailto:' + (STORE.email || '');
    $('ctPhone').textContent = STORE.phone || ''; $('ctPhone').href = 'tel:' + String(STORE.phone || '').replace(/\D/g, '');
    $('ctLine').textContent = STORE.line || '-';
    $('ctAddr').textContent = STORE.address || '-';
    $('ctHours').textContent = STORE.hours || '-';
    $('ftEmail').textContent = STORE.email || '';
  }
  function submitContact(e) {
    e.preventDefault();
    var form = $('contactForm'), ok = true;
    Array.prototype.forEach.call(form.querySelectorAll('[required]'), function (el) {
      var bad = !el.checkValidity(); el.classList.toggle('invalid', bad); ok = ok && !bad;
    });
    $('ctErr').classList.toggle('hidden', ok);
    if (!ok) return;
    form.reset();
    toast('ส่งข้อความแล้ว (ทดสอบ) — ขอบคุณที่ติดต่อเรา');
  }

  // ---------- ตะกร้า (drawer) ----------
  function renderCart() {
    var lines = cartLines();
    var count = lines.reduce(function (s, l) { return s + l.qty; }, 0);
    $('cartCount').textContent = count || '';
    $('cartTotal').textContent = baht(subtotal());
    $('checkoutBtn').disabled = lines.length === 0;
    $('cartItems').innerHTML = lines.length ? lines.map(function (l) {
      return '<div class="ci"><img src="' + l.p.image + '" alt="" />' +
        '<div><a class="name" href="#/product/' + l.p.id + '">' + esc(l.p.name) + '</a><div class="sub">' + baht(l.p.price) + ' × ' + l.qty + '</div></div>' +
        '<div class="qty"><button data-dec="' + l.p.id + '" aria-label="ลด">−</button><span>' + l.qty + '</span><button data-inc="' + l.p.id + '" aria-label="เพิ่ม">+</button></div></div>';
    }).join('') : '<div class="cart-empty">ยังไม่มีสินค้าในตะกร้า</div>';
  }

  // ---------- Checkout ----------
  function renderCheckout() {
    var lines = cartLines();
    $('coItems').innerHTML = lines.length ? lines.map(function (l) {
      return '<tr><td><div class="oi"><img src="' + l.p.image + '" alt="" /><div>' + esc(l.p.name) + '<div class="q">× ' + l.qty + '</div></div></div></td><td>' + baht(l.p.price * l.qty) + '</td></tr>';
    }).join('') : '<tr><td colspan="2">ตะกร้าว่าง — <a href="#/shop">เลือกสินค้า</a></td></tr>';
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
    finishOrder({ orderId: 'TEST-' + Date.now().toString(36).toUpperCase(), amount: grandTotal() }, method);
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
      .then(function () { btn.disabled = false; btn.textContent = 'สั่งซื้อ'; });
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
    show('gateway');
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
  function expire() { $('qrExpired').classList.remove('hidden'); $('simulateBtn').disabled = true; setStatus('expired'); }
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
    show('thanks');
  }

  // ---------- เปลี่ยนหน้า ----------
  var VIEWS = { home: 'viewHome', shop: 'viewShopAll', product: 'viewProduct', about: 'viewAbout', contact: 'viewContact', checkout: 'viewCheckout', gateway: 'viewGateway', thanks: 'viewThanks' };
  var TITLES = { home: 'Good Days 5 — ของดีสำหรับวันดี ๆ', shop: 'สินค้าทั้งหมด · Good Days 5', about: 'เกี่ยวกับเรา · Good Days 5', contact: 'ติดต่อเรา · Good Days 5', checkout: 'ชำระเงิน · Good Days 5' };
  function show(name) {
    if (name !== 'gateway') stopTimer();
    Object.keys(VIEWS).forEach(function (k) { $(VIEWS[k]).classList.toggle('hidden', k !== name); });
    document.body.classList.toggle('gateway-mode', name === 'gateway');
    document.querySelectorAll('#mainNav [data-nav]').forEach(function (a) {
      a.classList.toggle('active', a.dataset.nav === name || (name === 'product' && a.dataset.nav === 'shop'));
    });
    if (TITLES[name]) document.title = TITLES[name];
    closeDrawer();
    $('mainNav').classList.remove('open');
    window.scrollTo(0, 0);
  }
  function route() {
    var parts = (location.hash || '#/').replace(/^#\/?/, '').split('/');
    var page = parts[0] || 'home';
    if (session && page !== 'checkout') { session = null; stopTimer(); }
    if (page === 'shop') {
      shopState.cat = CATS[parts[1]] ? parts[1] : 'all';
      renderShop(); show('shop');
    } else if (page === 'product') {
      if (renderProduct(parts[1])) show('product');
    } else if (page === 'about') { show('about'); }
    else if (page === 'contact') { show('contact'); }
    else if (page === 'checkout') { renderCheckout(); show('checkout'); }
    else { show('home'); }
  }

  function openDrawer() { $('cartDrawer').classList.add('open'); $('backdrop').classList.add('show'); }
  function closeDrawer() { $('cartDrawer').classList.remove('open'); $('backdrop').classList.remove('show'); }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }
  function openLightbox() { $('lbImg').src = $('pdImg').src; $('lbImg').alt = $('pdImg').alt; $('lightbox').classList.remove('hidden'); }

  // ---------- events ----------
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-add],[data-inc],[data-dec],[data-close],[data-open-cart],[data-thumb]');
    if (!t) return;
    if (t.hasAttribute('data-open-cart')) { e.preventDefault(); return openDrawer(); }
    if (t.dataset.add) { e.preventDefault(); e.stopPropagation(); addToCart(t.dataset.add, 1); toast('เพิ่มลงตะกร้าแล้ว'); return; }
    if (t.dataset.thumb) return showPhoto(Number(t.dataset.thumb));
    if (t.dataset.inc) changeQty(t.dataset.inc, 1);
    if (t.dataset.dec) changeQty(t.dataset.dec, -1);
    if (t.dataset.close) closeDrawer();
  });
  document.addEventListener('change', function (e) {
    if (e.target.name === 'ship') { shipId = e.target.value; renderCheckout(); }
    if (e.target.classList.contains('invalid') && e.target.checkValidity()) e.target.classList.remove('invalid');
    if (!document.querySelector('#checkoutForm .invalid')) $('formErr').classList.add('hidden');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeDrawer(); $('lightbox').classList.add('hidden'); }
    if (!$('viewProduct').classList.contains('hidden') && $('lightbox').classList.contains('hidden') && document.activeElement.tagName !== 'INPUT') {
      if (e.key === 'ArrowLeft') showPhoto(pdState.idx - 1);
      if (e.key === 'ArrowRight') showPhoto(pdState.idx + 1);
    }
  });
  window.addEventListener('hashchange', route);
  $('backdrop').onclick = closeDrawer;
  $('checkoutBtn').onclick = function () { location.hash = '#/checkout'; if (location.hash === '#/checkout') route(); };
  $('checkoutForm').addEventListener('submit', placeOrder);
  $('contactForm').addEventListener('submit', submitContact);
  $('simulateBtn').onclick = simulatePay;
  $('regenBtn').onclick = function () { startGateway(); };
  $('cancelPay').onclick = function () {
    if (session && !confirm('ยกเลิกการชำระเงินใช่ไหม?')) return;
    session = null; stopTimer(); location.hash = '#/shop'; route();
  };
  $('copyPayload').onclick = function () {
    if (!session) return;
    (navigator.clipboard ? navigator.clipboard.writeText(session.payload) : Promise.reject())
      .then(function () { toast('คัดลอก Payload แล้ว'); }, function () { prompt('Payload', session.payload); });
  };
  // หน้าสินค้า
  $('pdPrev').onclick = function () { showPhoto(pdState.idx - 1); };
  $('pdNext').onclick = function () { showPhoto(pdState.idx + 1); };
  $('pdZoom').onclick = openLightbox;
  $('pdImg').onclick = openLightbox;
  $('lbClose').onclick = function () { $('lightbox').classList.add('hidden'); };
  $('lightbox').onclick = function (e) { if (e.target === this) this.classList.add('hidden'); };
  $('qtyMinus').onclick = function () { $('pdQty').value = Math.max(1, pdQty() - 1); };
  $('qtyPlus').onclick = function () { $('pdQty').value = Math.min(99, pdQty() + 1); };
  $('pdAdd').onclick = function () { addToCart(pdState.id, pdQty()); toast('เพิ่ม ' + pdQty() + ' ชิ้นลงตะกร้าแล้ว'); openDrawer(); };
  $('pdBuyNow').onclick = function () { addToCart(pdState.id, pdQty()); location.hash = '#/checkout'; };
  // ค้นหา
  $('searchToggle').onclick = function () { $('searchBar').classList.toggle('hidden'); if (!$('searchBar').classList.contains('hidden')) $('search').focus(); };
  $('search').addEventListener('input', function (e) {
    shopState.q = e.target.value;
    if ($('viewShopAll').classList.contains('hidden')) { location.hash = '#/shop'; }
    else renderShop();
  });
  $('sortSel').onchange = function () { shopState.sort = this.value; renderShop(); };
  $('copyEmail').onclick = function () {
    var em = STORE.email || '';
    (navigator.clipboard ? navigator.clipboard.writeText(em) : Promise.reject())
      .then(function () { toast('คัดลอกอีเมลแล้ว: ' + em); }, function () { prompt('อีเมลติดต่อร้านค้า', em); });
  };
  $('menuBtn').onclick = function () { $('mainNav').classList.toggle('open'); };

  $('provinceSel').innerHTML = '<option value="">เลือกจังหวัด</option>' + PROVINCES.map(function (p) { return '<option>' + p + '</option>'; }).join('');
  renderHome();
  renderContact();
  renderCart();
  renderCheckout();
  route();
})();
