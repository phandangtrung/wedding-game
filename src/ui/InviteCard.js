// Thiệp mời (DOM, bên phải màn Stage) + popup xác nhận tham dự (RSVP).
// Dữ liệu khách chỉ render bằng textContent. Thiệp theo side của khách; không có lời mời → không có nút Tham gia.
import wedding from '../data/wedding.json';
import { mountUI, setUIState } from './overlay.js';
import { state, hasInvite, markJoined, loadGuest } from '../state.js';
import { submitRsvp } from '../api.js';
import { fillTemplate } from '../game/template.js';
import { reducedMotion } from '../game/fx/motion.js';
import './invite.css';

const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const MAX_GUESTS = 5;
const MAX_WISH = 300;
const EVENT_HOURS = 3; // thời lượng tiệc trong file lịch

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function button(className, label, onClick) {
  const node = el('button', `invite-btn ${className}`, label);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

/** "YYYY-MM-DD" + "HH:mm" → Date theo giờ địa phương của máy. */
function eventDate({ date, time = '00:00' }) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
}

function formatWhen(event) {
  const at = eventDate(event);
  const dd = String(at.getDate()).padStart(2, '0');
  const mo = String(at.getMonth() + 1).padStart(2, '0');
  return `${event.time} · ${WEEKDAYS[at.getDay()]}, ${dd}/${mo}/${at.getFullYear()}`;
}

/** Tiệc cần hiện: theo side của khách; không biết side → các tiệc khác nhau của hai bên (trùng thì một). */
function eventsFor(side) {
  if (wedding.events[side]) return [wedding.events[side]];
  const seen = new Set();
  return Object.values(wedding.events).filter((e) => {
    const key = `${e.date} ${e.time} ${e.venue?.name} ${e.venue?.address}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function countdownText(event) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day = eventDate({ date: event.date });
  const days = Math.round((day - today) / 86400000);
  if (days > 0) return `Còn ${days} ngày nữa`;
  if (days === 0) return 'Hôm nay là ngày cưới!';
  return '';
}

const isSafeUrl = (url) => /^https:\/\//i.test(url ?? '');

// ---------- File lịch (.ics) ----------

const icsText = (text) => String(text ?? '').replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
const icsLocal = (date) =>
  `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}T` +
  `${String(date.getHours()).padStart(2, '0')}${String(date.getMinutes()).padStart(2, '0')}00`;

function downloadCalendar(event) {
  const start = eventDate(event);
  const end = new Date(start.getTime() + EVENT_HOURS * 3600000);
  const venue = [event.venue?.name, event.venue?.address].filter(Boolean).join(', ');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//wedding-invite//vi',
    'BEGIN:VEVENT',
    `UID:wedding-${event.date}-${event.time.replace(':', '')}@invite`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART;TZID=Asia/Ho_Chi_Minh:${icsLocal(start)}`,
    `DTEND;TZID=Asia/Ho_Chi_Minh:${icsLocal(end)}`,
    `SUMMARY:${icsText(`Tiệc cưới ${wedding.groom.name} & ${wedding.bride.name}`)}`,
    venue && `LOCATION:${icsText(venue)}`,
    isSafeUrl(event.venue?.mapUrl) && `URL:${event.venue.mapUrl}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = el('a');
  link.href = url;
  link.download = 'tiec-cuoi.ics';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Thiệp ----------

/**
 * Hiện thiệp. onJoined(): gửi RSVP thành công (scene ăn mừng); onReplay(): "Xem lại câu chuyện" (bỏ trống = ẩn nút).
 * Trả { destroy(), refresh() }.
 */
export function showInviteCard({ onJoined, onReplay } = {}) {
  const layer = el('div', 'invite-layer');
  const card = el('section', 'invite-card');
  card.setAttribute('aria-label', 'Thiệp mời');
  layer.append(card);
  const unmount = mountUI(layer);
  let rsvp = null;

  const render = () => {
    card.replaceChildren();
    const guest = hasInvite() ? state.guest : null;
    const events = eventsFor(guest?.side);

    card.append(el('p', 'invite-card__eyebrow', 'Trân trọng kính mời'));
    // Viết hoa xưng hô cho trang trọng: "Chị Julia"
    if (guest) card.append(el('p', 'invite-card__guest', fillTemplate('{Xung} {name}')));
    card.append(el('p', 'invite-card__lead', 'đến dự tiệc cưới của'));
    const couple = el('p', 'invite-card__couple');
    couple.append(
      el('span', 'invite-card__nowrap', wedding.groom.name),
      el('span', 'invite-card__heart', '❤'),
      el('span', 'invite-card__nowrap', wedding.bride.name),
    );
    card.append(couple);

    for (const event of events) {
      const box = el('div', 'invite-card__event');
      if (events.length > 1 || guest) box.append(el('p', 'invite-card__label', `Tiệc cưới ${event.label.toLowerCase()}`));
      const when = el('p', 'invite-card__when', formatWhen(event));
      if (wedding.isTentative) when.append(' ', el('span', 'invite-card__nowrap', '(dự kiến)'));
      box.append(when);
      const venueName = event.venue?.name || 'Địa điểm đang cập nhật';
      box.append(el('p', 'invite-card__venue', venueName));
      if (event.venue?.address) box.append(el('p', 'invite-card__address', event.venue.address));
      if (isSafeUrl(event.venue?.mapUrl)) {
        const map = el('a', 'invite-btn invite-btn--ghost invite-btn--small', 'Xem bản đồ ›');
        map.href = event.venue.mapUrl;
        map.target = '_blank';
        map.rel = 'noopener noreferrer';
        box.append(map);
      }
      card.append(box);
    }

    const countdown = countdownText(events[0]);
    if (countdown) card.append(el('p', 'invite-card__countdown', countdown));

    const actions = el('div', 'invite-card__actions');
    if (guest?.status === 'joined') {
      actions.append(el('p', 'invite-card__badge', '✓ Đã xác nhận tham dự'));
    } else if (guest) {
      actions.append(button('invite-btn--primary', 'Tham gia', () => openRsvp()));
    } else if (state.guestStatus === 'error') {
      actions.append(el('p', 'invite-card__notice', 'Chưa tải được thông tin lời mời.'));
      const retry = button('invite-btn--primary', 'Thử lại', async () => {
        retry.disabled = true;
        retry.textContent = 'Đang tải…';
        await loadGuest();
        render();
      });
      actions.append(retry);
    } else {
      actions.append(el('p', 'invite-card__notice', 'Vui lòng mở bằng link mời riêng để xác nhận tham dự.'));
    }
    const extra = el('div', 'invite-card__extra');
    extra.append(button('invite-btn--ghost invite-btn--small', 'Thêm vào lịch', () => downloadCalendar(events[0])));
    if (onReplay) extra.append(button('invite-btn--ghost invite-btn--small', 'Xem lại câu chuyện', onReplay));
    actions.append(extra);
    card.append(actions);
  };

  const openRsvp = () => {
    if (rsvp) return;
    rsvp = showRsvp({
      onClose: () => (rsvp = null),
      onDone: (joined) => {
        render();
        if (joined) onJoined?.();
      },
    });
  };

  render();
  requestAnimationFrame(() => layer.classList.add('is-open'));
  if (reducedMotion()) layer.classList.add('is-static');

  return {
    refresh: render,
    destroy() {
      rsvp?.close();
      unmount();
    },
  };
}

// ---------- RSVP ----------

function showRsvp({ onClose, onDone }) {
  setUIState('is-modal', true);
  const backdrop = el('div', 'dialog-backdrop invite-rsvp');
  const form = el('form', 'invite-rsvp__card');
  form.setAttribute('role', 'dialog');
  form.setAttribute('aria-modal', 'true');
  form.setAttribute('aria-label', 'Xác nhận tham dự');
  form.noValidate = true;

  form.append(el('h2', 'invite-rsvp__title', 'Xác nhận tham dự'));
  form.append(el('p', 'invite-rsvp__lead', fillTemplate('{Xung} {name} ơi, cho anh chị biết nhé!')));

  // Số người đi cùng
  let guests = 0;
  const stepper = el('div', 'invite-rsvp__row');
  stepper.append(el('span', 'invite-rsvp__label', 'Số người đi cùng'));
  const controls = el('div', 'invite-rsvp__stepper');
  const minus = button('invite-btn--round', '−', () => setGuests(guests - 1));
  const value = el('output', 'invite-rsvp__value', '0');
  const plus = button('invite-btn--round', '+', () => setGuests(guests + 1));
  minus.setAttribute('aria-label', 'Bớt một người');
  plus.setAttribute('aria-label', 'Thêm một người');
  controls.append(minus, value, plus);
  stepper.append(controls);
  const setGuests = (n) => {
    guests = Math.max(0, Math.min(MAX_GUESTS, n));
    value.textContent = String(guests);
    minus.disabled = guests === 0;
    plus.disabled = guests === MAX_GUESTS;
  };
  setGuests(0);
  form.append(stepper);

  // Lời chúc
  const wishLabel = el('label', 'invite-rsvp__label', 'Lời chúc gửi cô dâu chú rể (không bắt buộc)');
  const wish = el('textarea', 'invite-rsvp__wish');
  wish.id = 'rsvp-wish';
  wishLabel.htmlFor = wish.id;
  wish.maxLength = MAX_WISH;
  wish.rows = 3;
  wish.placeholder = 'Chúc anh chị trăm năm hạnh phúc…';
  const counter = el('span', 'invite-rsvp__counter', `0/${MAX_WISH}`);
  wish.addEventListener('input', () => (counter.textContent = `${wish.value.length}/${MAX_WISH}`));
  form.append(wishLabel, wish, counter);

  const error = el('p', 'invite-rsvp__error');
  error.setAttribute('role', 'alert');
  error.hidden = true;
  form.append(error);

  const actions = el('div', 'invite-rsvp__actions');
  const cancel = button('invite-btn--ghost', 'Để sau', () => close());
  const submit = el('button', 'invite-btn invite-btn--primary', 'Gửi xác nhận');
  submit.type = 'submit';
  actions.append(cancel, submit);
  form.append(actions);
  backdrop.append(form);
  const unmount = mountUI(backdrop);

  let busy = false;
  let closed = false;
  const close = () => {
    if (closed || busy) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    unmount();
    setUIState('is-modal', false);
    onClose();
  };
  const onKey = (e) => {
    if (e.code === 'Escape') {
      e.preventDefault();
      close();
    }
    e.stopPropagation(); // phím gõ trong form không đi tới game / hộp thoại
  };
  document.addEventListener('keydown', onKey, true);
  backdrop.addEventListener('pointerdown', (e) => e.target === backdrop && close());

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    busy = true;
    error.hidden = true;
    submit.disabled = cancel.disabled = true;
    submit.textContent = 'Đang gửi…';
    try {
      await submitRsvp({ code: state.code, guests, wish: wish.value });
      markJoined();
      busy = false;
      close();
      onDone(true);
    } catch (err) {
      busy = false;
      if (err?.code === 'already_joined') {
        markJoined();
        close();
        onDone(false);
        return;
      }
      error.textContent = err?.message ?? 'Có lỗi xảy ra, vui lòng thử lại nhé.';
      error.hidden = false;
      submit.disabled = cancel.disabled = false;
      submit.textContent = 'Thử lại';
    }
  });

  requestAnimationFrame(() => plus.focus({ preventScroll: true }));
  return { close };
}
