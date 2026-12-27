/* =====================================================================
   chatbot.js — Trợ lý Mèo Béo (Cà Phê Mèo Béo)
   - Tự dựng giao diện chat bằng các class CSS có sẵn trong trang (cb-fab, cb-panel...).
   - Hơn 40 nhóm câu hỏi: thực đơn, giờ mở cửa, chơi với mèo, mua đồ lưu niệm/đồ chơi...
   - Giọng nói: bấm nút micro để nói, bấm nút điện thoại để "gọi" Trợ lý Mèo Béo,
     bot sẽ NÓI trả lời bằng giọng tiếng Việt (Web Speech API).
   Cách dùng: đặt <script src="chatbot.js"></script> ở cuối <body>, SAU các script có sẵn.
   Có thể xóa khối "2. CHATBOT TRỢ LÝ" cũ trong HTML; nếu không xóa, file này tự thay thế.
   Lưu ý: nhận giọng nói cần Chrome/Edge/Safari mới, chạy trên https hoặc localhost.
   ===================================================================== */
(function () {
  'use strict';
  if (window.__meoBeoBot) return;
  window.__meoBeoBot = true;

  /* ---------- Tiện ích ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function money(n) { return Number(n).toLocaleString('vi-VN') + 'đ'; }
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function has(q, kw) { return (' ' + q + ' ').indexOf(' ' + kw + ' ') >= 0; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* bỏ qua */ } }
  function CMB() { return window.CMB || {}; }
  function products() { return CMB().products || []; }
  function cats() { var c = CMB().getConfig && CMB().getConfig(); return (c && c.cats) || []; }
  function pById(id) { var l = products(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function A(label, type, value, primary) { return { label: label, type: type, value: value, primary: !!primary }; }
  function R(text, actions) { return { text: text, actions: actions || [] }; }
  var lastPick = {};
  function pick(id, arr) {
    if (arr.length === 1) return arr[0];
    var i; do { i = Math.floor(Math.random() * arr.length); } while (i === lastPick[id]);
    lastPick[id] = i; return arr[i];
  }

  /* ---------- Tra cứu món, mèo ---------- */
  var ALIAS = {
    cf: ['ca phe sua da', 'ca phe sua', 'cafe sua', 'ca phe den'], bx: ['bac xiu'], cm: ['ca phe muoi', 'cafe muoi'],
    tr: ['tra dao cam sa', 'tra dao', 'tra cam sa'], cc: ['cacao', 'ca cao', 'socola', 'chocolate'], fl: ['banh flan', 'flan'],
    pt: ['pate'], ly: ['coc su', 'coc', 'ly su'], gb: ['gau bong', 'thu bong'], mk: ['moc khoa'],
    tv: ['tui vai', 'tui canvas'], st: ['sticker', 'hinh dan'], hh: ['huy hieu']
  };
  function findProduct(q) {
    var best = null, bl = 0;
    products().forEach(function (p) {
      (ALIAS[p.id] || []).concat([norm(p.name)]).forEach(function (k) { if (k.length > bl && has(q, k)) { best = p; bl = k.length; } });
    });
    return best;
  }
  function findCat(q, raw) {
    var found = null;
    cats().forEach(function (c) {
      var n = norm(c.name); if (!n) return;
      if (has(q, n) && (n.length >= 3 || raw.indexOf(c.name.toLowerCase()) >= 0)) found = c;
    });
    return found;
  }
  function budgetOf(q) {
    var m = q.match(/(\d{2,3})\s?(k|nghin|ngan)\b/); if (m) return parseInt(m[1], 10) * 1000;
    m = q.match(/\b(\d{5,6})\b/); return m ? parseInt(m[1], 10) : 0;
  }
  function kg(n) { return String(n).replace('.', ','); }
  function catLine(c) { return c.name + ' (' + c.age + ' tuổi, ' + kg(c.kg) + ' kg)'; }
  function prodReply(p) {
    return R(p.name + ' · ' + money(p.price) + '\n' + p.desc + '\nMình bỏ vào giỏ giúp bạn nhé?', [A('Thêm vào giỏ', 'add', p.id, true), A('Xem cửa hàng', 'go', 'cua-hang')]);
  }
  function recReply(ids, intro) {
    var list = ids.map(pById).filter(Boolean);
    if (!list.length) return R(intro + ' Bạn mở mục Cửa hàng xem giúp mình nhé!', [A('Xem cửa hàng', 'go', 'cua-hang', true)]);
    var acts = list.slice(0, 2).map(function (p) { return A('Thêm ' + p.name, 'add', p.id, true); });
    acts.push(A('Xem cửa hàng', 'go', 'cua-hang'));
    return R(intro + '\n' + list.map(function (p) { return '• ' + p.name + ' (' + money(p.price) + '): ' + p.desc; }).join('\n'), acts);
  }
  function listKind(kind, title) {
    var l = products().filter(function (x) { return x.kind === kind; });
    if (!l.length) return R('Mục Cửa hàng có đầy đủ nhé bạn!', [A('Xem cửa hàng', 'go', 'cua-hang', true)]);
    return R(title + '\n' + l.map(function (x) { return '• ' + x.name + ': ' + money(x.price); }).join('\n'), [A('Xem cửa hàng', 'go', 'cua-hang', true), A('Gợi ý giúp mình', 'ask', 'gợi ý đồ uống')]);
  }

  var MORE = [A('Gợi ý đồ uống', 'ask', 'gợi ý đồ uống'), A('Chơi với mèo thế nào?', 'ask', 'cách chơi với mèo'), A('Nội quy', 'ask', 'nội quy')];
  var VET = ' Nếu bé có dấu hiệu bất thường, bạn nên đưa đi bác sĩ thú y nhé.';

  /* ---------- Kho câu hỏi: hơn 40 nhóm ----------
     k: cụm từ khóa (không dấu) · r: các câu trả lời (chọn ngẫu nhiên cho đỡ lặp) · a: nút gợi ý */
  var INTENTS = [
    /* --- Thông tin quán --- */
    { id: 'hours', k: ['gio mo cua', 'mo cua', 'dong cua', 'may gio', 'gio hoat dong', 'gio lam viec', 'bao gio mo', 'ngay le', 'le tet', 'ngay tet', 'cuoi tuan co mo', 'co mo cua khong'],
      r: ['Quán mở cửa 08:00 – 21:30 mỗi ngày, kể cả lễ. Mèo nghỉ lễ thì không, vì lười là bản chất quanh năm! 😹',
          'Mình mở từ 08:00 đến 21:30, bảy ngày một tuần, lễ cũng mở. Các sếp mèo bắt buộc phải có người hầu trực nhật mà. 🐾'],
      a: [A('Mèo ngủ trưa khi nào?', 'ask', 'mèo ngủ trưa lúc nào')] },
    { id: 'nap', k: ['ngu trua', 'nghi trua', 'gio ngu', 'luc nao meo thuc', 'khi nao choi voi meo', 'gio choi voi meo', 'thoi diem dep', 'nen den luc nao', 'nen den khi nao', 'den luc nao', 'dong khong'],
      r: ['Các bé ngủ trưa từ 12:00 đến 15:00 nên buổi trưa quán yên như chùa Bà Đanh. Muốn chơi với mèo thì đến buổi sáng hoặc chiều muộn nha! 😴',
          'Giờ vàng là sáng sớm và chiều muộn. Còn 12:00 – 15:00 là giờ ngủ trưa, ai đánh thức mèo là mèo nhớ thù dai đó nhé! 😼'],
      a: [A('Nội quy', 'ask', 'nội quy')] },
    { id: 'address', k: ['dia chi', 'o dau', 'duong di', 'chi duong', 'lien he', 'so dien thoai', 'hotline', 'sdt', 'zalo', 'facebook', 'fanpage', 'tim quan', 'dinh vi', 'ban do'],
      r: ['Quán ở Hẻm Cá Khô, nghe tên là thấy hợp với mèo rồi đúng không? Số nhà và số điện thoại thì website chưa cập nhật chính xác, bạn hỏi nhân viên giúp mình nhé! 🐟'] },
    { id: 'fee', k: ['phi vao cua', 've vao', 'tien vao cua', 'gia ve', 've len tau', 'phi ve', 'mat phi vao', 'vao cua co mat phi'],
      r: ['Vé lên tàu là 50.000đ, nhưng đừng lo: số tiền này được trừ thẳng vào đồ uống của bạn. Coi như mua ly nước tặng kèm vé gặp mèo! 🎟️☕'],
      a: [A('Xem thực đơn', 'ask', 'thực đơn')] },
    { id: 'steps', k: ['quy trinh', 'vao quan', 'buoc vao', 'lan dau den', 'moi den', 'huong dan vao', 'len tau'],
      r: ['Lên tàu chỉ 4 bước:\n1. Gửi giày dép ở kệ ngay cửa, có dép đi trong nhà.\n2. Rửa tay ở bồn bên trái.\n3. Gọi đồ uống tại quầy, phí vào cửa được trừ vào hóa đơn.\n4. Chọn chỗ, ngồi thấp, để tay thấp rồi đợi mèo tự lại gần. 🚀']},
    { id: 'booking', k: ['dat ban', 'giu cho', 'dat cho', 'sinh nhat', 'tiec', 'nhom dong', 'team building', 'cho ngoi', 'co dong khong', 'dong khach', 'phai doi', 'cho lau', 'ngoi bao lau', 'thoi gian ngoi'],
      r: ['Website chưa có chức năng đặt bàn hay tổ chức tiệc, và mình cũng không muốn hứa bừa. Bạn hỏi nhân viên tại quầy để được xếp chỗ nhé! Cuối tuần nghe nói hơi đông, đi sớm là đẹp. 😸'] },
    { id: 'wifi', k: ['wifi', 'wi fi', 'mat khau wifi', 'o cam', 'o sac', 'sac dien', 'sac laptop', 'sac pin'],
      r: ['Wifi và ổ cắm thì mình chưa có thông tin chắc chắn, bạn hỏi nhân viên giúp nhé. Bạn nào ngồi làm việc nhớ chừa chỗ cho mèo nằm lên bàn phím, đó là lẽ thường! 💻🐱'] },
    { id: 'ownpet', k: ['mang meo', 'mang cho', 'mang thu cung', 'thu cung', 'cho vao quan', 'cun cung', 'mang cun'],
      r: ['Website chưa nói rõ về việc mang thú cưng vào quán. Nội quy hiện có cấm mang thức ăn ngoài cho mèo, nên bạn hỏi nhân viên trước khi dắt "khách VIP" nhà bạn đến nhé! 🐕🐈'] },
    { id: 'review', k: ['danh gia', 'review', 'nhan xet', 'feedback', 'khach noi gi', 'sao quan'],
      r: ['Bạn xem khách khen chê gì ở mục Đánh giá, và để lại vài dòng của mình nữa nhé. Khen mèo là được ưu tiên đọc đầu tiên! ⭐'],
      a: [A('Mở mục Đánh giá', 'go', 'danh-gia', true)] },

    /* --- Thực đơn và đồ uống --- */
    { id: 'menu', k: ['thuc don', 'menu', 'co mon gi', 'co gi uong', 'danh sach mon', 'do uong', 'do an', 'mon an', 'gia ca', 'bang gia', 'bao nhieu tien'],
      r: [function () { return listKind('food', 'Thực đơn của quán (mèo không được gọi, chỉ có người thôi):'); }] },
    { id: 'recommend', k: ['goi y', 'nen uong', 'nen goi', 'ngon nhat', 'ban chay', 'khong biet uong', 'chon giup', 'tu van mon', 'uong gi', 'an gi', 'mon nao ngon', 'mon hot', 'best seller'],
      r: [function () { return R('Để mình chọn đúng gu cho bạn nè. Bạn thích vị nào hơn?', [A('Ngọt, béo', 'ask', 'mình thích vị ngọt béo'), A('Đậm, tỉnh táo', 'ask', 'mình cần tỉnh táo'), A('Thanh mát', 'ask', 'mình thích thanh mát'), A('Không cà phê', 'ask', 'không cà phê')]); }] },
    { id: 'sweet', k: ['ngot', 'beo ngay', 'beo beo', 'sua nhieu', 'de uong', 'nguoi moi uong', 'khong thich dang', 'it dang'],
      r: [function () { return recReply(['bx', 'cc'], 'Thích ngọt béo thì hợp với hai bé này, ngọt như mèo kêu đòi ăn:'); }] },
    { id: 'strong', k: ['dam', 'tinh tao', 'buon ngu', 'thuc khuya', 'deadline', 'hoc bai', 'manh', 'it ngot', 'dam dac'],
      r: [function () { return recReply(['cf', 'cm'], 'Cần tỉnh như mèo nửa đêm chạy sầm sập thì thử:'); }] },
    { id: 'fresh', k: ['thanh mat', 'mat lanh', 'giai nhiet', 'nhe nhang', 'trai cay', 'vi chua', 'mua he', 'nong qua'],
      r: [function () { return recReply(['tr'], 'Muốn thanh mát giải nhiệt thì có:'); }] },
    { id: 'nocoffee', k: ['khong ca phe', 'khong cafe', 'khong caffeine', 'khong uong ca phe', 'tre em uong', 'con nit uong', 'be uong', 'khong co ca phe'],
      r: [function () { return recReply(['cc', 'tr'], 'Không cà phê vẫn vui nhé, mời bạn thử:'); }] },
    { id: 'snack', k: ['an vat', 'an nhe', 'banh', 'trang mieng', 'do an nhe', 'doi bung', 'an sang'],
      r: [function () { return recReply(['fl'], 'Đói bụng thì có món nhẹ nhàng này:'); }] },
    { id: 'custom', k: ['it duong', 'them da', 'khong da', 'size', 'topping', 'them kem', 'giam ngot', 'it sua', 'ghi chu mon'],
      r: ['Muốn ít đường, thêm đá hay dặn dò gì thì bạn ghi ở ô "Ghi chú" khi đặt hàng, nhân viên đọc rất kỹ (kỹ hơn cả mèo đọc ý đồ chủ). 📝'],
      a: [A('Mở giỏ hàng', 'go', 'gio-hang')] },

    /* --- Mua đồ lưu niệm, đồ chơi --- */
    { id: 'souvenir', k: ['luu niem', 'qua tang', 'tang ban', 'mua qua', 'do luu niem', 'mua do', 'mua ve lam qua'],
      r: [function () { return listKind('souvenir', 'Đồ lưu niệm để mang mèo về nhà (bản bỏ túi):'); }] },
    { id: 'toys', k: ['do choi', 'mua do choi', 'do choi cho meo', 'can cau', 'bong len', 'phu kien meo', 'mua do cho meo', 'cat toy'],
      r: ['Website chưa bán đồ chơi riêng cho mèo, chỉ có đồ lưu niệm cho người thôi. Nhưng mình mách nhỏ khi chọn đồ chơi cho mèo nhà bạn nhé:\n• Cần câu lông vũ: mèo săn mồi cực mê.\n• Bóng nhẹ hoặc cuộn len: lăn là đuổi.\n• Hộp giấy: rẻ mà là hàng "xa xỉ" với mèo! 📦\nChọn món to hơn miệng mèo để tránh nuốt nhầm nhé.',
          'Đồ chơi cho mèo thì quán chưa bán online, bạn hỏi nhân viên giúp mình. Còn mẹo nhỏ: cần câu có lông vũ, bóng len và cái hộp giấy là bộ ba quyền lực. Món đắt tiền mèo chê, hộp giấy thì mèo yêu! 😹'],
      a: [A('Xem đồ lưu niệm', 'ask', 'đồ lưu niệm')] },
    { id: 'feed', k: ['pate cho meo', 'mua pate', 'duoc cho meo an', 'cho meo an o quan', 'cho meo an khong'],
      r: ['Quán không cho mang thức ăn ngoài cho mèo vì mỗi bé có khẩu phần cân đo riêng. Muốn cưng chiều thì gọi pate của quán, nhưng chỉ cho ăn khi nhân viên đứng cạnh nhé! 🐟'],
      a: [A('Thêm Pate cho mèo', 'add', 'pt', true)] },

    /* --- Cách chơi, hiểu mèo --- */
    { id: 'play', k: ['choi voi meo', 'cach choi', 'lam sao choi', 'huong dan choi', 'lam quen meo', 'lam than voi meo', 'tiep can meo', 'meo lai gan', 'meo thich gi', 'cach lam ban voi meo', 'lam sao de meo', 'meo khong lai gan'],
      r: ['Bí kíp làm bạn với mèo 5 bước:\n1. Ngồi thấp, đừng nhìn chằm chằm, mèo coi đó là thách đấu.\n2. Đưa một ngón tay cho mèo ngửi trước.\n3. Mèo dụi vào tay thì mới được vuốt.\n4. Chơi nhẹ nhàng với cần câu hoặc dây, đừng dùng tay làm mồi.\n5. Mèo bỏ đi thì cứ để bé đi, bé sẽ quay lại khi sẵn sàng. Kiên nhẫn là sức mạnh! 🐾',
          'Mẹo vàng: làm như bạn không quan tâm. Ngồi yên, tay để thấp, mèo tò mò sẽ tự mò đến. Cố bế ngay là mất điểm liền à! 😹'],
      a: [A('Vuốt chỗ nào thích?', 'ask', 'vuốt mèo chỗ nào'), A('Dấu hiệu mèo vui', 'ask', 'dấu hiệu mèo vui')] },
    { id: 'pet', k: ['vuot ve', 'vuot meo', 'cho nao vuot', 'nen vuot', 'vuot o dau', 'xoa dau', 'gai cam', 'be meo', 'om meo', 'bong meo'],
      r: ['Vuốt chỗ nào mèo thích: cằm, má, sau tai và dọc sống lưng. Bụng là "bẫy": nhiều bé lật bụng khoe nhưng chạm vào là cắn đó! Mèo đang ngủ thì đừng bế, đừng ôm và hỏi ý bé bằng cách đưa tay cho ngửi trước nhé. 😻'] },
    { id: 'bodylang', k: ['dau hieu', 'meo gru', 'tieng gru', 'vay duoi', 'duoi meo', 'tai meo', 'ngon ngu meo', 'nhai chan', 'meo dap sua', 'meo vui', 'meo so', 'meo gian', 'meo khong thich', 'chop mat cham'],
      r: ['Phiên dịch tiếng mèo nhanh:\n• Đuôi dựng thẳng, đầu đuôi cong: vui, chào bạn.\n• Chớp mắt chậm: "tao tin mày".\n• Gừ gừ: thường là thoải mái (đôi khi cũng là đau, nên quan sát thêm).\n• Tai dẹt, đuôi xù, rít: sợ hoặc giận, lùi ra ngay.\n• Nhồi chân (dập sữa): hạnh phúc ngập tràn. 😽'] },
    { id: 'safety', k: ['bi cao', 'bi can', 'meo cao', 'meo can', 'bi thuong', 'xay xuoc', 'meo co sach khong', 'vo sinh', 've sinh meo', 'meo co benh', 'an toan'],
      r: ['Mèo ở quán đều được tiêm phòng, tẩy giun định kỳ và đi khám mỗi quý. Nếu lỡ bị cào hoặc cắn, bạn báo ngay nhân viên để được hỗ trợ, và nhớ rửa tay sạch sẽ nhé. An toàn là trên hết! 🩹'] },
    { id: 'allergy', k: ['di ung', 'di ung long meo', 'hen suyen', 'hat hoi', 'non mui', 'ngua mat'],
      r: ['Nếu bạn dị ứng lông mèo hoặc có bệnh hô hấp thì nên hỏi bác sĩ trước khi vào quán chơi. Quán không có cách nào bảo đảm "không lông" cả vì mèo thì rụng lông là chuyện thường. Sức khỏe của bạn quan trọng hơn mọi cái bụng mèo! 🤧'] },

    /* --- Nội quy, trẻ em --- */
    { id: 'rules', k: ['noi quy', 'quy dinh', 'quy tac', 'flash', 'den flash', 'chup anh', 'mang do an', 'do an ngoai', 'danh thuc', 'giay dep', 'rua tay', 'duoc phep', 'dieu cam ky'],
      r: ['Nội quy ngắn gọn:\n• Không dùng đèn flash khi chụp ảnh.\n• Không đánh thức hoặc bế mèo đang ngủ.\n• Không mang thức ăn từ ngoài vào cho mèo.\n• Trẻ dưới 8 tuổi cần có người lớn đi cùng.\n• Bị mèo cào hoặc cắn thì báo nhân viên ngay.\nCòn lại cứ thoải mái làm osin tận tụy! 🐱'] },
    { id: 'kids', k: ['tre em', 'tre con', 'em be', 'be nho', 'duoi 8', 'con toi', 'dua nho', 'gia dinh', 'dat tre', 'be mau giao'],
      r: ['Bé dưới 8 tuổi vào quán cần có người lớn đi cùng. Dặn bé vuốt nhẹ, nói khẽ và không đuổi bắt mèo nhé. Đồ uống không cà phê thì có Cacao nóng kem sữa đó! 🧒🍫'],
      a: [A('Đồ uống cho bé', 'ask', 'không cà phê')] },
    { id: 'photo', k: ['chup hinh', 'chup anh dep', 'selfie', 'quay phim', 'check in', 'song ao', 'chup hinh voi meo', 'goc chup', 'toa sang'],
      r: ['Chụp thoải mái, chỉ nhớ tắt đèn flash vì làm mèo giật mình. Mẹo ảnh đẹp: ngồi thấp ngang tầm mèo, chụp lúc bé ngáp hoặc chớp mắt chậm, và kiên nhẫn đợi, mèo không chịu làm người mẫu theo lịch đâu! 📸😹'] },

    /* --- Mèo của quán và nuôi mèo --- */
    { id: 'catcount', k: ['bao nhieu con meo', 'may be meo', 'co may be', 'bao nhieu be', 'co bao nhieu meo', 'dan meo', 'phi hanh doan co', 'cac be', 'danh sach meo'],
      r: [function () {
        var lc = cats();
        if (!lc.length) return R('Quán có cả một phi hành đoàn lông xù, bạn xem ở mục Thành viên nhé!', [A('Xem các bé', 'go', 'thanh-vien', true)]);
        return R('Quán hiện có ' + lc.length + ' bé mèo:\n' + lc.map(function (x) { return '• ' + catLine(x); }).join('\n') + '\nBạn hỏi tên từng bé để nghe chuyện tính cách nhé!', [A('Xem các bé', 'go', 'thanh-vien', true)]);
      }] },
    { id: 'adopt', k: ['nhan nuoi', 'xin meo', 'mua meo', 'ban meo', 'cuu ho', 'tram cuu ho', 'bao nuoi'],
      r: ['Các bé của quán đều đến từ các trạm cứu hộ và không bán đâu nhé. Nếu bạn muốn nhận nuôi, hãy nói chuyện với nhân viên hoặc tìm các trạm cứu hộ uy tín. Nuôi mèo là cam kết nhiều năm, nhớ cân nhắc kỹ nha! 🏠🐈'] },
    { id: 'care', k: ['cham soc meo', 'nuoi meo', 'cach nuoi', 'meo con', 'nuoi meo moi'],
      r: ['Nuôi mèo cơ bản:\n• Khay cát sạch, đặt chỗ yên tĩnh, dọn mỗi ngày.\n• Nước sạch luôn sẵn, thức ăn chia khẩu phần hợp cân nặng.\n• Tiêm phòng, tẩy giun và khám định kỳ.\n• Có chỗ để cào móng và leo trèo.\n• Chơi với mèo mỗi ngày, mèo cũng cần giải trí.\nVấn đề sức khỏe cụ thể thì hỏi bác sĩ thú y nhé! 🩺'] },

    /* --- Đặt hàng, thanh toán, tài khoản --- */
    { id: 'delivery', k: ['giao hang', 'ship', 'van chuyen', 'phi giao', 'mien phi giao', 'freeship', 'giao tan noi', 'giao tan nha', 'giao ve'],
      r: [function () {
        var sh = (CMB().getShipping && CMB().getShipping()) || { free: 200000, fee: 15000 };
        return R('Quán có giao tận nhà! Phí giao ' + money(sh.fee) + ', miễn phí cho đơn từ ' + money(sh.free) + '. Uống tại quán thì chọn số bàn khi đặt, không mất phí giao. 🛵', [A('Cách đặt hàng', 'ask', 'cách đặt hàng')]);
      }] },
    { id: 'payment', k: ['thanh toan', 'tra tien', 'chuyen khoan', 'vi dien tu', 'momo', 'cod', 'tien mat', 'payment', 'quet ma'],
      r: ['Quán nhận 4 cách thanh toán: tiền mặt khi nhận hàng, chuyển khoản, ví điện tử và ví thẻ thành viên. Bản website hiện là bản demo, chưa thu tiền thật nha! 💳'],
      a: [A('Về thẻ thành viên', 'ask', 'thẻ thành viên')] },
    { id: 'howorder', k: ['dat mon', 'dat hang', 'cach dat', 'mua nhu the nao', 'mua sao', 'gio hang', 'order', 'dat do', 'mua online'],
      r: ['Đặt hàng dễ như vuốt cằm mèo:\n1. Vào Cửa hàng, bấm "Thêm vào giỏ".\n2. Mở Giỏ hàng, điền họ tên, chọn giao tận nhà hoặc uống tại quán (kèm số bàn).\n3. Chọn cách thanh toán rồi bấm Đặt hàng.\n4. Theo dõi đơn ở mục Đơn hàng. 🛒'],
      a: [A('Đến cửa hàng', 'go', 'cua-hang', true), A('Mở giỏ hàng', 'go', 'gio-hang')] },
    { id: 'track', k: ['theo doi don', 'tra cuu', 'kiem tra don', 'don hang', 'ma don', 'don cua toi', 'don toi dau'],
      r: ['Vào mục Đơn hàng, nhập mã đơn (dạng MB-251017-1234) là biết đơn đang chuẩn bị, đang giao hay đã giao. Đơn của bạn chạy nhanh hơn mèo thấy hộp pate! 📦'],
      a: [A('Mở mục Đơn hàng', 'go', 'don-hang', true)] },
    { id: 'member', k: ['the thanh vien', 'thanh vien', 'vi the', 'nap tien', 'dang ky', 'dang nhap', 'tai khoan', 'ma thanh vien', 'uu dai', 'tich diem'],
      r: ['Ở mục Thành viên, bạn đăng ký bằng tên hiển thị, tên đăng nhập và mật khẩu là có thẻ thành viên kèm mã riêng và ví. Có thể dùng "Ví thẻ thành viên" để thanh toán đơn. Đây là bản demo trên trình duyệt, đừng dùng mật khẩu thật của bạn nhé! 🪪'],
      a: [A('Mở mục Thành viên', 'go', 'thanh-vien', true)] },

    /* --- Giải trí và trang web --- */
    { id: 'game', k: ['tro choi', 'game', 'chu quan', 'giai tri', 'choi game', 'obby'],
      r: ['Phòng trò chơi có hai game: Obby ngoài hành tinh (nhảy, bắn, đánh boss) và Ông chủ quán mèo (pha đồ cho khách đúng giờ). Chơi thắng có tiền thưởng trong game nữa! 🎮'],
      a: [A('Mở Trò chơi', 'go', 'tro-choi', true)] },
    { id: 'gallery', k: ['thu vien', 'hinh anh', 'boss', 'quai vat', 'nguoi ngoai hanh tinh', 'alien', 'nhan vat', 'so tay sinh vat'],
      r: ['Thư viện ảnh có quái vật, boss, mèo và người ngoài hành tinh từng ghé trạm. Bấm vào từng nhân vật để đọc hồ sơ, Chúa Tể Nox nhìn dữ vậy chứ cũng sợ ánh sáng điện thoại! 👽'],
      a: [A('Mở Thư viện ảnh', 'go', 'thu-vien', true)] },

    /* --- Trò chuyện, vui vẻ --- */
    { id: 'who', k: ['ban la ai', 'ten ban', 'ban la bot', 'tro ly', 'ban lam duoc gi', 'ban giup duoc gi', 'giup gi', 'co the lam gi', 'chuc nang'],
      r: ['Mình là Trợ lý Mèo Béo, nhân viên ảo tròn trịa nhất quán! 🐱 Mình tư vấn món, báo giờ mở cửa, hướng dẫn chơi với mèo, hỏi đồ lưu niệm, đặt hàng... Bạn gõ chữ hoặc bấm micro nói chuyện với mình cũng được. Việc ngoài thông tin của website thì nhờ nhân viên ở quầy nhé!'],
      a: MORE },
    { id: 'voice', k: ['giong noi', 'noi chuyen', 'goi dien', 'nghe may', 'micro', 'mic', 'noi duoc khong', 'doc to', 'doc cho', 'tieng noi', 'cuoc goi'],
      r: ['Mình nói chuyện được luôn! Bấm nút micro cạnh ô chat để nói một câu, hoặc bấm nút điện thoại ở đầu khung chat để "gọi" mình: mình sẽ nghe và trả lời bằng giọng nói liên tục. Cần Chrome/Edge và cho phép dùng micro nha. 📞'] },
    { id: 'joke', k: ['ke chuyen', 'chuyen cuoi', 'joke', 'hai huoc', 'pha tro', 'cuoi di', 'tau hai', 'ke chuyen cuoi'],
      r: ['Sao mèo không bao giờ đi học muộn? Vì mèo luôn tới sớm... để ngủ tiếp! 😹',
          'Khách: "Mèo nhà quán sao béo thế?" Nhân viên: "Dạ không béo, là lông nhiều thôi." Mèo: "Cám ơn, nhưng tôi vẫn đòi pate!" 🐱',
          'Tại sao mèo không chơi poker trong rừng? Vì sợ có báo... và cả cheetah (cheat-ah) nữa! 🐆',
          'Hỏi: Mèo thích ăn gì nhất? Đáp: Cái gì bạn đang ăn! 😼'] },
    { id: 'mood', k: ['buon', 'met', 'chan', 'stress', 'cang thang', 'co don', 'nho nha'],
      r: ['Nghe bạn nói mà mình muốn gửi cái ôm lông xù ghê. Ghé quán ngồi với một ly nóng và để một bé mèo nằm ì cạnh bên, nhiều khi nhẹ lòng hẳn đó. Nếu thấy nặng nề quá, nói chuyện với người thân hoặc bạn bè bạn nhé. 🤍'] },
    { id: 'love', k: ['de thuong', 'yeu', 'cute', 'dang yeu', 'xinh', 'tuyet voi'],
      r: ['Hihi, các bé nghe được lời khen là đuôi dựng thẳng liền! Cám ơn bạn đã yêu mèo cùng tụi mình nha. 😻'] },

    /* ===== Mở rộng 1: quán cà phê mèo (kiến thức ngoài website) ===== */
    { id: 'help', k: ['cau hoi mau', 'cau hoi goi y', 'vi du cau hoi', 'co the hoi gi', 'tro giup', 'help', 'huong dan su dung', 'ban tra loi duoc gi', 'hoi gi'],
      r: [function () { return R('Mình trả lời được rất nhiều thứ, bạn thử hỏi nhé:\n• Quán: "Quán mở cửa lúc mấy giờ?", "Vé vào cửa bao nhiêu?"\n• Thực đơn: "Gợi ý đồ uống ngọt", "Dưới 60k uống gì?"\n• Chơi với mèo: "Làm sao để mèo lại gần?"\n• Chăm sóc mèo: "Mèo nên ăn gì?", "Mèo bỏ ăn thì sao?"\n• Hoàn tiền: "Tôi muốn hoàn tiền"\n• Khiếu nại: "Tôi muốn khiếu nại"', [A('Mèo nên ăn gì?', 'ask', 'mèo nên ăn gì'), A('Mèo bỏ ăn?', 'ask', 'mèo bỏ ăn thì sao'), A('Cắt móng cho mèo', 'ask', 'cách cắt móng cho mèo'), A('Mèo cào sofa', 'ask', 'mèo cào ghế sofa'), A('Chính sách hoàn tiền', 'ask', 'chính sách hoàn tiền'), A('Khiếu nại', 'ask', 'tôi muốn khiếu nại')]); }] },
    { id: 'whatis', k: ['quan ca phe meo la gi', 'cat cafe la gi', 'cafe meo la gi', 'quan cafe meo hoat dong', 'quan meo la gi', 'cat cafe hoat dong'],
      r: ['Quán cà phê mèo là nơi bạn vừa uống cà phê vừa ngồi chung với những bé mèo sống ngay trong quán. Mèo tự do đi lại, khách ngồi yên chờ mèo đến làm quen, không ép bé nào chơi cả. Đơn giản là uống nước, ngắm mèo, hồi pin! ☕🐱'] },
    { id: 'history', k: ['lich su quan cafe meo', 'quan cafe meo dau tien', 'cafe meo nhat ban', 'cafe meo dai loan', 'cat cafe nhat ban', 'nguon goc quan cafe meo', 'cat cafe co tu bao gio'],
      r: ['Mô hình cat cafe nổi lên ở châu Á từ cuối thập niên 1990 đến đầu 2000, thường được nhắc đến với Đài Loan và Nhật Bản, rồi lan ra khắp thế giới. Mình nhớ đại khái vậy thôi, cần số liệu chính xác thì bạn tra thêm nhé! 📚'] },
    { id: 'etiquette', k: ['phep lich su voi meo', 'van hoa cat cafe', 'ung xu o quan cafe meo', 'can luu y khi den quan meo', 'di quan cafe meo can biet gi', 'lan dau den quan cafe meo'],
      r: ['Phép lịch sự ở quán mèo: nói khẽ, đi nhẹ, để mèo tự chọn có lại gần hay không, không đánh thức hoặc bế mèo đang ngủ, không dùng flash, không cho ăn đồ ngoài và rửa tay trước khi vào. Làm đúng thì mèo sẽ nể bạn hơn! 😼'] },
    { id: 'openbiz', k: ['mo quan cafe meo', 'mo cat cafe', 'kinh doanh quan meo', 'can gi de mo quan cafe meo', 'giay phep quan cafe meo', 'mo quan ca phe meo', 'chi phi mo quan cafe meo'],
      r: ['Mở quán cà phê mèo cần chú ý: khu nghỉ riêng cho mèo, thông gió và vệ sinh tốt, mèo được tiêm phòng và khám định kỳ, nội quy rõ ràng, số mèo hợp với diện tích, nhân viên biết xử lý khi mèo bệnh hoặc khách bị cào. Giấy phép kinh doanh ăn uống và quy định về động vật thì bạn hỏi cơ quan địa phương cho chắc nhé. 🏪'] },
    { id: 'whycafe', k: ['loi ich cua quan cafe meo', 'tai sao nguoi ta thich cafe meo', 'vuot meo co tot khong', 'meo giup thu gian', 'meo giam stress', 'tai sao nen den quan cafe meo'],
      r: ['Nhiều người thấy vuốt mèo hay chỉ ngồi ngắm mèo giúp thư giãn, dễ chịu hơn. Đó là cảm nhận phổ biến chứ không phải phương pháp chữa bệnh nhé. Còn lý do chắc chắn nhất để đến quán: mèo dễ thương! 🥰'] },
    { id: 'cafecat', k: ['meo nao hop lam meo quan', 'chon meo cho quan cafe', 'tinh cach meo o quan cafe', 'meo cho quan can gi'],
      r: ['Mèo hợp với quán thường điềm tĩnh, quen người, không dễ hoảng sợ vì tiếng ồn. Quan trọng nhất là mèo luôn có góc nghỉ riêng, được ăn ngủ đủ, khám thú y đều và không bị ép tiếp khách. Quán mình làm đúng vậy đó! 🏡'] },

    /* ===== Mở rộng 2: chăm sóc mèo, sức khỏe, hành vi ===== */
    { id: 'foodtype', k: ['cho meo an gi', 'meo an gi', 'nen cho an gi', 'hat kho', 'pate hay hat', 'thuc an hat', 'thuc an tot cho meo', 'chon thuc an cho meo', 'thuc an uot', 'thuc an cho meo'],
      r: ['Mèo là loài ăn thịt nên hãy chọn thức ăn "đầy đủ dinh dưỡng" dành riêng cho mèo, đạm động vật đứng đầu thành phần. Hạt khô tiện, dễ bảo quản; pate hay thức ăn ướt thì bổ sung nước và mèo thường mê hơn. Nhiều bạn kết hợp cả hai. Đổi món từ từ trong khoảng 5–7 ngày để bụng bé khỏi biểu tình! 🍗'] },
    { id: 'feedamt', k: ['cho meo an may bua', 'cho an may lan', 'khau phan an cua meo', 'cho meo an bao nhieu', 'bao nhieu bua mot ngay', 'lich cho an'],
      r: ['Mèo trưởng thành thường ăn 2 bữa mỗi ngày, mèo con cần nhiều bữa nhỏ hơn (khoảng 3–4 bữa). Lượng cụ thể tùy cân nặng và loại thức ăn, bạn xem bảng khuyến nghị trên bao bì rồi chỉnh theo thể trạng của bé. Chia khẩu phần đàng hoàng để khỏi thành mèo béo như quán mình! 😹'] },
    { id: 'water', k: ['meo uong nuoc', 'meo it uong nuoc', 'meo khong uong nuoc', 'bat nuoc cho meo', 'may uong nuoc cho meo', 'meo can bao nhieu nuoc'],
      r: ['Mèo vốn ít chủ động uống nước. Mẹo hay: đặt vài bát nước ở nhiều chỗ, đặt xa bát ăn, thay nước mỗi ngày, thử máy nước phun và cho ăn thêm pate. Nếu bé uống nước nhiều bất thường thì nên đi khám.' + ' 💧'] },
    { id: 'milk', k: ['meo uong sua duoc khong', 'cho meo uong sua', 'sua bo cho meo', 'meo co uong sua khong', 'sua cho meo', 'meo tieu chay vi sua'],
      r: ['Nhiều mèo trưởng thành không tiêu hóa tốt lactose trong sữa bò, uống vào dễ đầy bụng hoặc tiêu chảy. Muốn cưng chiều thì dùng sữa dành riêng cho mèo, còn nước sạch vẫn là thức uống số một! 🥛'] },
    { id: 'toxicfood', k: ['meo khong duoc an gi', 'thuc an doc voi meo', 'meo an socola', 'meo an hanh toi', 'meo an nho', 'thuc pham cam cho meo', 'meo uong ca phe', 'meo an do cua nguoi', 'cho meo an xuong'],
      r: ['Cần tránh cho mèo: sô cô la, cà phê và trà (caffeine), hành, tỏi, nho và nho khô, rượu bia, kẹo có xylitol, xương nấu chín dễ gãy. Nên ly cà phê của bạn là của bạn, đừng chia cho mèo nha! Nếu bé lỡ ăn nhầm, hãy gọi bác sĩ thú y ngay. ⚠️'] },
    { id: 'toxicplants', k: ['cay doc voi meo', 'hoa ly meo', 'cay nao doc voi meo', 'cay canh cho meo', 'trong cay trong nha co meo', 'hoa nao doc voi meo', 'meo an co'],
      r: ['Hoa ly (lily) cực độc với mèo, chỉ cần liếm phấn hoa cũng nguy hiểm; thủy tiên, vạn niên thanh cũng nên tránh. Trước khi mua cây, bạn tra danh sách cây độc với mèo của các tổ chức thú y uy tín. Muốn mèo có "rau" thì trồng cỏ mèo. 🌿'] },
    { id: 'treats', k: ['do an vat cho meo', 'snack cho meo', 'banh thuong cho meo', 'thuong cho meo an gi', 'cho meo an vat', 'sup thuong'],
      r: ['Đồ ăn vặt cho mèo chỉ nên chiếm phần nhỏ khẩu phần cả ngày (khoảng dưới 10% năng lượng). Dùng làm phần thưởng khi huấn luyện hay chơi là hợp lý, còn cho ăn tùy hứng là đường tắt dẫn tới mèo tròn xoe. 🍖'] },
    { id: 'litter', k: ['cat ve sinh cho meo', 'khay cat ve sinh', 'chon cat cho meo', 'loai cat nao tot', 'bao nhieu khay cat', 'dat khay cat o dau', 'khay cat o dau', 'don khay cat', 'khay cat'],
      r: ['Cát vệ sinh: chọn loại bé quen dùng, vón tốt, ít bụi. Quy tắc vàng: số khay bằng số mèo cộng thêm một, đặt chỗ yên tĩnh và tránh sát chỗ ăn, xúc phân mỗi ngày, thay cát và rửa khay định kỳ. Mèo rất sạch sẽ, khay bẩn là bé đình công liền! 🚽'] },
    { id: 'litterbad', k: ['meo te bay', 'meo di ve sinh bay', 'meo khong di vao khay', 'meo te ngoai khay', 'meo di tieu bay', 'meo di tieu ngoai khay', 'meo ia bay'],
      r: ['Mèo đi vệ sinh bậy thì trước hết nên khám thú y để loại trừ bệnh (như viêm đường tiết niệu). Nếu sức khỏe ổn: dọn khay sạch hơn, thêm khay, đổi vị trí hoặc loại cát, giảm căng thẳng, và lau sạch chỗ bị tè bằng chất khử mùi chuyên dụng. Đừng la mắng bé nhé. 🧼'] },
    { id: 'vaccine', k: ['tiem phong cho meo', 'lich tiem phong', 'tiem vac xin cho meo', 'meo co can tiem phong', 'vac xin meo', 'tiem phong meo con', 'meo quan co tiem phong', 'tiem phong'],
      r: ['Mèo ở quán được tiêm phòng và tẩy giun định kỳ. Với mèo nhà bạn: mèo con thường bắt đầu tiêm từ khoảng 8–9 tuần tuổi, có mũi nhắc lại, và vắc-xin phòng dại theo quy định địa phương. Bác sĩ thú y sẽ lên lịch cụ thể cho bé nhé. 💉'] },
    { id: 'deworm', k: ['tay giun cho meo', 'meo co giun', 'bao lau tay giun', 'lich tay giun', 'xo giun', 'tay giun dinh ky', 'tay giun'],
      r: ['Tẩy giun định kỳ là việc cần thiết: mèo con tẩy sớm và nhiều lần hơn, mèo lớn tẩy định kỳ theo hướng dẫn bác sĩ. Dùng thuốc dành cho mèo, đúng cân nặng, đừng tự ý dùng thuốc của chó hay của người nhé. 🪱'] },
    { id: 'fleas', k: ['bo chet', 've cho meo', 'meo bi ve', 'meo ngua gai', 'thuoc nho gay', 'meo bi bo chet', 'tri bo chet'],
      r: ['Bọ chét làm mèo ngứa ngáy và có thể gây thiếu máu ở mèo con. Dùng thuốc nhỏ gáy hoặc xịt dành riêng cho mèo theo tư vấn thú y, đồng thời giặt ổ nệm và hút bụi cả nhà. Tuyệt đối không dùng sản phẩm trị ve cho chó trên mèo vì có loại rất độc với mèo. 🐜'] },
    { id: 'neuter', k: ['trieu san meo', 'triet san meo', 'thien meo', 'meo co nen triet san', 'bao nhieu thang triet san', 'thien meo duc', 'thien meo cai', 'triet san'],
      r: ['Triệt sản giúp mèo bớt lang thang, bớt đánh nhau, giảm đánh dấu mùi, giảm kêu gào lúc động dục và giảm một số nguy cơ bệnh. Thời điểm hợp lý thường khoảng 5–6 tháng tuổi, nhưng bạn nên hỏi bác sĩ thú y để chọn thời điểm đúng với bé. ✂️'] },
    { id: 'hairball', k: ['meo non bui long', 'bui long', 'hairball', 'meo non ra long', 'meo non khan', 'long meo vo thanh cuc'],
      r: ['Mèo liếm lông nên nuốt lông, thỉnh thoảng nôn ra cục lông là bình thường. Chải lông đều đặn, cho uống đủ nước và dùng thức ăn hỗ trợ tiêu hóa lông sẽ giảm bớt. Nếu bé nôn khan nhiều lần, bỏ ăn hoặc táo bón thì đi thú y sớm nhé.'] },
    { id: 'shedding', k: ['meo rung long', 'meo rung nhieu long', 'long meo roi nhieu', 'giam rung long meo', 'rung long'],
      r: ['Mèo rụng lông quanh năm, nhiều hơn khi giao mùa. Chải lông đều, ăn uống đủ chất và uống đủ nước sẽ giảm rụng. Nếu bé rụng thành mảng, hói, da đỏ hoặc ngứa nhiều thì nên khám thú y. Còn lông dính áo thì coi như huy hiệu của người yêu mèo! 🧶'] },
    { id: 'grooming', k: ['chai long cho meo', 'luoc chai long', 'bao lau chai long', 'chai long meo', 'chai long'],
      r: ['Mèo lông ngắn chải khoảng 1–2 lần mỗi tuần, mèo lông dài nên chải gần như mỗi ngày để tránh rối và vón cục. Chải nhẹ nhàng, ngắn gọn, thưởng đồ ăn vặt để bé thấy chải lông là chuyện vui. 🪮'] },
    { id: 'bath', k: ['tam cho meo', 'tam meo', 'meo co can tam khong', 'bao lau tam meo', 'sua tam cho meo', 'co nen tam cho meo'],
      r: ['Mèo tự liếm sạch nên thường không cần tắm thường xuyên, chỉ tắm khi quá bẩn hoặc theo chỉ định bác sĩ. Dùng sữa tắm dành cho mèo, nước ấm, tránh nước vào tai và mắt, rồi lau và sấy ấm nhẹ cho khô. Đừng dùng sữa tắm của người nhé. 🛁'] },
    { id: 'nails', k: ['cat mong meo', 'cat mong cho meo', 'cach cat mong', 'mong meo dai', 'bao lau cat mong', 'cat mong tay cho meo'],
      r: ['Cắt móng khoảng 2–3 tuần một lần. Giữ bàn chân thật nhẹ, ấn nhẹ để móng lộ ra, chỉ cắt phần đầu nhọn trong suốt và tránh phần hồng bên trong vì có mạch máu. Thưởng đồ ăn vặt sau mỗi lần để bé không ghét việc này. Không nên cắt cụt móng vuốt (declaw) vì rất tàn nhẫn. ✂️'] },
    { id: 'teeth', k: ['danh rang cho meo', 've sinh rang mieng meo', 'meo hoi mieng', 'meo bi viem loi', 'chai rang meo', 'kem danh rang cho meo', 'cao voi rang meo'],
      r: ['Hãy tập chải răng từ từ bằng bàn chải và kem đánh răng dành riêng cho mèo (không dùng kem của người). Hơi thở rất hôi, nướu đỏ, bé nhai khó là dấu hiệu nên đi khám răng miệng thú y. 🦷'] },
    { id: 'vomit', k: ['meo non', 'meo bi non', 'meo non lien tuc', 'meo non ra mau', 'meo non vang'],
      r: ['Nôn một lần rồi vẫn ăn chơi bình thường thì thường không đáng lo (có thể do búi lông hoặc ăn quá nhanh). Hãy đưa đi thú y nếu nôn nhiều lần, nôn ra máu, kèm lờ đờ, bỏ ăn, đau bụng hoặc nghi ăn nhầm chất độc. 🚨'] },
    { id: 'diarrhea', k: ['meo tieu chay', 'meo di ngoai long', 'meo phan long', 'meo di ngoai ra mau', 'meo tao bon', 'meo bi tao bon'],
      r: ['Tiêu chảy nhẹ một hai lần mà bé vẫn khỏe thì theo dõi và cho uống đủ nước. Nếu kéo dài hơn một ngày, có máu, kèm nôn, lờ đờ hoặc là mèo con, hãy đi thú y ngay vì mèo mất nước rất nhanh. Táo bón kéo dài cũng nên khám nhé.'] },
    { id: 'noteat', k: ['meo bo an', 'meo khong chiu an', 'meo bieng an', 'meo chan an', 'meo an it', 'meo bo an nhieu ngay'],
      r: ['Mèo bỏ ăn hơn khoảng 24 giờ là nên đi thú y, đặc biệt mèo béo, mèo con và mèo già vì nhịn ăn lâu có thể gây bệnh gan. Nếu bé chỉ kén ăn nhưng vẫn vui vẻ, thử đổi vị, hâm ấm pate hoặc dùng bát nông và rộng. Nhưng đừng chờ lâu nhé! 🍽️'] },
    { id: 'obesity', k: ['meo bi beo phi', 'meo qua can', 'giam can cho meo', 'meo beo qua', 'cho meo giam can', 'can nang ly tuong cua meo', 'meo nang bao nhieu la beo'],
      r: ['Béo phì làm mèo dễ mắc tiểu đường và đau khớp. Kiểm tra nhanh: sờ nhẹ phải thấy xương sườn, nhìn từ trên xuống thấy chút eo. Cân nặng lý tưởng tùy khung xương và giống nên hỏi bác sĩ. Muốn giảm cân thì chia khẩu phần, tăng chơi đùa, đừng bỏ đói bé đột ngột. Mèo béo đáng yêu thật, nhưng sức khỏe mới là số một! 😸'] },
    { id: 'kitten', k: ['cham soc meo con', 'nuoi meo con', 'meo con moi sinh', 'meo con can gi', 'meo con an gi', 'nhat duoc meo con', 'meo con bao nhieu tuoi', 'meo con bo me'],
      r: ['Mèo con cần ấm áp, sạch sẽ, ăn nhiều bữa nhỏ và không uống sữa bò (dùng sữa thay thế dành cho mèo con). Bé thường ăn dặm từ khoảng 4 tuần tuổi, cần tiêm phòng, tẩy giun đúng lịch và chơi đùa nhẹ nhàng. Nhặt được mèo con còn rất nhỏ thì hãy giữ ấm và đưa đi thú y sớm. 🍼'] },
    { id: 'senior', k: ['meo gia', 'cham soc meo gia', 'meo lon tuoi', 'meo gia can gi', 'meo gia bo an', 'meo cao tuoi'],
      r: ['Mèo từ khoảng 10 tuổi trở lên nên khám sức khỏe thường xuyên hơn (khoảng 6 tháng một lần), dùng thức ăn hợp tuổi, khay cát thấp dễ bước vào, chỗ ngủ ấm và mềm. Bé già ngủ nhiều là bình thường, nhưng thay đổi đột ngột về ăn uống hay đi vệ sinh thì cần đi khám. 👴'] },
    { id: 'age', k: ['meo song duoc bao lau', 'tuoi tho cua meo', 'tuoi meo quy ra tuoi nguoi', 'meo 1 tuoi bang may tuoi nguoi', 'meo bao nhieu tuoi la gia', 'tuoi cua meo'],
      r: ['Mèo nuôi trong nhà, chăm tốt thường sống khoảng 12–18 năm, có bé còn thọ hơn. Quy đổi tạm: mèo 1 tuổi tương đương khoảng 15 tuổi người, 2 tuổi khoảng 24, sau đó mỗi năm cộng thêm khoảng 4 tuổi người. Chỉ là ước chừng cho vui nhé! 🎂'] },
    { id: 'breeds', k: ['giong meo', 'giong meo nao dep', 'giong meo pho bien', 'meo anh long ngan', 'meo ba tu', 'meo munchkin', 'meo scottish', 'meo ragdoll', 'meo maine coon', 'meo ta', 'chon giong meo'],
      r: ['Vài giống phổ biến: Anh lông ngắn (tròn xoe, hiền), Ba Tư (lông dài, cần chải nhiều), Scottish Fold (tai cụp), Munchkin (chân ngắn), Ragdoll và Maine Coon (to, hiền). Mèo ta (mướp, tam thể, vàng...) thì khỏe, dễ nuôi và rất đáng yêu. Chọn giống nên cân nhắc thời gian chăm lông và sức khỏe di truyền; nhận nuôi mèo cứu hộ cũng là lựa chọn tuyệt vời! 🐈'] },
    { id: 'colors', k: ['mau long meo', 'meo tam the', 'meo mun', 'meo mau gi', 'meo tam the la con gi', 'meo cam ca duc'],
      r: ['Màu lông không quyết định chắc chắn tính cách, dù nhiều người tin mèo cam hay quấn người, mèo đen hay hiền. Fact vui: mèo tam thể gần như luôn là mèo cái, còn đa số mèo cam là mèo đực. Quán mình có nhiều màu lông khác nhau nè! 🎨'] },
    { id: 'whiskers', k: ['rau meo', 'ria meo', 'tai sao meo co rau', 'cat rau meo', 'rau cua meo de lam gi'],
      r: ['Râu mèo là cảm biến giúp bé đo khoảng cách, cảm nhận gió và không gian hẹp nên không cắt râu nhé. Râu cũng cho thấy tâm trạng: hướng về trước khi tò mò, ép sát má khi sợ. 🐱'] },
    { id: 'knock', k: ['meo lam roi do', 'meo gat do roi', 'tai sao meo gat ly', 'meo day do xuong ban', 'meo hay lam roi do'],
      r: ['Mèo gạt đồ rơi vì tò mò, vì bản năng săn mồi, hoặc để bạn chú ý tới bé. Cách giảm: cất đồ dễ vỡ, cho bé nhiều đồ chơi, chơi với bé trước khi bạn làm việc và đừng phản ứng quá lớn để bé khỏi coi là trò vui. 😹'] },
    { id: 'box', k: ['meo thich hop', 'meo thich chui vao hop', 'tai sao meo thich hop', 'meo thich cho chat', 'meo thich nam hop giay'],
      r: ['Hộp giấy cho mèo cảm giác an toàn, kín đáo và giữ ấm, lại là chỗ ẩn nấp tuyệt vời để rình mồi. Ai nuôi mèo cũng biết: mua ổ 500 nghìn, bé ngủ ở cái hộp giấy 0 đồng! 📦'] },
    { id: 'zoomies', k: ['meo chay dien', 'meo chay sam sap luc nua dem', 'tai sao meo chay vong vong', 'meo len con', 'meo hung phan', 'meo chay nhu dien'],
      r: ['Đó là "zoomies": mèo xả năng lượng dư, nhất là buổi tối hoặc sau khi đi vệ sinh. Hoàn toàn bình thường! Để giảm, bạn chơi với bé 10–15 phút vào cuối ngày rồi cho ăn nhẹ để bé buồn ngủ. 🏃'] },
    { id: 'scratch', k: ['meo cao ghe', 'meo cao sofa', 'meo cao do dac', 'cot cao cho meo', 'meo cao tuong', 'lam sao de meo khong cao', 'meo cao cua'],
      r: ['Cào là bản năng của mèo để mài móng và đánh dấu. Hãy đặt cột cào vững chắc, đủ cao, gần chỗ bé hay ngủ và chỗ bé hay cào bậy; khen thưởng khi bé dùng đúng chỗ, phủ băng keo hai mặt lên chỗ cần bảo vệ. Không phạt mèo và không nên cắt cụt móng vuốt. 🛋️'] },
    { id: 'nightnoise', k: ['meo keu ban dem', 'meo keu to ban dem', 'meo keu dem', 'meo keu doi', 'meo hay keu', 'meo keu hoai', 'meo keu nhieu qua'],
      r: ['Mèo kêu ban đêm thường do muốn chơi, đói, buồn chán, hoặc động dục nếu chưa triệt sản. Thử chơi với bé thật nhiều buổi tối, cho ăn muộn một chút và để chỗ ngủ yên tĩnh. Nếu bé già đột nhiên kêu nhiều hoặc kêu như đau thì nên đưa đi khám. 🌙'] },
    { id: 'introcat', k: ['cho meo moi lam quen', 'nuoi 2 con meo', 'them meo moi', 'meo moi ve nha', 'meo danh nhau', 'hai con meo khong hop nhau', 'gioi thieu meo moi', 'meo ganh nhau'],
      r: ['Làm quen từ từ là bí quyết: cho mèo mới ở phòng riêng vài ngày, trao đổi khăn có mùi của nhau, cho gặp qua cửa rồi mới gặp trực tiếp có người giám sát. Mỗi bé cần khay cát, bát ăn và chỗ trốn riêng. Mất vài tuần cũng bình thường, kiên nhẫn nha! 🤝'] },
    { id: 'dogcat', k: ['cho va meo', 'nuoi cho va meo', 'cho meo song chung', 'meo co hop voi cho khong', 'cho sua meo'],
      r: ['Chó và mèo sống chung được nếu làm quen từ từ: tách riêng lúc đầu, cho ngửi mùi trước, luôn để mèo có chỗ cao hoặc chỗ trốn mà chó không tới được, và giám sát đến khi cả hai thật sự thoải mái. Thưởng cả hai khi bình tĩnh. 🐕🐈'] },
    { id: 'babypreg', k: ['meo va em be', 'nuoi meo khi mang thai', 'ba bau nuoi meo', 'meo co hai cho em be', 'toxoplasma', 'meo co lay benh cho nguoi', 'ba bau co duoc nuoi meo'],
      r: ['Nhà có em bé vẫn nuôi mèo bình an được: không để mèo nằm trong nôi, giữ mèo tránh khuôn mặt em bé, rửa tay sau khi chơi với mèo. Với phụ nữ mang thai, nên rửa tay kỹ, nhờ người khác dọn khay cát (hoặc đeo găng) vì có nguy cơ nhiễm toxoplasma. Hãy hỏi bác sĩ sản khoa để được tư vấn chắc chắn nhé. 👶'] },
    { id: 'travel', k: ['dua meo di xa', 'dua meo di may bay', 'di du lich voi meo', 'long van chuyen meo', 'meo say xe', 'di xe cung meo', 'gui meo khi di xa', 'gui meo'],
      r: ['Đi xa với mèo: dùng lồng vận chuyển cứng, thoáng, cho bé làm quen từ trước, lót khăn có mùi quen, mang theo nước và thức ăn, không thả mèo tự do trong xe. Nếu bé say xe hay căng thẳng, hỏi bác sĩ thú y. Gửi mèo thì chọn nơi tin cậy và kiểm tra tiêm phòng. 🧳'] },
    { id: 'moving', k: ['chuyen nha cho meo', 'meo chuyen nha', 'chuyen nha co meo', 'meo sau khi chuyen nha', 'meo so khi chuyen nha', 'don nha voi meo'],
      r: ['Khi chuyển nhà, cho mèo ở một phòng nhỏ riêng với khay cát, nước, đồ ăn và đồ quen thuộc, rồi mở rộng dần cả nhà. Giữ mùi và thói quen cũ giúp bé bớt sợ. Bé có thể trốn vài ngày, hãy kiên nhẫn. 🏠'] },
    { id: 'stress', k: ['meo bi stress', 'meo stress', 'meo bi cang thang', 'meo so hai', 'meo tru mat', 'meo tru minh', 'meo giau minh', 'meo liem lien tuc'],
      r: ['Dấu hiệu mèo căng thẳng: trốn kỹ, ăn ít, liếm lông quá nhiều, đi vệ sinh ngoài khay, hung dữ bất thường. Cách giúp: giữ thói quen ổn định, cho chỗ trốn và chỗ cao yên tĩnh, chơi đùa đều, tránh ồn. Nếu kéo dài hãy khám thú y vì đôi khi nguyên nhân là bệnh. 🫶'] },
    { id: 'hot', k: ['meo bi nong', 'thoi tiet nong meo', 'meo say nang', 'meo that nhiet', 'meo hap thoi', 'mua he cho meo', 'meo thoi gap'],
      r: ['Trời nóng: để mèo ở chỗ mát, thoáng, luôn có nước sạch, tránh nắng gắt và tuyệt đối không để mèo trong xe đóng kín. Mèo há miệng thở gấp hoặc lả đi là cấp cứu, hãy làm mát nhẹ và đưa đi thú y ngay. ☀️'] },
    { id: 'cold', k: ['meo bi lanh', 'thoi tiet lanh meo', 'giu am cho meo', 'meo ngu o dau khi lanh', 'meo mua dong'],
      r: ['Trời lạnh: cho mèo ổ mềm, chăn ấm ở chỗ khuất gió, tránh đặt sát lò sưởi hoặc dây điện. Mèo con và mèo già dễ lạnh hơn nên cần ấm hơn. 🧣'] },
    { id: 'indoor', k: ['nuoi meo trong nha', 'tha rong meo', 'meo di ra ngoai', 'nuoi trong nha hay tha rong', 'meo co nen ra ngoai', 'meo tron nha'],
      r: ['Nuôi trong nhà an toàn hơn nhiều (tránh xe cộ, bệnh tật, đánh nhau). Để bé không buồn: cột leo trèo, cửa sổ có lưới an toàn, đồ chơi thay đổi, chơi với bé mỗi ngày. Lỡ mèo trốn nhà thì chip định danh, thẻ tên và hỏi quanh xóm sẽ giúp ích. 🪟'] },
    { id: 'microchip', k: ['gan chip cho meo', 'chip dinh danh meo', 'vong co cho meo', 'the ten cho meo', 'meo bi lac', 'lam sao tim meo bi lac', 'tim meo mat tich'],
      r: ['Để dễ tìm mèo khi lạc: gắn chip định danh, đeo thẻ tên có số điện thoại với vòng cổ có chốt an toàn dễ tháo, và giữ ảnh rõ của bé. Khi bé lạc, hãy tìm kỹ chỗ trốn gần nhà (mèo thường trốn rất gần), đăng nhóm khu vực và hỏi các trạm cứu hộ. 📍'] },
    { id: 'bitehand', k: ['meo con can tay', 'meo can tay khi choi', 'meo hay can tay', 'meo cao tay khi choi', 'day meo khong can tay'],
      r: ['Đừng dùng tay làm đồ chơi vì mèo sẽ học là cắn tay được. Hãy chơi bằng cần câu hoặc dây, dừng chơi và đứng im khi bé cắn rồi đưa đồ chơi thay thế. Chơi đều mỗi ngày cho bé xả bớt năng lượng. 🎣'] },
    { id: 'alone', k: ['de meo o nha mot minh', 'meo o nha mot minh duoc khong', 'di lam de meo o nha', 'de meo o nha may ngay', 'vang nha may ngay meo'],
      r: ['Mèo trưởng thành ở nhà một mình ban ngày thường ổn nếu có nước, đồ ăn, khay sạch và đồ chơi. Đi vắng từ một ngày trở lên nên nhờ người ghé chăm; mèo con và mèo bệnh không nên bị bỏ lại lâu. Nhớ cho bé chỗ nhìn ra cửa sổ để giải trí! 🪟'] },
    { id: 'emergency', k: ['khi nao dua meo di thu y', 'meo can di thu y gap', 'dau hieu meo nguy hiem', 'meo kho tho', 'meo co giat', 'meo ngo doc', 'meo bi xe dam', 'meo khong tieu duoc', 'meo bi bat luc'],
      r: ['Đi thú y gấp nếu mèo: khó thở hoặc há miệng thở, co giật, ngã quỵ, nôn hoặc tiêu chảy liên tục, bỏ ăn hơn một ngày, đi tiểu khó hoặc không tiểu được (đặc biệt mèo đực), ăn phải chất độc, bị chấn thương, nướu nhợt. Đừng chần chừ hay tự chữa mẹo, gọi bác sĩ trước nhé. 🚑'] },
    { id: 'prepadopt', k: ['chuan bi don meo ve nha', 'don meo ve can gi', 'mua do cho meo moi', 'can mua gi khi nuoi meo', 'lan dau nuoi meo', 'chi phi nuoi meo', 'nuoi meo ton bao nhieu'],
      r: ['Đón mèo về cần: khay cát và cát, bát ăn và bát nước, thức ăn hợp tuổi, cột cào, ổ hoặc hộp ngủ, lồng vận chuyển, đồ chơi, và đưa bé đi khám tổng quát sớm. Chi phí gồm thức ăn, cát, tiêm phòng, khám định kỳ và những khoản bất ngờ. Nuôi mèo là cam kết nhiều năm nhé. 🏡'] },
    { id: 'catnip', k: ['co bac ha meo', 'catnip', 'co meo', 'bac ha meo', 'meo phe co', 'tai sao meo me bac ha', 'meo thich co meo'],
      r: ['Cỏ bạc hà mèo (catnip) làm nhiều bé phấn khích, lăn lộn, nhưng không phải bé nào cũng phản ứng. Dùng ít và thỉnh thoảng, vô hại với đa số mèo. Cỏ mèo (lúa mì, yến mạch) thì giúp bé nhai và hỗ trợ tiêu hóa lông. 🌱'] },
    { id: 'sleep', k: ['meo ngu nhieu', 'meo ngu bao nhieu gio', 'meo ngu ca ngay', 'tai sao meo ngu nhieu', 'meo ngu o dau', 'meo ngu 16 tieng'],
      r: ['Mèo ngủ khoảng 12–16 giờ mỗi ngày, mèo con và mèo già ngủ nhiều hơn, vì bản năng tiết kiệm sức để săn mồi. Ngủ nhiều mà vẫn ăn chơi bình thường là chuyện thường. Chỉ cần lo khi bé lờ đờ, bỏ ăn hoặc thay đổi đột ngột. 😴'] },
    { id: 'bonding', k: ['meo co thuong chu khong', 'lam sao biet meo thuong minh', 'meo yeu chu', 'meo co nho chu khong', 'meo thich chu khong'],
      r: ['Mèo thương bạn theo kiểu rất kín đáo: dụi đầu, chớp mắt chậm, nằm cạnh, theo bạn vào tận nhà vệ sinh, thỉnh thoảng tặng bạn một con gián (chuyện thật!). Mỗi bé thể hiện tình cảm theo cách riêng. 💞'] },
    { id: 'healthcheck', k: ['bao lau dua meo di kham', 'kham suc khoe dinh ky meo', 'meo co can kham dinh ky khong'],
      r: ['Mèo khỏe mạnh nên khám định kỳ ít nhất mỗi năm một lần, mèo già hoặc mèo bệnh thì thường xuyên hơn. Mèo ở quán mình đi khám mỗi quý nên cân nặng bé nào cũng được theo dõi đều. 🩺'] },
    { id: 'catvoice', k: ['meo keu nghia la gi', 'meo keu de lam gi', 'tieng meo la gi', 'meo noi chuyen voi nguoi', 'tai sao meo keu meo'],
      r: ['Mèo trưởng thành gần như chỉ "meo" với con người thôi! Kêu ngắn thường là chào, kêu dài là đòi ăn hoặc đòi chú ý, kêu trầm kéo dài có thể là khó chịu. Nghe nhiều rồi bạn sẽ thành thông dịch viên mèo. 🗣️'] },
    { id: 'sleepwith', k: ['ngu chung voi meo', 'cho meo ngu chung giuong', 'meo nam tren nguoi'],
      r: ['Ngủ chung với mèo được nhiều người thích, miễn là bé khỏe, đã tiêm phòng, tẩy giun và bạn không bị dị ứng. Nếu bạn ngủ nhạy hoặc có em bé, nên cho bé ổ riêng nhé. 🛏️'] },
    { id: 'fall', k: ['meo roi tu cao', 'meo co chet khong khi roi', 'meo co 9 mang', 'meo ban cong'],
      r: ['Mèo có phản xạ xoay người để tiếp đất bằng chân, nhưng không phải lúc nào cũng an toàn, nhất là từ tầng cao: bé vẫn có thể gãy xương hoặc nguy hiểm tính mạng. Hãy lắp lưới an toàn cho cửa sổ và ban công. "Chín mạng" chỉ là truyền thuyết thôi nha! 🙀'] }
  ];

  function answer(raw) {
    var q = norm(raw), i, j;
    if (!q) return R('Bạn gõ hoặc nói gì đó đi nè, mình đang vểnh tai nghe đây! 🐱');

    if (/^(hi|hello|alo|hey|yo|chao|xin chao|chao ban)( |$)/.test(q) && q.split(' ').length <= 5) return R(pick('greet', ['Meo meo! Chào bạn, mình là Trợ lý Mèo Béo đây 🐾. Hôm nay bạn muốn hỏi gì: menu, chơi với mèo hay đặt hàng?', 'Chào bạn nhé! Quán Mèo Béo nghe máy, vâng, mình là bé trợ lý siêu tròn. Bạn cần gì nào? 😸']), MORE);
    if (/cam on|thanks|thank you|\btks\b|cảm ơn/.test(q)) return R(pick('thx', ['Không có chi ạ! Cần gì cứ hỏi, mình luôn ở đây (vì mình lười đi đâu) 🐾', 'Dạ, hân hạnh được phục vụ! Nhớ ghé quán vuốt mèo nha 😽']));
    if (/tam biet|\bbye\b|hen gap lai|di day|thoi nhe/.test(q)) return R('Hẹn gặp bạn ở quán nhé, các bé mèo đang đợi bạn, đuôi vẫy hết rồi! 🐱👋');

    var p = findProduct(q);
    if (p) return prodReply(p);

    var c = findCat(q, String(raw).toLowerCase());
    if (c) return R(c.name + ' · ' + c.age + ' tuổi · ' + kg(c.kg) + ' kg\n' + c.trait + '\nBé thích: ' + c.likes + '. 🐾', [A('Xem tất cả các bé', 'go', 'thanh-vien', true)]);

    var lc = cats(), about = /\b(be|con|meo|phi hanh)\b/.test(q);
    if (lc.length && about) {
      var s;
      if (/nang( can)? nhat|beo nhat|to nhat/.test(q)) { s = lc.slice().sort(function (a, b) { return b.kg - a.kg; })[0]; return R('Bé nặng nhất là ' + catLine(s) + '. Nhiều xương hơn nhiều thịt, ý mình là nhiều lông! 😹'); }
      if (/nhe( can)? nhat|nho nhat|gay nhat/.test(q)) { s = lc.slice().sort(function (a, b) { return a.kg - b.kg; })[0]; return R('Bé nhẹ cân nhất là ' + catLine(s) + '. Nhỏ nhưng có võ! 🐱'); }
      if (/gia nhat|lon tuoi nhat/.test(q)) { s = lc.slice().sort(function (a, b) { return b.age - a.age; })[0]; return R('Bé lớn tuổi nhất là ' + catLine(s) + ', "cụ" của quán đó! 👴'); }
      if (/tre nhat|nho tuoi nhat|be nhat/.test(q)) { s = lc.slice().sort(function (a, b) { return a.age - b.age; })[0]; return R('Bé nhỏ tuổi nhất là ' + catLine(s) + ', năng lượng thì vô tận! ⚡'); }
    }

    var b = budgetOf(q);
    if (b && /duoi|toi da|ngan sach|khoang|tam|co \d|con \d|trong \d|chi co/.test(q)) {
      var food = products().filter(function (x) { return x.kind === 'food' && x.id !== 'pt'; });
      var fl = food.filter(function (x) { return x.price <= b; }).sort(function (x, y) { return y.price - x.price; });
      if (!fl.length) return R('Với ' + money(b) + ' thì chưa đủ cho món nào rồi bạn ơi, hơi đuối như mèo hết pin. Món rẻ nhất khoảng ' + money(Math.min.apply(null, food.map(function (x) { return x.price; }).concat([99999]))) + '.');
      var t = 'Với ' + money(b) + ', bạn có thể chọn:\n' + fl.slice(0, 5).map(function (x) { return '• ' + x.name + ' (' + money(x.price) + ')'; }).join('\n');
      var flan = pById('fl');
      if (flan) { for (i = 0; i < fl.length; i++) { if (fl[i].id !== 'fl' && fl[i].price + flan.price <= b) { t += '\nCombo gợi ý: ' + fl[i].name + ' + ' + flan.name + ' = ' + money(fl[i].price + flan.price); break; } } }
      return R(t, [A('Xem cửa hàng', 'go', 'cua-hang', true)]);
    }

    var best = null, bs = 0;
    for (i = 0; i < INTENTS.length; i++) {
      var sc = 0;
      for (j = 0; j < INTENTS[i].k.length; j++) if (has(q, INTENTS[i].k[j])) sc += INTENTS[i].k[j].length;
      if (sc > bs) { bs = sc; best = INTENTS[i]; }
    }
    if (best && bs >= 3) {
      var r = pick(best.id, best.r);
      if (typeof r === 'function') return r();
      return R(r, best.a || []);
    }
    return U(pick('unk', ['Hmm, câu này làm mình xù lông luôn rồi 🙀. Bạn thử hỏi về thực đơn, giờ mở cửa, cách chơi với mèo, đồ lưu niệm hay đặt hàng nhé. Việc khác thì nhờ nhân viên ở quầy giúp mình!', 'Mình chưa hiểu ý bạn lắm, hơi giống mèo nhìn ổ khóa vậy 😸. Bạn nói lại bằng cách khác thử xem, hoặc bấm gợi ý bên dưới nha!']),
      [A('Thực đơn', 'ask', 'thực đơn'), A('Giờ mở cửa', 'ask', 'giờ mở cửa'), A('Chơi với mèo', 'ask', 'cách chơi với mèo'), A('Kể chuyện cười', 'ask', 'kể chuyện cười')]);
  }
  /* =====================================================================
     HOÀN TIỀN, KHIẾU NẠI (hội thoại nhiều bước) và định tuyến câu hỏi
     ===================================================================== */
  /* CHÍNH SÁCH MẪU: chủ quán sửa các con số này cho đúng thực tế. */
  var POLICY = { foodHours: 24, souvenirDays: 7, replyHours: 24, payoutDays: '1–3 ngày làm việc' };
  var ORDERS_KEY = 'cmb-orders', ACC_KEY = 'cmb-member-accounts-v1', SES_KEY = 'cmb-member-session-v1', TICKET_KEY = 'cmb-bot-tickets';
  var STAGES = ['Đang chuẩn bị', 'Đang giao', 'Đã giao'];
  var CODE_RE = /MB[\s-]*(\d{6})[\s-]*(\d{4})/i;
  var flow = null;

  function U(t, a) { var r = R(t, a); r.unk = true; return r; }
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function stageOf(o) { var s = (Date.now() - o.createdAt) / 1000; return s < 30 ? 0 : (s < 90 ? 1 : 2); }
  function newCode(prefix) { var d = new Date(); return prefix + '-' + String(d.getFullYear()).slice(2) + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + '-' + ('000' + Math.floor(Math.random() * 10000)).slice(-4); }
  function anyHas(q, list) { for (var i = 0; i < list.length; i++) if (has(q, list[i])) return true; return false; }
  function loadOrders() {
    var a = jget(ORDERS_KEY, []); if (!Array.isArray(a)) return [];
    return a.filter(function (o) { return o && typeof o.id === 'string' && typeof o.createdAt === 'number' && Array.isArray(o.items) && typeof o.total === 'number'; });
  }
  function paintBalance(n) { ['member-balance', 'membership-card-balance'].forEach(function (id) { var e = document.getElementById(id); if (e) e.textContent = money(n); }); }

  /* Hồ sơ hoàn tiền/khiếu nại được lưu trong trình duyệt. Muốn nhân viên nhận được thật,
     đặt window.CMB_TICKET_URL = 'https://máy-chủ-của-bạn/ticket' (nhận POST JSON). */
  function addTicket(t) {
    t.code = newCode(t.kind === 'refund' ? 'HT' : 'KN'); t.createdAt = Date.now();
    var a = jget(TICKET_KEY, []); if (!Array.isArray(a)) a = [];
    a.unshift(t); jset(TICKET_KEY, a.slice(0, 100));
    var url = window.CMB_TICKET_URL;
    if (typeof url === 'string' && /^https?:\/\//.test(url) && window.fetch) {
      try { fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(t), keepalive: true }).catch(function () { /* bỏ qua */ }); } catch (e) { /* bỏ qua */ }
    }
    return t;
  }

  /* --- Phân loại lý do hoàn tiền --- */
  var R_TYPES = [
    ['notreceived', ['chua nhan', 'khong nhan', 'chua thay giao', 'khong thay giao', 'mat don', 'khong thay shipper', 'khong ai giao', 'khong giao']],
    ['bad', ['bi hong', 'hu hong', 'hong het', 'mon hong', 'do hong', 'coc hong', 'bi hu', 'thiu', 'oi thiu', 'mui la', 'co toc', 'con trung', 'ruoi', 'vat la', 'bi do', 'do het', 'do ra', 'bi vo', 'vo nat', 'nat bet', 'nguoi ngat', 'bi nguoi', 'khong an duoc', 'khong uong duoc', 'bi lan', 'moc', 'bi loi', 'san pham loi', 'bi tray', 'bi rach', 'bi gay', 'ngo doc', 'dau bung', 'tieu chay', 'bi non']],
    ['wrong', ['sai mon', 'nham mon', 'giao sai', 'giao nham', 'khong dung mon', 'nham vi', 'sai vi', 'khac mon', 'khong phai mon', 'sai san pham', 'nham san pham', 'sai don']],
    ['missing', ['thieu mon', 'thieu do', 'thieu san pham', 'thieu', 'mat mon', 'khong du mon', 'chua du mon']],
    ['late', ['giao tre', 'giao cham', 'tre gio', 'cham tre', 'lau qua', 'doi lau', 'doi hoai', 'qua lau', 'tre qua', 'cham qua', 'qua cham', 'tre hen']],
    ['cancel', ['huy don', 'muon huy', 'huy', 'bo don', 'dat nham', 'dat trung', 'dat hai lan', 'dat 2 lan', 'trung don', 'khong muon dat', 'nham don']],
    ['mind', ['doi y', 'khong thich', 'khong ngon', 'khong hop khau vi', 'khong vua y', 'khong can nua', 'ngot qua', 'nhat qua', 'dang qua', 'man qua', 'khong muon an']]
  ];
  function classify(q) {
    for (var i = 0; i < R_TYPES.length; i++) if (anyHas(q, R_TYPES[i][1])) return R_TYPES[i][0];
    return '';
  }
  var REASON_ACTS = [A('Giao sai món', 'ask', 'giao sai món'), A('Thiếu món', 'ask', 'thiếu món'), A('Món bị hỏng / vật lạ', 'ask', 'món bị hỏng có vật lạ'), A('Giao trễ', 'ask', 'giao trễ'), A('Đặt nhầm, muốn hủy', 'ask', 'đặt nhầm muốn hủy')];
  function recentActs(orders) { return orders.slice(0, 3).map(function (o) { return A(o.id + ' · ' + money(o.total), 'ask', o.id); }); }

  function policyReply() {
    return R('Chính sách hoàn tiền của quán:\n• Hoàn 100% đơn khi: món giao sai, thiếu món, món hỏng hoặc có vật lạ (đơn đã giao), hoặc hủy đơn khi quán chưa chuẩn bị xong.\n• Giao trễ: hoàn phí giao hàng.\n• Không hoàn khi đổi ý hoặc không hợp khẩu vị sau khi món đã làm, và khi đơn quá hạn (' + POLICY.foodHours + ' giờ với đồ ăn uống, ' + POLICY.souvenirDays + ' ngày với đồ lưu niệm).\n• Hoàn về ví thẻ thành viên ngay; thanh toán cách khác thì hoàn qua cùng cách đó trong ' + POLICY.payoutDays + '.\nBạn cần hoàn tiền thì cứ nói lý do, mình kiểm tra giúp liền!', [A('Yêu cầu hoàn tiền', 'ask', 'tôi muốn hoàn tiền', true), A('Khiếu nại', 'ask', 'tôi muốn khiếu nại')]);
  }

  /* --- Luồng hoàn tiền --- */
  function refundStep(raw, q, first) {
    var d = flow.data, orders = loadOrders(), o;
    if (flow.step === 'order') {
      if (!d.pre && classify(q)) d.pre = raw;
      var m = String(raw).match(CODE_RE);
      if (m) {
        var c = 'MB-' + m[1] + '-' + m[2];
        o = orders.filter(function (x) { return x.id === c; })[0];
        if (!o) return R('Mình không tìm thấy đơn ' + c + ' trên thiết bị này. Bạn kiểm tra lại mã giúp mình nhé (mã nằm ở mục Đơn hàng).', recentActs(orders));
      } else if (/gan nhat|moi nhat|vua dat|vua roi|don cua toi|don nay|don do/.test(q)) o = orders[0];
      if (!o) {
        if (!orders.length) { flow = null; return R('Mình không thấy đơn nào được đặt trên thiết bị này nên chưa kiểm tra được. Bạn thử dùng đúng thiết bị đã đặt hàng, hoặc gửi khiếu nại để nhân viên hỗ trợ nhé.', [A('Gửi khiếu nại', 'ask', 'tôi muốn khiếu nại', true), A('Đến cửa hàng', 'go', 'cua-hang')]); }
        return R('Mình sẽ kiểm tra giúp bạn! Bạn cho mình mã đơn cần hoàn tiền (dạng MB-251017-1234), hoặc chọn một đơn gần đây bên dưới. Gõ "thôi" nếu muốn dừng.', recentActs(orders));
      }
      d.order = o.id;
      var reasonText = d.pre || (first ? raw : ''), cls = reasonText ? classify(norm(reasonText)) : '';
      if (cls) return decideRefund(o, cls, reasonText);
      flow.step = 'reason';
      return R('Mình tìm thấy đơn ' + o.id + ' (' + money(o.total) + ', hiện "' + STAGES[stageOf(o)] + '"). Bạn cho mình biết lý do cần hoàn tiền nhé: đã có chuyện gì với đơn này?', REASON_ACTS);
    }
    if (flow.step === 'reason') {
      o = orders.filter(function (x) { return x.id === d.order; })[0];
      if (!o) { flow = null; return R('Mình không tìm lại được đơn này, bạn thử lại giúp mình nhé.'); }
      var cls2 = classify(q);
      if (!cls2) {
        d.tries = (d.tries || 0) + 1;
        if (d.tries >= 2) {
          flow = null;
          var t = addTicket({ kind: 'refund', status: 'staff-review', order: o.id, reason: String(raw).slice(0, 300) });
          return R('Mình chưa xác nhận được lý do này theo điều kiện hoàn tiền nên chưa thể tự duyệt. Mình đã chuyển hồ sơ ' + t.code + ' cho nhân viên xem xét, bạn sẽ được phản hồi trong ' + POLICY.replyHours + ' giờ. Bạn cũng có thể gửi khiếu nại để được hỗ trợ kỹ hơn.', [A('Gửi khiếu nại', 'ask', 'tôi muốn khiếu nại'), A('Chính sách hoàn tiền', 'ask', 'chính sách hoàn tiền')]);
        }
        return R('Mình chưa hiểu rõ lý do của bạn. Bạn nói cụ thể hơn nhé, ví dụ: giao sai món, thiếu món, món bị hỏng hoặc có vật lạ, giao trễ, đặt nhầm...', REASON_ACTS);
      }
      return decideRefund(o, cls2, raw);
    }
    return null;
  }

  function decideRefund(o, cls, raw) {
    var qn = norm(raw), ageH = (Date.now() - o.createdAt) / 3600000, st = stageOf(o), why = '', amount = 0;
    var hasSouv = o.items.some(function (it) { var p = pById(it.id); return p && p.kind === 'souvenir'; });
    var limitH = hasSouv ? POLICY.souvenirDays * 24 : POLICY.foodHours;
    var serious = /ngo doc|dau bung|tieu chay|bi non|noi man|kho tho|di ung/.test(qn);
    function deny(msg) {
      flow = null;
      var t = addTicket({ kind: 'refund', status: 'denied', order: o.id, type: cls, reason: String(raw).slice(0, 300), note: msg });
      return R(msg + '\nMã hồ sơ: ' + t.code + '.', [A('Gửi khiếu nại', 'ask', 'tôi muốn khiếu nại'), A('Chính sách hoàn tiền', 'ask', 'chính sách hoàn tiền')]);
    }
    if (o.refund) return deny('Đơn ' + o.id + ' đã được hoàn ' + money(o.refund.amount) + ' trước đó rồi nên mình không hoàn thêm được nữa nha.');
    if (ageH > limitH) return deny('Đơn ' + o.id + ' đã quá thời hạn hoàn tiền (' + (hasSouv ? POLICY.souvenirDays + ' ngày với đồ lưu niệm' : POLICY.foodHours + ' giờ với đồ ăn uống') + ' kể từ lúc đặt). Mình rất tiếc, chưa thể hoàn cho đơn này.');

    if (cls === 'cancel') {
      if (st !== 0) return deny('Đơn ' + o.id + ' đang ở bước "' + STAGES[st] + '", món đã được làm xong nên mình không thể hủy và hoàn tiền nữa. Nếu món có vấn đề, bạn cho mình biết lý do cụ thể nhé.');
      amount = o.total; why = 'Hủy khi quán chưa chuẩn bị xong';
    } else if (cls === 'notreceived') {
      if (st < 2) return deny('Đơn ' + o.id + ' đang ở bước "' + STAGES[st] + '", chưa tới lúc giao xong nên chưa đủ căn cứ hoàn tiền. Bạn chờ thêm một chút nhé.');
      flow = null;
      var t0 = addTicket({ kind: 'refund', status: 'staff-review', order: o.id, type: cls, reason: String(raw).slice(0, 300) });
      return R('Hệ thống ghi nhận đơn ' + o.id + ' đã giao, nhưng bạn nói chưa nhận được, nên mình không tự quyết hoàn tiền được. Mình đã chuyển hồ sơ ' + t0.code + ' cho nhân viên xác minh, bạn sẽ được phản hồi trong ' + POLICY.replyHours + ' giờ. 🙏', [A('Gửi khiếu nại', 'ask', 'tôi muốn khiếu nại')]);
    } else if (cls === 'bad' || cls === 'wrong' || cls === 'missing') {
      if (st < 2) return deny('Đơn ' + o.id + ' đang ở bước "' + STAGES[st] + '", chưa giao tới nơi nên mình chưa thể xác nhận món sai, thiếu hay hỏng. Bạn kiểm tra khi nhận hàng rồi báo lại mình nhé.');
      amount = o.total; why = cls === 'wrong' ? 'Giao sai món' : (cls === 'missing' ? 'Thiếu món' : 'Món hỏng hoặc có vật lạ');
    } else if (cls === 'late') {
      if (st < 2) return deny('Đơn ' + o.id + ' vẫn đang ở bước "' + STAGES[st] + '", bạn chờ thêm một chút nhé. Nếu đơn giao xong mà vẫn trễ so với hẹn, bạn báo lại mình.');
      if (o.mode === 'ship' && o.fee > 0) { amount = o.fee; why = 'Hoàn phí giao vì giao trễ'; }
      else return deny('Đơn ' + o.id + ' không có phí giao hàng để hoàn. Mình xin lỗi vì sự chậm trễ, bạn có thể gửi khiếu nại để quán ghi nhận.');
    } else {
      return deny('Món đã được làm riêng theo đơn của bạn nên quán không hoàn tiền vì đổi ý hoặc không hợp khẩu vị, mình rất tiếc. Nếu món thật sự có vấn đề (hỏng, sai, thiếu), bạn nói rõ để mình kiểm tra lại nhé.');
    }

    var wallet = /ví thẻ thành viên/i.test(o.pay || ''), user = jget(SES_KEY, ''), accs = jget(ACC_KEY, {});
    if (wallet && !(user && accs[user])) {
      flow = null;
      return R('Lý do của bạn hợp lệ (' + why + '), mình sẽ hoàn ' + money(amount) + '. Vì đơn này trả bằng ví thẻ thành viên, bạn đăng nhập thẻ thành viên rồi nhắn lại "hoàn tiền" kèm mã đơn ' + o.id + ' để mình cộng vào ví nhé.', [A('Mở mục Thành viên', 'go', 'thanh-vien', true)]);
    }
    var orders = jget(ORDERS_KEY, []);
    if (Array.isArray(orders)) { orders.forEach(function (x) { if (x && x.id === o.id) x.refund = { at: Date.now(), amount: amount, reason: String(raw).slice(0, 300), type: cls }; }); jset(ORDERS_KEY, orders); }
    var msg;
    if (wallet) {
      var acc = accs[user]; acc.balance = Math.max(0, Number(acc.balance) || 0) + amount; accs[user] = acc; jset(ACC_KEY, accs); paintBalance(acc.balance);
      msg = 'Đã cộng ' + money(amount) + ' vào ví thẻ thành viên của bạn.';
    } else {
      msg = 'Đã duyệt hoàn ' + money(amount) + '. Vì bạn thanh toán bằng "' + (o.pay || 'hình thức đã chọn') + '", quán sẽ hoàn qua cách đó trong ' + POLICY.payoutDays + ' (tiền mặt thì nhân viên gửi lại tại quầy).';
    }
    flow = null;
    var t = addTicket({ kind: 'refund', status: wallet ? 'refunded-wallet' : 'approved-payout', priority: serious ? 'urgent' : 'normal', order: o.id, type: cls, amount: amount, reason: String(raw).slice(0, 300) });
    return R('Mình đã kiểm tra đơn ' + o.id + ': lý do "' + why + '" hợp lệ theo chính sách. ' + msg + ' Mã hồ sơ: ' + t.code + '. Xin lỗi bạn vì sự bất tiện nhé! 🙏' + (serious ? '\nNếu bạn thấy khó chịu trong người, hãy nghỉ ngơi, uống nước và đi khám nếu triệu chứng nặng hơn.' : ''), [A('Gửi thêm khiếu nại', 'ask', 'tôi muốn khiếu nại')]);
  }

  /* --- Luồng khiếu nại --- */
  var C_CATS = [['Món / đồ uống', 'food'], ['Thái độ nhân viên', 'staff'], ['Mèo / vệ sinh / an toàn', 'cat'], ['Đơn hàng / giao hàng', 'order'], ['Thanh toán / ví', 'pay'], ['Vấn đề khác', 'other']];
  function guessCat(q) {
    if (anyHas(q, ['bi cao', 'bi can', 'meo cao', 'meo can', 'meo ban', 'vet sinh', 'mui hoi', 'khong sach', 'di ung', 'bui ban', 'an toan'])) return 'cat';
    if (anyHas(q, ['nhan vien', 'phuc vu', 'thai do', 'thu ngan', 'quan ly', 'khong lich su', 'vo le', 'cau co'])) return 'staff';
    if (anyHas(q, ['thanh toan', 'tru tien', 'tru 2 lan', 'sai gia', 'tinh sai', 'vi the', 'nap tien', 'chuyen khoan', 'hoa don'])) return 'pay';
    if (anyHas(q, ['giao hang', 'don hang', 'giao tre', 'giao sai', 'thieu mon', 'shipper', 'dat hang', 'ma don'])) return 'order';
    if (anyHas(q, ['mon', 'do uong', 'ca phe', 'tra', 'banh', 'ngon', 'nguoi', 'nhat', 'ngot qua', 'dang qua', 'man qua'])) return 'food';
    return 'other';
  }
  function askContact() { return R('Mình đã ghi lại nội dung. Bạn để lại tên và số điện thoại (hoặc cách liên hệ) để nhân viên phản hồi nhé, không bắt buộc. Gõ "bỏ qua" nếu không muốn.'); }
  function complaintStart(raw, q) {
    var d = flow.data;
    if (String(raw).trim().length >= 45) { d.cat = guessCat(q); d.detail = String(raw).slice(0, 500); flow.step = 'contact'; return askContact(); }
    return R('Mình rất tiếc nếu bạn có trải nghiệm chưa tốt, xin lỗi bạn nhé. 🙏 Bạn muốn khiếu nại về vấn đề nào? (Gõ "thôi" nếu muốn dừng.)', C_CATS.map(function (c) { return A(c[0], 'ask', c[0]); }));
  }
  function complaintStep(raw, q) {
    var d = flow.data;
    if (flow.step === 'cat') {
      var key = null; C_CATS.forEach(function (c) { if (norm(c[0]) === q) key = c[1]; });
      d.cat = key || guessCat(q);
      if (!key && String(raw).trim().length >= 25) { d.detail = String(raw).slice(0, 500); flow.step = 'contact'; return askContact(); }
      flow.step = 'detail';
      return R('Bạn kể giúp mình cụ thể hơn nhé: chuyện xảy ra khi nào, ở đâu (tại quán hay đơn giao) và bạn mong quán xử lý thế nào? Mình ghi lại để gửi nhân viên.');
    }
    if (flow.step === 'detail') {
      if (String(raw).trim().length < 10) return R('Nội dung hơi ngắn nên nhân viên khó xử lý. Bạn kể chi tiết thêm một chút nhé (khi nào, chuyện gì xảy ra).');
      d.detail = String(raw).slice(0, 500); flow.step = 'contact'; return askContact();
    }
    if (flow.step === 'contact') {
      d.contact = /^(bo qua|khong|ko|k|khong can)$/.test(q) ? '' : String(raw).trim().slice(0, 80);
      return finishComplaint();
    }
    return null;
  }
  function finishComplaint() {
    var d = flow.data; flow = null;
    var urgent = d.cat === 'cat' && /bi cao|bi can|chay mau|di ung/.test(norm(d.detail));
    var t = addTicket({ kind: 'complaint', cat: d.cat, detail: d.detail, contact: d.contact, priority: urgent ? 'urgent' : 'normal', status: 'new' });
    var lbl = ''; C_CATS.forEach(function (c) { if (c[1] === d.cat) lbl = c[0]; });
    var tails = {
      cat: ' Nếu bạn hoặc bé mèo cần hỗ trợ ngay (bị cào, cắn, dị ứng...), hãy báo nhân viên tại quầy, rửa sạch vết thương và đi khám nếu cần nhé.',
      order: ' Nếu đơn có vấn đề về món, bạn có thể gửi yêu cầu hoàn tiền để mình kiểm tra luôn.',
      food: ' Nếu món có vấn đề rõ ràng (hỏng, sai, thiếu), bạn có thể gửi yêu cầu hoàn tiền để mình kiểm tra luôn.',
      pay: ' Nếu bạn bị trừ tiền sai, bạn có thể gửi yêu cầu hoàn tiền kèm mã đơn để mình kiểm tra luôn.',
      staff: ' Quán rất coi trọng thái độ phục vụ và sẽ nhắc nhở, rút kinh nghiệm.', other: ''
    };
    var acts = (d.cat === 'order' || d.cat === 'food' || d.cat === 'pay') ? [A('Yêu cầu hoàn tiền', 'ask', 'tôi muốn hoàn tiền', true)] : [];
    return R('Mình xin lỗi vì trải nghiệm chưa tốt của bạn. Mình đã ghi nhận khiếu nại ' + t.code + ' (nhóm: ' + lbl + '), nhân viên sẽ xem và phản hồi trong vòng ' + POLICY.replyHours + ' giờ' + (d.contact ? ' qua thông tin bạn để lại' : '') + '.' + (tails[d.cat] || ''), acts);
  }

  function flowStart(raw, q) {
    if (/\b(hoan tien|hoan lai tien|tra hang|doi tra|refund|tra lai tien|lay lai tien|doi lai tien)\b/.test(q)) {
      if (/chinh sach|dieu kien|quy dinh|bao lau|co duoc hoan|khi nao duoc hoan|truong hop nao/.test(q) && !CODE_RE.test(raw)) return policyReply();
      flow = { type: 'refund', step: 'order', data: {} };
      return refundStep(raw, q, true);
    }
    if (/\b(khieu nai|phan nan|to cao|buc xuc|buc minh|that vong|khong hai long|bat man|complain)\b|te qua|qua te/.test(q)) {
      flow = { type: 'complaint', step: 'cat', data: {} };
      return complaintStart(raw, q);
    }
    return null;
  }

  function catFallback() {
    return R('Câu này về mèo hoặc quán mình chưa có đáp án chắc chắn 🙈. Mình trả lời được nhiều chủ đề: ăn uống, cát vệ sinh, tiêm phòng, tẩy giun, chải lông, hành vi, giống mèo, nuôi mèo mới... Còn vấn đề sức khỏe cụ thể thì bác sĩ thú y vẫn là người đáng tin nhất nhé!', [A('Câu hỏi mẫu', 'ask', 'câu hỏi mẫu', true), A('Mèo nên ăn gì?', 'ask', 'mèo nên ăn gì'), A('Khi nào đi thú y gấp?', 'ask', 'khi nào đưa mèo đi thú y gấp')]);
  }

  /* Điểm vào chính: ưu tiên luồng đang dở, rồi luồng mới, rồi kho câu hỏi */
  function route(raw) {
    var q = norm(raw);
    if (flow) {
      if (/^(gio mo cua|thuc don|goi y do uong|choi voi meo|noi quy|do luu niem|ke chuyen cuoi|cau hoi mau|meo an gi|hoan tien|khieu nai|chinh sach hoan tien)$/.test(q)) flow = null;
      else if (/^(thoi|thoat|dung lai|khong can nua|thoi khong can|thoi khong|cancel)$/.test(q)) { flow = null; return R('Ok bạn nhé, mình dừng ở đây. Cần gì cứ hỏi mình tiếp nha! 🐾', MORE); }
      else {
        var fr = flow.type === 'refund' ? refundStep(raw, q, false) : complaintStep(raw, q);
        if (fr) return fr;
      }
    }
    var st = flowStart(raw, q); if (st) return st;
    var a = answer(raw);
    if (a.unk && /\b(meo|cun|thu cung|cafe|ca phe|quan)\b/.test(q)) return catFallback();
    return a;
  }
  window.MeoBeoAnswer = route; /* để thử nhanh trong console */

  /* ---------- Giọng nói: đọc to và nghe ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var synth = window.speechSynthesis;
  var ttsOn = lsGet('cmb-bot-tts') === '1';
  var speaking = false, speakToken = 0, listening = false, callOn = false, rec = null, silentRounds = 0, busy = false, voiceTurn = false;
  var viVoice = null;
  function pickVoice() {
    if (viVoice || !synth) return viVoice;
    var vs = synth.getVoices() || [];
    for (var i = 0; i < vs.length; i++) if (/^vi/i.test(vs[i].lang)) { viVoice = vs[i]; break; }
    return viVoice;
  }
  if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', pickVoice);

  function speakable(t) {
    return String(t)
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
      .replace(/(\d{1,3}(?:\.\d{3})+)đ/g, function (m, d) { var n = parseInt(d.replace(/\./g, ''), 10); return n % 1000 === 0 ? (n / 1000) + ' nghìn đồng' : n + ' đồng'; })
      .replace(/(\d+)đ/g, '$1 đồng')
      .replace(/(\d{1,2}):(\d{2})/g, function (m, h, mi) { h = +h; mi = +mi; return h + ' giờ' + (mi ? ' ' + mi : ''); })
      .replace(/\s*[–—]\s*(?=\d)/g, ' đến ')
      .replace(/\bkg\b/g, 'ki lô gam')
      .replace(/^\s*(?:•|\d+\.)\s*/gm, '')
      .replace(/[“”"]/g, '')
      .replace(/\n+/g, '. ')
      .replace(/\.\s*\./g, '.')
      .replace(/\s+/g, ' ').trim();
  }
  function stopSpeaking() {
    speakToken++; speaking = false;
    if (synth) { try { synth.cancel(); } catch (e) { /* bỏ qua */ } }
    refreshUi();
  }
  function speak(text, done) {
    var clean = speakable(text);
    if (!synth || !clean || typeof SpeechSynthesisUtterance === 'undefined') { if (done) done(); return; }
    stopSpeaking();
    var parts = clean.match(/[^.!?…]+[.!?…]*/g) || [clean], chunks = [], cur = '';
    parts.forEach(function (s) { if ((cur + s).length > 150 && cur) { chunks.push(cur); cur = s; } else cur += s; });
    if (cur.trim()) chunks.push(cur);
    var token = ++speakToken, k = 0;
    speaking = true; refreshUi();
    (function next() {
      if (token !== speakToken) return;
      if (k >= chunks.length) { speaking = false; refreshUi(); if (done) done(); return; }
      var u = new SpeechSynthesisUtterance(chunks[k++].trim());
      u.lang = 'vi-VN'; var v = pickVoice(); if (v) u.voice = v;
      u.rate = 1.05; u.pitch = 1.25; u.volume = 1;
      u.onend = next; u.onerror = next;
      synth.speak(u);
    })();
  }

  /* ---------- Giao diện ---------- */
  var built = false, open = false, panel, fab, log, input, micBtn, callBtn, spkBtn, callBar, callStat, hist = [];
  var ICON = {
    chat: '<svg class="ic" aria-hidden="true"><use href="#i-chat"/></svg>',
    close: '<svg class="ic" aria-hidden="true"><use href="#i-close"/></svg>',
    mic: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/></svg>',
    phone: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
    spkOn: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
    spkOff: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>'
  };

  function injectStyle() {
    if ($('#cb-voice-style')) return;
    var st = mk('style'); st.id = 'cb-voice-style';
    st.textContent =
      '.cb-head .icon-btn[aria-pressed="true"]{border-color:var(--accent);color:var(--accent);background:rgba(255,154,61,.12)}' +
      '.cb-form .cb-mic{flex:none;width:40px;height:40px}' +
      '.cb-mic.on{border-color:var(--danger);color:var(--danger);animation:cbMic 1.1s ease-in-out infinite}' +
      '@keyframes cbMic{0%,100%{box-shadow:0 0 0 0 rgba(255,122,136,.5)}50%{box-shadow:0 0 0 8px rgba(255,122,136,0)}}' +
      '.cb-callbar{display:flex;align-items:center;gap:10px;padding:8px 14px;background:rgba(98,227,232,.1);border-bottom:1px solid var(--line)}' +
      '.cb-callbar[hidden]{display:none}' +
      '.cb-callstat{flex:1;min-width:0;font-size:.85rem;color:var(--cyan);overflow-wrap:anywhere}' +
      '.cb-wave{display:inline-flex;align-items:center;gap:3px;height:22px}' +
      '.cb-wave i{width:4px;height:6px;border-radius:2px;background:var(--cyan);display:block}' +
      '.cb-callbar.live .cb-wave i{animation:cbWave .9s ease-in-out infinite}' +
      '.cb-callbar.live .cb-wave i:nth-child(2){animation-delay:.15s}.cb-callbar.live .cb-wave i:nth-child(3){animation-delay:.3s}.cb-callbar.live .cb-wave i:nth-child(4){animation-delay:.45s}' +
      '@keyframes cbWave{0%,100%{height:6px}50%{height:20px}}' +
      '.cb-callbar .cb-act{flex:none}' +
      '@media (prefers-reduced-motion:reduce){.cb-mic.on,.cb-callbar.live .cb-wave i{animation:none}}';
    document.head.appendChild(st);
  }

  function scroll() { log.scrollTop = log.scrollHeight; }
  function addMsg(text, who) { var m = mk('div', 'cb-msg ' + who, text); log.appendChild(m); scroll(); return m; }
  function addActs(actions) {
    if (!actions || !actions.length) return;
    var box = mk('div', 'cb-acts');
    actions.forEach(function (a) {
      var b = mk('button', 'cb-act' + (a.primary ? ' primary' : ''), a.label); b.type = 'button';
      b.addEventListener('click', function () { doAction(a); });
      box.appendChild(b);
    });
    log.appendChild(box); scroll();
  }
  function doAction(a) {
    if (a.type === 'ask') send(a.value, { shown: a.label });
    else if (a.type === 'go') { if (CMB().go) CMB().go(a.value); if (window.innerWidth < 640) toggle(false); }
    else if (a.type === 'add') {
      var p = pById(a.value);
      if (p && CMB().addToCart) { CMB().addToCart(a.value); botSay(R('Đã thêm ' + p.name + ' vào giỏ hàng rồi nha! 🛒', [A('Mở giỏ hàng', 'go', 'gio-hang', true), A('Gợi ý thêm', 'ask', 'gợi ý đồ uống')]), { delay: 250 }); }
    }
  }

  function botSay(r, o) {
    o = o || {}; busy = true;
    var t = mk('div', 'cb-msg bot'); t.innerHTML = '<span class="cb-typing" aria-label="Trợ lý đang soạn câu trả lời"><i></i><i></i><i></i></span>';
    log.appendChild(t); scroll();
    setTimeout(function () {
      t.textContent = r.text; hist.push({ role: 'bot', text: r.text }); addActs(r.actions); scroll(); busy = false;
      if (o.speak) speak(r.text, function () { if (callOn && !o.noListen) startListen(); });
      else if (callOn && !o.noListen) startListen();
      refreshUi();
    }, o.delay == null ? 450 : o.delay);
  }

  function send(raw, o) {
    o = o || {};
    raw = String(raw || '').trim().slice(0, 300);
    if (!raw || busy) return;
    stopListen(); stopSpeaking();
    addMsg(o.shown || raw, 'me'); hist.push({ role: 'user', text: raw });
    if (callOn && /cup may|tat may|ket thuc cuoc goi|tam biet|\bbye\b|thoi nhe|dung may/.test(norm(raw))) {
      botSay(R('Tạm biệt bạn nhé! Nhớ ghé quán vuốt mèo nha, meo meo! 👋🐾'), { speak: true, noListen: true, delay: 300 });
      setTimeout(function () { endCall(); }, 400);
      return;
    }
    botSay(route(raw), { speak: !!(o.voice || callOn || ttsOn) });
  }

  /* nhận giọng nói */
  function startListen() {
    if (!SR || listening || speaking || busy) return;
    var finalText = '', err = '', r;
    try { r = new SR(); } catch (e) { return; }
    rec = r; r.lang = 'vi-VN'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    r.onstart = function () { listening = true; input.placeholder = 'Đang nghe bạn nói…'; refreshUi(); };
    r.onresult = function (e) {
      var t = '';
      for (var i = e.resultIndex; i < e.results.length; i++) { t += e.results[i][0].transcript; if (e.results[i].isFinal) finalText = t; }
      input.value = t; if (callStat && callOn) callStat.textContent = 'Bạn: ' + t;
    };
    r.onerror = function (e) { err = e.error || 'error'; };
    r.onend = function () {
      listening = false; input.placeholder = 'Nhắn cho trợ lý…'; refreshUi();
      if (rec !== r) return; rec = null;
      var text = finalText.trim(); input.value = '';
      if (text) { silentRounds = 0; send(text, { voice: true }); return; }
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        endCall(true); botSay(R('Mình chưa được phép dùng micro. Bạn bấm vào biểu tượng ổ khóa trên thanh địa chỉ, cho phép micro rồi thử lại nhé. Chạy trên https hoặc localhost mới dùng được micro.'), { noListen: true }); return;
      }
      if (err === 'network' || err === 'audio-capture' || err === 'language-not-supported') {
        endCall(true); botSay(R('Mình nghe không được lúc này (' + err + '). Bạn kiểm tra micro, mạng hoặc dùng Chrome/Edge rồi thử lại, hoặc cứ gõ chữ với mình nhé!'), { noListen: true }); return;
      }
      if (callOn) {
        silentRounds++;
        if (silentRounds >= 3) { botSay(R('Mình không nghe thấy gì nên mình cúp máy nhé. Cần gì bạn gọi lại mình nha! 🐱'), { speak: true, noListen: true }); setTimeout(endCall, 300); }
        else botSay(R(pick('still', ['Alô, bạn còn đó không? Mình đang vểnh tai nghe nè!', 'Mình chưa nghe rõ, bạn nói lại giúp mình nhé?'])), { speak: true, delay: 150 });
      } else botSay(R('Mình chưa nghe rõ, bạn bấm micro nói lại hoặc gõ chữ giúp mình nhé! 🎤'), { delay: 150 });
    };
    try { r.start(); } catch (e) { rec = null; }
  }
  function stopListen() { if (rec) { var r = rec; rec = null; try { r.abort(); } catch (e) { /* bỏ qua */ } } listening = false; input && (input.placeholder = 'Nhắn cho trợ lý…'); refreshUi(); }

  function noVoiceMsg() { botSay(R('Trình duyệt của bạn chưa hỗ trợ nhận giọng nói. Bạn thử Chrome hoặc Edge, chạy trên https hoặc localhost nhé. Mình vẫn có thể đọc to câu trả lời nếu bạn bật nút loa! 🔈'), { noListen: true, delay: 200 }); }
  function startCall() {
    if (!SR) { noVoiceMsg(); return; }
    if (!open) toggle(true);
    callOn = true; silentRounds = 0; stopListen(); stopSpeaking(); refreshUi();
    botSay(R('Alô alô! Trợ lý Mèo Béo nghe máy đây. Bạn cần hỏi gì nào? Cứ nói tự nhiên nhé, muốn dừng thì nói "cúp máy".'), { speak: true, delay: 250 });
  }
  function endCall(silent) {
    callOn = false; stopListen(); stopSpeaking(); refreshUi();
    if (!silent) addMsg('📞 Cuộc gọi đã kết thúc.', 'bot');
  }
  function onMicClick() {
    if (!SR) { noVoiceMsg(); return; }
    if (listening) { stopListen(); return; }
    stopSpeaking(); voiceTurn = true; startListen();
  }

  function refreshUi() {
    if (!built) return;
    micBtn.classList.toggle('on', listening);
    micBtn.setAttribute('aria-pressed', String(listening));
    micBtn.setAttribute('aria-label', listening ? 'Dừng nghe' : 'Nói với trợ lý');
    callBtn.setAttribute('aria-pressed', String(callOn));
    callBtn.setAttribute('aria-label', callOn ? 'Cúp máy' : 'Gọi cho Trợ lý Mèo Béo');
    spkBtn.setAttribute('aria-pressed', String(ttsOn));
    spkBtn.innerHTML = ttsOn ? ICON.spkOn : ICON.spkOff;
    spkBtn.setAttribute('aria-label', ttsOn ? 'Tắt đọc to câu trả lời' : 'Bật đọc to câu trả lời');
    callBar.hidden = !callOn;
    callBar.classList.toggle('live', callOn && (listening || speaking));
    if (callOn && !(listening && input.value)) callStat.textContent = speaking ? 'Trợ lý Mèo Béo đang nói…' : (listening ? 'Đang nghe bạn nói…' : 'Đang chuẩn bị…');
  }

  function build() {
    injectStyle();
    ['cb-fab', 'cb-panel'].forEach(function (id) { var e = document.getElementById(id); if (e) e.remove(); }); /* thay bot cũ nếu còn */
    fab = mk('button', 'cb-fab'); fab.type = 'button'; fab.id = 'cb-fab';
    fab.setAttribute('aria-label', 'Mở trợ lý chatbot'); fab.setAttribute('aria-expanded', 'false'); fab.setAttribute('aria-controls', 'cb-panel');
    fab.innerHTML = ICON.chat + '<span class="cb-ping" id="cb-ping"></span>';
    panel = mk('div', 'cb-panel'); panel.id = 'cb-panel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Trợ lý Mèo Béo');
    panel.innerHTML =
      '<div class="cb-head"><div class="cb-av"><svg viewBox="0 0 200 200" aria-hidden="true"><use href="#astro"/></svg></div>' +
      '<div class="cb-title"><b>Trợ lý Mèo Béo</b><small>Hỏi món, chơi với mèo, đặt hàng · gõ hoặc nói</small></div>' +
      '<button class="icon-btn" type="button" id="cb-call" aria-pressed="false" aria-label="Gọi cho Trợ lý Mèo Béo">' + ICON.phone + '</button>' +
      '<button class="icon-btn" type="button" id="cb-spk" aria-pressed="false" aria-label="Bật đọc to câu trả lời">' + ICON.spkOff + '</button>' +
      '<button class="icon-btn" type="button" id="cb-close" aria-label="Đóng trợ lý">' + ICON.close + '</button></div>' +
      '<div class="cb-callbar" id="cb-callbar" hidden><span class="cb-wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="cb-callstat" id="cb-callstat" role="status" aria-live="polite"></span><button class="cb-act primary" type="button" id="cb-hang">Cúp máy</button></div>' +
      '<div class="cb-log" id="cb-log" role="log" aria-live="polite"></div><div class="cb-quick" id="cb-quick"></div>' +
      '<form class="cb-form" id="cb-form" autocomplete="off"><button class="icon-btn cb-mic" type="button" id="cb-mic" aria-pressed="false" aria-label="Nói với trợ lý">' + ICON.mic + '</button>' +
      '<input id="cb-input" type="text" maxlength="300" placeholder="Nhắn cho trợ lý…" aria-label="Tin nhắn cho trợ lý"><button class="btn" type="submit">Gửi</button></form>';
    document.body.appendChild(panel); document.body.appendChild(fab);
    log = $('#cb-log'); input = $('#cb-input'); micBtn = $('#cb-mic'); callBtn = $('#cb-call'); spkBtn = $('#cb-spk'); callBar = $('#cb-callbar'); callStat = $('#cb-callstat');
    built = true;
    ['Giờ mở cửa', 'Thực đơn', 'Gợi ý đồ uống', 'Chơi với mèo', 'Mèo ăn gì?', 'Hoàn tiền', 'Khiếu nại', 'Câu hỏi mẫu', 'Nội quy', 'Đồ lưu niệm', 'Kể chuyện cười'].forEach(function (s) {
      var b = mk('button', null, s); b.type = 'button'; b.addEventListener('click', function () { send(s); }); $('#cb-quick').appendChild(b);
    });
    fab.addEventListener('click', function () { toggle(!open); });
    $('#cb-close').addEventListener('click', function () { toggle(false); fab.focus(); });
    callBtn.addEventListener('click', function () { if (callOn) endCall(); else startCall(); });
    $('#cb-hang').addEventListener('click', function () { endCall(); });
    spkBtn.addEventListener('click', function () { ttsOn = !ttsOn; lsSet('cmb-bot-tts', ttsOn ? '1' : '0'); if (!ttsOn) stopSpeaking(); refreshUi(); });
    micBtn.addEventListener('click', onMicClick);
    $('#cb-form').addEventListener('submit', function (e) { e.preventDefault(); var v = input.value; input.value = ''; send(v); });
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { toggle(false); fab.focus(); } });
    window.addEventListener('pagehide', function () { endCall(true); });
    if (!SR) { micBtn.title = 'Trình duyệt chưa hỗ trợ nhận giọng nói'; callBtn.title = 'Trình duyệt chưa hỗ trợ nhận giọng nói'; }
    refreshUi();
    botSay(R('Chào bạn! Mình là Trợ lý Mèo Béo 🐾, nhân viên ảo tròn trịa của quán. Bạn muốn hỏi menu, cách chơi với mèo hay mua đồ lưu niệm? Gõ chữ, bấm micro 🎤 hoặc bấm nút điện thoại 📞 để nói chuyện với mình nhé!', MORE), { delay: 300 });
  }
  function toggle(o) {
    open = !!o; panel.hidden = !open;
    fab.setAttribute('aria-expanded', String(open)); fab.setAttribute('aria-label', open ? 'Đóng trợ lý chatbot' : 'Mở trợ lý chatbot');
    var ping = $('#cb-ping'); if (ping && open) ping.hidden = true;
    if (open) setTimeout(function () { input.focus(); scroll(); }, 30);
    else { if (callOn) endCall(); else { stopListen(); stopSpeaking(); } }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
