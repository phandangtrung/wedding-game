// Hộp thoại dưới màn hình: avatar, tên, chữ chạy từng ký tự, ▼ nhấp nháy.
// Chạm (bất kỳ đâu) / Space / Enter: đang chạy chữ → hiện hết; đã hiện hết → câu kế.
// Không bấm gì: hiện hết câu một lúc thì tự sang câu kế (câu cuối thì tự đóng).
// Đoạn đã xem rồi (lưu localStorage): có nút "Bỏ qua ›" để đóng luôn.
import { mountUI, setUIState, hasUIState } from './overlay.js';
import { reducedMotion } from '../game/fx/motion.js';
import { playSfx } from './sfx.js';
import './story.css';

const CHAR_MS = 32;
const OPEN_GUARD_MS = 180; // bỏ qua chạm/phím ngay lúc mở (chính cú bấm mở thoại)
/** Tự chuyển câu: chờ AUTO_BASE_MS + AUTO_PER_CHAR_MS × số ký tự (tối đa AUTO_MAX_MS) sau khi câu hiện hết. */
const AUTO_BASE_MS = 2200;
const AUTO_PER_CHAR_MS = 45;
const AUTO_MAX_MS = 7000;
const SEEN_KEY = 'wedding.seenDialogs';

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('vi', { granularity: 'grapheme' }) : null;
const graphemes = (text) => (segmenter ? [...segmenter.segment(text)].map((s) => s.segment) : Array.from(text));

let open = false;
export const isDialogOpen = () => open;

/** Đoạn thoại đã đọc hết (giữ qua các lần mở link). */
const seen = new Set(readSeen());
function readSeen() {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
  } catch {
    return [];
  }
}
function markSeen(id) {
  if (!id || seen.has(id)) return;
  seen.add(id);
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
  } catch {
    // chế độ riêng tư: chỉ nhớ trong phiên này
  }
}
export const hasSeenDialog = (id) => seen.has(id);

function build() {
  const layer = document.createElement('div');
  layer.className = 'story-layer dialog-layer';

  const box = document.createElement('div');
  box.className = 'dialog-box';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-live', 'polite');

  const avatar = document.createElement('img');
  avatar.className = 'dialog-box__avatar';
  avatar.alt = '';
  avatar.addEventListener('error', () => (avatar.hidden = true));

  const body = document.createElement('div');
  body.className = 'dialog-box__body';
  const name = document.createElement('div');
  name.className = 'dialog-box__name';
  const text = document.createElement('p');
  text.className = 'dialog-box__text';
  const next = document.createElement('span');
  next.className = 'dialog-box__next';
  next.textContent = '▼';
  next.setAttribute('aria-hidden', 'true');

  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'ctl ctl--pill ctl--skip dialog-box__skip';
  skip.textContent = 'Bỏ qua ›';
  skip.setAttribute('aria-label', 'Bỏ qua đoạn hội thoại');
  skip.hidden = true;

  body.append(name, text);
  box.append(avatar, body, next, skip);
  layer.append(box);
  return { layer, box, avatar, name, text, next, skip };
}

/**
 * Phát lần lượt các câu. lines: [{ speaker: { name, avatar }, text, ...data }] (text đã điền template).
 * id: mã đoạn thoại – đọc hết thì ghi nhớ, lần sau hiện nút "Bỏ qua ›".
 * onLine(line, index) gọi khi bắt đầu mỗi câu (đổi cảm xúc Mimi...). Trả về Promise khi đóng.
 */
export function playDialog(lines, { id, onLine } = {}) {
  if (!lines.length) return Promise.resolve();
  return new Promise((resolve) => {
    open = true;
    setUIState('is-modal', true);
    const ui = build();
    const unmount = mountUI(ui.layer);
    const openedAt = performance.now();
    let index = -1;
    let chars = [];
    let shown = 0;
    let timer = 0;
    let autoTimer = 0;
    ui.skip.hidden = !hasSeenDialog(id);

    const scheduleAuto = () => {
      clearTimeout(autoTimer);
      const wait = Math.min(AUTO_MAX_MS, AUTO_BASE_MS + chars.length * AUTO_PER_CHAR_MS);
      autoTimer = setTimeout(function tick() {
        // Đang xem thiệp / hộp xác nhận đang mở: chờ thêm
        if (hasUIState('is-suspended') || document.querySelector('.dialog-backdrop')) {
          autoTimer = setTimeout(tick, 1000);
          return;
        }
        next();
      }, wait);
    };

    const finishLine = () => {
      clearInterval(timer);
      shown = chars.length;
      ui.text.textContent = chars.join('');
      ui.next.hidden = false;
      scheduleAuto();
    };

    const showLine = (i) => {
      index = i;
      const line = lines[i];
      onLine?.(line, i);
      const { speaker = {} } = line;
      ui.name.textContent = speaker.name ?? '';
      ui.name.hidden = !speaker.name;
      if (speaker.avatar) {
        ui.avatar.hidden = false;
        if (ui.avatar.getAttribute('src') !== speaker.avatar) ui.avatar.src = speaker.avatar;
      } else {
        ui.avatar.hidden = true;
      }
      clearTimeout(autoTimer);
      chars = graphemes(line.text);
      shown = 0;
      ui.text.textContent = '';
      ui.next.hidden = true;
      if (reducedMotion()) return finishLine();
      timer = setInterval(() => {
        shown += 1;
        ui.text.textContent = chars.slice(0, shown).join('');
        if (shown % 2 === 0 && chars[shown - 1]?.trim()) playSfx('type'); // tiếng gõ nhẹ, cách 1 ký tự, bỏ dấu cách
        if (shown >= chars.length) finishLine();
      }, CHAR_MS);
    };

    const close = ({ completed }) => {
      clearInterval(timer);
      clearTimeout(autoTimer);
      if (completed) markSeen(id);
      ui.layer.removeEventListener('pointerdown', advance);
      window.removeEventListener('keydown', onKey, true);
      ui.box.classList.add('is-closing');
      setTimeout(unmount, 160);
      open = false;
      setUIState('is-modal', false);
      resolve();
    };

    function next() {
      if (index + 1 < lines.length) showLine(index + 1);
      else close({ completed: true });
    }

    function advance(e) {
      e?.preventDefault?.();
      if (performance.now() - openedAt < OPEN_GUARD_MS || hasUIState('is-suspended')) return;
      if (shown < chars.length) return finishLine();
      next();
    }

    function onKey(e) {
      if (!['Space', 'Enter', 'NumpadEnter'].includes(e.code) || hasUIState('is-suspended')) return;
      if (document.querySelector('.dialog-backdrop')) return; // hộp xác nhận "Xem thiệp" đang mở
      e.preventDefault();
      e.stopPropagation(); // không để controls bắt Space thành nút tương tác
      if (!e.repeat) advance();
    }

    // Nút Bỏ qua: không để cú chạm lọt xuống lớp nền (lớp nền = chạm để tiếp)
    ui.skip.addEventListener('pointerdown', (e) => e.stopPropagation());
    ui.skip.addEventListener('click', (e) => {
      e.stopPropagation();
      close({ completed: true });
    });

    ui.layer.addEventListener('pointerdown', advance);
    window.addEventListener('keydown', onKey, true);
    showLine(0);
  });
}
