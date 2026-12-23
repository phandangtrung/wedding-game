// Mở link trong trình duyệt của Messenger / Facebook / Zalo / Instagram (webview trong app) → mời mở bằng trình duyệt thật.
//  - Android: tự chuyển sang Chrome bằng intent:// (1 lần mỗi phiên; không có Chrome → browser_fallback_url ở lại trang này).
//  - iPhone: không ép được (Meta chặn x-safari-https) → banner hướng dẫn "⋯ → Mở trong Safari" + nút thử mở Safari + sao chép link.
// Game vẫn chơi được trong webview (màn dọc đã tự xoay ngang), nên banner luôn có nút "Xem luôn ở đây".
// Banner gắn vào body, KHÔNG nằm trong #app: khung game bị xoay khi màn dọc, còn hướng dẫn phải đọc theo hướng cầm máy thật.
import { IS_DEBUG } from '../game/config.js';
import './inapp.css';

const IN_APP_UA = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|Messenger|Instagram|Zalo|Line\//i;
const TRIED_KEY = 'wedding.iabRedirect';

const forced = () => IS_DEBUG && new URLSearchParams(window.location.search).get('iab'); // thử: ?iab=android | ?iab=ios

function platform() {
  const test = forced();
  if (test) return test === 'ios' ? 'ios' : 'android';
  const ua = navigator.userAgent;
  if (!IN_APP_UA.test(ua)) return null;
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  return null;
}

function androidIntentUrl() {
  const { host, pathname, search, hash, href } = window.location;
  return `intent://${host}${pathname}${search}${hash}#Intent;scheme=https;package=com.android.chrome;`
    + `S.browser_fallback_url=${encodeURIComponent(href)};end`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

async function copyLink(button) {
  const url = window.location.href;
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // webview chặn clipboard API → cách cũ
    const input = el('textarea');
    input.value = url;
    input.setAttribute('readonly', '');
    input.style.cssText = 'position:fixed;opacity:0';
    document.body.append(input);
    input.select();
    document.execCommand?.('copy');
    input.remove();
  }
  button.textContent = 'Đã sao chép ✓';
}

function showBanner(os) {
  const banner = el('div', 'iab');
  banner.setAttribute('role', 'dialog');
  banner.setAttribute('aria-label', 'Mở bằng trình duyệt');

  const text = el('p', 'iab__text');
  text.append(el('strong', null, 'Mở bằng trình duyệt để xem trọn vẹn nhé!'));
  const hint = os === 'ios'
    ? 'Bấm ⋯ ở góc màn hình → "Mở trong Safari" (hoặc "Mở bằng trình duyệt").'
    : 'Bấm nút bên dưới, hoặc ⋮ ở góc màn hình → "Mở bằng trình duyệt".';
  text.append(el('span', null, hint));

  const actions = el('div', 'iab__actions');
  const open = el('a', 'iab__btn iab__btn--primary', os === 'ios' ? 'Mở bằng Safari' : 'Mở bằng Chrome');
  open.href = os === 'ios' ? `x-safari-${window.location.href}` : androidIntentUrl();
  actions.append(open);
  if (os === 'ios') {
    const copy = el('button', 'iab__btn', 'Sao chép link');
    copy.type = 'button';
    copy.addEventListener('click', () => copyLink(copy));
    actions.append(copy);
  }
  const stay = el('button', 'iab__btn iab__btn--ghost', 'Xem luôn ở đây');
  stay.type = 'button';
  stay.addEventListener('click', () => banner.remove());
  actions.append(stay);

  banner.append(text, actions);
  // Chạm vào banner không được tính là "chạm để mở thiệp" / không tới game
  for (const type of ['pointerdown', 'pointerup', 'click', 'touchend']) {
    banner.addEventListener(type, (e) => e.stopPropagation());
  }
  document.body.append(banner);
}

export function initInAppBrowser() {
  const os = platform();
  if (!os) return;
  if (os === 'android' && !forced()) {
    // Tự chuyển 1 lần; nếu app chặn hoặc không có Chrome thì vẫn ở đây với banner
    let tried = false;
    try {
      tried = sessionStorage.getItem(TRIED_KEY) === '1';
      sessionStorage.setItem(TRIED_KEY, '1');
    } catch {
      tried = true; // không lưu được cờ → không tự chuyển (tránh lặp)
    }
    if (!tried) window.location.href = androidIntentUrl();
  }
  showBanner(os);
}
