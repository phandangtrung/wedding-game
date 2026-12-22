// Ch2 – Cánh cổng thời gian. Khách đi trong hành lang, SAU hàng cột (lớp mid), trước bức tường (lớp far);
// 4 tranh chibi treo dây trên tường giữa các cột (xem ảnh), cổng gỗ khoá ở cuối hành lang.
// Thử mở cổng → cổng rung, Mimi nói chìa khoá giấu trong chậu hoa ngay trước cổng → chậu hoa lấp lánh,
// mũi tên nhấp nháy; 10s chưa lấy thì Mimi nhắc "Lùi lại chút nữa nè".
// Lấy chìa → chìa bật lên từ chậu, bay vòng cung lên HUD. Mở cổng: chìa bay vào ổ khoá → gate_open + flash → River.
import Phaser from 'phaser';
import { COLORS } from '../config.js';
import { pulse, sway, reducedMotion } from '../fx/motion.js';
import { sparkle } from '../fx/particles.js';
import StoryScene, { DEPTH } from './StoryScene.js';
import { playSfx } from '../../ui/sfx.js';
import { isDialogOpen } from '../../ui/DialogBox.js';
import { controls } from '../../ui/controls.js';

/** Tranh treo (px trong world). hookY: móc treo tính từ mặt đất; inner: ô ảnh trong frame_small (px của ảnh 256²). */
const PAINTING = { hookY: 470, drop: 110, scale: 1.1, inner: { x: 94, y: 82, width: 76, height: 100 }, swayDeg: 1.2 };
const CORD = 0xc89b4a;
const RIBBON = COLORS.red;
/** Cổng cuối hành lang: bottom = đáy cánh cửa trong ảnh 256² (bỏ phần trong suốt), lock = ổ khoá tim. */
const GATE = { height: 260, bottom: 234 / 256, lock: { x: 0.5, y: 0.5 }, glowY: 150 };
/** Chậu hoa trên bàn tròn (flower_pot, tỉ lệ 3:4): tính theo tỉ lệ chiều cao ảnh nên đổi độ phân giải không ảnh hưởng.
 *  bottom = chân bàn, art = phần có hình (bỏ viền trong suốt), potY = miệng chậu tính từ mặt đất. */
const POT = { height: 250, bottom: 1098 / 1152, art: 1027 / 1152, potY: 0.6 };
const KEY = { height: 70, angle: -18, pop: 90 }; // pop: chìa bật lên khỏi chậu bao nhiêu px trước khi bay
const HUD = { x: 70, y: 70, radius: 36, key: 50 };
const HINT_MS = 10000; // thử cổng rồi mà chừng này vẫn chưa lấy chìa → Mimi nhắc
/**
 * Chỉ scene này: nhân vật + đồ vật nằm SAU lớp mid (hàng cột, lan can), TRÊN lớp far (tường).
 * Thứ tự trong khoảng far (0) → mid (1). Mũi tên, HUD, chìa đang bay vẫn ở trên cùng.
 */
const LAYER = { paintings: 0.2, gateGlow: 0.25, gate: 0.3, pot: 0.4, potFx: 0.45, mimi: 0.55, actors: 0.6 };

export default class HallwayScene extends StoryScene {
  constructor() {
    super('Hallway', {
      layers: {
        far: { factor: 0.5, blur: 1.5, tint: 0xfff2dc }, // tường trong (tranh khung trống) trôi chậm sau hàng cột
        near: { visible: false }, // scene này không dùng lớp near
      },
      actorsDepth: LAYER.actors,
      sky: [0xf3e6cc, 0xe9d5b0],
    });
  }

  create() {
    this.hasKey = false;
    this.gateLocked = false; // đã thử mở cổng khi chưa có chìa
    this.gateOpen = false;
    this.paintings = new Map();
    super.create();
    this.createHud();
  }

  // ---------- Dựng cảnh ----------

  createProps(triggers) {
    for (const item of triggers) {
      if (item.action === 'photo') this.addPainting(item);
      if (item.action === 'pickup') this.addFlowerPot(item);
      if (item.action === 'gate') this.addGate(item);
    }
  }

  /** Tranh: dây treo vàng từ trên xuống, nơ đỏ, khung gỗ, ảnh cắt dọc vừa ô khung. Đung đưa rất nhẹ. */
  addPainting(item) {
    const { hookY, drop, scale, inner } = PAINTING;
    const hook = this.ground - hookY;
    const holder = this.add.container(item.x, hook).setDepth(LAYER.paintings);

    const glow = this.add.ellipse(0, drop, 200, 230, COLORS.lamp, 0.5).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    const cords = this.add.graphics();
    const frameTop = drop - (128 - 42) * scale;
    cords.lineStyle(2.5, CORD).lineBetween(-36, frameTop + 6, 0, 0).lineBetween(36, frameTop + 6, 0, 0);
    cords.lineStyle(2.5, CORD).lineBetween(0, 0, 0, -hook); // lên tới mép trên màn hình
    holder.add([glow, cords]);

    if (this.textures.exists('frame_small')) holder.add(this.add.image(0, drop, 'frame_small').setScale(scale));
    else holder.add(this.add.rectangle(0, drop, 150, 180, 0x9a6a3c).setStrokeStyle(6, 0x6b4226));

    const width = inner.width * scale;
    const height = inner.height * scale;
    const photoX = (inner.x + inner.width / 2 - 128) * scale;
    const photoY = drop + (inner.y + inner.height / 2 - 128) * scale;
    const thumb = this.thumbnail(item.photo, width, height);
    const photo = thumb
      ? this.add.image(photoX, photoY, thumb).setDisplaySize(width, height)
      : this.add.rectangle(photoX, photoY, width, height, 0xf9dfe5);
    holder.add(photo);
    if (!thumb) holder.add(this.add.text(photoX, photoY, '♡', { fontSize: '30px', color: '#e98fa6' }).setOrigin(0.5));

    // Nơ đỏ trên móc
    const bow = this.add.graphics();
    bow.fillStyle(RIBBON).lineStyle(2, 0x7a1020);
    bow.fillTriangle(0, 0, -16, -9, -16, 9).strokeTriangle(0, 0, -16, -9, -16, 9);
    bow.fillTriangle(0, 0, 16, -9, 16, 9).strokeTriangle(0, 0, 16, -9, 16, 9);
    bow.fillCircle(0, 0, 5).strokeCircle(0, 0, 5);
    holder.add(bow);

    sway(this, holder, { angle: PAINTING.swayDeg, duration: Phaser.Math.Between(3200, 4200) });
    this.paintings.set(item.id, { holder, photo, glow });
  }

  /** Ảnh vuông → cắt giữa theo tỉ lệ ô khung, thu nhỏ trước bằng canvas (nét, không răng cưa khi thu nhỏ nhiều). */
  thumbnail(key, width, height) {
    if (!this.textures.exists(key)) return null;
    const thumbKey = `${key}_thumb`;
    if (this.textures.exists(thumbKey)) return thumbKey;
    const source = this.textures.get(key).getSourceImage();
    const w = Math.round(width * 2);
    const h = Math.round(height * 2);
    const ratio = w / h;
    const sh = Math.min(source.height, source.width / ratio);
    const sw = sh * ratio;
    const canvas = this.textures.createCanvas(thumbKey, w, h);
    canvas.context.imageSmoothingQuality = 'high';
    canvas.context.drawImage(source, (source.width - sw) / 2, (source.height - sh) / 2, sw, sh, 0, 0, w, h);
    canvas.refresh();
    return thumbKey;
  }

  /** Chậu hoa trên bàn ngay trước cổng; chìa khoá giấu trong chậu (chưa thấy cho tới khi khách thử mở cổng). */
  addFlowerPot(item) {
    const potTop = this.ground - POT.height * (1 - POT.potY);
    if (this.textures.exists('flower_pot')) {
      this.pot = this.add
        .image(item.x, this.ground + 2, 'flower_pot')
        .setOrigin(0.5, POT.bottom);
      this.pot.setScale(POT.height / (POT.art * this.pot.height));
    } else {
      this.pot = this.add.ellipse(item.x, potTop, 90, 70, 0xc9643c).setStrokeStyle(4, 0x7a3a20);
    }
    this.pot.setDepth(LAYER.pot);
    this.potTop = potTop;
    this.potGlow = this.add
      .ellipse(item.x, potTop - 55, 180, 190, COLORS.lamp, 0.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(LAYER.potFx)
      .setVisible(false);
    this.potSparkle = sparkle(this, item.x, potTop - 70, { depth: LAYER.potFx, spread: 55, count: 5 }).setVisible(false);
  }

  /** Khách đã thử cổng: chậu hoa phát sáng nhịp thở + lấp lánh + rung lá nhẹ để gây chú ý. */
  revealKey() {
    this.potGlow?.setVisible(true);
    this.potSparkle?.setVisible(true);
    if (reducedMotion()) return;
    this.tweens.add({
      targets: this.potGlow,
      alpha: { from: 0.3, to: 0.8 },
      scale: { from: 0.9, to: 1.12 },
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });
    this.potWiggle = sway(this, this.pot, { angle: 1.5, duration: 900 });
  }

  addGate(item) {
    this.gateGlow = this.add
      .ellipse(item.x, this.ground - GATE.glowY, 330, 380, COLORS.lamp, 0.3)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(LAYER.gateGlow);
    if (!reducedMotion()) {
      this.gateGlowPulse = this.tweens.add({
        targets: this.gateGlow,
        alpha: { from: 0.18, to: 0.42 },
        duration: 1400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut',
      });
    }
    if (this.textures.exists('gate_closed')) {
      this.gate = this.add
        .image(item.x, this.ground + 4, 'gate_closed')
        .setOrigin(0.5, GATE.bottom)
        .setScale(GATE.height / 213); // phần cánh cửa trong ảnh cao ~213px
    } else {
      this.gate = this.add.rectangle(item.x, this.ground, 220, GATE.height, 0x8a5a32).setOrigin(0.5, 1).setStrokeStyle(6, 0x5a3a20);
    }
    this.gate.setDepth(LAYER.gate);
  }

  /** Ô chìa khoá ở góc trái trên (gắn màn hình): hiện khi đã nhặt. */
  createHud() {
    const { x, y, radius, key } = HUD;
    this.hud = this.add.container(x, y).setScrollFactor(0).setDepth(DEPTH.near + 1).setVisible(false);
    const badge = this.add.graphics();
    badge.fillStyle(0xfff8eb, 0.9).fillCircle(0, 0, radius);
    badge.lineStyle(3, 0xf4b8c5).strokeCircle(0, 0, radius);
    this.hudKey = this.textures.exists('key')
      ? this.add.image(0, 0, 'key').setScale(key / 170).setAngle(KEY.angle)
      : this.add.star(0, 0, 5, 9, 20, COLORS.gold);
    this.hud.add([badge, this.hudKey]);
  }

  // ---------- Gợi ý / mũi tên ----------

  /** Cổng đã thử mà chưa có chìa: ẩn mũi tên của cổng để chỉ còn mũi tên ◀ về phía chìa khoá. */
  canGuide(item) {
    return !(item.action === 'gate' && this.gateLocked && !this.hasKey);
  }

  /**
   * Đang đi tìm chìa (đã thử cổng, chưa lấy chìa): tắt xem tranh để nút ở chậu hoa luôn là "Tìm trong chậu hoa"
   * (chậu nằm ngay dưới tranh 3–4). Lấy được chìa thì xem tranh lại được.
   */
  canInteract(item) {
    return !(item.action === 'photo' && this.gateLocked && !this.hasKey);
  }

  /** Lại gần tranh: tranh phát sáng + nhịp to nhỏ. */
  onFocus(item, previous) {
    const prev = previous && this.paintings.get(previous.id);
    if (prev) {
      prev.pulse?.stop();
      prev.pulse = null;
      prev.holder.setScale(1);
      this.tweens.add({ targets: prev.glow, alpha: 0, duration: 200 });
    }
    const next = item && this.paintings.get(item.id);
    if (next) {
      next.pulse = pulse(this, next.holder, { scale: 0.05 });
      this.tweens.add({ targets: next.glow, alpha: 0.55, duration: 250 });
    }
  }

  scheduleBackHint(item) {
    this.time.delayedCall(HINT_MS, () => this.backHint(item));
  }

  backHint(item) {
    if (this.hasKey) return;
    const pot = this.triggers.items.find((i) => i.action === 'pickup');
    if (pot && Math.abs(this.player.x - pot.x) <= pot.radius) return; // đã đứng ở chậu hoa
    // Đang thoại/xem ảnh, hoặc đang tự đi lùi về phía chậu: đợi chút rồi xét lại
    if (this.triggers.busy || isDialogOpen() || this.entering || controls.direction < 0) {
      this.time.delayedCall(2000, () => this.backHint(item));
      return;
    }
    this.say(item.hintDialog);
  }

  // ---------- Hành động ----------

  handleAction(item) {
    if (item.action === 'photo') {
      const painting = this.paintings.get(item.id);
      this.onFocus(null, item);
      return this.viewPhoto(item, painting?.photo);
    }
    if (item.action === 'pickup') return this.pickUpKey(item);
    if (item.action === 'gate') return this.useGate(item);
    return super.handleAction(item);
  }

  async useGate(item) {
    if (this.gateOpen) return this.goNext(item.next); // đã mở mà chưa có scene kế: thử vào lại
    if (!this.hasKey) {
      this.shakeGate();
      if (!this.gateLocked) {
        this.gateLocked = true;
        this.triggers.markDone('gate_locked'); // mở khoá điểm nhặt chìa (requires)
        await this.talk(item.lockedDialog);
        this.revealKey();
        playSfx('chime');
        this.scheduleBackHint(item);
      } else {
        await this.talk(item.hintDialog);
      }
      return false; // cổng chưa xong
    }

    await this.unlockGate();
    return this.goNext(item.next);
  }

  shakeGate() {
    playSfx('locked');
    if (!this.gate || reducedMotion()) return;
    const x = this.gate.x;
    this.tweens.add({
      targets: this.gate,
      x: { from: x - 7, to: x + 7 },
      duration: 55,
      yoyo: true,
      repeat: 3,
      onComplete: () => (this.gate.x = x),
    });
  }

  /** Lấy chìa: chìa bật lên khỏi chậu hoa (lá rung), rồi bay vòng cung lên ô HUD. */
  async pickUpKey() {
    this.potWiggle?.stop();
    this.pot.setAngle(0);
    this.tweens.killTweensOf(this.potGlow);
    this.tweens.add({ targets: this.potGlow, alpha: 0, duration: 300, onComplete: () => this.potGlow.setVisible(false) });
    this.potSparkle?.setVisible(false);

    const start = this.toScreen({ x: this.pot.x, y: this.potTop - 10 });
    const top = { x: start.x, y: start.y - KEY.pop };
    const scale = KEY.height / 170; // ảnh key: phần có hình cao ~170px
    playSfx('chime');
    await this.popKey(start, top, scale);
    await this.flyKey(top, { x: HUD.x, y: HUD.y }, scale, this.hudKey.scale);
    this.hasKey = true;
    this.hud.setVisible(true).setScale(0);
    this.tweens.add({ targets: this.hud, scale: 1, duration: 320, ease: 'Back.out' });
    const gate = this.triggers.items.find((i) => i.action === 'gate');
    if (gate?.keyDialog) await this.talk(gate.keyDialog);
    return true;
  }

  /** Chìa trồi lên từ chậu (trên màn hình, trên mọi lớp), dừng một nhịp cho khách kịp thấy. */
  popKey(from, to, scale) {
    const key = this.makeFlyingKey(from, scale * 0.4);
    return new Promise((resolve) => {
      this.tweens.add({
        targets: key,
        x: to.x,
        y: to.y,
        scale,
        duration: reducedMotion() ? 120 : 420,
        ease: 'Back.out',
        onComplete: () => this.time.delayedCall(reducedMotion() ? 0 : 280, () => {
          key.destroy();
          resolve();
        }),
      });
    });
  }

  makeFlyingKey(at, scale) {
    const key = this.textures.exists('key')
      ? this.add.image(at.x, at.y, 'key')
      : this.add.star(at.x, at.y, 5, 14, 30, COLORS.gold);
    return key.setScrollFactor(0).setDepth(DEPTH.near + 2).setScale(scale).setAngle(KEY.angle);
  }

  /** Mở cổng: chìa từ HUD bay vào ổ khoá → cổng mở + sáng loé. */
  async unlockGate() {
    const lock = this.gate.getBounds();
    const view = this.cameras.main.worldView;
    const target = { x: lock.x + lock.width * GATE.lock.x - view.x, y: lock.y + lock.height * GATE.lock.y - view.y };
    this.hud.setVisible(false);
    await this.flyKey({ x: HUD.x, y: HUD.y }, target, this.hudKey.scale, this.hudKey.scale * 0.8);
    this.gateOpen = true;
    playSfx('chime');
    if (this.textures.exists('gate_open')) this.gate.setTexture('gate_open');
    this.gateGlowPulse?.stop();
    this.tweens.add({ targets: this.gateGlow, alpha: 0.9, scale: 1.3, duration: 450, ease: 'Sine.out' });
    this.cameras.main.flash(450, 255, 250, 235);
    await new Promise((resolve) => this.time.delayedCall(700, resolve));
  }

  /** Chìa khoá bay theo đường cong (bezier bậc 2) trên màn hình, xoay một vòng. */
  flyKey(from, to, fromScale, toScale) {
    const flyer = this.makeFlyingKey(from, fromScale);
    const control = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 160 };
    const curve = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(from.x, from.y),
      new Phaser.Math.Vector2(control.x, control.y),
      new Phaser.Math.Vector2(to.x, to.y),
    );
    const point = new Phaser.Math.Vector2();
    return new Promise((resolve) => {
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: reducedMotion() ? 200 : 750,
        ease: 'Sine.inOut',
        onUpdate: (tween) => {
          const t = tween.getValue();
          curve.getPoint(t, point);
          flyer.setPosition(point.x, point.y).setScale(Phaser.Math.Linear(fromScale, toScale, t));
          flyer.setAngle(KEY.angle + (reducedMotion() ? 0 : 360 * t));
        },
        onComplete: () => {
          flyer.destroy();
          resolve();
        },
      });
    });
  }

  /** Toạ độ màn hình (px game) của vật trong world. */
  toScreen(target) {
    const view = this.cameras.main.worldView;
    return { x: target.x - view.x, y: target.y - view.y };
  }

  /** Chưa có River: cổng vẫn mở, quầng sáng thôi loé. */
  onReturnFromMissingScene() {
    this.gateGlow?.setScale(1).setAlpha(0.5);
  }
}
