/* =========================================================
   admin.js — Trang quản trị hệ thống
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = $('#adminRoot');

const MENU = [
  ['dashboard', 'Tổng quan', '▦'], ['products', 'Sản phẩm', '◫'], ['categories', 'Danh mục', '☰'],
  ['orders', 'Đơn hàng', '⧉'], ['payments', 'Thanh toán', '₫'], ['coupons', 'Mã giảm giá', '%'],
  ['reviews', 'Đánh giá', '★'], ['reports', 'Báo cáo', '↗']
];
const isAdmin = () => !!(S.session() || {}).admin;
const DAY = 86400000;

/* ================= ĐĂNG NHẬP ADMIN ================= */
function renderLogin() {
  root.innerHTML = `<div class="admin-login">
    <form id="adminLogin" class="auth-card card">
      <a class="logo" href="index.html"><img src="assets/images/logo.svg" alt=""><span>NOVA<em>admin</em></span></a>
      <h1>Đăng nhập quản trị</h1>
      <label class="field">Tên đăng nhập<input name="u" required autocomplete="username"></label>
      <label class="field">Mật khẩu<input type="password" name="p" required autocomplete="current-password"></label>
      <button class="btn btn-primary btn-lg btn-block">Đăng nhập</button>
      <a href="index.html" class="btn btn-ghost btn-block">Về cửa hàng</a>
    </form></div>`;
  $('#adminLogin').onsubmit = e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    if (fd.u.trim() === ADMIN.username && fd.p === ADMIN.password) {
      DB.set('session', { admin: true }); toast('Đăng nhập thành công.'); start();
    } else toast('Tên đăng nhập hoặc mật khẩu không đúng.', 'err');
  };
}

/* ================= KHUNG TRANG ================= */
function renderLayout() {
  root.innerHTML = `<div class="admin">
    <aside class="sidebar" id="sidebar">
      <a class="logo" href="#dashboard"><img src="assets/images/logo.svg" alt=""><span>NOVA<em>admin</em></span></a>
      <nav>${MENU.map(([id, l, i]) => `<a href="#${id}" data-nav="${id}"><span class="nav-ic">${i}</span>${l}</a>`).join('')}</nav>
      <div class="side-foot"><a href="index.html" target="_blank" class="btn btn-ghost btn-block btn-sm">Xem cửa hàng</a>
      <button class="btn btn-outline btn-block btn-sm" id="adminLogout">Đăng xuất</button></div>
    </aside>
    <div class="admin-main">
      <header class="admin-top"><button class="menu-toggle show" id="sideToggle" aria-label="Menu">☰</button><h1 id="pageTitle"></h1>
        <div class="admin-user"><span class="avatar sm">K</span><span class="hide-sm">${ADMIN.username}</span></div></header>
      <section id="view" class="admin-view"></section>
    </div></div>`;
  $('#adminLogout').onclick = () => { DB.set('session', null); location.hash = ''; renderLogin(); };
  $('#sideToggle').onclick = () => $('#sidebar').classList.toggle('open');
}
function route() {
  if (!isAdmin()) return renderLogin();
  if (!$('#view')) renderLayout();
  const id = location.hash.slice(1) || 'dashboard';
  const views = { dashboard, products, categories, orders, payments, coupons, reviews, reports };
  const fn = views[id] || dashboard;
  $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === (views[id] ? id : 'dashboard')));
  $('#pageTitle').textContent = (MENU.find(m => m[0] === id) || MENU[0])[1];
  $('#sidebar').classList.remove('open');
  closeModal();
  fn($('#view'));
}
function start() { renderLayout(); route(); }
const refresh = () => route();

/* ================= TỔNG QUAN ================= */
function dashboard(v) {
  const orders = S.orders(), ps = S.products(), valid = orders.filter(isRevenue);
  const revenue = valid.reduce((s, o) => s + o.total, 0);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
  const monthRev = valid.filter(o => o.createdAt >= monthStart).reduce((s, o) => s + o.total, 0);
  const lowStock = ps.filter(p => p.stock <= 5).sort((a, b) => a.stock - b.stock);
  const days = [...Array(14)].map((_, i) => today.getTime() - (13 - i) * DAY);
  const vals = days.map(d => valid.filter(o => o.createdAt >= d && o.createdAt < d + DAY).reduce((s, o) => s + o.total, 0));
  const mx = Math.max(...vals, 1);
  const counts = Object.keys(ORDER_STATUS).map(k => [k, orders.filter(o => o.status === k).length]);

  v.innerHTML = `
  <div class="stat-grid">
    <div class="stat accent"><small>Tổng doanh thu</small><b>${fmt(revenue)}</b><span>Tháng này: ${fmt(monthRev)}</span></div>
    <div class="stat"><small>Đơn hàng</small><b>${orders.length}</b><span>${orders.filter(o => o.status === 'pending').length} đơn chờ xác nhận</span></div>
    <div class="stat"><small>Sản phẩm</small><b>${ps.length}</b><span>${lowStock.length} sản phẩm sắp hết hàng</span></div>
    <div class="stat"><small>Khách hàng</small><b>${S.users().length}</b><span>Giá trị đơn TB: ${fmt(valid.length ? revenue / valid.length : 0)}</span></div>
  </div>
  <div class="admin-grid">
    <div class="card"><div class="section-head"><h3>Doanh thu 14 ngày gần nhất</h3></div>
      <div class="bars">${vals.map((x, i) => `<div class="bar-col" title="${fmtDay(days[i])}: ${fmt(x)}"><div class="bar" style="height:${x / mx * 100}%"></div><small>${new Date(days[i]).getDate()}/${new Date(days[i]).getMonth() + 1}</small></div>`).join('')}</div>
    </div>
    <div class="card"><h3>Trạng thái đơn hàng</h3>
      ${counts.map(([k, n]) => `<div class="dist"><span class="w-120">${ORDER_STATUS[k]}</span><div class="bar-bg"><div class="st-fill-${k}" style="width:${orders.length ? n / orders.length * 100 : 0}%"></div></div><span>${n}</span></div>`).join('')}
    </div>
  </div>
  <div class="admin-grid">
    <div class="card"><div class="section-head"><h3>Đơn hàng mới</h3><a href="#orders">Xem tất cả</a></div>
      <div class="table-wrap"><table><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Tổng tiền</th><th>Trạng thái</th></tr></thead>
      <tbody>${orders.slice(0, 6).map(o => `<tr class="clickable" data-view="${o.id}"><td><b>${o.id}</b><br><small class="muted">${fmtDate(o.createdAt)}</small></td><td>${esc(o.customerName)}</td><td>${fmt(o.total)}</td><td>${statusBadge(o.status)}</td></tr>`).join('')}</tbody></table></div>
    </div>
    <div class="card"><div class="section-head"><h3>Sắp hết hàng</h3><a href="#products">Quản lý kho</a></div>
      ${lowStock.length ? lowStock.map(p => `<div class="mini-item"><img src="${esc(p.images[0] || 'assets/images/placeholder.svg')}" alt=""><div><small>${esc(p.name)}</small></div><b class="${p.stock <= 0 ? 'err-text' : 'warn-text'}">${p.stock <= 0 ? 'Hết hàng' : 'Còn ' + p.stock}</b></div>`).join('') : '<p class="muted">Tất cả sản phẩm đều đủ hàng.</p>'}
    </div>
  </div>`;
  $$('[data-view]', v).forEach(r => r.onclick = () => orderModal(r.dataset.view));
}

/* ================= SẢN PHẨM ================= */
let editImgs = [];
function products(v) {
  const cats = S.cats();
  v.innerHTML = `<div class="card">
    <div class="toolbar"><input id="pSearch" placeholder="Tìm theo tên sản phẩm..." type="search">
      <select id="pCat"><option value="">Tất cả danh mục</option>${cats.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
      <select id="pStock"><option value="">Mọi tồn kho</option><option value="low">Sắp hết (≤ 5)</option><option value="out">Hết hàng</option></select>
      <button class="btn btn-primary" id="addProduct">+ Thêm sản phẩm</button></div>
    <div class="table-wrap"><table><thead><tr><th>Sản phẩm</th><th>Danh mục</th><th>Giá bán</th><th>Tồn kho</th><th>Đã bán</th><th></th></tr></thead><tbody id="pBody"></tbody></table></div></div>`;
  const draw = () => {
    const q = $('#pSearch').value.trim().toLowerCase(), c = $('#pCat').value, st = $('#pStock').value;
    const list = S.products().filter(p => (!q || p.name.toLowerCase().includes(q)) && (!c || p.catId === c)
      && (!st || (st === 'low' ? p.stock > 0 && p.stock <= 5 : p.stock <= 0)));
    $('#pBody').innerHTML = list.map(p => `<tr>
      <td><div class="cell-prod"><img src="${esc(p.images[0] || 'assets/images/placeholder.svg')}" alt=""><div><b>${esc(p.name)}</b><small class="muted">${p.images.length} ảnh · ${p.id}</small></div></div></td>
      <td>${esc(S.cat(p.catId)?.name || '—')}</td>
      <td>${fmt(p.price)}${p.oldPrice > p.price ? `<br><small class="muted"><s>${fmt(p.oldPrice)}</s></small>` : ''}</td>
      <td><span class="${p.stock <= 0 ? 'err-text' : p.stock <= 5 ? 'warn-text' : ''}"><b>${p.stock}</b></span></td>
      <td>${p.sold}</td>
      <td class="row-actions"><button class="link-btn" data-edit="${p.id}">Sửa</button><button class="link-btn danger" data-del="${p.id}">Xóa</button></td></tr>`).join('')
      || '<tr><td colspan="6" class="muted center">Không tìm thấy sản phẩm.</td></tr>';
    $$('[data-edit]').forEach(b => b.onclick = () => productForm(S.product(b.dataset.edit)));
    $$('[data-del]').forEach(b => b.onclick = () => {
      const p = S.product(b.dataset.del);
      if (!confirm(`Xóa sản phẩm "${p.name}"? Đơn hàng cũ vẫn giữ thông tin sản phẩm.`)) return;
      S.save('products', S.products().filter(x => x.id !== p.id)); toast('Đã xóa sản phẩm.'); draw();
    });
  };
  ['pSearch', 'pCat', 'pStock'].forEach(id => $('#' + id).oninput = draw);
  $('#addProduct').onclick = () => productForm(null);
  draw();
}
function productForm(p) {
  editImgs = p ? [...p.images] : [];
  const cats = S.cats();
  openModal(`<h3>${p ? 'Sửa sản phẩm' : 'Thêm sản phẩm'}</h3>
  <form id="pForm" class="form-grid">
    <label class="field full">Tên sản phẩm<input name="name" required value="${esc(p?.name || '')}"></label>
    <label class="field">Danh mục<select name="catId" required>${cats.map(c => `<option value="${c.id}" ${p?.catId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <label class="field">Tồn kho<input type="number" name="stock" min="0" required value="${p ? p.stock : 0}"></label>
    <label class="field">Giá bán (₫)<input type="number" name="price" min="0" step="1000" required value="${p ? p.price : ''}"></label>
    <label class="field">Giá gốc trước giảm (₫)<input type="number" name="oldPrice" min="0" step="1000" value="${p?.oldPrice || ''}" placeholder="Để trống nếu không giảm giá"></label>
    <label class="field full">Mô tả<textarea name="desc" rows="3">${esc(p?.desc || '')}</textarea></label>
    <div class="field full"><span>Hình ảnh <small class="muted">(nhấn vào ảnh để đặt làm ảnh chính)</small></span>
      <div id="imgPreview" class="img-preview"></div>
      <div class="img-add"><input id="imgPath" placeholder="assets/images/ten-anh.jpg hoặc https://...">
        <button type="button" class="btn btn-ghost" id="addPath">Thêm đường dẫn</button>
        <label class="btn btn-dark">Tải ảnh lên<input type="file" id="imgFile" accept="image/*" multiple hidden></label></div>
    </div>
    <div class="full form-actions"><button type="button" class="btn btn-ghost" data-close>Hủy</button><button class="btn btn-primary">${p ? 'Lưu thay đổi' : 'Thêm sản phẩm'}</button></div>
  </form>`, true);
  const drawImgs = () => {
    $('#imgPreview').innerHTML = editImgs.map((src, i) => `<div class="img-item ${i === 0 ? 'main' : ''}" data-i="${i}"><img src="${esc(src)}" alt="">${i === 0 ? '<span>Ảnh chính</span>' : ''}<button type="button" data-rmimg="${i}" aria-label="Xóa ảnh">✕</button></div>`).join('')
      || '<p class="muted">Chưa có ảnh. Thêm đường dẫn trong thư mục assets/images hoặc tải ảnh lên.</p>';
    $$('[data-rmimg]').forEach(b => b.onclick = e => { e.stopPropagation(); editImgs.splice(+b.dataset.rmimg, 1); drawImgs(); });
    $$('.img-item').forEach(d => d.onclick = () => { const i = +d.dataset.i; editImgs.unshift(editImgs.splice(i, 1)[0]); drawImgs(); });
  };
  drawImgs();
  $('#addPath').onclick = () => { const v = $('#imgPath').value.trim(); if (!v) return; editImgs.push(v); $('#imgPath').value = ''; drawImgs(); };
  $('#imgFile').onchange = async e => {
    for (const f of e.target.files) { try { editImgs.push(await resizeImage(f)); } catch (err) { toast('Không đọc được ảnh ' + f.name, 'err'); } }
    e.target.value = ''; drawImgs();
  };
  $('#pForm').onsubmit = e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    const data = { name: fd.name.trim(), catId: fd.catId, stock: Math.max(0, parseInt(fd.stock) || 0), price: +fd.price, oldPrice: +fd.oldPrice || 0, desc: fd.desc.trim(),
      images: editImgs.length ? editImgs : ['assets/images/placeholder.svg'] };
    if (data.price <= 0) return toast('Giá bán phải lớn hơn 0.', 'err');
    if (data.oldPrice && data.oldPrice <= data.price) return toast('Giá gốc phải lớn hơn giá bán, hoặc để trống.', 'err');
    const ps = S.products();
    if (p) Object.assign(ps.find(x => x.id === p.id), data);
    else ps.unshift({ id: uid('p'), ...data, sold: 0, createdAt: Date.now() });
    if (!S.save('products', ps)) return;
    closeModal(); toast(p ? 'Đã lưu sản phẩm.' : 'Đã thêm sản phẩm.'); refresh();
  };
}
/* Thu nhỏ ảnh tải lên để không làm đầy localStorage */
function resizeImage(file, max = 800) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onerror = rej;
    r.onload = () => {
      if (file.type === 'image/svg+xml') return res(r.result);
      const img = new Image();
      img.onerror = rej;
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  });
}

/* ================= DANH MỤC ================= */
function categories(v) {
  const cats = S.cats(), ps = S.products();
  v.innerHTML = `<div class="card">
    <div class="toolbar"><p class="muted grow">${cats.length} danh mục</p><button class="btn btn-primary" id="addCat">+ Thêm danh mục</button></div>
    <div class="table-wrap"><table><thead><tr><th>Biểu tượng</th><th>Tên danh mục</th><th>Số sản phẩm</th><th>Tồn kho</th><th></th></tr></thead><tbody>
    ${cats.map(c => { const list = ps.filter(p => p.catId === c.id); return `<tr><td class="cat-ic">${esc(c.icon)}</td><td><b>${esc(c.name)}</b></td><td>${list.length}</td><td>${list.reduce((s, p) => s + p.stock, 0)}</td>
      <td class="row-actions"><button class="link-btn" data-edit="${c.id}">Sửa</button><button class="link-btn danger" data-del="${c.id}">Xóa</button></td></tr>`; }).join('')}
    </tbody></table></div></div>`;
  const form = c => {
    openModal(`<h3>${c ? 'Sửa danh mục' : 'Thêm danh mục'}</h3><form id="cForm" class="stack">
      <label class="field">Tên danh mục<input name="name" required value="${esc(c?.name || '')}"></label>
      <label class="field">Biểu tượng (emoji)<input name="icon" maxlength="4" value="${esc(c?.icon || '🛍️')}"></label>
      <div class="form-actions"><button type="button" class="btn btn-ghost" data-close>Hủy</button><button class="btn btn-primary">Lưu danh mục</button></div></form>`);
    $('#cForm').onsubmit = e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target)), list = S.cats();
      const name = fd.name.trim();
      if (list.some(x => x.name.toLowerCase() === name.toLowerCase() && x.id !== c?.id)) return toast('Tên danh mục đã tồn tại.', 'err');
      if (c) Object.assign(list.find(x => x.id === c.id), { name, icon: fd.icon || '🛍️' });
      else list.push({ id: uid('c'), name, icon: fd.icon || '🛍️' });
      S.save('categories', list); closeModal(); toast('Đã lưu danh mục.'); refresh();
    };
  };
  $('#addCat').onclick = () => form(null);
  $$('[data-edit]').forEach(b => b.onclick = () => form(S.cat(b.dataset.edit)));
  $$('[data-del]').forEach(b => b.onclick = () => {
    const n = ps.filter(p => p.catId === b.dataset.del).length;
    if (n) return toast(`Danh mục còn ${n} sản phẩm. Hãy chuyển hoặc xóa sản phẩm trước.`, 'err');
    if (!confirm('Xóa danh mục này?')) return;
    S.save('categories', S.cats().filter(c => c.id !== b.dataset.del)); toast('Đã xóa danh mục.'); refresh();
  });
}

/* ================= ĐƠN HÀNG ================= */
const nextStatuses = o => (o.status === 'cancelled' || o.status === 'delivered') ? [] : [...ORDER_FLOW.slice(ORDER_FLOW.indexOf(o.status) + 1), 'cancelled'];
function setOrderStatus(id, status) {
  const orders = S.orders(), o = orders.find(x => x.id === id);
  if (!nextStatuses(o).includes(status)) return toast('Không thể chuyển sang trạng thái này.', 'err');
  if (status === 'cancelled') {
    if (!confirm(`Hủy đơn ${id}? Tồn kho sẽ được hoàn lại.`)) return false;
    restoreStock(o);
  }
  o.status = status; o.history.push({ status, time: Date.now() });
  if (status === 'delivered' && o.payment.method === 'cod' && o.payment.status === 'pending') { o.payment.status = 'paid'; o.payment.paidAt = Date.now(); }
  S.save('orders', orders);
  toast(`Đơn ${id}: ${ORDER_STATUS[status]}.`);
  if (status === 'cancelled' && o.payment.status === 'paid') toast('Đơn đã thanh toán — vào mục Thanh toán để hoàn tiền.', 'warn');
  return true;
}
function orders(v) {
  v.innerHTML = `<div class="card">
    <div class="toolbar"><input id="oSearch" type="search" placeholder="Tìm mã đơn, tên khách, số điện thoại...">
      <select id="oStatus"><option value="">Tất cả trạng thái</option>${Object.entries(ORDER_STATUS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
    <div class="table-wrap"><table><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Sản phẩm</th><th>Tổng tiền</th><th>Thanh toán</th><th>Trạng thái</th><th>Cập nhật</th></tr></thead><tbody id="oBody"></tbody></table></div></div>`;
  const draw = () => {
    const q = $('#oSearch').value.trim().toLowerCase(), st = $('#oStatus').value;
    const list = S.orders().filter(o => (!st || o.status === st) && (!q || o.id.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q) || o.address.phone.includes(q)));
    $('#oBody').innerHTML = list.map(o => { const nx = nextStatuses(o); return `<tr>
      <td><button class="link-btn strong" data-view="${o.id}">${o.id}</button><br><small class="muted">${fmtDate(o.createdAt)}</small></td>
      <td>${esc(o.customerName)}<br><small class="muted">${esc(o.address.phone)}</small></td>
      <td>${o.items.reduce((s, i) => s + i.qty, 0)} sp</td><td><b>${fmt(o.total)}</b></td>
      <td><small>${payName(o.payment.method)}</small><br>${payBadge(o.payment.status)}</td><td>${statusBadge(o.status)}</td>
      <td>${nx.length ? `<select data-status="${o.id}"><option value="">Chuyển sang...</option>${nx.map(s => `<option value="${s}">${ORDER_STATUS[s]}</option>`).join('')}</select>` : '<small class="muted">Hoàn tất</small>'}</td></tr>`; }).join('')
      || '<tr><td colspan="7" class="muted center">Không có đơn hàng phù hợp.</td></tr>';
    $$('[data-view]').forEach(b => b.onclick = () => orderModal(b.dataset.view, draw));
    $$('[data-status]').forEach(s => s.onchange = () => { if (s.value) setOrderStatus(s.dataset.status, s.value); draw(); });
  };
  $('#oSearch').oninput = draw; $('#oStatus').onchange = draw;
  draw();
}
function orderModal(id, after) {
  const o = S.orders().find(x => x.id === id); if (!o) return;
  const nx = nextStatuses(o);
  openModal(`<div class="order-head"><div><h3>Đơn hàng ${o.id}</h3><small class="muted">${fmtDate(o.createdAt)}</small></div>${statusBadge(o.status)}</div>
    <div class="modal-grid">
      <div><h4>Khách hàng & giao hàng</h4><p><b>${esc(o.address.name)}</b> · ${esc(o.address.phone)}<br>${esc(o.address.address)}, ${esc(o.address.city)}</p>
        <p class="muted">${esc(o.shipping.name)} · ${o.shipping.fee ? fmt(o.shipping.fee) : 'Miễn phí'}</p>${o.note ? `<p class="muted">Ghi chú: ${esc(o.note)}</p>` : ''}
        <h4>Thanh toán</h4><p>${payName(o.payment.method)} ${payBadge(o.payment.status)}</p>
        <h4>Lịch sử</h4><ul class="history">${o.history.map(h => `<li><b>${ORDER_STATUS[h.status]}</b><small class="muted">${fmtDate(h.time)}</small></li>`).join('')}</ul></div>
      <div><h4>Sản phẩm</h4>${o.items.map(it => `<div class="mini-item"><img src="${esc(it.img)}" alt=""><div><small>${esc(it.name)}</small><small class="muted">${fmt(it.price)} × ${it.qty}</small></div><b>${fmt(it.price * it.qty)}</b></div>`).join('')}
        <div class="sum-row"><span>Tạm tính</span><span>${fmt(o.subtotal)}</span></div>
        ${o.discount ? `<div class="sum-row"><span>Mã ${esc(o.coupon)}</span><span>−${fmt(o.discount)}</span></div>` : ''}
        <div class="sum-row"><span>Phí giao</span><span>${fmt(o.shipping.fee)}</span></div>
        <div class="sum-row total"><span>Tổng</span><b>${fmt(o.total)}</b></div></div>
    </div>
    ${nx.length ? `<div class="form-actions">${nx.map(s => `<button class="btn ${s === 'cancelled' ? 'btn-outline' : 'btn-primary'}" data-set="${s}">${s === 'cancelled' ? 'Hủy đơn' : 'Chuyển: ' + ORDER_STATUS[s]}</button>`).join('')}</div>` : ''}`, true);
  $$('[data-set]').forEach(b => b.onclick = () => { if (setOrderStatus(o.id, b.dataset.set) !== false) { closeModal(); after ? after() : refresh(); } });
}

/* ================= THANH TOÁN & ĐỐI SOÁT ================= */
function payments(v) {
  const os = S.orders();
  const sum = f => os.filter(f).reduce((s, o) => s + o.total, 0);
  const collected = sum(o => o.payment.status === 'paid');
  const pendingCod = sum(o => o.payment.status === 'pending' && o.status !== 'cancelled');
  const refunded = sum(o => o.payment.status === 'refunded');
  const unrec = os.filter(o => o.payment.status === 'paid' && !o.reconciled);
  const needRefund = os.filter(o => o.status === 'cancelled' && o.payment.status === 'paid');
  v.innerHTML = `<div class="stat-grid">
    <div class="stat accent"><small>Đã thu</small><b>${fmt(collected)}</b><span>${os.filter(o => o.payment.status === 'paid').length} giao dịch</span></div>
    <div class="stat"><small>Chờ thu (COD)</small><b>${fmt(pendingCod)}</b><span>Thu khi giao hàng</span></div>
    <div class="stat"><small>Đã hoàn tiền</small><b>${fmt(refunded)}</b><span>${os.filter(o => o.payment.status === 'refunded').length} giao dịch</span></div>
    <div class="stat"><small>Chưa đối soát</small><b>${unrec.length}</b><span>${fmt(unrec.reduce((s, o) => s + o.total, 0))}</span></div>
  </div>
  ${needRefund.length ? `<div class="card note-card warn">${needRefund.length} đơn đã hủy nhưng chưa hoàn tiền: ${needRefund.map(o => `<b>${o.id}</b>`).join(', ')}.</div>` : ''}
  <div class="card">
    <div class="toolbar"><select id="fMethod"><option value="">Mọi phương thức</option>${PAYMENTS.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}</select>
      <select id="fPay"><option value="">Mọi trạng thái</option>${Object.entries(PAY_STATUS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}<option value="unrec">Chưa đối soát</option></select>
      <span class="grow"></span><button class="btn btn-primary" id="recAll">Đối soát tất cả giao dịch đã thu</button></div>
    <div class="table-wrap"><table><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Phương thức</th><th>Số tiền</th><th>Trạng thái</th><th>Đơn hàng</th><th>Đối soát</th><th></th></tr></thead><tbody id="payBody"></tbody></table></div></div>`;
  const draw = () => {
    const m = $('#fMethod').value, st = $('#fPay').value;
    const list = S.orders().filter(o => (!m || o.payment.method === m) && (!st || (st === 'unrec' ? o.payment.status === 'paid' && !o.reconciled : o.payment.status === st)));
    $('#payBody').innerHTML = list.map(o => `<tr>
      <td><b>${o.id}</b><br><small class="muted">${fmtDay(o.createdAt)}</small></td><td>${esc(o.customerName)}</td>
      <td><small>${payName(o.payment.method)}</small></td><td><b>${fmt(o.total)}</b></td><td>${payBadge(o.payment.status)}</td><td>${statusBadge(o.status)}</td>
      <td>${o.payment.status === 'paid' ? `<label class="check"><input type="checkbox" data-rec="${o.id}" ${o.reconciled ? 'checked' : ''}> ${o.reconciled ? 'Đã khớp' : 'Chưa'}</label>` : '<small class="muted">—</small>'}</td>
      <td class="row-actions">${o.payment.status === 'pending' && o.status !== 'cancelled' ? `<button class="link-btn" data-paid="${o.id}">Xác nhận đã thu</button>` : ''}
        ${o.payment.status === 'paid' ? `<button class="link-btn danger" data-refund="${o.id}">Hoàn tiền</button>` : ''}</td></tr>`).join('')
      || '<tr><td colspan="8" class="muted center">Không có giao dịch.</td></tr>';
    const upd = (id, fn) => { const all = S.orders(); fn(all.find(x => x.id === id), all); S.save('orders', all); };
    $$('[data-rec]').forEach(c => c.onchange = () => { upd(c.dataset.rec, o => o.reconciled = c.checked); refresh(); });
    $$('[data-paid]').forEach(b => b.onclick = () => { upd(b.dataset.paid, o => { o.payment.status = 'paid'; o.payment.paidAt = Date.now(); }); toast('Đã xác nhận thanh toán.'); refresh(); });
    $$('[data-refund]').forEach(b => b.onclick = () => {
      const o = S.orders().find(x => x.id === b.dataset.refund);
      if (!confirm(`Hoàn ${fmt(o.total)} cho đơn ${o.id}?${o.status !== 'cancelled' && o.status !== 'delivered' ? ' Đơn chưa giao sẽ bị hủy và hoàn kho.' : ''}`)) return;
      upd(o.id, od => {
        od.payment.status = 'refunded'; od.payment.refundedAt = Date.now(); od.reconciled = false;
        if (od.status !== 'cancelled' && od.status !== 'delivered') { restoreStock(od); od.status = 'cancelled'; od.history.push({ status: 'cancelled', time: Date.now() }); }
      });
      toast('Đã hoàn tiền.'); refresh();
    });
  };
  $('#fMethod').onchange = draw; $('#fPay').onchange = draw;
  $('#recAll').onclick = () => {
    const all = S.orders(); let n = 0;
    all.forEach(o => { if (o.payment.status === 'paid' && !o.reconciled) { o.reconciled = true; n++; } });
    S.save('orders', all); toast(n ? `Đã đối soát ${n} giao dịch.` : 'Không còn giao dịch cần đối soát.'); refresh();
  };
  draw();
}

/* ================= MÃ GIẢM GIÁ ================= */
function coupons(v) {
  const list = S.coupons();
  const state = c => !c.active ? ['Tạm ngưng', 'off'] : (c.expires && Date.now() > new Date(c.expires + 'T23:59:59').getTime()) ? ['Hết hạn', 'off']
    : (c.maxUses && c.used >= c.maxUses) ? ['Hết lượt', 'off'] : ['Đang chạy', 'on'];
  v.innerHTML = `<div class="card">
    <div class="toolbar"><p class="muted grow">${list.length} mã giảm giá</p><button class="btn btn-primary" id="addCp">+ Tạo mã mới</button></div>
    <div class="table-wrap"><table><thead><tr><th>Mã</th><th>Ưu đãi</th><th>Đơn tối thiểu</th><th>Đã dùng</th><th>Hết hạn</th><th>Trạng thái</th><th></th></tr></thead><tbody>
    ${list.map(c => { const [l, k] = state(c); return `<tr><td><span class="code-chip sm">${esc(c.code)}</span></td>
      <td>${c.type === 'percent' ? `Giảm ${c.value}%${c.maxDiscount ? `, tối đa ${fmt(c.maxDiscount)}` : ''}` : `Giảm ${fmt(c.value)}`}</td>
      <td>${fmt(c.minOrder)}</td><td>${c.used}${c.maxUses ? ' / ' + c.maxUses : ''}</td><td>${c.expires ? fmtDay(c.expires) : 'Không'}</td>
      <td><span class="status cp-${k}">${l}</span></td>
      <td class="row-actions"><button class="link-btn" data-toggle="${c.id}">${c.active ? 'Tạm ngưng' : 'Kích hoạt'}</button><button class="link-btn" data-edit="${c.id}">Sửa</button><button class="link-btn danger" data-del="${c.id}">Xóa</button></td></tr>`; }).join('')
      || '<tr><td colspan="7" class="muted center">Chưa có mã giảm giá.</td></tr>'}
    </tbody></table></div></div>`;
  const form = c => {
    openModal(`<h3>${c ? 'Sửa mã giảm giá' : 'Tạo mã giảm giá'}</h3><form id="cpForm" class="form-grid">
      <label class="field">Mã<input name="code" required value="${esc(c?.code || '')}" placeholder="VD: SUMMER15" style="text-transform:uppercase"></label>
      <label class="field">Loại<select name="type"><option value="percent" ${c?.type === 'percent' ? 'selected' : ''}>Giảm theo %</option><option value="fixed" ${c?.type === 'fixed' ? 'selected' : ''}>Giảm số tiền cố định</option></select></label>
      <label class="field">Giá trị (% hoặc ₫)<input type="number" name="value" min="1" required value="${c?.value || ''}"></label>
      <label class="field">Giảm tối đa (₫, cho loại %)<input type="number" name="maxDiscount" min="0" value="${c?.maxDiscount || ''}"></label>
      <label class="field">Đơn tối thiểu (₫)<input type="number" name="minOrder" min="0" value="${c?.minOrder || 0}"></label>
      <label class="field">Số lượt dùng tối đa<input type="number" name="maxUses" min="0" value="${c?.maxUses || ''}" placeholder="Để trống: không giới hạn"></label>
      <label class="field">Ngày hết hạn<input type="date" name="expires" value="${esc(c?.expires || '')}"></label>
      <label class="check"><input type="checkbox" name="active" ${!c || c.active ? 'checked' : ''}> Kích hoạt ngay</label>
      <div class="full form-actions"><button type="button" class="btn btn-ghost" data-close>Hủy</button><button class="btn btn-primary">Lưu mã</button></div></form>`, true);
    $('#cpForm').onsubmit = e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target)), all = S.coupons();
      const code = fd.code.trim().toUpperCase().replace(/\s+/g, '');
      if (!/^[A-Z0-9]{3,20}$/.test(code)) return toast('Mã gồm 3–20 ký tự chữ hoặc số, không dấu.', 'err');
      if (all.some(x => x.code === code && x.id !== c?.id)) return toast('Mã này đã tồn tại.', 'err');
      if (fd.type === 'percent' && +fd.value > 100) return toast('Giảm theo % không được vượt quá 100.', 'err');
      const data = { code, type: fd.type, value: +fd.value, maxDiscount: +fd.maxDiscount || 0, minOrder: +fd.minOrder || 0, maxUses: +fd.maxUses || 0, expires: fd.expires, active: !!fd.active };
      if (c) Object.assign(all.find(x => x.id === c.id), data); else all.unshift({ id: uid('cp'), used: 0, ...data });
      S.save('coupons', all); closeModal(); toast('Đã lưu mã giảm giá.'); refresh();
    };
  };
  $('#addCp').onclick = () => form(null);
  $$('[data-edit]').forEach(b => b.onclick = () => form(list.find(c => c.id === b.dataset.edit)));
  $$('[data-toggle]').forEach(b => b.onclick = () => { const all = S.coupons(), c = all.find(x => x.id === b.dataset.toggle); c.active = !c.active; S.save('coupons', all); toast(c.active ? 'Đã kích hoạt mã.' : 'Đã tạm ngưng mã.'); refresh(); });
  $$('[data-del]').forEach(b => b.onclick = () => { if (!confirm('Xóa mã giảm giá này?')) return; S.save('coupons', S.coupons().filter(c => c.id !== b.dataset.del)); toast('Đã xóa mã.'); refresh(); });
}

/* ================= ĐÁNH GIÁ ================= */
function reviews(v) {
  v.innerHTML = `<div class="card">
    <div class="toolbar"><input id="rSearch" type="search" placeholder="Tìm theo sản phẩm, khách hàng, nội dung...">
      <select id="rStar"><option value="">Mọi số sao</option>${[5, 4, 3, 2, 1].map(s => `<option value="${s}">${s} sao</option>`).join('')}</select>
      <select id="rVis"><option value="">Tất cả</option><option value="shown">Đang hiển thị</option><option value="hidden">Đã ẩn</option><option value="noreply">Chưa phản hồi</option></select></div>
    <div id="rList"></div></div>`;
  const draw = () => {
    const q = $('#rSearch').value.trim().toLowerCase(), st = +$('#rStar').value, vis = $('#rVis').value;
    const list = S.reviews().filter(r => {
      const p = S.product(r.pid);
      if (q && !((p?.name || '').toLowerCase().includes(q) || r.userName.toLowerCase().includes(q) || r.comment.toLowerCase().includes(q))) return false;
      if (st && r.rating !== st) return false;
      if (vis === 'shown' && r.hidden) return false; if (vis === 'hidden' && !r.hidden) return false; if (vis === 'noreply' && r.reply) return false;
      return true;
    }).sort((a, b) => b.createdAt - a.createdAt);
    $('#rList').innerHTML = list.map(r => { const p = S.product(r.pid); return `<div class="review admin-review ${r.hidden ? 'is-hidden' : ''}">
      <div class="rv-head"><span class="avatar">${esc(r.userName.trim().split(' ').pop()[0])}</span>
        <div class="grow"><b>${esc(r.userName)}</b> <small class="muted">về</small> <b>${esc(p?.name || 'Sản phẩm đã xóa')}</b><div>${stars(r.rating)} <small class="muted">${fmtDate(r.createdAt)}</small>${r.hidden ? ' <span class="pill">Đã ẩn</span>' : ''}</div></div>
        <div class="row-actions"><button class="link-btn" data-reply="${r.id}">${r.reply ? 'Sửa phản hồi' : 'Phản hồi'}</button><button class="link-btn" data-hide="${r.id}">${r.hidden ? 'Hiện' : 'Ẩn'}</button><button class="link-btn danger" data-del="${r.id}">Xóa</button></div></div>
      <p>${esc(r.comment)}</p>${r.reply ? `<div class="rv-reply"><b>Shop:</b> ${esc(r.reply)}</div>` : ''}</div>`; }).join('') || '<p class="muted center">Không có đánh giá phù hợp.</p>';
    const upd = (id, fn) => { const all = S.reviews(); fn(all.find(x => x.id === id)); S.save('reviews', all); draw(); };
    $$('[data-hide]').forEach(b => b.onclick = () => upd(b.dataset.hide, r => { r.hidden = !r.hidden; toast(r.hidden ? 'Đã ẩn đánh giá.' : 'Đã hiện đánh giá.'); }));
    $$('[data-del]').forEach(b => b.onclick = () => { if (!confirm('Xóa vĩnh viễn đánh giá này?')) return; S.save('reviews', S.reviews().filter(r => r.id !== b.dataset.del)); toast('Đã xóa đánh giá.'); draw(); });
    $$('[data-reply]').forEach(b => b.onclick = () => {
      const r = S.reviews().find(x => x.id === b.dataset.reply);
      openModal(`<h3>Phản hồi đánh giá</h3><p class="muted">“${esc(r.comment)}” — ${esc(r.userName)}</p>
        <form id="replyForm" class="stack"><textarea name="reply" rows="4" maxlength="500" placeholder="Nội dung phản hồi hiển thị công khai dưới đánh giá">${esc(r.reply)}</textarea>
        <div class="form-actions"><button type="button" class="btn btn-ghost" data-close>Hủy</button><button class="btn btn-primary">Gửi phản hồi</button></div></form>`);
      $('#replyForm').onsubmit = e => { e.preventDefault(); const txt = new FormData(e.target).get('reply').trim(); closeModal(); upd(r.id, x => x.reply = txt); toast(txt ? 'Đã gửi phản hồi.' : 'Đã xóa phản hồi.'); };
    });
  };
  ['rSearch', 'rStar', 'rVis'].forEach(id => $('#' + id).oninput = draw);
  draw();
}

/* ================= BÁO CÁO ================= */
function reports(v) {
  const iso = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  v.innerHTML = `<div class="card"><div class="toolbar">
      <label class="field inline">Từ ngày<input type="date" id="dFrom" value="${iso(Date.now() - 29 * DAY)}"></label>
      <label class="field inline">Đến ngày<input type="date" id="dTo" value="${iso(Date.now())}"></label>
      <span class="grow"></span><button class="btn btn-primary" id="csv">Xuất CSV</button></div></div>
    <div id="repBody"></div>`;
  const draw = () => {
    const from = new Date($('#dFrom').value + 'T00:00:00').getTime(), to = new Date($('#dTo').value + 'T23:59:59').getTime();
    if (!(from <= to)) { $('#repBody').innerHTML = '<p class="hint err">Ngày bắt đầu phải trước ngày kết thúc.</p>'; return []; }
    const inRange = S.orders().filter(o => o.createdAt >= from && o.createdAt <= to);
    const valid = inRange.filter(isRevenue);
    const rev = valid.reduce((s, o) => s + o.total, 0);
    const units = valid.reduce((s, o) => s + o.items.reduce((a, i) => a + i.qty, 0), 0);
    const byProd = {}, byCat = {}, byPay = {};
    valid.forEach(o => {
      byPay[o.payment.method] = (byPay[o.payment.method] || 0) + o.total;
      o.items.forEach(i => {
        const b = byProd[i.pid] || (byProd[i.pid] = { name: i.name, qty: 0, rev: 0 }); b.qty += i.qty; b.rev += i.price * i.qty;
        const cn = S.cat(S.product(i.pid)?.catId)?.name || 'Khác'; byCat[cn] = (byCat[cn] || 0) + i.price * i.qty;
      });
    });
    const top = Object.values(byProd).sort((a, b) => b.qty - a.qty).slice(0, 10);
    const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]), cmax = Math.max(1, ...cats.map(c => c[1]));
    const pays = Object.entries(byPay).sort((a, b) => b[1] - a[1]), pmax = Math.max(1, ...pays.map(c => c[1]));
    $('#repBody').innerHTML = `<div class="stat-grid">
      <div class="stat accent"><small>Doanh thu</small><b>${fmt(rev)}</b><span>${valid.length} đơn hợp lệ</span></div>
      <div class="stat"><small>Tổng đơn</small><b>${inRange.length}</b><span>${inRange.filter(o => o.status === 'cancelled').length} đơn hủy</span></div>
      <div class="stat"><small>Giá trị đơn TB</small><b>${fmt(valid.length ? rev / valid.length : 0)}</b><span>Trên đơn hợp lệ</span></div>
      <div class="stat"><small>Sản phẩm đã bán</small><b>${units}</b><span>Đơn vị</span></div></div>
    <div class="admin-grid">
      <div class="card"><h3>Doanh thu theo danh mục</h3>${cats.map(([n, x]) => `<div class="dist"><span class="w-120">${esc(n)}</span><div class="bar-bg"><div style="width:${x / cmax * 100}%"></div></div><span class="w-110 right">${fmt(x)}</span></div>`).join('') || '<p class="muted">Không có dữ liệu.</p>'}</div>
      <div class="card"><h3>Theo phương thức thanh toán</h3>${pays.map(([n, x]) => `<div class="dist"><span class="w-120">${payName(n).split(' (')[0]}</span><div class="bar-bg"><div style="width:${x / pmax * 100}%"></div></div><span class="w-110 right">${fmt(x)}</span></div>`).join('') || '<p class="muted">Không có dữ liệu.</p>'}</div>
    </div>
    <div class="card"><h3>Sản phẩm bán chạy</h3><div class="table-wrap"><table><thead><tr><th>Hạng</th><th>Sản phẩm</th><th>Số lượng</th><th>Doanh thu</th></tr></thead>
      <tbody>${top.map((p, i) => `<tr><td><span class="rank ${i < 3 ? 'top' : ''}">${i + 1}</span></td><td>${esc(p.name)}</td><td>${p.qty}</td><td><b>${fmt(p.rev)}</b></td></tr>`).join('') || '<tr><td colspan="4" class="muted center">Không có dữ liệu trong khoảng này.</td></tr>'}</tbody></table></div></div>`;
    return inRange;
  };
  $('#dFrom').onchange = draw; $('#dTo').onchange = draw;
  $('#csv').onclick = () => {
    const list = draw(); if (!list.length) return toast('Không có đơn hàng để xuất.', 'err');
    const rows = [['Mã đơn', 'Ngày', 'Khách hàng', 'Số SP', 'Tạm tính', 'Giảm giá', 'Phí giao', 'Tổng', 'Thanh toán', 'TT thanh toán', 'Trạng thái']]
      .concat(list.map(o => [o.id, fmtDate(o.createdAt), o.customerName, o.items.reduce((s, i) => s + i.qty, 0), o.subtotal, o.discount, o.shipping.fee, o.total, payName(o.payment.method), PAY_STATUS[o.payment.status], ORDER_STATUS[o.status]]));
    const csv = '\uFEFF' + rows.map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `bao-cao-${$('#dFrom').value}_${$('#dTo').value}.csv`; a.click();
    toast('Đã xuất file CSV.');
  };
  draw();
}

window.addEventListener('hashchange', route);
route();
