/* =========================================================
   common.js — Lưu trữ dữ liệu (localStorage), dữ liệu mẫu
   và các tiện ích dùng chung cho trang khách hàng & admin
   ========================================================= */

/* ---------- Lưu trữ ---------- */
const DB = {
  get(key, def) {
    try { const v = localStorage.getItem('shop_' + key); return v ? JSON.parse(v) : def; }
    catch (e) { return def; }
  },
  set(key, val) {
    try { localStorage.setItem('shop_' + key, JSON.stringify(val)); return true; }
    catch (e) { toast('Bộ nhớ trình duyệt đã đầy. Hãy dùng ảnh nhỏ hơn hoặc đường dẫn trong assets/images.', 'err'); return false; }
  }
};

/* Tài khoản quản trị (bản demo chạy hoàn toàn trên trình duyệt) */
const ADMIN = { username: 'k8nguyenbao2602', password: 'hanboithap2015' };

const SHIPPING = [
  { id: 'std', name: 'Giao tiêu chuẩn', fee: 30000, eta: '3–5 ngày' },
  { id: 'fast', name: 'Giao nhanh', fee: 50000, eta: '1–2 ngày' },
  { id: 'express', name: 'Hỏa tốc', fee: 90000, eta: 'Trong ngày' }
];
const FREE_SHIP_MIN = 1000000; // Đơn từ 1 triệu miễn phí giao tiêu chuẩn
const PAYMENTS = [
  { id: 'cod', name: 'Thanh toán khi nhận hàng (COD)' },
  { id: 'bank', name: 'Chuyển khoản ngân hàng' },
  { id: 'momo', name: 'Ví điện tử MoMo' },
  { id: 'card', name: 'Thẻ tín dụng / ghi nợ' }
];
const ORDER_FLOW = ['pending', 'confirmed', 'shipping', 'delivered'];
const ORDER_STATUS = { pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', shipping: 'Đang giao', delivered: 'Đã giao', cancelled: 'Đã hủy' };
const PAY_STATUS = { pending: 'Chưa thanh toán', paid: 'Đã thanh toán', refunded: 'Đã hoàn tiền' };

/* ---------- Tiện ích ---------- */
const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const fmt = n => Math.round(n || 0).toLocaleString('vi-VN') + '₫';
const fmtDate = t => new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
const fmtDay = t => new Date(t).toLocaleDateString('vi-VN');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const payName = id => (PAYMENTS.find(p => p.id === id) || {}).name || id;
const shipFee = (ship, subtotal) => (ship.id === 'std' && subtotal >= FREE_SHIP_MIN) ? 0 : ship.fee;
const discountPct = p => p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
const isRevenue = o => o.status !== 'cancelled' && o.payment.status !== 'refunded';

function stars(r) {
  let h = '';
  for (let i = 1; i <= 5; i++) h += `<i class="${i <= Math.round(r) ? 'on' : ''}">★</i>`;
  return `<span class="stars" aria-label="${r.toFixed(1)} trên 5 sao">${h}</span>`;
}
const statusBadge = s => `<span class="status st-${s}">${ORDER_STATUS[s] || s}</span>`;
const payBadge = s => `<span class="status pay-${s}">${PAY_STATUS[s] || s}</span>`;

/* ---------- Truy cập dữ liệu ---------- */
const S = {
  cats: () => DB.get('categories', []),
  products: () => DB.get('products', []),
  users: () => DB.get('users', []),
  orders: () => DB.get('orders', []),
  reviews: () => DB.get('reviews', []),
  coupons: () => DB.get('coupons', []),
  save: (k, v) => DB.set(k, v),
  product(id) { return this.products().find(p => p.id === id); },
  cat(id) { return this.cats().find(c => c.id === id); },
  rating(pid) {
    const r = this.reviews().filter(x => x.pid === pid && !x.hidden);
    return { avg: r.length ? r.reduce((s, x) => s + x.rating, 0) / r.length : 0, count: r.length };
  },
  session() { return DB.get('session', null); },
  currentUser() {
    const s = this.session();
    return s && s.userId ? this.users().find(u => u.id === s.userId) || null : null;
  },
  updateUser(u) {
    const us = this.users(); const i = us.findIndex(x => x.id === u.id);
    if (i >= 0) { us[i] = u; this.save('users', us); }
  },
  validateCoupon(code, subtotal) {
    const c = this.coupons().find(x => x.code.toUpperCase() === String(code).trim().toUpperCase());
    if (!c) return { ok: false, msg: 'Mã giảm giá không tồn tại.' };
    if (!c.active) return { ok: false, msg: 'Mã giảm giá đang tạm ngưng.' };
    if (c.expires && Date.now() > new Date(c.expires + 'T23:59:59').getTime()) return { ok: false, msg: 'Mã giảm giá đã hết hạn.' };
    if (c.maxUses && c.used >= c.maxUses) return { ok: false, msg: 'Mã giảm giá đã hết lượt sử dụng.' };
    if (subtotal < (c.minOrder || 0)) return { ok: false, msg: `Đơn tối thiểu ${fmt(c.minOrder)} để dùng mã này.` };
    let d = c.type === 'percent' ? Math.round(subtotal * c.value / 100) : c.value;
    if (c.type === 'percent' && c.maxDiscount) d = Math.min(d, c.maxDiscount);
    d = Math.min(d, subtotal);
    return { ok: true, discount: d, coupon: c, msg: `Đã áp dụng mã ${c.code}: giảm ${fmt(d)}.` };
  }
};

/* Hoàn kho khi đơn bị hủy */
function restoreStock(order) {
  const ps = S.products();
  order.items.forEach(it => {
    const p = ps.find(x => x.id === it.pid);
    if (p) { p.stock += it.qty; p.sold = Math.max(0, p.sold - it.qty); }
  });
  S.save('products', ps);
}

/* ---------- UI: thông báo & hộp thoại ---------- */
function toast(msg, type = 'ok') {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg; box.appendChild(t);
  setTimeout(() => t.classList.add('hide'), 2800);
  setTimeout(() => t.remove(), 3200);
}
function openModal(html, wide = false) {
  closeModal();
  const m = document.createElement('div');
  m.className = 'modal-backdrop'; m.id = 'modal';
  m.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><button class="modal-x" data-close aria-label="Đóng">✕</button>${html}</div>`;
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); });
  document.body.appendChild(m);
  document.body.style.overflow = 'hidden';
  const f = m.querySelector('input,select,textarea'); if (f) f.focus();
}
function closeModal() {
  const m = document.getElementById('modal');
  if (m) m.remove();
  document.body.style.overflow = '';
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

/* ---------- Dữ liệu mẫu (chạy 1 lần) ---------- */
(function seedData() {
  if (DB.get('seeded_v1')) return;
  const now = Date.now(), DAY = 86400000;
  let sd = 42; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

  const categories = [
    { id: 'c1', name: 'Điện thoại', icon: '📱' }, { id: 'c2', name: 'Laptop', icon: '💻' },
    { id: 'c3', name: 'Tai nghe', icon: '🎧' }, { id: 'c4', name: 'Đồng hồ', icon: '⌚' },
    { id: 'c5', name: 'Giày', icon: '👟' }, { id: 'c6', name: 'Túi & Balo', icon: '🎒' }
  ];
  const raw = [
    ['p1', 'c1', 'Điện thoại Nova X Pro', 'phone-1', 24990000, 27990000, 15, 'Màn hình OLED 6.7 inch 120Hz, chip 3nm, camera chính 200MP, pin 5000mAh sạc nhanh 80W.'],
    ['p2', 'c1', 'Điện thoại Lumi S', 'phone-2', 8490000, 0, 32, 'Thiết kế mỏng nhẹ, màn hình 6.4 inch, pin 2 ngày, camera kép chụp đêm rõ nét.'],
    ['p3', 'c2', 'Laptop Vortex 14 OLED', 'laptop-1', 32990000, 0, 8, 'Màn hình OLED 2.8K, CPU 16 nhân, RAM 32GB, SSD 1TB, nặng chỉ 1.3kg.'],
    ['p4', 'c2', 'Laptop AirBook M', 'laptop-2', 21490000, 23990000, 12, 'Vỏ nhôm nguyên khối, pin 18 giờ, bàn phím có đèn nền, không quạt tản nhiệt.'],
    ['p5', 'c3', 'Tai nghe Bass Pro ANC', 'headphone-1', 3290000, 3990000, 40, 'Chống ồn chủ động, pin 40 giờ, âm trầm mạnh, kết nối đa điểm Bluetooth 5.3.'],
    ['p6', 'c3', 'Tai nghe Studio One', 'headphone-2', 1890000, 0, 3, 'Âm thanh trung thực cho phòng thu, đệm tai da mềm, dây tháo rời.'],
    ['p7', 'c4', 'Đồng hồ thông minh Pulse 2', 'watch-1', 4590000, 0, 25, 'Đo nhịp tim, SpO2, GPS tích hợp, chống nước 5ATM, pin 10 ngày.'],
    ['p8', 'c4', 'Đồng hồ Classic Steel', 'watch-2', 2790000, 3190000, 0, 'Mặt kính sapphire, dây thép không gỉ, máy quartz Nhật Bản.'],
    ['p9', 'c5', 'Giày chạy bộ Flash Run', 'shoe-1', 1690000, 0, 50, 'Đế foam phản hồi tốt, thân lưới thoáng khí, phù hợp chạy cự ly dài.'],
    ['p10', 'c5', 'Giày sneaker Urban Low', 'shoe-2', 1290000, 1590000, 22, 'Phong cách tối giản, da tổng hợp cao cấp, dễ phối đồ hằng ngày.'],
    ['p11', 'c6', 'Balo Urban Tech', 'bag-1', 890000, 0, 60, 'Ngăn laptop 15.6 inch, chống nước, cổng sạc USB, quai đeo trợ lực.'],
    ['p12', 'c6', 'Túi đeo chéo Mini', 'bag-2', 590000, 0, 4, 'Nhỏ gọn, nhiều ngăn, chất liệu canvas phủ sáp chống thấm.']
  ];
  const products = raw.map((r, i) => ({
    id: r[0], catId: r[1], name: r[2],
    images: [`assets/images/${r[3]}-a.svg`, `assets/images/${r[3]}-b.svg`],
    price: r[4], oldPrice: r[5], stock: r[6], desc: r[7],
    sold: 20 + Math.floor(rnd() * 120), createdAt: now - (40 - i * 3) * DAY
  }));
  const users = [
    { id: 'u1', name: 'Nguyễn Văn An', email: 'demo@shop.vn', password: '123456', phone: '0901234567', gender: 'male', birthday: '1998-05-20',
      addresses: [{ id: 'a1', name: 'Nguyễn Văn An', phone: '0901234567', city: 'Hà Nội', address: '12 Trần Hưng Đạo, Hoàn Kiếm', isDefault: true }],
      wishlist: ['p3', 'p9'], createdAt: now - 90 * DAY },
    { id: 'u2', name: 'Trần Thị Bình', email: 'binh@shop.vn', password: '123456', phone: '0912345678', gender: 'female', birthday: '2000-11-02',
      addresses: [{ id: 'a2', name: 'Trần Thị Bình', phone: '0912345678', city: 'Thanh Hóa', address: '45 Lê Lợi, TP Thanh Hóa', isDefault: true }],
      wishlist: [], createdAt: now - 70 * DAY },
    { id: 'u3', name: 'Lê Minh Châu', email: 'chau@shop.vn', password: '123456', phone: '0987654321', gender: 'male', birthday: '1995-02-14',
      addresses: [{ id: 'a3', name: 'Lê Minh Châu', phone: '0987654321', city: 'TP Hồ Chí Minh', address: '88 Nguyễn Huệ, Quận 1', isDefault: true }],
      wishlist: [], createdAt: now - 50 * DAY }
  ];
  const orders = [];
  for (let i = 0; i < 40; i++) {
    const u = users[Math.floor(rnd() * users.length)];
    const items = [];
    const n = 1 + Math.floor(rnd() * 2);
    for (let k = 0; k < n; k++) {
      const p = products[Math.floor(rnd() * products.length)];
      if (items.find(x => x.pid === p.id)) continue;
      const qty = 1 + Math.floor(rnd() * 2);
      items.push({ pid: p.id, name: p.name, price: p.price, qty, img: p.images[0] });
    }
    const created = now - Math.floor(rnd() * 29 * DAY) - 3600000;
    const age = (now - created) / DAY;
    let status = age > 5 ? 'delivered' : age > 3 ? 'shipping' : age > 1 ? 'confirmed' : 'pending';
    if (rnd() < 0.08) status = 'cancelled';
    const ship = SHIPPING[Math.floor(rnd() * 3)];
    const method = PAYMENTS[Math.floor(rnd() * 4)].id;
    const subtotal = items.reduce((s, x) => s + x.price * x.qty, 0);
    const fee = shipFee(ship, subtotal);
    let pst = method === 'cod' ? (status === 'delivered' ? 'paid' : 'pending') : 'paid';
    if (status === 'cancelled' && pst === 'paid') pst = 'refunded';
    const history = status === 'cancelled'
      ? [{ status: 'pending', time: created }, { status: 'cancelled', time: created + 3600000 }]
      : ORDER_FLOW.slice(0, ORDER_FLOW.indexOf(status) + 1).map((s, j) => ({ status: s, time: created + j * DAY }));
    orders.push({
      id: 'DH' + (100100 + i), userId: u.id, customerName: u.name, items,
      address: { ...u.addresses[0] }, shipping: { ...ship, fee },
      payment: { method, status: pst }, coupon: null, discount: 0,
      subtotal, total: subtotal + fee, status, history, note: '',
      createdAt: created, reconciled: pst === 'paid' && age > 7
    });
  }
  orders.sort((a, b) => b.createdAt - a.createdAt);

  const comments = ['Sản phẩm đúng mô tả, đóng gói cẩn thận.', 'Giao hàng nhanh, chất lượng tốt so với giá.', 'Dùng một tuần thấy rất ổn, sẽ ủng hộ tiếp.',
    'Màu đẹp hơn ảnh, rất hài lòng.', 'Tạm ổn, pin hơi yếu hơn mong đợi.', 'Shop tư vấn nhiệt tình, hàng chính hãng.'];
  const reviews = [];
  orders.filter(o => o.status === 'delivered').forEach(o => o.items.forEach(it => {
    if (reviews.find(r => r.pid === it.pid && r.userId === o.userId) || rnd() < 0.3) return;
    reviews.push({ id: uid('r'), pid: it.pid, userId: o.userId, userName: o.customerName, rating: rnd() < 0.15 ? 3 : (rnd() < 0.4 ? 4 : 5),
      comment: comments[Math.floor(rnd() * comments.length)], createdAt: o.createdAt + 6 * DAY, hidden: false, reply: '' });
  }));

  const coupons = [
    { id: 'cp1', code: 'WELCOME10', type: 'percent', value: 10, maxDiscount: 500000, minOrder: 0, maxUses: 100, used: 12, expires: '2027-12-31', active: true },
    { id: 'cp2', code: 'GIAM50K', type: 'fixed', value: 50000, maxDiscount: 0, minOrder: 500000, maxUses: 200, used: 41, expires: '2027-06-30', active: true },
    { id: 'cp3', code: 'SALE20', type: 'percent', value: 20, maxDiscount: 1000000, minOrder: 2000000, maxUses: 50, used: 18, expires: '2026-12-31', active: true },
    { id: 'cp4', code: 'TET2026', type: 'fixed', value: 200000, maxDiscount: 0, minOrder: 1500000, maxUses: 100, used: 100, expires: '2026-02-28', active: false }
  ];

  DB.set('categories', categories); DB.set('products', products); DB.set('users', users);
  DB.set('orders', orders); DB.set('reviews', reviews); DB.set('coupons', coupons);
  DB.set('seeded_v1', true);
})();
