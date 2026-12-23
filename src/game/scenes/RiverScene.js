// Ch3 – Sông Nho Quế, hoàng hôn hẻm núi. Khách + Mimi ngồi trên thuyền, giữ nút "Chèo" để chèo.
// Thuyền luôn ở giữa màn hình (camera bám thuyền), thế giới trôi ngược: núi xa 0.1x, vách đá 0.4x, nước 1x.
// Tới điểm đích (walk.maxX) thuyền tự dừng, nhẫn trồi lên → "Nhặt nhẫn": màn tối + câu cầu hôn viết tay → ảnh cầu hôn thật
// → Mimi khóc vì cảm động → "Lên bờ" sang Ceremony.
// Ảnh guest_<gender>_boat đã có sẵn thuyền + mái chèo: mỗi nhịp chèo thuyền nhún + gợn nước ở lưỡi chèo + bọt đuôi.
// Hôm cầu hôn trời mưa nhẹ: mưa xiên theo gió + gợn nước khi giọt mưa chạm mặt sông, vài chiếc lá bay theo gió.
import Phaser from 'phaser';
import { GAME_HEIGHT, MAX_WIDTH, GROUND_Y } from '../config.js';
import { getSceneStory } from '../triggers.js';
import { fillTemplate } from '../template.js';
import { getGender } from '../../state.js';
import TriggerSystem, { createEdgeArrow } from '../TriggerSystem.js';
import Mimi from '../entities/Mimi.js';
import { reducedMotion, floatBob } from '../fx/motion.js';
import { ripple, sparkle, burst, softGlow, rain, windLeaves } from '../fx/particles.js';
import StoryScene, { DEPTH } from './StoryScene.js';
import { controls, lockControls } from '../../ui/controls.js';
import { hasUIState } from '../../ui/overlay.js';
import { playSfx } from '../../ui/sfx.js';
import { showStoryText } from '../../ui/StoryCard.js';

/** Mép trên mặt nước trong ảnh river_near (tỉ lệ chiều cao ảnh). */
const WATER_TOP = 0.727;
const WATER_STRIP_SCALE = 0.8; // dải nước vẽ lại nhỏ hơn để texture lặp gương không vượt 4096px
/**
 * Thuyền (ảnh guest_*_boat, tỉ lệ theo ảnh): waterline = mớn nước, blade = lưỡi chèo, stern = đuôi (bọt nước),
 * bow = mũi (gợn nước), mimi = chỗ Mimi ngồi ở mũi thuyền.
 * Mimi ngồi TRONG lòng thuyền: vẽ đè lên ảnh thuyền, rồi vẽ thêm "mạn trước" (cắt từ chính ảnh thuyền, bỏ phần trên
 * mép mạn gần – nhận ra bằng sọc đỏ dưới mép) đè lên Mimi. front: vùng cột xử lý + độ dày mép mạn trên sọc đỏ.
 */
const BOAT = {
  width: 460,
  waterline: 0.86,
  blade: { x: 0.2, y: 0.9 },
  stern: 0.06,
  bow: 0.93,
  mimi: { x: 0.69, y: 0.76 },
  front: { from: 0.5, to: 0.9, search: [0.52, 0.8], rim: 0.032 },
};
const BOB = { px: 4, deg: 1.4, ms: 2200 }; // nhún chậm, nhẹ cho êm
/**
 * Chèo: tốc độ đuổi êm theo tốc độ mục tiêu (không giật). Giữ nút "Chèo" (hoặc →): mục tiêu = cruise, mỗi nhịp 800ms
 * nhích thêm pulse rồi lắng xuống; thả nút: mục tiêu 0, giảm dần theo quán tính (~1s).
 */
const ROW = {
  strokeMs: 800,
  cruise: 150,
  pulse: 32,
  follow: 1.6, // tốc độ đuổi theo mục tiêu khi chèo (1/giây)
  release: 1.3, // khi thả nút
  approach: 1.3,
  minApproach: 30,
  glide: 120,
};
const WAKE_MS = 520; // gợn nước ở mũi thuyền khi đang đi
const ARROW = { margin: 44, y: 210 }; // mũi tên chỉ hướng chèo (mép phải màn hình), y tính từ mặt nước
// Nhẫn trồi lên trước mũi thuyền (ahead), nhô khỏi nước (emerge), rồi bay vòng cung lên giữa màn hình,
// cao hơn đầu khách trên thuyền (top = y tuyệt đối), to dần từ height → bigHeight cho dễ thấy.
const RING = { ahead: 290, emerge: 70, top: 175, height: 70, bigHeight: 110, arc: 120 };
const WORLD_PAD = 640; // phần sông sau điểm dừng (để camera còn chỗ, nhẫn nằm trước mũi thuyền)

export default class RiverScene extends StoryScene {
  constructor() {
    super('River', {
      layers: {
        far: { factor: 0.1, blur: 2 }, // trời + núi xa (mờ như sương chiều)
        mid: { factor: 0.4, mirror: true }, // vách đá – lặp kiểu soi gương
      },
      sky: [0x3b2a52, 0xf2a46b],
    });
  }

  create() {
    const { triggers, walk, options } = getSceneStory('River');
    this.story = options;
    this.ground = Math.round(GAME_HEIGHT * (GROUND_Y.River ?? 0.84)); // mớn nước của thuyền
    this.entering = false;
    this.startX = walk.startX ?? 640;
    this.stopX = walk.maxX ?? 2300;
    this.worldWidth = this.stopX + RING.ahead + WORLD_PAD;
    this.cameras.main.setBounds(0, 0, this.worldWidth, GAME_HEIGHT);
    this.speed = 0;
    this.strokePulse = 0;
    this.strokeTimer = 0;
    this.foamTimer = 0;
    this.wakeTimer = 0;
    this.strokeTilt = 0;
    this.arrived = false;
    this.rowControls = true; // thuyền chỉ đi tới: nút "Chèo" thay cho ◀ ▶
    this.canMove = true;

    const [top, bottom] = this.options.sky;
    this.add.graphics().fillGradientStyle(top, top, bottom, bottom, 1).fillRect(0, 0, MAX_WIDTH, GAME_HEIGHT).setScrollFactor(0);
    this.addLayer('far');
    this.addLayer('mid');
    this.createWater();
    this.createBoat();
    this.createRing();
    this.createWeather();
    this.goArrow = createEdgeArrow(this, DEPTH.arrow + 1);

    this.triggers = new TriggerSystem(this, {
      items: triggers.map((item) => ({ ...item, kind: 'trigger' })),
      ground: this.ground,
      arrowDepth: DEPTH.arrow,
      onActivate: (item) => this.handleAction(item),
    });

    this.cameras.main.startFollow(this.rig, false, 1, 1);
    this.cameras.main.fadeIn(300, 255, 245, 225);
    this.bindLifecycle();
    if (this.story.introDialog) this.time.delayedCall(700, () => this.say(this.story.introDialog));
  }

  // ---------- Nước ----------

  createWater() {
    this.waterTop = Math.round(GAME_HEIGHT * WATER_TOP);
    const height = GAME_HEIGHT - this.waterTop;
    const strip = this.waterStrip();
    if (strip) {
      this.water = this.add.tileSprite(0, this.waterTop, MAX_WIDTH, height, strip.key).setOrigin(0);
      this.water.setTileScale(height / strip.height);
    } else {
      this.water = this.add.rectangle(0, this.waterTop, MAX_WIDTH, height, 0x2f8f8a).setOrigin(0);
    }
    this.water.setScrollFactor(0).setDepth(DEPTH.ground);

    // 2 dải gợn sóng trôi lệch tốc độ (luôn trôi nhẹ cả khi thuyền đứng yên)
    const band = this.waveBandTexture();
    this.bands = [
      { y: 14, alpha: 0.22, factor: 1.02, drift: 9 },
      { y: 40, alpha: 0.32, factor: 1.05, drift: 16 },
      { y: 78, alpha: 0.26, factor: 0.97, drift: -8 },
      { y: 112, alpha: 0.22, factor: 0.95, drift: -13 },
      { y: 150, alpha: 0.18, factor: 1.08, drift: 20 },
    ].map((b) =>
      Object.assign(
        this.add
          .tileSprite(0, this.waterTop + b.y, MAX_WIDTH, 40, band)
          .setOrigin(0)
          .setScrollFactor(0)
          .setAlpha(b.alpha)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(DEPTH.ground + 0.1),
        { factor: b.factor, drift: b.drift },
      ),
    );

    // Vệt phản chiếu vàng nhấp nháy trên mặt nước (gắn màn hình)
    this.glints = [0.3, 0.55, 0.8].map((fx, i) =>
      sparkle(this, MAX_WIDTH * fx * 0.75, this.waterTop + 30 + i * 22, {
        count: 3,
        spread: 120,
        depth: DEPTH.ground + 0.2,
        size: 0.45,
      }).setScrollFactor(0),
    );
  }

  /** Cắt dải nước từ river_near, thu nhỏ, ghép thêm bản lật gương → lặp không lộ đường nối. */
  waterStrip() {
    const key = 'river_near';
    if (!this.textures.exists(key)) return null;
    const stripKey = 'river_water_strip';
    if (!this.textures.exists(stripKey)) {
      const source = this.textures.get(key).getSourceImage();
      const sy = Math.floor(source.height * WATER_TOP);
      const sh = source.height - sy;
      const w = Math.round(source.width * WATER_STRIP_SCALE);
      const h = Math.round(sh * WATER_STRIP_SCALE);
      const canvas = this.textures.createCanvas(stripKey, w * 2, h);
      const ctx = canvas.context;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, sy, source.width, sh, 0, 0, w, h);
      ctx.save();
      ctx.translate(w * 2, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(source, 0, sy, source.width, sh, 0, 0, w, h);
      ctx.restore();
      canvas.refresh();
    }
    return { key: stripKey, height: this.textures.get(stripKey).getSourceImage().height };
  }

  /** Vệt sóng sáng mảnh, lặp ngang được (512×40). */
  waveBandTexture() {
    const key = 'fx_wave_band';
    if (this.textures.exists(key)) return key;
    const w = 512;
    const h = 40;
    const canvas = this.textures.createCanvas(key, w, h);
    const ctx = canvas.context;
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i += 1) {
      const x = (i / 9) * w + Math.random() * 30;
      const y = 8 + Math.random() * (h - 16);
      const len = 30 + Math.random() * 50;
      ctx.strokeStyle = `rgba(255, 244, 220, ${0.35 + Math.random() * 0.4})`;
      ctx.lineWidth = 1.5 + Math.random();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len / 2, y - 3, x + len, y);
      ctx.stroke();
    }
    canvas.refresh();
    return key;
  }

  // ---------- Mưa nhẹ + lá bay ----------

  createWeather() {
    // Trời âm u nhẹ vì mưa (chỉ phủ phần trời, không phủ mặt nước)
    this.add
      .rectangle(0, 0, MAX_WIDTH, this.waterTop, 0x5d6b8a, 0.16)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.mid + 0.1);
    const camera = this.cameras.main;
    rain(this, {
      count: 95,
      depth: DEPTH.near,
      wind: -0.22,
      bottom: GAME_HEIGHT - 20,
      // giọt mưa chạm mặt nước → vòng gợn nhỏ (toạ độ màn hình → world)
      onSplash: (x, y) => {
        if (y < this.waterTop + 8) return;
        ripple(this, x + camera.scrollX, y, { depth: DEPTH.ground + 0.3, width: Phaser.Math.Between(10, 22), scale: 1.8, duration: 700 });
      },
    });
    windLeaves(this, { count: 6, depth: DEPTH.near, wind: -1, top: 70, bottom: this.waterTop - 20 });
  }

  // ---------- Thuyền ----------

  /**
   * "Mạn trước" của thuyền: bản sao ảnh thuyền chỉ giữ phần từ mép mạn gần trở xuống (trong vùng mũi thuyền),
   * để vẽ đè lên Mimi → Mimi trông như ngồi trong lòng thuyền.
   */
  boatFrontTexture(key) {
    const frontKey = `${key}_front`;
    if (this.textures.exists(frontKey)) return frontKey;
    const source = this.textures.get(key).getSourceImage();
    const { width: w, height: h } = source;
    const canvas = this.textures.createCanvas(frontKey, w, h);
    const ctx = canvas.context;
    ctx.drawImage(source, 0, 0);
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const { from, to, search, rim } = BOAT.front;
    const isRed = (x, y) => {
      const i = (y * w + x) * 4;
      return pixels[i + 3] > 200 && pixels[i] > 150 && pixels[i + 1] < 90 && pixels[i + 2] < 90;
    };
    let lastCut = Math.round(h * search[0]);
    for (let x = 0; x < w; x += 1) {
      if (x < w * from || x > w * to) {
        ctx.clearRect(x, 0, 1, h); // ngoài vùng mũi thuyền: không cần (ảnh gốc đã vẽ)
        continue;
      }
      let redTop = -1;
      for (let y = Math.round(h * search[0]); y < Math.round(h * search[1]); y += 1) {
        if (isRed(x, y)) {
          redTop = y;
          break;
        }
      }
      const cut = redTop >= 0 ? Math.round(redTop - h * rim) : lastCut; // không thấy sọc đỏ: dùng cột trước
      lastCut = cut;
      ctx.clearRect(x, 0, 1, Math.max(0, cut));
    }
    canvas.refresh();
    return frontKey;
  }

  createBoat() {
    const key = `guest_${getGender()}_boat`;
    this.rig = this.add.container(this.startX, this.ground).setDepth(DEPTH.actors);
    this.hull = this.add.container(0, 0); // nhún + nghiêng
    let boat;
    if (this.textures.exists(key)) {
      boat = this.add.image(0, 0, key).setOrigin(0.5, BOAT.waterline);
      boat.setScale(BOAT.width / boat.width);
    } else {
      boat = this.add.ellipse(0, 0, BOAT.width, 90, 0x8a5a32).setOrigin(0.5, 0.5).setStrokeStyle(5, 0x5a3a20);
    }
    const w = boat.displayWidth;
    const h = boat.displayHeight;
    this.boatSize = { w, h };

    // Mimi ngồi ở mũi thuyền, quay mặt về phía khách (bên trái): thuyền → Mimi → mạn trước
    this.mimi = new Mimi(this, { x: -Infinity }, (BOAT.mimi.x - 0.5) * w, { y: (BOAT.mimi.y - BOAT.waterline) * h, facing: -1 });
    this.mimi.shadow.setVisible(false);
    this.hull.add([boat, this.mimi]);
    if (this.textures.exists(key)) {
      const front = this.add.image(0, 0, this.boatFrontTexture(key)).setOrigin(0.5, BOAT.waterline).setScale(boat.scaleX);
      this.hull.add(front);
    }

    // Phản chiếu thuyền trên mặt nước
    if (this.textures.exists(key)) {
      this.reflection = this.add
        .image(0, 2, key)
        .setFlipY(true)
        .setOrigin(0.5, 1 - BOAT.waterline)
        .setScale(boat.scaleX, boat.scaleY * 0.7)
        .setAlpha(0.25)
        .setTint(0x4fb3a9);
      this.rig.add(this.reflection);
    }
    this.rig.add(this.hull);
  }

  /** Một nhịp chèo: tiếng nước, gợn nước ở lưỡi chèo, thuyền nhún nhẹ về trước, tốc độ vọt lên. */
  stroke() {
    playSfx('splash');
    const { w, h } = this.boatSize;
    const x = this.rig.x + (BOAT.blade.x - 0.5) * w;
    const y = this.ground + (BOAT.blade.y - BOAT.waterline) * h;
    ripple(this, x, y, { depth: DEPTH.actors - 0.5, width: 60 });
    this.time.delayedCall(140, () => ripple(this, x - 18, y + 4, { depth: DEPTH.actors - 0.5, width: 40, scale: 1.8 }));
    // Nhịp chèo: tốc độ mục tiêu nhích lên rồi lắng xuống (hình sin), thuyền nghiêng nhẹ – không giật
    this.tweens.addCounter({
      from: 0,
      to: Math.PI,
      duration: ROW.strokeMs,
      onUpdate: (tween) => {
        const k = Math.sin(tween.getValue());
        this.strokePulse = k * ROW.pulse;
        this.strokeTilt = reducedMotion() ? 0 : -k * 0.8;
      },
    });
  }

  /** Gợn nước tách ra ở mũi + hai bên mạn khi thuyền đang đi. */
  wake() {
    const { w } = this.boatSize;
    const bowX = this.rig.x + (BOAT.bow - 0.5) * w;
    ripple(this, bowX, this.ground + 2, { depth: DEPTH.actors - 0.5, width: 34, scale: 2, duration: 1000 });
    ripple(this, this.rig.x + Phaser.Math.Between(-w * 0.3, w * 0.3), this.ground + 10, {
      depth: DEPTH.actors - 0.5,
      width: 46,
      scale: 1.9,
      duration: 1100,
    });
  }

  /** Bọt trắng sau đuôi thuyền (ở lại trong thế giới, thuyền đi xa dần). */
  foam() {
    const x = this.rig.x + (BOAT.stern - 0.5) * this.boatSize.w;
    const bubble = this.add.ellipse(x, this.ground + 6, 26, 8, 0xffffff, 0.55).setDepth(DEPTH.actors - 0.5);
    this.tweens.add({
      targets: bubble,
      scaleX: 2.4,
      scaleY: 1.6,
      alpha: 0,
      x: x - 20,
      duration: 800,
      ease: 'Sine.out',
      onComplete: () => bubble.destroy(),
    });
  }

  // ---------- Nhẫn ----------

  createRing() {
    const x = this.stopX + RING.ahead;
    this.ringGlow = softGlow(this, this.stopX, RING.top, 260, 260, 0xffd58a, 0.5)
      .setDepth(DEPTH.actors + 0.4) // trên thuyền: nhẫn lơ lửng phía trên đầu khách
      .setVisible(false);
    this.ring = this.textures.exists('ring')
      ? this.add.image(x, this.ground + 20, 'ring').setScale(RING.height / 156) // phần có hình cao ~156px
      : this.add.circle(x, this.ground + 20, 26).setStrokeStyle(8, 0xe8b04b);
    this.ringBaseScale = this.ring.scale;
    this.ring.setDepth(DEPTH.actors - 0.1).setVisible(false).setAlpha(0);
    this.ringSparkle = sparkle(this, this.stopX, RING.top, { count: 6, spread: 80, depth: DEPTH.actors + 0.6 }).setVisible(false);
  }

  /**
   * Thuyền tới nơi: nhẫn trồi lên khỏi mặt nước trước mũi thuyền, rồi bay vòng cung lên giữa màn hình
   * (phía trên đầu khách), to dần, lấp lánh – sau đó Mimi gọi.
   */
  arrive() {
    this.arrived = true;
    this.speed = 0;
    this.canMove = false; // tới nơi: ẩn nút "Chèo"
    this.showControls();
    this.triggers.markDone('arrived');
    this.mimi.setEmotion('surprised');
    const { x } = this.ring;
    const end = { x: this.stopX, y: RING.top }; // camera bám thuyền → stopX là giữa màn hình
    const bigScale = this.ringBaseScale * (RING.bigHeight / RING.height);
    playSfx('chime');
    [0, 260, 520].forEach((delay, i) =>
      this.time.delayedCall(delay, () => ripple(this, x, this.ground + 4, { depth: DEPTH.actors - 0.5, width: 70 + i * 20 })),
    );

    const settle = () => {
      this.ring.setPosition(end.x, end.y).setScale(bigScale).setAngle(0).setAlpha(1);
      this.ringGlow.setVisible(true);
      this.ringSparkle.setVisible(true);
      if (!reducedMotion()) {
        this.tweens.add({ targets: this.ringGlow, alpha: { from: 0.35, to: 0.8 }, scale: { from: 0.9, to: 1.15 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        floatBob(this, this.ring, { height: 7, duration: 2000 });
      }
      burst(this, end.x, end.y, { depth: DEPTH.actors + 0.6, count: 12 });
      if (this.story.ringDialog) this.say(this.story.ringDialog);
    };

    this.ring.setVisible(true);
    if (reducedMotion()) {
      this.ring.setDepth(DEPTH.actors + 0.5);
      this.tweens.add({ targets: this.ring, alpha: 1, duration: 200, onComplete: settle });
      return;
    }
    // 1) nhô lên khỏi mặt nước
    this.tweens.add({
      targets: this.ring,
      y: this.ground - RING.emerge,
      alpha: 1,
      duration: 900,
      ease: 'Sine.out',
      onComplete: () => {
        // 2) bay vòng cung lên trên đầu thuyền (đường cong Bézier bậc 2), xoay nhẹ một vòng nghiêng
        this.ring.setDepth(DEPTH.actors + 0.5);
        const start = { x: this.ring.x, y: this.ring.y };
        const control = { x: (start.x + end.x) / 2 + 40, y: end.y - RING.arc };
        const curve = new Phaser.Curves.QuadraticBezier(
          new Phaser.Math.Vector2(start.x, start.y),
          new Phaser.Math.Vector2(control.x, control.y),
          new Phaser.Math.Vector2(end.x, end.y),
        );
        const fromScale = this.ring.scale;
        this.tweens.addCounter({
          from: 0,
          to: 1,
          duration: 1200,
          ease: 'Sine.inOut',
          onUpdate: (tween) => {
            const k = tween.getValue();
            const p = curve.getPoint(k);
            this.ring.setPosition(p.x, p.y);
            this.ring.setScale(fromScale + (bigScale - fromScale) * k);
            this.ring.setAngle(Math.sin(k * Math.PI) * -18);
          },
          onComplete: settle,
        });
        this.time.delayedCall(450, () => playSfx('chime', { volume: 0.6 }));
      },
    });
  }

  // ---------- Hành động ----------

  handleAction(item) {
    if (item.action === 'proposal') return this.proposal(item);
    return super.handleAction(item);
  }

  /** Màn tối + câu cầu hôn viết tay → ảnh cầu hôn thật → Mimi khóc vì cảm động. */
  async proposal(item) {
    lockControls(true);
    const card = showStoryText(fillTemplate(item.proposalText ?? ''));
    try {
      await card.shown;
      await this.viewPhoto({ ...item, afterDialog: undefined }, this.ring);
    } finally {
      await card.close();
      lockControls(false);
    }
    // Nhẫn đã "trao": mờ đi
    this.tweens.killTweensOf([this.ringGlow]);
    this.tweens.add({ targets: [this.ring, this.ringGlow], alpha: 0, duration: 500 });
    this.ringSparkle.setVisible(false);
    if (item.afterDialog) await this.talk(item.afterDialog);
    this.mimi.setEmotion('cry'); // vẫn rưng rưng sau khi nói xong
  }

  // ---------- Vòng lặp ----------

  update(time, delta) {
    const dt = Math.min(delta, 50) / 1000;
    const dir = controls.direction; // bị khoá khi đang thoại / xem ảnh → 0
    const rowing = dir > 0 && !this.arrived && !this.triggers.busy && !hasUIState('is-modal');
    let target = 0;
    let rate = ROW.release;
    if (rowing) {
      this.strokeTimer -= delta;
      if (this.strokeTimer <= 0) {
        this.stroke();
        this.strokeTimer += ROW.strokeMs;
      }
      target = ROW.cruise + this.strokePulse;
      rate = ROW.follow;
    } else {
      this.strokeTimer = 0; // giữ lại nút Chèo là chèo ngay
    }
    this.speed += (target - this.speed) * (1 - Math.exp(-rate * dt)); // đuổi êm theo mục tiêu
    if (!rowing && this.speed < 3) this.speed = 0;

    if (!this.arrived) {
      const left = this.stopX - this.rig.x;
      this.speed = Math.min(this.speed, Math.max(ROW.minApproach, left * ROW.approach)); // chậm dần khi gần đích
      if (left < ROW.glide) this.speed = Math.max(this.speed, ROW.minApproach); // sát đích: tự trôi nốt vào, không kẹt
      this.rig.x += this.speed * dt;
      if (this.rig.x >= this.stopX) {
        this.rig.x = this.stopX;
        this.arrive();
      }
    }

    if (this.speed > 40) {
      this.foamTimer -= delta;
      if (this.foamTimer <= 0) {
        this.foam();
        this.foamTimer = 110;
      }
      this.wakeTimer -= delta;
      if (this.wakeTimer <= 0) {
        this.wake();
        this.wakeTimer = WAKE_MS;
      }
    }

    // Mũi tên ở mép phải chỉ hướng chèo, tới nơi thì thôi
    const guiding = !this.arrived && !this.triggers.busy && !hasUIState('is-modal');
    this.goArrow.setVisible(guiding);
    if (guiding) this.goArrow.setPosition(this.cameras.main.width - ARROW.margin, this.ground - ARROW.y);

    // Thuyền nhún ±5px / nghiêng ±2° lệch pha, cộng nhịp chèo
    if (!reducedMotion()) {
      const phase = (time / BOB.ms) * Math.PI * 2;
      this.hull.y = Math.sin(phase) * BOB.px;
      this.hull.angle = Math.sin(phase + 1.2) * BOB.deg + this.strokeTilt;
      if (this.reflection) this.reflection.y = 2 - this.hull.y * 0.5;
    }

    // Nước 1x theo camera + trôi nhẹ
    const scrollX = this.cameras.main.scrollX;
    const t = time / 1000;
    if (this.water.tilePositionX !== undefined) this.water.tilePositionX = (scrollX + t * 6) / this.water.tileScaleX;
    for (const band of this.bands) band.tilePositionX = scrollX * band.factor + t * band.drift;

    this.triggers.update(this.rig.x);
  }
}
