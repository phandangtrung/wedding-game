// Ch4 – Lễ cưới. Gian đỏ, Song Hỷ (ảnh far), bàn thờ + bàn lễ (ảnh mid), đèn lồng treo đung đưa lệch pha.
// 4 mâm quả phủ khăn đỏ đặt trên bàn. Nói chuyện xong với Mimi lần đầu → các mâm TỰ mở lần lượt: khăn trượt lên + mờ,
// lộ mâm đã mở, nảy + hạt vàng. Mâm còn phủ khăn không tương tác được; mở rồi lại gần → "Xem mâm quả" → Mimi kể về mâm đó.
// KHÔNG bắt buộc mở hết: nói chuyện với Mimi xong là đi tiếp được sang tiệc cưới (Stage).
// Anh Trung & chị Thuý đứng trước bàn thờ giữa gian.
import Phaser from 'phaser';
import { pulse, idleBreath, reducedMotion } from '../fx/motion.js';
import { getSceneStory } from '../triggers.js';
import { sparkle, burst, softGlow } from '../fx/particles.js';
import StoryScene, { DEPTH } from './StoryScene.js';
import { playSfx } from '../../ui/sfx.js';

/**
 * Mâm (ảnh 342×256): width = bề rộng hiển thị, topY = chỗ đặt đáy mâm tính từ mặt đất,
 * bottom = đáy mâm trong ảnh (đo phần không trong suốt; ảnh lạ dùng TRAY.bottom).
 * Ảnh mid 1728×576 (×1.25 trong game): mặt khăn bàn lễ ở y 375–392 ảnh → 469–490 game, mặt đất 619;
 * đặt đáy mâm gần mép trước mặt bàn (y 488 game) để mâm nằm hẳn trên bàn.
 * Tâm 4 bàn: x 333 / 627 / 1101 / 1394 ảnh → 416 / 784 / 1376 / 1743 game (x của trigger tray_1..4 trong story.json).
 */
const TRAY = { width: 200, topY: 131, bottom: 0.84, lift: 46 };
const TRAY_BOTTOM = { tray_closed: 0.793, tray_trau_cau: 0.832, tray_banh_phu_the: 0.859, tray_tra_mut: 0.871, tray_ruou: 0.867 };
/** Hệ số co riêng từng ảnh mâm mở cho các mâm trông to bằng nhau (mâm rượu vẽ vành rộng ~226px/342 so với ~190 của mâm khác). */
const TRAY_SCALE = { tray_ruou: 0.86 };
/** Tự mở mâm (sau thoại Mimi đầu tiên): các mâm lần lượt mở cách nhau staggerMs. */
const OPEN_ALL = { staggerMs: 260 };
/** Đèn lồng treo từ mép trên (ảnh 192×256, móc ở 7% trên cùng). */
const LANTERN = { height: 177, hook: 0.07, swayDeg: 5, xs: [216, 666, 1526, 1976] }; // cao 177 (= 1.5× bản đầu); 4 đèn đối xứng quanh bàn thờ (tâm bàn thờ nhìn thấy ≈ x 1096), bỏ đèn giữa để không che Song Hỷ
/** Cô dâu chú rể trước bàn thờ giữa gian (x: options.coupleX trong story.json). */
const COUPLE = { gap: 64, height: { groom: 232, bride: 222 } };
/**
 * Phu thê giao bái: mỗi người 2 ảnh (384×512) – 1 đứng quay sang nhau, 2 cúi đầu. Không có đủ 4 ảnh → dùng *_idle.
 * feet = tâm bàn chân theo chiều ngang ảnh [đứng, cúi] (đo phần không trong suốt) để đổi tư thế không bị xê dịch;
 * bottom = đáy bàn chân, figure = chiều cao người / chiều cao ảnh (tư thế đứng).
 * Nhịp: đứng waitMs → cúi (đổi ảnh + nghiêng nhẹ về phía nhau, cô dâu chậm hơn lag) → giữ holdMs (tim bay lên) → đứng dậy.
 */
const BOW = {
  people: {
    groom: { side: -1, frames: ['groom_bow_1', 'groom_bow_2'], feet: [0.501, 0.448] },
    bride: { side: 1, frames: ['bride_bow_1', 'bride_bow_2'], feet: [0.518, 0.518] },
  },
  bottom: 0.938,
  figure: 0.855,
  offset: 80, // khoảng cách từ giữa bàn thờ tới mỗi người (đủ để lúc cúi hai đầu không đè nhau)
  firstMs: 1500,
  waitMs: 3200,
  downMs: 450,
  holdMs: 1300,
  upMs: 520,
  swapMs: 160,
  tilt: 3, // độ nghiêng thêm khi cúi (về phía người kia)
  lag: 140,
};

export default class CeremonyScene extends StoryScene {
  constructor() {
    super('Ceremony', {
      layers: {
        // far: tường gian đỏ ngay sau bàn → trôi cùng mid (factor 1) để Song Hỷ luôn thẳng bàn thờ (cùng x 850 trong ảnh);
        // mờ nhẹ cho tách lớp
        far: { factor: 1, blur: 1.5 },
        // mid: sàn + 4 bàn lễ (mặt bàn trống, mâm đặt bằng code) + bàn thờ giữa + cửa sang tiệc bên phải
        // near: tắt (đã thử lớp hoa sát mép dưới – không hợp). Bật lại: { visible: true, factor: 1.15, cropBottom: 0.22 }
      },
      sky: [0x5a0e1a, 0x8a1c26],
    });
  }

  create() {
    this.trays = new Map();
    this.opened = new Set();
    super.create();
  }

  createProps(triggers) {
    for (const item of triggers) if (item.action === 'tray') this.addTray(item);
    this.addLanterns();
    const { options } = getSceneStory(this.scene.key);
    if (options.coupleX) this.addCouple(options.coupleX);
  }

  // ---------- Mâm quả ----------

  addTray(item) {
    const y = this.ground - TRAY.topY;
    const holder = this.add.container(item.x, y).setDepth(DEPTH.props);
    const glow = softGlow(this, 0, -40, 300, 190).setAlpha(0);
    const openKey = this.ensureTrayTexture(item.tray);
    const open = this.add.image(0, 0, openKey).setOrigin(0.5, TRAY_BOTTOM[openKey] ?? TRAY.bottom).setAlpha(0);
    open.setScale((TRAY.width / open.width) * (TRAY_SCALE[openKey] ?? 1));
    const closedKey = this.textures.exists('tray_closed') ? 'tray_closed' : openKey;
    const closed = this.add.image(0, 0, closedKey).setOrigin(0.5, TRAY_BOTTOM[closedKey] ?? TRAY.bottom);
    closed.setScale(TRAY.width / closed.width);
    holder.add([glow, open, closed]);
    const twinkle = sparkle(this, item.x, y - 50, { count: 3, spread: 70, depth: DEPTH.props + 0.1, size: 0.45 });
    this.trays.set(item.id, { holder, glow, open, closed, twinkle });
  }

  /** Thiếu ảnh mâm đã mở (vd. tray_ruou chưa có): vẽ tạm mâm đỏ + vài chai rượu bằng code. */
  ensureTrayTexture(key) {
    if (this.textures.exists(key)) return key;
    const fallback = `${key}_placeholder`;
    if (this.textures.exists(fallback)) return fallback;
    const g = this.make.graphics({ add: false });
    g.fillStyle(0x9e0f22).fillEllipse(171, 190, 250, 70);
    g.fillStyle(0xc8102e).fillEllipse(171, 178, 240, 62);
    g.lineStyle(4, 0xe8b04b).strokeEllipse(171, 178, 240, 62);
    for (const [x, h] of [[120, 92], [171, 108], [222, 92]]) {
      g.fillStyle(0x7a1020).fillRoundedRect(x - 17, 178 - h, 34, h, 10);
      g.fillStyle(0x7a1020).fillRect(x - 6, 178 - h - 26, 12, 30);
      g.fillStyle(0xe8b04b).fillRect(x - 8, 178 - h - 30, 16, 8);
      g.fillStyle(0xfff4dc).fillRoundedRect(x - 12, 178 - h * 0.6, 24, 26, 4);
      g.fillStyle(0xc8102e).fillCircle(x, 178 - h * 0.6 + 13, 7);
    }
    g.generateTexture(fallback, 342, 256);
    g.destroy();
    return fallback;
  }

  /** Mở khăn: khăn trượt lên + mờ, mâm đã mở hiện ra, nảy + hạt vàng. */
  openTray(item, { silent = false } = {}) {
    const tray = this.trays.get(item.id);
    if (!tray) return;
    this.opened.add(item.id);
    tray.twinkle.setVisible(false);
    if (!silent) playSfx('chime');
    const quick = reducedMotion();
    this.tweens.add({ targets: tray.closed, y: -TRAY.lift, alpha: 0, duration: quick ? 150 : 500, ease: 'Sine.in' });
    this.tweens.add({ targets: tray.open, alpha: 1, duration: quick ? 150 : 320, delay: quick ? 0 : 180 });
    if (!quick) {
      const scale = tray.open.scale;
      this.tweens.add({
        targets: tray.open,
        scale: scale * 1.12,
        duration: 180,
        delay: 380,
        yoyo: true,
        ease: 'Back.out',
      });
    }
    this.time.delayedCall(quick ? 0 : 400, () => burst(this, item.x, tray.holder.y - 50, { depth: DEPTH.props + 0.2 }));
  }

  // ---------- Đèn lồng, cô dâu chú rể ----------

  addLanterns() {
    if (!this.textures.exists('lantern')) return;
    LANTERN.xs.forEach((x, i) => {
      const lantern = this.add.image(x, -6, 'lantern').setOrigin(0.5, LANTERN.hook).setDepth(DEPTH.props - 0.2);
      lantern.setScale(LANTERN.height / lantern.height);
      if (!reducedMotion()) {
        // lệch pha: mỗi đèn bắt đầu ở góc khác nhau, chu kỳ hơi khác nhau
        lantern.setAngle(Math.sin(i * 1.7) * LANTERN.swayDeg);
        this.tweens.add({
          targets: lantern,
          angle: { from: -LANTERN.swayDeg, to: LANTERN.swayDeg },
          duration: 2200 + i * 170,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.inOut',
          delay: i * 330,
        });
      }
    });
  }

  addCouple(x) {
    const frames = Object.values(BOW.people).flatMap((p) => p.frames);
    if (frames.every((key) => this.textures.exists(key))) return this.addBowingCouple(x);
    this.addStandingCouple(x);
  }

  /** Cô dâu chú rể quay vào nhau, cúi chào (phu thê giao bái) lặp lại, tim bay lên mỗi lần cúi. */
  addBowingCouple(x) {
    const people = Object.entries(BOW.people).map(([who, { side, frames, feet }]) => {
      const px = x + side * BOW.offset;
      this.add.ellipse(px, this.ground, 100, 20, 0x000000, 0.22).setDepth(DEPTH.actors - 2.1); // bóng
      const holder = this.add.container(px, this.ground).setDepth(DEPTH.actors - 2);
      const [stand, bow] = frames.map((key, i) => this.add.image(0, 0, key).setOrigin(feet[i], BOW.bottom));
      const scale = COUPLE.height[who] / (stand.height * BOW.figure);
      stand.setScale(scale);
      bow.setScale(scale).setAlpha(0);
      holder.add([stand, bow]);
      idleBreath(this, holder, { duration: 1700 + (side > 0 ? 200 : 0) });
      return { holder, stand, bow, tilt: -side * BOW.tilt }; // chú rể (trái) nghiêng sang phải, cô dâu sang trái
    });

    const quick = reducedMotion();
    const pose = (down) =>
      people.forEach((p, i) => {
        const delay = i * BOW.lag;
        const duration = down ? BOW.downMs : BOW.upMs;
        this.tweens.add({ targets: p.stand, alpha: down ? 0 : 1, duration: BOW.swapMs, delay: delay + (down ? 60 : duration * 0.45) });
        this.tweens.add({ targets: p.bow, alpha: down ? 1 : 0, duration: BOW.swapMs, delay: delay + (down ? 60 : duration * 0.45) });
        if (!quick) this.tweens.add({ targets: p.holder, angle: down ? p.tilt : 0, duration, delay, ease: 'Sine.inOut' });
      });
    const loop = () => {
      pose(true);
      this.time.delayedCall(BOW.downMs + BOW.lag, () => !quick && this.floatHearts(x, this.ground - COUPLE.height.bride + 10));
      this.time.delayedCall(BOW.downMs + BOW.holdMs, () => {
        pose(false);
        this.time.delayedCall(BOW.upMs + BOW.waitMs, loop);
      });
    };
    this.time.delayedCall(BOW.firstMs, loop);
  }

  /** Vài trái tim nhỏ bay lên giữa hai người. */
  floatHearts(x, y) {
    const key = this.ensureHeartTexture();
    [0, 1, 2].forEach((i) => {
      const heart = this.add
        .image(x + Phaser.Math.Between(-22, 22), y, key)
        .setTint([0xff5a7a, 0xe8b04b, 0xff8fa8][i])
        .setScale(0.5)
        .setAlpha(0)
        .setDepth(DEPTH.actors - 1.9);
      this.tweens.add({
        targets: heart,
        y: y - Phaser.Math.Between(60, 90),
        x: heart.x + Phaser.Math.Between(-18, 18),
        scale: Phaser.Math.FloatBetween(0.8, 1.05),
        alpha: { from: 0, to: 0.95 },
        duration: 700,
        delay: i * 220,
        ease: 'Sine.out',
        onComplete: () => this.tweens.add({ targets: heart, alpha: 0, y: heart.y - 25, duration: 600, onComplete: () => heart.destroy() }),
      });
    });
  }

  ensureHeartTexture() {
    const key = 'fx_heart';
    if (this.textures.exists(key)) return key;
    const g = this.make.graphics({ add: false });
    g.fillStyle(0xffffff);
    g.fillCircle(9, 9, 8.5);
    g.fillCircle(23, 9, 8.5);
    g.fillTriangle(1, 12, 31, 12, 16, 28);
    g.generateTexture(key, 32, 30);
    g.destroy();
    return key;
  }

  /** Dự phòng khi thiếu ảnh giao bái: hai người đứng nhìn ra, thở nhẹ. */
  addStandingCouple(x) {
    const people = [
      ['groom', x - COUPLE.gap / 2 - 18],
      ['bride', x + COUPLE.gap / 2 + 18],
    ];
    for (const [who, px] of people) {
      const key = `${who}_idle`;
      if (!this.textures.exists(key)) continue;
      this.add.ellipse(px, this.ground, 100, 20, 0x000000, 0.22).setDepth(DEPTH.actors - 2); // bóng
      const person = this.add.image(px, this.ground, key).setOrigin(0.5, 1).setDepth(DEPTH.actors - 2);
      person.setScale(COUPLE.height[who] / person.height);
      idleBreath(this, person, { duration: 1700 + (who === 'bride' ? 200 : 0) });
    }
  }

  // ---------- Tương tác ----------

  /** Lại gần mâm (đã mở): mâm sáng + nhịp to nhỏ. */
  onFocus(item, previous) {
    const prev = previous && this.trays.get(previous.id);
    if (prev) {
      prev.pulse?.stop();
      prev.pulse = null;
      prev.holder.setScale(1);
      this.tweens.add({ targets: prev.glow, alpha: 0, duration: 200 });
    }
    const next = item && this.trays.get(item.id);
    if (next) {
      next.pulse = pulse(this, next.holder, { scale: 0.06 });
      this.tweens.add({ targets: next.glow, alpha: 0.6, duration: 250 });
    }
  }

  /** Mâm tự mở sau khi nói chuyện với Mimi; mâm còn phủ khăn thì chưa tương tác được, mở rồi mới "Xem mâm quả". */
  canInteract(item) {
    if (item.action === 'tray') return this.opened.has(item.id);
    return true;
  }

  wait(ms) {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }

  /** Mở lần lượt mọi mâm còn phủ khăn (cách staggerMs, một tiếng chime). */
  openAllTrays() {
    const pending = this.triggers.items.filter((i) => i.action === 'tray' && !this.opened.has(i.id));
    const gap = reducedMotion() ? 0 : OPEN_ALL.staggerMs;
    pending.forEach((tray, i) => this.time.delayedCall(i * gap, () => this.openTray(tray, { silent: i > 0 })));
  }

  handleAction(item) {
    if (item.action === 'tray') {
      this.onFocus(null, item);
      return item.dialogId ? this.talk(item.dialogId) : undefined;
    }
    // Nói chuyện với Mimi xong lần đầu → các mâm tự mở lần lượt
    if (item.kind === 'mimi') return this.talk(item.dialogId).then(() => this.openAllTrays());
    return super.handleAction(item);
  }
}
