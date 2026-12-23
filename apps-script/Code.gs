/**
 * Wedding Invitation Game – backend (Google Apps Script Web App + Google Sheet + MailApp).
 *
 * Sheet tab `guests`, hàng 1 là tiêu đề. Cột được tìm THEO TÊN tiêu đề (không theo vị trí),
 * nên thêm cột riêng (vd. note) hay đổi thứ tự cột đều không sao:
 *   code | name | nickname | gender | honorific | side | status | guests | wish | joinedAt | inviteUrl
 *   - nickname: tên gọi ngắn để Mimi xưng hô (vd. "Vân" thay vì "Vũ Hà Thanh Vân"); trống → dùng name.
 *   - inviteUrl: link mời riêng, fillMissingCodes() tự điền từ SITE_URL + code → copy gửi khách.
 *
 * Script properties (Project Settings → Script properties) – KHÔNG hardcode trong code:
 *   ADMIN_EMAIL  email nhận báo khi có khách xác nhận (bỏ trống = không gửi mail)
 *   SITE_URL     địa chỉ thiệp, vd. https://thiep.example.com (để tạo cột inviteUrl)
 *   SHEET_ID     (tuỳ chọn) id Google Sheet; bỏ trống khi script gắn sẵn với Sheet (Extensions → Apps Script)
 *
 * API:
 *   GET  ?action=guest&code=XXXX  → { ok: true, guest: { name, gender, honorific, side, status } }
 *                                   (name = nickname nếu có, không thì name)
 *                                   sai / thiếu code → { ok: false, status: 404, error: "not_found" }
 *   POST body text/plain JSON { code, guests, wish }
 *        → { ok: true, status: "joined" } | { ok: false, status: 409, error: "already_joined" } | lỗi 400/404/503
 * Apps Script không đặt được HTTP status, nên mã lỗi nằm trong JSON (field status).
 *
 * Tiện ích chạy tay trong trình soạn thảo:
 *   setupSheet()        tạo tab + thêm các cột còn thiếu vào cuối (chạy lại an toàn, không xoá dữ liệu)
 *   fillMissingCodes()  sinh mã mời cho hàng chưa có code, status trống → pending, điền inviteUrl
 *   refreshInviteUrls() viết lại toàn bộ inviteUrl (khi đổi SITE_URL)
 */

var SHEET_NAME = 'guests';
var COLUMNS = ['code', 'name', 'nickname', 'gender', 'honorific', 'side', 'status', 'guests', 'wish', 'joinedAt', 'inviteUrl'];
var CODE_PATTERN = /^[A-Za-z0-9_-]{8,32}$/;
var MAX_GUESTS = 5;
var MAX_WISH = 300;
var HONORIFICS = ['anh', 'chị', 'cô', 'chú', 'bạn'];
var SIDES = ['nha_trai', 'nha_gai'];

// ---------- HTTP ----------

function doGet(e) {
  var params = (e && e.parameter) || {};
  if (params.action !== 'guest') return json_({ ok: false, status: 400, error: 'bad_request' });
  var found = findGuest_(params.code);
  if (!found) return json_({ ok: false, status: 404, error: 'not_found' });
  return json_({ ok: true, guest: publicGuest_(found.record) });
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, status: 400, error: 'bad_json' });
  }

  var guests = Number(body.guests);
  if (!Number.isInteger(guests) || guests < 0 || guests > MAX_GUESTS) {
    return json_({ ok: false, status: 400, error: 'invalid_guests' });
  }
  var wish = typeof body.wish === 'string' ? body.wish.trim() : '';
  if (wish.length > MAX_WISH) return json_({ ok: false, status: 400, error: 'wish_too_long' });

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return json_({ ok: false, status: 503, error: 'busy' });
  try {
    var found = findGuest_(body.code);
    if (!found) return json_({ ok: false, status: 404, error: 'not_found' });
    if (found.record.status === 'joined') return json_({ ok: false, status: 409, error: 'already_joined' });

    var joinedAt = new Date();
    var set = function (name, value) {
      found.sheet.getRange(found.row, found.cols[name]).setValue(value);
    };
    set('status', 'joined');
    set('guests', guests);
    // Chặn công thức: lời chúc bắt đầu bằng = + - @ sẽ bị Sheet hiểu là công thức
    set('wish', /^[=+\-@]/.test(wish) ? "'" + wish : wish);
    set('joinedAt', joinedAt);
    SpreadsheetApp.flush();

    notifyAdmin_(found.record, guests, wish, joinedAt);
    return json_({ ok: true, status: 'joined' });
  } finally {
    lock.releaseLock();
  }
}

// ---------- Sheet ----------

function getBook_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function getSheet_() {
  var sheet = getBook_().getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error('Không tìm thấy tab "' + SHEET_NAME + '" – chạy setupSheet() trước.');
  return sheet;
}

/** { tênCột: số thứ tự cột (từ 1) } theo hàng tiêu đề. Thiếu cột bắt buộc → báo chạy setupSheet(). */
function columns_(sheet) {
  var header = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
  var cols = {};
  header.forEach(function (title, i) {
    var key = String(title).trim();
    if (key && !cols[key]) cols[key] = i + 1;
  });
  var missing = COLUMNS.filter(function (name) {
    return !cols[name];
  });
  if (missing.length) throw new Error('Sheet thiếu cột: ' + missing.join(', ') + ' – chạy setupSheet() để thêm.');
  return cols;
}

/** Tìm đúng một hàng theo code (khớp chính xác). Trả { sheet, row, cols, record } hoặc null. */
function findGuest_(code) {
  code = typeof code === 'string' ? code.trim() : '';
  if (!CODE_PATTERN.test(code)) return null;
  var sheet = getSheet_();
  var cols = columns_(sheet);
  var last = sheet.getLastRow();
  if (last < 2) return null;
  var match = sheet
    .getRange(2, cols.code, last - 1, 1)
    .createTextFinder(code)
    .matchEntireCell(true)
    .matchCase(true)
    .findNext();
  if (!match) return null;
  var row = match.getRow();
  var values = sheet.getRange(row, 1, 1, sheet.getLastColumn()).getValues()[0];
  var record = {};
  COLUMNS.forEach(function (name) {
    record[name] = values[cols[name] - 1];
  });
  return { sheet: sheet, row: row, cols: cols, record: record };
}

/** Chỉ trả các trường khách cần để cá nhân hoá – không lộ họ tên đầy đủ, code, lời chúc, số người, thời gian. */
function publicGuest_(record) {
  var honorific = String(record.honorific || '').trim().toLowerCase();
  var side = String(record.side || '').trim();
  return {
    name: String(record.nickname || '').trim() || String(record.name || '').trim(),
    gender: String(record.gender || '').trim().toLowerCase() === 'female' ? 'female' : 'male',
    honorific: HONORIFICS.indexOf(honorific) >= 0 ? honorific : '',
    side: SIDES.indexOf(side) >= 0 ? side : '',
    status: record.status === 'joined' ? 'joined' : 'pending',
  };
}

function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- Mail ----------

function notifyAdmin_(record, guests, wish, joinedAt) {
  var to = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAIL');
  if (!to) return;
  var sideLabel = { nha_trai: 'Nhà trai', nha_gai: 'Nhà gái' }[record.side] || '';
  var lines = [
    'Có khách vừa xác nhận tham dự tiệc cưới.',
    '',
    'Tên: ' + record.name + (record.nickname ? ' (' + record.nickname + ')' : ''),
    'Bên: ' + sideLabel,
    'Số người đi cùng: ' + guests,
    'Lời chúc: ' + (wish || '(không có)'),
    'Thời gian: ' + Utilities.formatDate(joinedAt, 'Asia/Ho_Chi_Minh', 'HH:mm dd/MM/yyyy'),
  ];
  try {
    MailApp.sendEmail({ to: to, subject: '[Thiệp cưới] ' + record.name + ' xác nhận tham dự', body: lines.join('\n') });
  } catch (err) {
    console.error('Gửi mail thất bại: ' + err); // không làm hỏng RSVP vì lỗi mail
  }
}

// ---------- Tiện ích chạy tay ----------

/** Tạo tab `guests` (nếu chưa có) và thêm các cột còn thiếu vào cuối hàng tiêu đề. Không đụng tới dữ liệu đã có. */
function setupSheet() {
  var book = getBook_();
  var sheet = book.getSheetByName(SHEET_NAME) || book.insertSheet(SHEET_NAME);
  var lastCol = sheet.getLastColumn();
  var header = lastCol ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (t) {
    return String(t).trim();
  }) : [];
  var added = COLUMNS.filter(function (name) {
    return header.indexOf(name) < 0;
  });
  if (added.length) sheet.getRange(1, header.length + 1, 1, added.length).setValues([added]);
  sheet.getRange(1, 1, 1, sheet.getLastColumn()).setFontWeight('bold');
  sheet.setFrozenRows(1);
  var cols = columns_(sheet);
  sheet.getRange(2, cols.code, sheet.getMaxRows() - 1, 1).setNumberFormat('@'); // giữ code là chữ
  console.log(added.length ? 'Đã thêm cột: ' + added.join(', ') : 'Sheet đã đủ cột.');
}

/** Sinh mã mời ngẫu nhiên 10 ký tự cho các hàng có tên nhưng chưa có code; status trống → pending; điền inviteUrl còn trống. */
function fillMissingCodes() {
  writeCodesAndUrls_(false);
}

/** Viết lại inviteUrl cho mọi khách (dùng khi đổi SITE_URL). Không đổi mã mời. */
function refreshInviteUrls() {
  writeCodesAndUrls_(true);
}

function writeCodesAndUrls_(rewriteUrls) {
  var sheet = getSheet_();
  var cols = columns_(sheet);
  var last = sheet.getLastRow();
  if (last < 2) return console.log('Chưa có khách nào.');
  var site = String(PropertiesService.getScriptProperties().getProperty('SITE_URL') || '').trim().replace(/\/+$/, '');

  var read = function (name) {
    return sheet.getRange(2, cols[name], last - 1, 1).getValues();
  };
  var names = read('name');
  var codes = read('code');
  var statuses = read('status');
  var urls = read('inviteUrl');

  var used = {};
  codes.forEach(function (r) {
    if (r[0]) used[r[0]] = true;
  });
  var made = 0;
  var linked = 0;
  for (var i = 0; i < names.length; i++) {
    if (!String(names[i][0]).trim()) continue;
    if (!codes[i][0]) {
      var code;
      do code = randomCode_(10);
      while (used[code]);
      used[code] = true;
      codes[i][0] = code;
      made++;
    }
    if (!statuses[i][0]) statuses[i][0] = 'pending';
    if (site && (rewriteUrls || !urls[i][0])) {
      urls[i][0] = site + '/?code=' + encodeURIComponent(codes[i][0]);
      linked++;
    }
  }
  sheet.getRange(2, cols.code, last - 1, 1).setValues(codes);
  sheet.getRange(2, cols.status, last - 1, 1).setValues(statuses);
  sheet.getRange(2, cols.inviteUrl, last - 1, 1).setValues(urls);
  console.log('Đã tạo ' + made + ' mã mời, điền ' + linked + ' link mời.');
  if (!site) console.warn('Chưa có SITE_URL trong Script properties → chưa điền được cột inviteUrl.');
}

function randomCode_(length) {
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; // bỏ ký tự dễ nhầm (0/O, 1/l/I)
  var bytes = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var out = '';
  for (var i = 0; i < length; i++) out += chars.charAt(parseInt(bytes.slice(i * 2, i * 2 + 2), 16) % chars.length);
  return out;
}
