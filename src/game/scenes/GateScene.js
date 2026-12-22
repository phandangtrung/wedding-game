import Phaser from 'phaser';
import { COLORS, BASE_WIDTH, MAX_WIDTH, GAME_HEIGHT, GROUND_Y } from '../config.js';
import { getSceneStory, findActive } from '../triggers.js';
import { floatBob, reducedMotion } from '../fx/motion.js';
import { state, getGender, DEBUG } from '../../state.js';
import { preloadScene } from '../assets.js';
import Player from '../entities/Player.js';
import Mimi from '../entities/Mimi.js';
import { controls } from '../../ui/controls.js';

/** Bật/tắt và chỉnh từng lớp tại đây. */
const LAYERS = {
  far: { visible: true, alpha: 0.6, tint: 0xffe8c8, blur: 3 }, // blur: 1 = nét, càng lớn càng mờ
  mid: { visible: true, alpha: 0.85, tint: 0xffffff, blur: 1 },
  ground: { visible: false, alpha: 0.9, color: 0x6e1423 }, // dải đất trơn dưới chân
  near: { visible: false, alpha: 1, tint: 0xffffff, blur: 1, cropBottom: 0.2 }, // chỉ giữ 20% dưới
};
// mid = 1: cổng nằm trong ảnh mid nên phải đi cùng thế giới (nhân vật không bị trôi so với nền)
const FACTOR = { far: 0.2, mid: 1, near: 1 }; // tốc độ parallax
const DEPTH = { far: 0, gateGlow: 0.5, mid: 1, ground: 2, gateArrow: 5, actors: 10, near: 20, debug: 30 };

const GROUND = Math.round(GAME_HEIGHT * GROUND_Y.Gate);
const FALLBACK_WORLD_WIDTH = BASE_WIDTH * 2; // khi thiếu ảnh mid
/** Vị trí lòng vòm cổng trong ảnh gate_mid (tính từ mặt đất, px trong world). */
const GATE = { glowY: 250, glowWidth: 550, glowHeight: 520, arrowY: 380 };
const DEFAULT_WALK = { startX: 360, minX: 90 }; // maxX mặc định = mép phải thế giới

export default class GateScene extends Phaser.Scene {
  constructor() {
    super('Gate');
  }

  preload() {
    preloadScene(this, 'Gate');
  }

  create() {
    // Điểm tương tác (cửa, Mimi) khai báo trong src/data/story.json
    const { triggers, mimiSpots, walk } = getSceneStory('Gate');
    const spot = mimiSpots[0]; // mỗi scene một Mimi, đứng yên tại điểm này; không khai báo thì không có Mimi
    this.interactables = [
      ...triggers.map((item) => ({ ...item, kind: 'trigger' })),
      ...(spot ? [{ ...spot, id: 'mimi_0', kind: 'mimi' }] : []),
    ];
    // Thế giới rộng đúng bằng ảnh mid (vẽ một lần, không lặp) để cổng luôn ở cùng một chỗ
    this.worldWidth = this.layerDisplayWidth('mid') ?? FALLBACK_WORLD_WIDTH;
    this.cameras.main.setBounds(0, 0, this.worldWidth, GAME_HEIGHT);

    // Trời (đứng yên)
    this.add
      .graphics()
      .fillGradientStyle(0x2a0a12, 0x2a0a12, 0xb8505a, 0xb8505a, 1)
      .fillRect(0, 0, MAX_WIDTH, GAME_HEIGHT)
      .setScrollFactor(0);

    this.addLayer('far');
    const gate = triggers.find((item) => item.action === 'enter');
    if (gate) this.highlightGate(gate); // quầng sáng nằm sau mid, toả ra qua lòng vòm
    this.addLayer('mid');
    this.addGround();
    this.addLayer('near');

    // Vùng đi được khai báo theo scene trong story.json (walk), ví dụ chặn bên phải để không đi lạc xa cổng
    const { startX, minX, maxX } = { ...DEFAULT_WALK, maxX: this.worldWidth - 90, ...walk };
    this.player = new Player(this, startX, GROUND, getGender(), { minX, maxX });
    this.player.setDepth(DEPTH.actors);
    if (spot) {
      this.mimi = new Mimi(this, this.player, spot.x, { facing: spot.facing });
      this.mimi.setDepth(DEPTH.actors + 1);
    }
    this.cameras.main.startFollow(this.player, false, 0.12, 1);

    if (DEBUG) this.addDebug();

    this.activeId = null;
    controls.show({ skip: () => this.scene.start('Stage') });
    this.events.on('pause', controls.releaseAll); // xoay máy giữa lúc đang giữ nút
    this.events.once('shutdown', () => {
      this.events.off('pause', controls.releaseAll);
      controls.hide();
    });
  }

  update(time, delta) {
    const dt = Math.min(delta, 50) / 1000;
    this.player.move(controls.direction, dt);
    this.mimi?.update();
    this.walkText?.setText(`player ${this.player.walkInfo()}\nmimi   ${this.mimi?.walkInfo() ?? '-'}`);
    this.updateInteract();
  }

  updateInteract() {
    const active = findActive(this.interactables, this.player.x);
    this.gateArrow?.setVisible(active?.action !== 'enter'); // đã tới cổng thì ẩn mũi tên chỉ
    if ((active?.id ?? null) === this.activeId) return;
    this.activeId = active?.id ?? null;
    if (!active) return controls.hideInteract();
    controls.showInteract(active.label, () => this.activate(active));
  }

  activate(item) {
    if (item.kind === 'mimi') return this.talkToMimi(item.dialogId);
    if (item.action === 'enter') this.enterGate();
  }

  /** Chưa có DialogBox (Step 3): tạm cho Mimi vẫy tay; sau này mở thoại theo dialogId. */
  talkToMimi(dialogId) {
    if (!this.mimi) return;
    this.events.emit('talk', dialogId);
    this.mimi.setEmotion('wave');
    this.time.delayedCall(1200, () => this.mimi.setEmotion('idle'));
  }

  /** Lòng vòm sáng bừng, màn hình mờ dần rồi sang School; chưa có scene School thì sáng lại như cũ. */
  enterGate() {
    if (this.entering) return;
    this.entering = true;
    controls.hideInteract();
    this.gateGlowPulse?.pause();
    this.tweens.add({ targets: this.gateGlow, alpha: 0.95, scale: 1.25, duration: 450, ease: 'Sine.out' });
    const camera = this.cameras.main;
    camera.fadeOut(600, 255, 245, 225);
    camera.once('camerafadeoutcomplete', () => {
      if (this.scene.get('School')) return this.scene.start('School');
      console.info('[Gate] Scene School chưa có, tạm ở lại cổng.');
      this.gateGlow.setScale(1);
      this.gateGlowPulse?.resume();
      camera.fadeIn(400);
      this.entering = false;
      this.activeId = null; // hiện lại nút tương tác
    });
  }

  /** Làm nổi bật cổng có sẵn trong ảnh mid: quầng sáng nhịp thở phía sau + mũi tên vàng nhún trong lòng vòm. */
  highlightGate({ x }) {
    const { glowY, glowWidth, glowHeight, arrowY } = GATE;
    this.gateGlow = this.add
      .ellipse(x, GROUND - glowY, glowWidth, glowHeight, COLORS.lamp, 0.4)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.gateGlow);
    if (!reducedMotion()) {
      this.gateGlowPulse = this.tweens.add({
        targets: this.gateGlow,
        alpha: { from: 0.25, to: 0.6 },
        duration: 1200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut',
      });
    }

    // Mũi tên chỉ xuống, ẩn khi guest đã đứng trong vùng cổng
    this.gateArrow = this.add.container(x, GROUND - arrowY).setDepth(DEPTH.gateArrow);
    const halo = this.add.circle(0, 0, 34, COLORS.transparent, 0.35).setBlendMode(Phaser.BlendModes.ADD);
    const arrow = this.add.graphics();
    arrow.fillStyle(COLORS.gold).lineStyle(4, 0x7a4a32);
    arrow.fillTriangle(-24, -16, 24, -16, 0, 20).strokeTriangle(-24, -16, 24, -16, 0, 20);
    this.gateArrow.add([halo, arrow]);
    floatBob(this, this.gateArrow, { height: 12, duration: 900 });
  }

  /** Bề rộng hiển thị của một lớp nền (ảnh co theo chiều cao game); thiếu ảnh thì null. */
  layerDisplayWidth(name) {
    const key = `gate_${name}`;
    if (!this.textures.exists(key)) return null;
    const source = this.textures.get(key).getSourceImage();
    return Math.round(source.width * (GAME_HEIGHT / source.height));
  }

  /** Bề rộng cần vẽ để lớp có scrollFactor này phủ hết hành trình camera. */
  layerWidth(factor) {
    return Math.max(MAX_WIDTH, MAX_WIDTH + (this.worldWidth - MAX_WIDTH) * factor);
  }

  addLayer(name) {
    const { visible, alpha, tint, blur, cropBottom } = LAYERS[name];
    if (!visible) return;
    let key = `gate_${name}`;
    if (!this.textures.exists(key)) return this.addFallback(name);
    if (blur > 1) key = this.softTexture(key, blur);

    const source = this.textures.get(key).getSourceImage();
    const width = Math.round(source.width * (GAME_HEIGHT / source.height));
    const repeat = FACTOR[name] < 1; // lớp trôi chậm thì lặp cho phủ kín; mid/near vẽ một lần
    const total = repeat ? this.layerWidth(FACTOR[name]) : width;
    for (let x = 0; x < total; x += width) {
      const image = this.add
        .image(x, 0, key)
        .setOrigin(0)
        .setDisplaySize(width, GAME_HEIGHT)
        .setScrollFactor(FACTOR[name], 1)
        .setAlpha(alpha)
        .setTint(tint)
        .setDepth(DEPTH[name]);
      if (cropBottom) {
        image.setCrop(0, source.height * (1 - cropBottom), source.width, source.height * cropBottom);
      }
    }
  }

  /** Làm mờ một lần lúc tạo (thu nhỏ rồi phóng lại): chạy được cả Canvas, không tốn FPS. */
  softTexture(key, factor) {
    const softKey = `${key}_soft${factor}`;
    if (this.textures.exists(softKey)) return softKey;
    const source = this.textures.get(key).getSourceImage();
    const canvas = this.textures.createCanvas(
      softKey,
      Math.round(source.width / factor),
      Math.round(source.height / factor),
    );
    canvas.context.imageSmoothingQuality = 'high';
    canvas.context.drawImage(source, 0, 0, canvas.width, canvas.height);
    canvas.refresh();
    return softKey;
  }

  /** Thiếu ảnh: vài hình khối thưa, đơn giản. */
  addFallback(name) {
    if (name === 'near') return;
    const { alpha } = LAYERS[name];
    const factor = FACTOR[name];
    const [gap, width, height, color] = name === 'far' ? [620, 520, 300, 0x5b2333] : [760, 220, 180, 0x8a2b36];
    for (let x = 0; x < this.layerWidth(factor); x += gap) {
      const shape =
        name === 'far'
          ? this.add.ellipse(x + width / 2, GROUND, width, height, color)
          : this.add.rectangle(x + 120, GROUND, width, height, color).setOrigin(0, 1);
      shape.setScrollFactor(factor, 1).setAlpha(alpha).setDepth(DEPTH[name]);
    }
  }

  addGround() {
    const { visible, alpha, color } = LAYERS.ground;
    if (!visible) return;
    this.add
      .rectangle(0, GROUND, this.worldWidth, GAME_HEIGHT - GROUND, color, alpha)
      .setOrigin(0)
      .setDepth(DEPTH.ground);
  }

  addDebug() {
    this.add.rectangle(0, GROUND, this.worldWidth, 4, 0xff0000).setOrigin(0, 0.5).setDepth(DEPTH.debug);
    // Giới hạn đi được (vạch vàng)
    for (const x of [this.player.minX, this.player.maxX]) {
      this.add.rectangle(x, GROUND, 4, 360, COLORS.gold).setOrigin(0.5, 1).setDepth(DEPTH.debug);
    }
    this.add
      .text(16, 16, `GROUND_Y=${GROUND_Y.Gate} (${GROUND}px) · code: ${state.code ?? '-'}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '22px',
        color: `#${COLORS.white.toString(16)}`,
      })
      .setScrollFactor(0)
      .setDepth(DEPTH.debug);
    // Khung vùng tương tác: xanh lá = cửa/trigger, xanh dương = Mimi
    for (const item of this.interactables) {
      const color = item.kind === 'mimi' ? 0x4aa3ff : 0x3ddc84;
      this.add
        .rectangle(item.x, GROUND, item.radius * 2, 320, color, 0.12)
        .setOrigin(0.5, 1)
        .setStrokeStyle(2, color)
        .setDepth(DEPTH.debug);
      this.add
        .text(item.x, GROUND - 326, item.id, { fontFamily: 'ui-monospace, monospace', fontSize: '16px', color: '#ffffff' })
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.debug);
    }
    this.walkText = this.add
      .text(16, 48, '', { fontFamily: 'ui-monospace, monospace', fontSize: '18px', color: '#ffd58a' })
      .setScrollFactor(0)
      .setDepth(DEPTH.debug);
  }
}