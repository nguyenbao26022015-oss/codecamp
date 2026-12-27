/* =========================================================
   app.js — Trang khách hàng (Single Page App, hash router)
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $('#app');

/* ================= GIỎ HÀNG ================= */
const cartKey = () => { const u = S.currentUser(); return 'cart_' + (u ? u.id : 'guest'); };
const getCart = () => DB.get(cartKey(), []);
function setCart(c) { DB.set(cartKey(), c); updateBadges(); }
function cartDetails() {
  const ps = S.products();
  return getCart().map(it => ({ ...it, p: ps.find(x => x.id === it.pid) })).filter(x => x.p);
}
function addToCart(pid, qty = 1) {
  const p = S.product(pid);
  if (!p || p.stock <= 0) return toast('Sản phẩm này đã hết hàng.', 'err');
  const c = getCart(); const it = c.find(i => i.pid === pid);
  const next = (it ? it.qty : 0) + qty;
  if (next > p.stock) return toast(`Kho chỉ còn ${p.stock} sản phẩm.`, 'err');
  if (it) it.qty = next; else c.push({ pid, qty });
  setCart(c);
  toast(`Đã thêm "${p.name}" vào giỏ hàng.`);
}
function mergeGuestCart(userId) {
  const guest = DB.get('cart_guest', []);
  if (!guest.length) return;
  const key = 'cart_' + userId, c = DB.get(key, []), ps = S.products();
  guest.forEach(it => {
    const p = ps.find(x => x.id === it.pid); if (!p) return;
    const ex = c.find(x => x.pid === it.pid);
    const q = Math.min(p.stock, (ex ? ex.qty : 0) + it.qty);
    if (ex) ex.qty = q; else if (q > 0) c.push({ pid: it.pid, qty: q });
  });
  DB.set(key, c); DB.set('cart_guest', []);
}

/* ================= YÊU THÍCH ================= */
function toggleFav(pid) {
  const u = S.currentUser();
  if (!u) { toast('Đăng nhập để lưu sản phẩm yêu thích.', 'err'); location.hash = '#/login'; return; }
  const i = u.wishlist.indexOf(pid);
  if (i >= 0) { u.wishlist.splice(i, 1); toast('Đã bỏ khỏi danh sách yêu thích.'); }
  else { u.wishlist.push(pid); toast('Đã thêm vào danh sách yêu thích.'); }
  S.updateUser(u);
  $$(`[data-fav="${pid}"]`).forEach(b => b.classList.toggle('active', i < 0));
  updateBadges();
  if (location.hash.startsWith('#/account/wishlist')) router();
}

/* ================= HEADER ================= */
function updateBadges() {
  const c = getCart().reduce((s, i) => s + i.qty, 0);
  const u = S.currentUser(); const f = u ? u.wishlist.length : 0;
  $('#cartBadge').textContent = c; $('#cartBadge').hidden = !c;
  $('#favBadge').textContent = f; $('#favBadge').hidden = !f;
}
function updateHeader(route) {
  const u = S.currentUser();
  $('#userArea').innerHTML = u
    ? `<div class="user-menu">
        <button class="user-btn" aria-haspopup="true"><span class="avatar sm">${esc(u.name.trim().split(' ').pop()[0])}</span><span class="hide-sm">${esc(u.name.trim().split(' ').pop())}</span></button>
        <div class="dropdown">
          <a href="#/account/profile">Hồ sơ cá nhân</a><a href="#/account/orders">Đơn hàng của tôi</a>
          <a href="#/account/addresses">Sổ địa chỉ</a><a href="#/account/wishlist">Yêu thích</a>
          <button id="logoutBtn">Đăng xuất</button>
        </div></div>`
    : `<a href="#/login" class="btn btn-primary btn-sm">Đăng nhập</a>`;
  updateBadges();
  $$('#mainNav a').forEach(a => a.classList.toggle('active', a.dataset.route === route));
  $('#header').classList.remove('open');
}
function logout() {
  DB.set('session', null);
  toast('Bạn đã đăng xuất.');
  location.hash = '#/';
  router();
}

/* ================= THÀNH PHẦN ================= */
function productCard(p) {
  const r = S.rating(p.id), u = S.currentUser();
  const fav = u && u.wishlist.includes(p.id), off = discountPct(p);
  return `<article class="product-card">
    <a href="#/product/${p.id}" class="pc-img">
      <img src="${esc(p.images[0] || 'assets/images/placeholder.svg')}" alt="${esc(p.name)}" loading="lazy">
      ${off ? `<span class="tag tag-off">-${off}%</span>` : ''}
      ${p.stock <= 0 ? '<span class="tag tag-out">Hết hàng</span>' : p.stock <= 5 ? `<span class="tag tag-low">Còn ${p.stock}</span>` : ''}
    </a>
    <button class="fav-btn ${fav ? 'active' : ''}" data-fav="${p.id}" aria-label="Yêu thích">♥</button>
    <div class="pc-body">
      <span class="pc-cat">${esc(S.cat(p.catId)?.name || '')}</span>
      <a href="#/product/${p.id}" class="pc-name">${esc(p.name)}</a>
      <div class="pc-meta">${stars(r.avg)}<small>${r.count} đánh giá</small><small>Đã bán ${p.sold}</small></div>
      <div class="pc-price"><b>${fmt(p.price)}</b>${off ? `<s>${fmt(p.oldPrice)}</s>` : ''}</div>
      <button class="btn btn-dark btn-block" data-add="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>${p.stock <= 0 ? 'Hết hàng' : 'Thêm vào giỏ'}</button>
    </div>
  </article>`;
}
const grid = list => list.length ? `<div class="product-grid">${list.map(productCard).join('')}</div>`
  : `<div class="empty"><p>Không có sản phẩm phù hợp.</p><a class="btn btn-primary" href="#/products">Xem tất cả sản phẩm</a></div>`;

function requireLogin(ret) {
  if (S.currentUser()) return true;
  toast('Vui lòng đăng nhập để tiếp tục.', 'err');
  location.hash = '#/login?return=' + encodeURIComponent(ret);
  return false;
}

/* ================= TRANG CHỦ ================= */
function homePage() {
  const ps = S.products(), cats = S.cats();
  const hero = [...ps].sort((a, b) => b.sold - a.sold)[0];
  const best = [...ps].sort((a, b) => b.sold - a.sold).slice(0, 8);
  const sale = ps.filter(p => discountPct(p) > 0).sort((a, b) => discountPct(b) - discountPct(a)).slice(0, 4);
  app.innerHTML = `
  <section class="hero">
    <div class="container hero-inner">
      <div class="hero-text">
        <h1>Đồ công nghệ chọn kỹ, giao tận tay.</h1>
        <p>Điện thoại, laptop, tai nghe và phụ kiện chính hãng. Giá niêm yết rõ ràng, tồn kho cập nhật theo thời gian thực.</p>
        <div class="hero-cta">
          <a class="btn btn-primary btn-lg" href="#/products">Mua sắm ngay</a>
          <a class="btn btn-outline btn-lg" href="#/products?sort=sale">Xem hàng giảm giá</a>
        </div>
      </div>
      ${hero ? `<a class="hero-product" href="#/product/${hero.id}">
        <div class="hero-disc"><img src="${esc(hero.images[0])}" alt="${esc(hero.name)}"></div>
        <div class="hero-label"><small>Bán chạy nhất</small><b>${esc(hero.name)}</b><span>${fmt(hero.price)}</span></div>
      </a>` : ''}
    </div>
  </section>

  <section class="container section">
    <div class="section-head"><h2>Danh mục</h2><a href="#/products">Xem tất cả</a></div>
    <div class="cat-grid">${cats.map(c => `<a class="cat-card" href="#/products?cat=${c.id}">
      <span class="cat-icon">${esc(c.icon)}</span><b>${esc(c.name)}</b><small>${ps.filter(p => p.catId === c.id).length} sản phẩm</small></a>`).join('')}</div>
  </section>

  ${sale.length ? `<section class="container section">
    <div class="section-head"><h2>Đang giảm giá</h2><a href="#/products?sort=sale">Xem thêm</a></div>${grid(sale)}</section>` : ''}

  <section class="container section">
    <div class="promo">
      <div><h3>Giảm 50.000₫ cho đơn từ 500.000₫</h3><p>Nhập mã khi thanh toán. Áp dụng cho mọi sản phẩm.</p></div>
      <button class="code-chip" id="copyCode" title="Sao chép mã">GIAM50K</button>
    </div>
  </section>

  <section class="container section">
    <div class="section-head"><h2>Bán chạy</h2><a href="#/products?sort=best">Xem thêm</a></div>${grid(best)}</section>`;
  $('#copyCode').onclick = () => { navigator.clipboard?.writeText('GIAM50K'); toast('Đã sao chép mã GIAM50K.'); };
}

/* ================= DANH SÁCH SẢN PHẨM ================= */
function productsPage(_, P) {
  const q = (P.get('q') || '').trim(), ql = q.toLowerCase();
  const cat = P.get('cat') || '', min = +P.get('min') || 0, max = +P.get('max') || 0;
  const rating = +P.get('rating') || 0, stock = P.get('stock') === '1', sort = P.get('sort') || 'new';
  const cats = S.cats();
  let list = S.products().filter(p => {
    if (ql && !(p.name.toLowerCase().includes(ql) || p.desc.toLowerCase().includes(ql) || (S.cat(p.catId)?.name || '').toLowerCase().includes(ql))) return false;
    if (cat && p.catId !== cat) return false;
    if (min && p.price < min) return false;
    if (max && p.price > max) return false;
    if (rating && S.rating(p.id).avg < rating) return false;
    if (stock && p.stock <= 0) return false;
    return true;
  });
  const sorters = {
    new: (a, b) => b.createdAt - a.createdAt, priceAsc: (a, b) => a.price - b.price, priceDesc: (a, b) => b.price - a.price,
    best: (a, b) => b.sold - a.sold, rating: (a, b) => S.rating(b.id).avg - S.rating(a.id).avg,
    name: (a, b) => a.name.localeCompare(b.name, 'vi'), sale: (a, b) => discountPct(b) - discountPct(a)
  };
  list.sort(sorters[sort] || sorters.new);
  const title = q ? `Kết quả cho “${esc(q)}”` : cat ? esc(S.cat(cat)?.name || 'Sản phẩm') : sort === 'sale' ? 'Đang giảm giá' : 'Tất cả sản phẩm';
  $('#searchInput').value = q;

  app.innerHTML = `<div class="container page">
    <div class="crumbs"><a href="#/">Trang chủ</a> / <span>Sản phẩm</span></div>
    <div class="shop-layout">
      <aside class="filters">
        <form id="filterForm">
          <input type="hidden" name="q" value="${esc(q)}">
          <h3>Bộ lọc</h3>
          <fieldset><legend>Danh mục</legend>
            <label class="radio"><input type="radio" name="cat" value="" ${!cat ? 'checked' : ''}> Tất cả</label>
            ${cats.map(c => `<label class="radio"><input type="radio" name="cat" value="${c.id}" ${cat === c.id ? 'checked' : ''}> ${esc(c.name)}</label>`).join('')}
          </fieldset>
          <fieldset><legend>Khoảng giá (₫)</legend>
            <div class="row2"><input type="number" name="min" min="0" step="10000" placeholder="Từ" value="${min || ''}">
            <input type="number" name="max" min="0" step="10000" placeholder="Đến" value="${max || ''}"></div>
          </fieldset>
          <fieldset><legend>Đánh giá</legend>
            ${[0, 4, 3].map(r => `<label class="radio"><input type="radio" name="rating" value="${r || ''}" ${rating === r ? 'checked' : ''}> ${r ? `Từ ${r} sao trở lên` : 'Tất cả'}</label>`).join('')}
          </fieldset>
          <fieldset><label class="check"><input type="checkbox" name="stock" value="1" ${stock ? 'checked' : ''}> Chỉ hiện hàng còn trong kho</label></fieldset>
          <button class="btn btn-primary btn-block">Áp dụng</button>
          <a class="btn btn-ghost btn-block" href="#/products">Xóa bộ lọc</a>
        </form>
      </aside>
      <section>
        <div class="list-head">
          <div><h1 class="page-title">${title}</h1><small class="muted">${list.length} sản phẩm</small></div>
          <label class="sort">Sắp xếp
            <select name="sort" form="filterForm" id="sortSel">
              ${[['new', 'Mới nhất'], ['best', 'Bán chạy'], ['priceAsc', 'Giá thấp đến cao'], ['priceDesc', 'Giá cao đến thấp'], ['rating', 'Đánh giá cao'], ['sale', 'Giảm giá nhiều'], ['name', 'Tên A–Z']]
                .map(([v, l]) => `<option value="${v}" ${sort === v ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </label>
        </div>
        ${grid(list)}
      </section>
    </div></div>`;

  const apply = () => {
    const p = new URLSearchParams();
    for (const [k, v] of new FormData($('#filterForm'))) if (v) p.set(k, v);
    location.hash = '#/products' + (p.toString() ? '?' + p : '');
  };
  $('#filterForm').onsubmit = e => { e.preventDefault(); apply(); };
  $('#sortSel').onchange = apply;
  $$('#filterForm input[type=radio], #filterForm input[type=checkbox]').forEach(i => i.onchange = apply);
}

/* ================= CHI TIẾT SẢN PHẨM ================= */
function canReview(pid) {
  const u = S.currentUser(); if (!u) return 'login';
  return S.orders().some(o => o.userId === u.id && o.status === 'delivered' && o.items.some(i => i.pid === pid)) ? 'ok' : 'notbought';
}
function productPage(id) {
  const p = S.product(id); if (!p) return notFound();
  const c = S.cat(p.catId), r = S.rating(p.id), off = discountPct(p), u = S.currentUser();
  const fav = u && u.wishlist.includes(p.id);
  const related = S.products().filter(x => x.catId === p.catId && x.id !== p.id).slice(0, 4);
  const imgs = p.images.length ? p.images : ['assets/images/placeholder.svg'];
  app.innerHTML = `<div class="container page">
    <div class="crumbs"><a href="#/">Trang chủ</a> / <a href="#/products?cat=${p.catId}">${esc(c?.name || '')}</a> / <span>${esc(p.name)}</span></div>
    <div class="detail">
      <div class="gallery">
        <div class="gallery-main"><img id="mainImg" src="${esc(imgs[0])}" alt="${esc(p.name)}"></div>
        ${imgs.length > 1 ? `<div class="thumbs">${imgs.map((src, i) => `<button class="thumb ${i === 0 ? 'active' : ''}" data-img="${esc(src)}"><img src="${esc(src)}" alt="Ảnh ${i + 1}"></button>`).join('')}</div>` : ''}
      </div>
      <div class="info">
        <span class="pc-cat">${esc(c?.name || '')}</span>
        <h1>${esc(p.name)}</h1>
        <div class="pc-meta">${stars(r.avg)}<small>${r.avg ? r.avg.toFixed(1) : 'Chưa có'} (${r.count} đánh giá)</small><small>Đã bán ${p.sold}</small></div>
        <div class="price-box"><b>${fmt(p.price)}</b>${off ? `<s>${fmt(p.oldPrice)}</s><span class="tag tag-off static">-${off}%</span>` : ''}</div>
        <p class="stock-line ${p.stock <= 0 ? 'out' : p.stock <= 5 ? 'low' : ''}">
          ${p.stock <= 0 ? 'Hết hàng — vui lòng quay lại sau' : p.stock <= 5 ? `Chỉ còn ${p.stock} sản phẩm trong kho` : `Còn hàng: ${p.stock} sản phẩm`}</p>
        <p class="desc">${esc(p.desc)}</p>
        <div class="buy-row">
          <div class="qty"><button type="button" id="qMinus" aria-label="Giảm">−</button><input id="qty" type="number" value="1" min="1" max="${p.stock}" ${p.stock <= 0 ? 'disabled' : ''}><button type="button" id="qPlus" aria-label="Tăng">+</button></div>
          <button class="btn btn-primary btn-lg" id="addBtn" ${p.stock <= 0 ? 'disabled' : ''}>Thêm vào giỏ</button>
          <button class="btn btn-outline btn-lg" id="buyBtn" ${p.stock <= 0 ? 'disabled' : ''}>Mua ngay</button>
          <button class="fav-btn static ${fav ? 'active' : ''}" data-fav="${p.id}" aria-label="Yêu thích">♥</button>
        </div>
        <ul class="perks"><li>Hàng chính hãng, bảo hành 12 tháng</li><li>Đổi trả miễn phí trong 7 ngày</li><li>Miễn phí giao tiêu chuẩn cho đơn từ ${fmt(FREE_SHIP_MIN)}</li></ul>
      </div>
    </div>
    <section class="section" id="reviews"></section>
    ${related.length ? `<section class="section"><div class="section-head"><h2>Sản phẩm cùng danh mục</h2></div>${grid(related)}</section>` : ''}
  </div>`;

  $$('.thumb').forEach(t => t.onclick = () => { $('#mainImg').src = t.dataset.img; $$('.thumb').forEach(x => x.classList.toggle('active', x === t)); });
  const qty = $('#qty');
  const clamp = v => Math.max(1, Math.min(p.stock, parseInt(v) || 1));
  $('#qMinus').onclick = () => qty.value = clamp(+qty.value - 1);
  $('#qPlus').onclick = () => qty.value = clamp(+qty.value + 1);
  qty.onchange = () => qty.value = clamp(qty.value);
  $('#addBtn').onclick = () => addToCart(p.id, clamp(qty.value));
  $('#buyBtn').onclick = () => {
    const before = getCart().reduce((s, i) => s + i.qty, 0);
    addToCart(p.id, clamp(qty.value));
    if (getCart().reduce((s, i) => s + i.qty, 0) > before) location.hash = '#/cart';
  };
  renderReviews(p.id);
}
function renderReviews(pid) {
  const all = S.reviews();
  const list = all.filter(r => r.pid === pid && !r.hidden).sort((a, b) => b.createdAt - a.createdAt);
  const r = S.rating(pid), u = S.currentUser(), can = canReview(pid);
  const mine = u && all.find(x => x.pid === pid && x.userId === u.id);
  const dist = [5, 4, 3, 2, 1].map(s => [s, list.filter(x => x.rating === s).length]);
  let form;
  if (can === 'login') form = `<p class="note">Hãy <a href="#/login?return=product/${pid}">đăng nhập</a> để viết đánh giá.</p>`;
  else if (can === 'notbought') form = `<p class="note">Bạn có thể đánh giá sau khi đã nhận sản phẩm này.</p>`;
  else form = `<form id="reviewForm" class="review-form">
      <h4>${mine ? 'Sửa đánh giá của bạn' : 'Viết đánh giá'}</h4>
      <div class="star-input" role="radiogroup" aria-label="Chọn số sao">${[5, 4, 3, 2, 1].map(s => `<input type="radio" name="rating" id="rs${s}" value="${s}" ${(mine ? mine.rating : 5) === s ? 'checked' : ''}><label for="rs${s}" title="${s} sao">★</label>`).join('')}</div>
      <textarea name="comment" rows="3" required maxlength="500" placeholder="Sản phẩm dùng thế nào? Chia sẻ để người khác tham khảo.">${mine ? esc(mine.comment) : ''}</textarea>
      <button class="btn btn-primary">${mine ? 'Lưu đánh giá' : 'Gửi đánh giá'}</button></form>`;

  $('#reviews').innerHTML = `<div class="section-head"><h2>Đánh giá sản phẩm</h2></div>
    <div class="review-wrap">
      <div class="review-summary">
        <div class="big-score">${r.avg ? r.avg.toFixed(1) : '–'}<small>/5</small></div>${stars(r.avg)}<p class="muted">${r.count} đánh giá</p>
        ${dist.map(([s, n]) => `<div class="dist"><span>${s}★</span><div class="bar-bg"><div style="width:${list.length ? n / list.length * 100 : 0}%"></div></div><span>${n}</span></div>`).join('')}
      </div>
      <div>${form}
        <div class="review-list">${list.map(rv => `<div class="review">
          <div class="rv-head"><span class="avatar">${esc(rv.userName.trim().split(' ').pop()[0])}</span>
          <div><b>${esc(rv.userName)}</b><div>${stars(rv.rating)} <small class="muted">${fmtDay(rv.createdAt)}</small></div></div></div>
          <p>${esc(rv.comment)}</p>${rv.reply ? `<div class="rv-reply"><b>Phản hồi của shop:</b> ${esc(rv.reply)}</div>` : ''}</div>`).join('') || '<p class="muted">Chưa có đánh giá nào cho sản phẩm này.</p>'}</div>
      </div>
    </div>`;
  const f = $('#reviewForm');
  if (f) f.onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(f), rv = S.reviews();
    const comment = fd.get('comment').trim(), rating = +fd.get('rating');
    if (comment.length < 5) return toast('Nhận xét cần ít nhất 5 ký tự.', 'err');
    const ex = rv.find(x => x.pid === pid && x.userId === u.id);
    if (ex) Object.assign(ex, { rating, comment, createdAt: Date.now() });
    else rv.push({ id: uid('r'), pid, userId: u.id, userName: u.name, rating, comment, createdAt: Date.now(), hidden: false, reply: '' });
    S.save('reviews', rv);
    toast(ex ? 'Đã lưu đánh giá.' : 'Cảm ơn bạn đã đánh giá!');
    renderReviews(pid);
  };
}

/* ================= GIỎ HÀNG ================= */
function cartPage() {
  const items = cartDetails();
  if (!items.length) {
    app.innerHTML = `<div class="container page"><div class="empty big"><h1>Giỏ hàng đang trống</h1><p class="muted">Thêm vài sản phẩm bạn thích rồi quay lại đây để thanh toán.</p><a class="btn btn-primary btn-lg" href="#/products">Xem sản phẩm</a></div></div>`;
    return;
  }
  const subtotal = items.reduce((s, x) => s + x.p.price * x.qty, 0);
  app.innerHTML = `<div class="container page">
    <h1 class="page-title">Giỏ hàng (${items.reduce((s, x) => s + x.qty, 0)})</h1>
    <div class="cart-layout">
      <div class="cart-list">${items.map(({ p, qty }) => `<div class="cart-item">
        <a href="#/product/${p.id}"><img src="${esc(p.images[0] || 'assets/images/placeholder.svg')}" alt=""></a>
        <div class="ci-info"><a href="#/product/${p.id}" class="pc-name">${esc(p.name)}</a><small class="muted">Đơn giá ${fmt(p.price)} · Kho còn ${p.stock}</small>
          ${qty > p.stock ? `<small class="err-text">Vượt quá tồn kho, vui lòng giảm số lượng.</small>` : ''}</div>
        <div class="qty sm"><button data-q="${p.id}" data-d="-1" aria-label="Giảm">−</button><input value="${qty}" data-qi="${p.id}" type="number" min="1" max="${p.stock}"><button data-q="${p.id}" data-d="1" aria-label="Tăng">+</button></div>
        <b class="ci-total">${fmt(p.price * qty)}</b>
        <button class="link-btn" data-rm="${p.id}">Xóa</button>
      </div>`).join('')}</div>
      <aside class="summary card">
        <h3>Tóm tắt đơn hàng</h3>
        <div class="sum-row"><span>Tạm tính</span><b>${fmt(subtotal)}</b></div>
        <div class="sum-row muted"><span>Phí giao hàng</span><span>Tính ở bước thanh toán</span></div>
        ${subtotal < FREE_SHIP_MIN ? `<p class="hint">Mua thêm ${fmt(FREE_SHIP_MIN - subtotal)} để được miễn phí giao tiêu chuẩn.</p>` : `<p class="hint ok">Đơn hàng được miễn phí giao tiêu chuẩn.</p>`}
        <button class="btn btn-primary btn-block btn-lg" id="toCheckout">Tiến hành thanh toán</button>
        <a href="#/products" class="btn btn-ghost btn-block">Tiếp tục mua sắm</a>
      </aside>
    </div></div>`;

  const setQty = (pid, q) => {
    const p = S.product(pid), c = getCart(), it = c.find(i => i.pid === pid);
    if (!it) return;
    q = parseInt(q) || 1;
    if (q > p.stock) { toast(`Kho chỉ còn ${p.stock} sản phẩm.`, 'err'); q = p.stock; }
    it.qty = Math.max(1, q); setCart(c); cartPage();
  };
  $$('[data-q]').forEach(b => b.onclick = () => { const it = getCart().find(i => i.pid === b.dataset.q); setQty(b.dataset.q, it.qty + +b.dataset.d); });
  $$('[data-qi]').forEach(i => i.onchange = () => setQty(i.dataset.qi, i.value));
  $$('[data-rm]').forEach(b => b.onclick = () => { setCart(getCart().filter(i => i.pid !== b.dataset.rm)); toast('Đã xóa sản phẩm khỏi giỏ.'); cartPage(); });
  $('#toCheckout').onclick = () => {
    if (items.some(x => x.qty > x.p.stock)) return toast('Có sản phẩm vượt quá tồn kho. Vui lòng điều chỉnh số lượng.', 'err');
    if (requireLogin('checkout')) location.hash = '#/checkout';
  };
}

/* ================= THANH TOÁN ================= */
const co = { addr: null, ship: 'std', pay: 'cod', coupon: '' };
function checkoutPage() {
  if (!requireLogin('checkout')) return;
  const u = S.currentUser(), items = cartDetails();
  if (!items.length) { location.hash = '#/cart'; return; }
  if (!u.addresses.find(a => a.id === co.addr)) co.addr = (u.addresses.find(a => a.isDefault) || u.addresses[0] || {}).id || null;

  const subtotal = items.reduce((s, x) => s + x.p.price * x.qty, 0);
  const ship = SHIPPING.find(s => s.id === co.ship), fee = shipFee(ship, subtotal);
  let discount = 0, cpMsg = '';
  if (co.coupon) {
    const v = S.validateCoupon(co.coupon, subtotal);
    if (v.ok) { discount = v.discount; cpMsg = `<p class="hint ok">${v.msg}</p>`; } else { cpMsg = `<p class="hint err">${v.msg}</p>`; }
  }
  const total = subtotal - discount + fee;

  app.innerHTML = `<div class="container page">
    <h1 class="page-title">Thanh toán</h1>
    <div class="cart-layout">
      <div class="checkout-steps">
        <section class="card step"><h3><span class="step-no">1</span>Địa chỉ nhận hàng</h3>
          ${u.addresses.length ? `<div class="option-list">${u.addresses.map(a => `<label class="option ${co.addr === a.id ? 'selected' : ''}">
            <input type="radio" name="addr" value="${a.id}" ${co.addr === a.id ? 'checked' : ''}>
            <div><b>${esc(a.name)}</b> · ${esc(a.phone)} ${a.isDefault ? '<span class="pill">Mặc định</span>' : ''}<br><small class="muted">${esc(a.address)}, ${esc(a.city)}</small></div></label>`).join('')}</div>`
            : '<p class="muted">Bạn chưa có địa chỉ nhận hàng.</p>'}
          <button class="btn btn-ghost" id="newAddr">+ Thêm địa chỉ mới</button>
        </section>
        <section class="card step"><h3><span class="step-no">2</span>Phương thức vận chuyển</h3>
          <div class="option-list">${SHIPPING.map(s => { const f = shipFee(s, subtotal); return `<label class="option ${co.ship === s.id ? 'selected' : ''}">
            <input type="radio" name="ship" value="${s.id}" ${co.ship === s.id ? 'checked' : ''}>
            <div class="grow"><b>${s.name}</b><br><small class="muted">Dự kiến ${s.eta}</small></div><b>${f ? fmt(f) : 'Miễn phí'}</b></label>`; }).join('')}</div>
        </section>
        <section class="card step"><h3><span class="step-no">3</span>Phương thức thanh toán</h3>
          <div class="option-list">${PAYMENTS.map(p => `<label class="option ${co.pay === p.id ? 'selected' : ''}">
            <input type="radio" name="pay" value="${p.id}" ${co.pay === p.id ? 'checked' : ''}><div><b>${p.name}</b></div></label>`).join('')}</div>
          ${co.pay !== 'cod' ? '<p class="hint">Bản demo mô phỏng thanh toán trực tuyến thành công ngay khi đặt hàng.</p>' : ''}
          <label class="field">Ghi chú cho đơn hàng<textarea id="orderNote" rows="2" maxlength="300" placeholder="Ví dụ: giao giờ hành chính">${esc(co.note || '')}</textarea></label>
        </section>
      </div>
      <aside class="summary card">
        <h3>Đơn hàng (${items.length} sản phẩm)</h3>
        <div class="mini-list">${items.map(({ p, qty }) => `<div class="mini-item"><img src="${esc(p.images[0])}" alt=""><div><small>${esc(p.name)}</small><small class="muted">x${qty}</small></div><b>${fmt(p.price * qty)}</b></div>`).join('')}</div>
        <form class="coupon" id="couponForm"><input id="couponInput" placeholder="Mã giảm giá" value="${esc(co.coupon)}"><button class="btn btn-dark">Áp dụng</button></form>
        ${cpMsg}
        <div class="sum-row"><span>Tạm tính</span><span>${fmt(subtotal)}</span></div>
        <div class="sum-row"><span>Giảm giá</span><span>${discount ? '−' + fmt(discount) : '0₫'}</span></div>
        <div class="sum-row"><span>Phí giao hàng</span><span>${fee ? fmt(fee) : 'Miễn phí'}</span></div>
        <div class="sum-row total"><span>Tổng cộng</span><b>${fmt(total)}</b></div>
        <button class="btn btn-primary btn-block btn-lg" id="placeOrder">Đặt hàng</button>
      </aside>
    </div></div>`;

  const keepNote = () => co.note = $('#orderNote').value;
  $$('input[name=addr]').forEach(i => i.onchange = () => { keepNote(); co.addr = i.value; checkoutPage(); });
  $$('input[name=ship]').forEach(i => i.onchange = () => { keepNote(); co.ship = i.value; checkoutPage(); });
  $$('input[name=pay]').forEach(i => i.onchange = () => { keepNote(); co.pay = i.value; checkoutPage(); });
  $('#couponForm').onsubmit = e => { e.preventDefault(); keepNote(); co.coupon = $('#couponInput').value.trim().toUpperCase(); checkoutPage(); };
  $('#newAddr').onclick = () => { keepNote(); addressForm(null, id => { co.addr = id; checkoutPage(); }); };
  $('#placeOrder').onclick = () => { keepNote(); placeOrder(); };
}
function placeOrder() {
  const u = S.currentUser(), items = cartDetails(), ps = S.products();
  const addr = u.addresses.find(a => a.id === co.addr);
  if (!addr) return toast('Vui lòng chọn hoặc thêm địa chỉ nhận hàng.', 'err');
  for (const it of items) {
    const p = ps.find(x => x.id === it.pid);
    if (it.qty > p.stock) return toast(`"${p.name}" chỉ còn ${p.stock} sản phẩm.`, 'err');
  }
  const subtotal = items.reduce((s, x) => s + x.p.price * x.qty, 0);
  let discount = 0, coupon = null;
  if (co.coupon) {
    const v = S.validateCoupon(co.coupon, subtotal);
    if (!v.ok) return toast(v.msg, 'err');
    discount = v.discount; coupon = v.coupon.code;
    const cps = S.coupons(); cps.find(c => c.code === coupon).used++; S.save('coupons', cps);
  }
  const shipBase = SHIPPING.find(s => s.id === co.ship), fee = shipFee(shipBase, subtotal);
  items.forEach(it => { const p = ps.find(x => x.id === it.pid); p.stock -= it.qty; p.sold += it.qty; });
  S.save('products', ps);
  const now = Date.now();
  const order = {
    id: 'DH' + String(now).slice(-7), userId: u.id, customerName: u.name,
    items: items.map(({ p, qty }) => ({ pid: p.id, name: p.name, price: p.price, qty, img: p.images[0] })),
    address: { ...addr }, shipping: { ...shipBase, fee },
    payment: { method: co.pay, status: co.pay === 'cod' ? 'pending' : 'paid', paidAt: co.pay === 'cod' ? null : now },
    coupon, discount, subtotal, total: subtotal - discount + fee,
    status: 'pending', history: [{ status: 'pending', time: now }], note: co.note || '', createdAt: now, reconciled: false
  };
  const orders = S.orders(); orders.unshift(order); S.save('orders', orders);
  setCart([]); co.coupon = ''; co.note = '';
  toast('Đặt hàng thành công!');
  location.hash = '#/order/' + order.id;
}

/* ================= ĐƠN HÀNG ================= */
function orderPage(id) {
  if (!requireLogin('order/' + id)) return;
  const u = S.currentUser(), o = S.orders().find(x => x.id === id && x.userId === u.id);
  if (!o) return notFound();
  const stepIdx = ORDER_FLOW.indexOf(o.status);
  const timeOf = s => (o.history.find(h => h.status === s) || {}).time;
  app.innerHTML = `<div class="container page narrow">
    <div class="crumbs"><a href="#/account/orders">Đơn hàng của tôi</a> / <span>${o.id}</span></div>
    <div class="order-head"><div><h1 class="page-title">Đơn hàng ${o.id}</h1><small class="muted">Đặt lúc ${fmtDate(o.createdAt)}</small></div>${statusBadge(o.status)}</div>
    ${o.status === 'cancelled' ? `<div class="card note-card err">Đơn hàng đã hủy lúc ${fmtDate(timeOf('cancelled'))}.${o.payment.status === 'paid' ? ' Shop sẽ hoàn tiền trong 3–5 ngày làm việc.' : ''}${o.payment.status === 'refunded' ? ' Tiền đã được hoàn về tài khoản của bạn.' : ''}</div>`
      : `<ol class="tracker">${ORDER_FLOW.map((s, i) => `<li class="${i <= stepIdx ? 'done' : ''} ${i === stepIdx ? 'current' : ''}"><span class="dot">${i < stepIdx ? '✓' : i + 1}</span><b>${ORDER_STATUS[s]}</b><small>${timeOf(s) ? fmtDate(timeOf(s)) : ''}</small></li>`).join('')}</ol>`}
    ${o.payment.method === 'bank' && o.payment.status === 'paid' && o.status === 'pending' ? '<div class="card note-card">Đã ghi nhận chuyển khoản (mô phỏng). Shop sẽ xác nhận đơn trong ít phút.</div>' : ''}
    <div class="order-grid">
      <div class="card"><h3>Sản phẩm</h3>${o.items.map(it => `<div class="mini-item"><img src="${esc(it.img)}" alt=""><div><a href="#/product/${it.pid}">${esc(it.name)}</a><small class="muted">${fmt(it.price)} × ${it.qty}</small></div><b>${fmt(it.price * it.qty)}</b></div>`).join('')}
        <div class="sum-row"><span>Tạm tính</span><span>${fmt(o.subtotal)}</span></div>
        ${o.discount ? `<div class="sum-row"><span>Giảm giá (${esc(o.coupon)})</span><span>−${fmt(o.discount)}</span></div>` : ''}
        <div class="sum-row"><span>Phí giao hàng</span><span>${o.shipping.fee ? fmt(o.shipping.fee) : 'Miễn phí'}</span></div>
        <div class="sum-row total"><span>Tổng cộng</span><b>${fmt(o.total)}</b></div></div>
      <div class="stack">
        <div class="card"><h3>Giao đến</h3><p><b>${esc(o.address.name)}</b> · ${esc(o.address.phone)}<br>${esc(o.address.address)}, ${esc(o.address.city)}</p>
          <p class="muted">${esc(o.shipping.name)} (${esc(o.shipping.eta)})</p>${o.note ? `<p class="muted">Ghi chú: ${esc(o.note)}</p>` : ''}</div>
        <div class="card"><h3>Thanh toán</h3><p>${payName(o.payment.method)}</p>${payBadge(o.payment.status)}</div>
        <div class="actions">
          ${o.status === 'pending' ? '<button class="btn btn-outline" id="cancelOrder">Hủy đơn hàng</button>' : ''}
          <button class="btn btn-primary" id="reorder">Mua lại</button>
        </div>
        ${o.status === 'delivered' ? '<p class="hint">Đơn đã giao. Mở trang sản phẩm để viết đánh giá.</p>' : ''}
      </div>
    </div></div>`;
  const cb = $('#cancelOrder');
  if (cb) cb.onclick = () => {
    if (!confirm('Bạn chắc chắn muốn hủy đơn hàng này?')) return;
    const orders = S.orders(), od = orders.find(x => x.id === o.id);
    if (od.status !== 'pending') return toast('Đơn đã được xác nhận, không thể hủy.', 'err');
    od.status = 'cancelled'; od.history.push({ status: 'cancelled', time: Date.now() });
    S.save('orders', orders); restoreStock(od);
    toast('Đã hủy đơn hàng.'); orderPage(o.id);
  };
  $('#reorder').onclick = () => {
    const c = getCart(), ps = S.products(); let skipped = 0;
    o.items.forEach(it => {
      const p = ps.find(x => x.id === it.pid); if (!p || p.stock <= 0) { skipped++; return; }
      const ex = c.find(x => x.pid === it.pid); const q = Math.min(p.stock, (ex ? ex.qty : 0) + it.qty);
      if (ex) ex.qty = q; else c.push({ pid: it.pid, qty: q });
    });
    setCart(c);
    toast(skipped ? `Đã thêm vào giỏ. ${skipped} sản phẩm hết hàng được bỏ qua.` : 'Đã thêm các sản phẩm vào giỏ hàng.');
    location.hash = '#/cart';
  };
}

/* ================= TÀI KHOẢN ================= */
function accountPage(tab = 'profile', P) {
  if (!requireLogin('account/' + tab)) return;
  const u = S.currentUser();
  const tabs = [['profile', 'Hồ sơ cá nhân'], ['orders', 'Đơn hàng của tôi'], ['addresses', 'Sổ địa chỉ'], ['wishlist', 'Yêu thích'], ['password', 'Đổi mật khẩu']];
  app.innerHTML = `<div class="container page">
    <div class="account-layout">
      <aside class="account-nav card">
        <div class="acc-user"><span class="avatar lg">${esc(u.name.trim().split(' ').pop()[0])}</span><div><b>${esc(u.name)}</b><small class="muted">${esc(u.email)}</small></div></div>
        ${tabs.map(([k, l]) => `<a href="#/account/${k}" class="${tab === k ? 'active' : ''}">${l}</a>`).join('')}
        <button class="link-btn" id="logoutBtn">Đăng xuất</button>
      </aside>
      <section id="accView"></section>
    </div></div>`;
  const v = $('#accView');
  ({ profile: accProfile, orders: accOrders, addresses: accAddresses, wishlist: accWishlist, password: accPassword }[tab] || accProfile)(v, u, P);
}
function accProfile(v, u) {
  v.innerHTML = `<div class="card"><h2>Hồ sơ cá nhân</h2>
    <form id="profileForm" class="form-grid">
      <label class="field">Họ và tên<input name="name" required value="${esc(u.name)}"></label>
      <label class="field">Email<input value="${esc(u.email)}" disabled></label>
      <label class="field">Số điện thoại<input name="phone" value="${esc(u.phone || '')}" placeholder="0xxxxxxxxx"></label>
      <label class="field">Ngày sinh<input type="date" name="birthday" value="${esc(u.birthday || '')}"></label>
      <label class="field">Giới tính<select name="gender">${[['', 'Không muốn nêu'], ['male', 'Nam'], ['female', 'Nữ'], ['other', 'Khác']].map(([k, l]) => `<option value="${k}" ${u.gender === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="field"><span>Thành viên từ</span><p class="muted">${fmtDay(u.createdAt)}</p></div>
      <div class="full"><button class="btn btn-primary">Lưu thay đổi</button></div>
    </form></div>`;
  $('#profileForm').onsubmit = e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    if (fd.name.trim().length < 2) return toast('Họ tên cần ít nhất 2 ký tự.', 'err');
    if (fd.phone && !/^0\d{9}$/.test(fd.phone)) return toast('Số điện thoại gồm 10 số và bắt đầu bằng 0.', 'err');
    Object.assign(u, { name: fd.name.trim(), phone: fd.phone, birthday: fd.birthday, gender: fd.gender });
    S.updateUser(u); toast('Đã lưu hồ sơ.'); router();
  };
}
function accOrders(v, u, P) {
  const f = P.get('s') || '';
  const all = S.orders().filter(o => o.userId === u.id);
  const list = f ? all.filter(o => o.status === f) : all;
  const tabs = [['', 'Tất cả'], ...Object.entries(ORDER_STATUS)];
  v.innerHTML = `<div class="card"><h2>Đơn hàng của tôi</h2>
    <div class="chip-tabs">${tabs.map(([k, l]) => `<a href="#/account/orders${k ? '?s=' + k : ''}" class="${f === k ? 'active' : ''}">${l} <small>${k ? all.filter(o => o.status === k).length : all.length}</small></a>`).join('')}</div>
    ${list.length ? list.map(o => `<a class="order-row" href="#/order/${o.id}">
      <div class="or-imgs">${o.items.slice(0, 3).map(i => `<img src="${esc(i.img)}" alt="">`).join('')}</div>
      <div class="grow"><b>${o.id}</b><small class="muted">${fmtDate(o.createdAt)} · ${o.items.reduce((s, i) => s + i.qty, 0)} sản phẩm</small></div>
      ${statusBadge(o.status)}<b>${fmt(o.total)}</b></a>`).join('')
      : `<div class="empty"><p>Chưa có đơn hàng nào${f ? ' ở trạng thái này' : ''}.</p><a class="btn btn-primary" href="#/products">Bắt đầu mua sắm</a></div>`}</div>`;
}
function accAddresses(v, u) {
  v.innerHTML = `<div class="card"><div class="section-head"><h2>Sổ địa chỉ</h2><button class="btn btn-primary btn-sm" id="addAddr">+ Thêm địa chỉ</button></div>
    ${u.addresses.length ? `<div class="addr-list">${u.addresses.map(a => `<div class="addr">
      <div class="grow"><b>${esc(a.name)}</b> · ${esc(a.phone)} ${a.isDefault ? '<span class="pill">Mặc định</span>' : ''}<br><span class="muted">${esc(a.address)}, ${esc(a.city)}</span></div>
      <div class="addr-actions">${!a.isDefault ? `<button class="link-btn" data-def="${a.id}">Đặt mặc định</button>` : ''}
      <button class="link-btn" data-edit="${a.id}">Sửa</button><button class="link-btn danger" data-del="${a.id}">Xóa</button></div></div>`).join('')}</div>`
      : '<div class="empty"><p>Thêm địa chỉ để thanh toán nhanh hơn.</p></div>'}</div>`;
  $('#addAddr').onclick = () => addressForm(null, () => router());
  $$('[data-edit]').forEach(b => b.onclick = () => addressForm(u.addresses.find(a => a.id === b.dataset.edit), () => router()));
  $$('[data-def]').forEach(b => b.onclick = () => { u.addresses.forEach(a => a.isDefault = a.id === b.dataset.def); S.updateUser(u); toast('Đã đặt địa chỉ mặc định.'); router(); });
  $$('[data-del]').forEach(b => b.onclick = () => {
    if (!confirm('Xóa địa chỉ này?')) return;
    const wasDef = u.addresses.find(a => a.id === b.dataset.del)?.isDefault;
    u.addresses = u.addresses.filter(a => a.id !== b.dataset.del);
    if (wasDef && u.addresses[0]) u.addresses[0].isDefault = true;
    S.updateUser(u); toast('Đã xóa địa chỉ.'); router();
  });
}
function addressForm(a, done) {
  const u = S.currentUser();
  openModal(`<h3>${a ? 'Sửa địa chỉ' : 'Thêm địa chỉ mới'}</h3>
    <form id="addrForm" class="form-grid">
      <label class="field">Họ tên người nhận<input name="name" required value="${esc(a?.name || u.name)}"></label>
      <label class="field">Số điện thoại<input name="phone" required value="${esc(a?.phone || u.phone || '')}" placeholder="0xxxxxxxxx"></label>
      <label class="field">Tỉnh / Thành phố<input name="city" required value="${esc(a?.city || '')}" placeholder="Ví dụ: Thanh Hóa"></label>
      <label class="field">Địa chỉ cụ thể<input name="address" required value="${esc(a?.address || '')}" placeholder="Số nhà, đường, phường/xã"></label>
      <label class="check full"><input type="checkbox" name="isDefault" ${a?.isDefault || !u.addresses.length ? 'checked' : ''}> Đặt làm địa chỉ mặc định</label>
      <div class="full form-actions"><button type="button" class="btn btn-ghost" data-close>Hủy</button><button class="btn btn-primary">Lưu địa chỉ</button></div>
    </form>`);
  $('#addrForm').onsubmit = e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    if (!/^0\d{9}$/.test(fd.phone)) return toast('Số điện thoại gồm 10 số và bắt đầu bằng 0.', 'err');
    const data = { name: fd.name.trim(), phone: fd.phone, city: fd.city.trim(), address: fd.address.trim(), isDefault: !!fd.isDefault };
    let id;
    if (a) { id = a.id; Object.assign(u.addresses.find(x => x.id === a.id), data); }
    else { id = uid('a'); u.addresses.push({ id, ...data }); }
    if (data.isDefault) u.addresses.forEach(x => x.isDefault = x.id === id);
    if (!u.addresses.some(x => x.isDefault)) u.addresses[0].isDefault = true;
    S.updateUser(u); closeModal(); toast('Đã lưu địa chỉ.'); done(id);
  };
}
function accWishlist(v, u) {
  const list = S.products().filter(p => u.wishlist.includes(p.id));
  v.innerHTML = `<div class="card"><h2>Danh sách yêu thích (${list.length})</h2>
    ${list.length ? grid(list) : '<div class="empty"><p>Nhấn ♥ trên sản phẩm để lưu lại xem sau.</p><a class="btn btn-primary" href="#/products">Khám phá sản phẩm</a></div>'}</div>`;
}
function accPassword(v, u) {
  v.innerHTML = `<div class="card narrow-card"><h2>Đổi mật khẩu</h2>
    <form id="pwForm" class="stack">
      <label class="field">Mật khẩu hiện tại<input type="password" name="old" required autocomplete="current-password"></label>
      <label class="field">Mật khẩu mới<input type="password" name="pw" required minlength="6" autocomplete="new-password"></label>
      <label class="field">Nhập lại mật khẩu mới<input type="password" name="pw2" required autocomplete="new-password"></label>
      <button class="btn btn-primary">Đổi mật khẩu</button>
    </form></div>`;
  $('#pwForm').onsubmit = e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    if (fd.old !== u.password) return toast('Mật khẩu hiện tại không đúng.', 'err');
    if (fd.pw.length < 6) return toast('Mật khẩu mới cần ít nhất 6 ký tự.', 'err');
    if (fd.pw !== fd.pw2) return toast('Hai mật khẩu mới không khớp.', 'err');
    u.password = fd.pw; S.updateUser(u); e.target.reset(); toast('Đã đổi mật khẩu.');
  };
}

/* ================= ĐĂNG NHẬP / ĐĂNG KÝ ================= */
function loginPage(_, P) {
  const ret = P.get('return') || '';
  if (S.currentUser()) { location.hash = '#/' + ret; return; }
  app.innerHTML = `<div class="container page auth">
    <div class="auth-card card">
      <h1>Đăng nhập</h1>
      <p class="muted">Chưa có tài khoản? <a href="#/register${ret ? '?return=' + encodeURIComponent(ret) : ''}">Đăng ký ngay</a></p>
      <form id="loginForm" class="stack">
        <label class="field">Email hoặc tên đăng nhập<input name="email" required autocomplete="username"></label>
        <label class="field">Mật khẩu<input type="password" name="password" required autocomplete="current-password"></label>
        <button class="btn btn-primary btn-lg btn-block">Đăng nhập</button>
      </form>
      <p class="hint">Tài khoản dùng thử: <b>demo@shop.vn</b> / <b>123456</b></p>
    </div></div>`;
  $('#loginForm').onsubmit = e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    const id = fd.email.trim();
    if (id === ADMIN.username && fd.password === ADMIN.password) {
      DB.set('session', { admin: true });
      toast('Đăng nhập quản trị thành công.'); location.href = 'admin.html'; return;
    }
    const u = S.users().find(x => x.email.toLowerCase() === id.toLowerCase() && x.password === fd.password);
    if (!u) return toast('Email hoặc mật khẩu không đúng.', 'err');
    mergeGuestCart(u.id);
    DB.set('session', { userId: u.id });
    toast(`Chào mừng ${u.name} quay lại!`);
    location.hash = '#/' + ret;
  };
}
function registerPage(_, P) {
  const ret = P.get('return') || '';
  app.innerHTML = `<div class="container page auth">
    <div class="auth-card card">
      <h1>Tạo tài khoản</h1>
      <p class="muted">Đã có tài khoản? <a href="#/login${ret ? '?return=' + encodeURIComponent(ret) : ''}">Đăng nhập</a></p>
      <form id="regForm" class="stack">
        <label class="field">Họ và tên<input name="name" required autocomplete="name"></label>
        <label class="field">Email<input type="email" name="email" required autocomplete="email"></label>
        <label class="field">Số điện thoại<input name="phone" placeholder="0xxxxxxxxx" autocomplete="tel"></label>
        <label class="field">Mật khẩu<input type="password" name="password" required minlength="6" autocomplete="new-password"></label>
        <label class="field">Nhập lại mật khẩu<input type="password" name="password2" required autocomplete="new-password"></label>
        <button class="btn btn-primary btn-lg btn-block">Tạo tài khoản</button>
      </form>
    </div></div>`;
  $('#regForm').onsubmit = e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    const email = fd.email.trim().toLowerCase(), users = S.users();
    if (fd.name.trim().length < 2) return toast('Họ tên cần ít nhất 2 ký tự.', 'err');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast('Email không hợp lệ.', 'err');
    if (users.some(u => u.email.toLowerCase() === email)) return toast('Email này đã được đăng ký.', 'err');
    if (fd.phone && !/^0\d{9}$/.test(fd.phone)) return toast('Số điện thoại gồm 10 số và bắt đầu bằng 0.', 'err');
    if (fd.password.length < 6) return toast('Mật khẩu cần ít nhất 6 ký tự.', 'err');
    if (fd.password !== fd.password2) return toast('Hai mật khẩu không khớp.', 'err');
    const u = { id: uid('u'), name: fd.name.trim(), email, phone: fd.phone, password: fd.password, gender: '', birthday: '', addresses: [], wishlist: [], createdAt: Date.now() };
    users.push(u); S.save('users', users);
    mergeGuestCart(u.id);
    DB.set('session', { userId: u.id });
    toast('Tạo tài khoản thành công!');
    location.hash = '#/' + ret;
  };
}

function notFound() {
  app.innerHTML = `<div class="container page"><div class="empty big"><h1>Không tìm thấy trang</h1><p class="muted">Đường dẫn không tồn tại hoặc sản phẩm đã bị gỡ.</p><a class="btn btn-primary" href="#/">Về trang chủ</a></div></div>`;
}

/* ================= ROUTER ================= */
const routes = {
  '': homePage, products: productsPage, product: productPage, cart: cartPage, checkout: checkoutPage,
  order: orderPage, account: accountPage, login: loginPage, register: registerPage
};
function router() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const parts = path.split('/');
  const P = new URLSearchParams(qs || '');
  closeModal();
  (routes[parts[0]] || notFound)(parts[1], P);
  const navRoute = parts[0] === 'products' && P.get('sort') === 'sale' ? 'sale' : parts[0];
  updateHeader(navRoute);
  window.scrollTo(0, 0);
}

/* ================= SỰ KIỆN TOÀN CỤC ================= */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-add],[data-fav],#logoutBtn');
  if (!t) return;
  if (t.dataset.add) { e.preventDefault(); addToCart(t.dataset.add); }
  else if (t.dataset.fav) { e.preventDefault(); toggleFav(t.dataset.fav); }
  else if (t.id === 'logoutBtn') logout();
});
$('#searchForm').addEventListener('submit', e => {
  e.preventDefault();
  const q = $('#searchInput').value.trim();
  location.hash = '#/products' + (q ? '?q=' + encodeURIComponent(q) : '');
});
$('#menuToggle').addEventListener('click', () => $('#header').classList.toggle('open'));
window.addEventListener('hashchange', router);
// Đồng bộ khi admin sửa dữ liệu ở tab khác
window.addEventListener('storage', e => {
  const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  if (e.key && e.key.startsWith('shop_') && !document.getElementById('modal') && !typing) router();
});
router();
