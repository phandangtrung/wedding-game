// Màn tải "Mimi chạy trên sợi chỉ đỏ" (nền đỏ sẫm cùng tông Gate, tiêu đề "Happy Wedding Day") (DOM + SVG, ảnh Mimi bản nhỏ ở public/assets/loader, ~15KB/ảnh).
// Sợi chỉ đỏ (tơ hồng) đi từ cuộn chỉ tới trái tim; phần chỉ đỏ đậm dài ra theo %, Mimi chạy ở đầu sợi chỉ
// (4 frame chạy đổi theo QUÃNG ĐƯỜNG như Actor, nghiêng theo độ dốc sợi chỉ), rơi tim nhỏ mỗi 10%.
// Chờ máy chủ (thông tin khách) → waiting(text): % nhích dần tới 97% để không trông như bị treo.
// Xong: Mimi tới trái tim, nhảy lên (mimi_jump), tim loé sáng + bung tim nhỏ, "Thiệp của Chị Lan đây rồi!",
// nút "Chạm để mở thiệp" (chạm đâu cũng được) = thao tác đầu tiên → nhạc nền vào ngay; meo + chuông, mờ dần sang Gate.
import { mountUI } from './overlay.js';
import { playSfx } from './sfx.js';
import { reducedMotion } from '../game/fx/motion.js';
import './invite.css'; // nút .invite-btn
import './thread-loader.css';

const IMG = (name) => `assets/loader/${name}.webp`;
const RUN = [1, 2, 3, 4].map((i) => IMG(`mimi_run_${i}`));
const JUMP = IMG('mimi_jump');

/** Toạ độ trong viewBox 1000×300 của sợi chỉ. Đầu = cuộn chỉ, cuối = mép trái trái tim. */
const VIEW = { w: 1000, h: 300 };
const THREAD = 'M 100 212 C 210 150, 300 250, 440 205 S 660 140, 790 196 S 852 198, 882 190';
const HEART = { x: 930, y: 184, size: 88 };
const SPOOL = { x: 70, y: 208, scale: 1.5 }; // tâm thân cuộn chỉ; sợi chỉ bắt đầu ở mép phải thân (x + 21 × scale)
const RUNNER = {
  stepUnits: 34, // đủ quãng đường (đơn vị viewBox) → sang frame chạy kế
  maxSpeed: 0.55, // % sợi chỉ mỗi giây tối đa (cho Mimi chạy kịp nhìn thấy)
  ease: 4,
  idleMs: 180, // đứng yên quá lâu → frame đứng (1)
  maxTilt: 14,
};
const CRAWL = { max: 0.97, everyMs: 120, rate: 0.06 };
const PETALS = 12;
const BURST = 10;
const OUTRO = { cheer: 450, fade: 700 };

const svgNS = 'http://www.w3.org/2000/svg';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function svgEl(tag, attrs) {
  const node = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Trái tim SVG (tâm cx, cy, rộng s). */
function heartPath(cx, cy, s) {
  const k = s / 100;
  const p = (x, y) => `${(cx + x * k).toFixed(1)} ${(cy + y * k).toFixed(1)}`;
  return `M ${p(0, 38)} C ${p(-12, 28)} ${p(-50, 4)} ${p(-50, -18)} C ${p(-50, -40)} ${p(-30, -50)} ${p(-16, -46)}`
    + ` C ${p(-8, -44)} ${p(-3, -38)} ${p(0, -32)} C ${p(3, -38)} ${p(8, -44)} ${p(16, -46)}`
    + ` C ${p(30, -50)} ${p(50, -40)} ${p(50, -18)} C ${p(50, 4)} ${p(12, 28)} ${p(0, 38)} Z`;
}

/** Sao 4 cánh nhỏ (lấp lánh quanh trái tim). */
function starPath(cx, cy, r) {
  const q = r * 0.28;
  return `M ${cx} ${cy - r} Q ${cx + q} ${cy - q} ${cx + r} ${cy} Q ${cx + q} ${cy + q} ${cx} ${cy + r}`
    + ` Q ${cx - q} ${cy + q} ${cx - r} ${cy} Q ${cx - q} ${cy - q} ${cx} ${cy - r} Z`;
}

function gradient(defs, tag, id, attrs, stops) {
  const g = svgEl(tag, { id, ...attrs });
  for (const [offset, color] of stops) g.append(svgEl('stop', { offset, 'stop-color': color }));
  defs.append(g);
}

/** Cuộn chỉ gỗ hoạt hình (nét viền nâu như ảnh chibi): 2 vành gỗ + thân chỉ đỏ quấn; phóng to SPOOL.scale quanh tâm thân. */
function buildSpool() {
  const { x, y } = SPOOL;
  const outer = svgEl('g', { class: 'thread__spool' });
  outer.style.transformOrigin = `${x}px ${y + 40 * SPOOL.scale}px`;
  const g = svgEl('g', { transform: `translate(${x} ${y}) scale(${SPOOL.scale}) translate(${-x} ${-y})` });
  outer.append(g);
  const flange = (cy) => {
    g.append(
      svgEl('ellipse', { cx: x, cy: cy + 5, rx: 30, ry: 10, fill: '#a8672f', class: 'thread__outline' }),
      svgEl('rect', { x: x - 30, y: cy, width: 60, height: 5, fill: '#a8672f' }),
      svgEl('ellipse', { cx: x, cy, rx: 30, ry: 10, fill: 'url(#thread-wood)', class: 'thread__outline' }),
    );
  };
  flange(y + 34); // vành dưới (vẽ trước, nằm sau thân)
  g.append(svgEl('rect', { x: x - 21, y: y - 34, width: 42, height: 70, rx: 3, fill: 'url(#thread-red)', class: 'thread__outline' }));
  for (let k = -24; k <= 26; k += 7) {
    g.append(svgEl('path', { d: `M ${x - 21} ${y + k} Q ${x} ${y + k + 5} ${x + 21} ${y + k}`, class: 'thread__wrap' }));
  }
  g.append(svgEl('rect', { x: x - 14, y: y - 30, width: 5, height: 60, rx: 2.5, class: 'thread__spool-gloss' }));
  flange(y - 39); // vành trên
  g.append(svgEl('ellipse', { cx: x, cy: y - 39, rx: 7, ry: 2.4, fill: '#6b3a1e' })); // lỗ trục
  return outer;
}

/** Trái tim kiểu phẳng có viền lệch: mảng màu lệch xuống phải, nét viền lệch lên trái (đứt 2 chỗ gần đáy trái),
 * vệt sáng cong trắng ở thuỳ trái. */
function buildHeart() {
  const { x, y, size } = HEART;
  const k = size / 100;
  const g = svgEl('g', { class: 'thread__heart' });
  g.style.transformOrigin = `${x}px ${y + 10 * k}px`;
  g.append(
    svgEl('path', { d: heartPath(x + 3.5 * k, y + 3 * k, size), fill: 'url(#thread-heart)' }),
    // pathLength 100 bắt đầu từ mũi tim, đi lên mép trái: vẽ 9 – hở 3 – nét 3 – hở 3 – vẽ phần còn lại
    svgEl('path', { d: heartPath(x - 2 * k, y - 2 * k, size), pathLength: 100, class: 'thread__heart-line' }),
    svgEl('path', { d: `M ${x - 38 * k} ${y - 20 * k} Q ${x - 38 * k} ${y - 38 * k} ${x - 21 * k} ${y - 40 * k}`, class: 'thread__heart-shine' }),
    svgEl('path', { d: `M ${x - 13 * k} ${y - 37.5 * k} L ${x - 10 * k} ${y - 35 * k}`, class: 'thread__heart-shine' }),
  );

  const stars = svgEl('g', { class: 'thread__stars' });
  [[x + 44 * k, y - 46 * k, 7], [x - 50 * k, y - 40 * k, 5], [x + 54 * k, y + 14 * k, 4.5]].forEach(([sx, sy, r], i) => {
    const star = svgEl('path', { d: starPath(sx, sy, r * k * 1.4), class: 'thread__star' });
    star.style.animationDelay = `${i * 0.5}s`;
    stars.append(star);
  });
  return { heart: g, stars };
}

function buildThread() {
  const svg = svgEl('svg', { class: 'thread__svg', viewBox: `0 0 ${VIEW.w} ${VIEW.h}`, 'aria-hidden': 'true' });
  const defs = svgEl('defs', {});
  gradient(defs, 'radialGradient', 'thread-heart', { cx: '36%', cy: '30%', r: '80%' }, [['0', '#ff8a9c'], ['0.5', '#f0324f'], ['1', '#b3102c']]);
  gradient(defs, 'linearGradient', 'thread-wood', { x1: '0', y1: '0', x2: '0', y2: '1' }, [['0', '#ffd9a3'], ['1', '#dc9a55']]);
  gradient(defs, 'linearGradient', 'thread-red', { x1: '0', y1: '0', x2: '1', y2: '0' }, [['0', '#b40f2b'], ['0.35', '#f03652'], ['1', '#a80c27']]);
  svg.append(defs);

  const track = svgEl('path', { d: THREAD, class: 'thread__track' });
  const line = svgEl('path', { d: THREAD, class: 'thread__line', pathLength: 100 });
  const shine = svgEl('path', { d: THREAD, class: 'thread__shine', pathLength: 100 });
  const { heart, stars } = buildHeart();
  svg.append(track, line, shine, buildSpool(), stars, heart);
  return { svg, track, line, shine };
}

export function createThreadLoader() {
  const root = el('div', 'tloader');
  root.setAttribute('role', 'status');

  const petals = el('div', 'tloader__petals');
  petals.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < PETALS; i++) {
    const petal = el('span', `tloader__petal${i % 3 === 0 ? ' is-pale' : ''}`);
    petal.style.setProperty('--x', `${(i * 83 + 7) % 100}%`);
    petal.style.setProperty('--delay', `${(-i * 1.3).toFixed(1)}s`);
    petal.style.setProperty('--dur', `${9 + (i % 4) * 2}s`);
    petal.style.setProperty('--drift', `${i % 2 ? 7 : -7}cqh`);
    petal.style.setProperty('--size', `${1.8 + (i % 3) * 0.5}cqh`);
    petals.append(petal);
  }

  const head = el('div', 'tloader__head');
  head.append(el('span', 'tloader__names', 'Happy Wedding Day'));

  const thread = el('div', 'thread');
  const { svg, track, line, shine } = buildThread();
  const hearts = el('div', 'thread__fx');
  const mimi = el('img', 'thread__mimi');
  mimi.alt = '';
  mimi.src = RUN[0];
  mimi.draggable = false;
  thread.append(svg, hearts, mimi);
  [...RUN, JUMP].forEach((src) => { new Image().src = src; }); // tải trước để đổi frame không nháy

  const status = el('p', 'tloader__status');
  const title = el('p', 'tloader__title');
  const openBtn = el('button', 'invite-btn invite-btn--primary tloader__open', 'Chạm để mở thiệp');
  openBtn.type = 'button';
  openBtn.hidden = true;

  const stage = el('div', 'tloader__stage');
  stage.append(head, thread, status, title, openBtn);
  root.append(petals, stage);
  const unmount = mountUI(root);
  requestAnimationFrame(() => root.classList.add('is-shown'));

  const still = reducedMotion();
  const total = track.getTotalLength();
  let target = 0;
  let shown = 0;
  let label = 'Mimi đang chạy đi lấy thiệp…';
  let crawl = null;
  let raf = 0;
  let last = performance.now();
  let dist = 0;
  let frame = 0;
  let idleFor = 0;
  let nextHeart = 0.1;
  let arrived = null; // resolve khi Mimi tới trái tim
  let finished = false;

  const pointAt = (t) => track.getPointAtLength(clamp(t, 0, 1) * total);
  const popHeart = (x, y) => {
    if (still) return;
    const h = el('span', 'thread__trail', '♥');
    h.style.left = `${(x / VIEW.w) * 100}%`;
    h.style.top = `${(y / VIEW.h) * 100}%`;
    hearts.append(h);
    h.addEventListener('animationend', () => h.remove(), { once: true });
  };

  const place = () => {
    const p = pointAt(shown);
    const a = pointAt(shown - 0.012);
    const b = pointAt(shown + 0.012);
    const tilt = clamp((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI, -RUNNER.maxTilt, RUNNER.maxTilt);
    mimi.style.left = `${(p.x / VIEW.w) * 100}%`;
    mimi.style.top = `${(p.y / VIEW.h) * 100}%`;
    mimi.style.setProperty('--tilt', `${finished ? 0 : tilt.toFixed(1)}deg`);
    mimi.style.setProperty('--lift', frame % 2 ? '-3%' : '0%');
    const pct = shown * 100;
    line.style.strokeDashoffset = String(100 - pct);
    shine.style.strokeDashoffset = String(100 - pct);
    if (!finished) status.textContent = `${label} ${Math.round(pct)}%`;
    while (shown >= nextHeart && nextHeart < 1) {
      popHeart(p.x, p.y);
      nextHeart += 0.1;
    }
  };

  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const diff = target - shown;
    const step = diff > 0 ? Math.min(diff * dt * RUNNER.ease + dt * 0.02, dt * RUNNER.maxSpeed, diff) : 0;
    shown += step;
    if (step > 0.00005) {
      idleFor = 0;
      dist += step * total;
      if (dist >= RUNNER.stepUnits) {
        dist %= RUNNER.stepUnits;
        frame = (frame + 1) % 4;
        mimi.src = RUN[frame];
      }
    } else if ((idleFor += dt * 1000) > RUNNER.idleMs && frame !== 0) {
      frame = 0;
      dist = 0;
      mimi.src = RUN[0];
    }
    place();
    if (arrived && shown >= 0.9995) {
      shown = 1;
      place();
      arrived();
      arrived = null;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  const setProgress = (value) => {
    target = Math.max(target, clamp(value, 0, 1));
  };
  const stopCrawl = () => {
    clearInterval(crawl);
    crawl = null;
  };

  const celebrate = () => {
    finished = true;
    frame = 0;
    mimi.src = JUMP;
    root.classList.add('is-ready');
    if (still) return;
    for (let i = 0; i < BURST; i++) {
      const h = el('span', 'thread__burst', '♥');
      const angle = (-Math.PI * (i + 0.5)) / BURST; // nửa vòng phía trên
      h.style.left = `${(HEART.x / VIEW.w) * 100}%`;
      h.style.top = `${(HEART.y / VIEW.h) * 100}%`;
      h.style.setProperty('--dx', `${(Math.cos(angle) * 9).toFixed(1)}cqh`);
      h.style.setProperty('--dy', `${(Math.sin(angle) * 9 - 2).toFixed(1)}cqh`);
      h.style.setProperty('--delay', `${(i % 3) * 40}ms`);
      hearts.append(h);
      h.addEventListener('animationend', () => h.remove(), { once: true });
    }
  };

  return {
    setProgress,

    /** Đang chờ việc không đo được % (máy chủ, font): đổi chữ + % nhích dần tới 97%. */
    waiting(text) {
      if (text) label = text;
      if (crawl) return;
      crawl = setInterval(() => {
        target += (CRAWL.max - target) * CRAWL.rate;
      }, CRAWL.everyMs);
    },

    /** Tải xong: Mimi chạy nốt tới trái tim → nhảy mừng, hiện tên người nhận + nút. Resolve khi khách chạm. */
    async ready({ label: to } = {}) {
      stopCrawl();
      setProgress(1);
      await new Promise((resolve) => { arrived = resolve; });
      celebrate();
      status.textContent = '';
      title.textContent = to ? `Thiệp của ${to} đây rồi!` : 'Thiệp đã sẵn sàng!';
      openBtn.hidden = false;
      return new Promise((resolve) => {
        let done = false;
        const tap = (e) => {
          e.preventDefault();
          if (done) return;
          done = true;
          root.removeEventListener('click', tap);
          resolve();
        };
        root.addEventListener('click', tap); // chạm đâu cũng được (nút nằm trong root)
        requestAnimationFrame(() => openBtn.focus({ preventScroll: true }));
      });
    },

    /** Meo + chuông, Mimi nhảy thêm cái nữa, mờ dần. onCardOut(): gọi khi bắt đầu mờ để scene kế hiện ra phía sau. */
    async open({ onCardOut } = {}) {
      openBtn.hidden = true;
      playSfx('meow');
      playSfx('chime', { volume: 0.8 });
      root.classList.add('is-cheer');
      if (!still) await wait(OUTRO.cheer);
      onCardOut?.();
      root.classList.add('is-gone');
      await wait(OUTRO.fade);
    },

    destroy() {
      stopCrawl();
      cancelAnimationFrame(raf);
      unmount();
    },
  };
}
