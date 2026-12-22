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
const FACTOR = { far: 0.2, mid: 0.5, near: 1 }; // tốc độ parallax
const DEPTH = { far: 0, mid: 1, ground: 2, door: 5, actors: 10, near: 20, debug: 30 };

const WORLD_WIDTH = BASE_WIDTH * 3; // thế giới rộng như nhau trên mọi máy
const GROUND = Math.round(GAME_HEIGHT * GROUND_Y.Gate);
const DOOR = { width: 170, height: 290 }; // kích thước cửa trong world (placeholder và ảnh gate_door)

/** Bề rộng cần vẽ để lớp có scrollFactor này phủ hết hành trình camera. */
const layerWidth = (factor) => MAX_WIDTH + (WORLD_WIDTH - MAX_WIDTH) * factor;

export default class GateScene extends Phaser.Scene {
  constructor() {
    super('Gate');
  }

  preload() {
    preloadScene(this, 'Gate');
  }

  create() {
    // Điểm tương tác (cửa, Mimi) khai báo trong src/data/story.json
    const { triggers, mimiSpots } = getSceneStory('Gate');
    const spot = mimiSpots[0]; // mỗi scene một Mimi, đứng yên tại điểm này; không khai báo thì không có Mimi
    this.interactables = [
      ...triggers.map((item) => ({ ...item, kind: 'trigger' })),
      ...(spot ? [{ ...spot, id: 'mimi_0', kind: 'mimi' }] : []),
    ];
    const door = triggers.find((item) => item.action === 'enter');
    if (door) this.addDoor(door);
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, GAME_HEIGHT);

    // Trời (đứng yên)
    this.add
      .graphics()
      .fillGradientStyle(0x2a0a12, 0x2a0a12, 0xb8505a, 0xb8505a, 1)
      .fillRect(0, 0, MAX_WIDTH, GAME_HEIGHT)
      .setScrollFactor(0);

    this.addLayer('far');
    this.addLayer('mid');
    this.addGround();
    this.addLayer('near');

    this.player = new Player(this, 500, GROUND, getGender(), { minX: 90, maxX: WORLD_WIDTH - 90 });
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
    this.doorArrow?.setVisible(active?.action !== 'enter'); // đã tới cửa thì ẩn mũi tên chỉ
    if ((active?.id ?? null) === this.activeId) return;
    this.activeId = active?.id ?? null;
    if (!active) return controls.hideInteract();
    controls.showInteract(active.label, () => this.activate(active));
  }

  activate(item) {
    if (item.kind === 'mimi') return this.talkToMimi(item.dialogId);
    if (item.action === 'enter') this.enterDoor();
  }

  /** Chưa có DialogBox (Step 3): tạm cho Mimi vẫy tay; sau này mở thoại theo dialogId. */
  talkToMimi(dialogId) {
    if (!this.mimi) return;
    this.events.emit('talk', dialogId);
    this.mimi.setEmotion('wave');
    this.time.delayedCall(1200, () => this.mimi.setEmotion('idle'));
  }

  /** Cửa rung rồi sang scene kế; scene School chưa có thì chỉ rung. */
  enterDoor() {
    if (this.entering) return;
    this.entering = true;
    const x = this.door.x;
    this.tweens.add({
      targets: this.door,
      x: { from: x - 4, to: x + 4 },
      duration: 60,
      yoyo: true,
      repeat: 3,
      onComplete: () => {
        this.door.x = x;
        this.entering = false;
        if (this.scene.get('School')) this.scene.start('School');
        else console.info('[Gate] Scene School chưa có, tạm dừng ở cửa.');
      },
    });
  }

  /** Cửa: ảnh gate_door nếu có, không thì vẽ placeholder. Chân cửa đứng trên GROUND. */
  addDoor({ x }) {
    const { width, height } = DOOR;
    if (this.textures.exists('gate_door')) {
      this.door = this.add.image(x, GROUND, 'gate_door').setOrigin(0.5, 1);
      this.door.setScale(height / this.door.height);
    } else {
      const g = this.add.graphics({ x, y: GROUND });
      const arch = (w) => ({ tl: w / 2, tr: w / 2, bl: 0, br: 0 }); // đỉnh cửa vòm
      g.fillStyle(0x000000, 0.25).fillEllipse(0, 0, width + 60, 22); // bóng dưới chân
      g.fillStyle(COLORS.gold).fillRoundedRect(-width / 2 - 12, -height - 12, width + 24, height + 12, arch(width + 24));
      g.fillStyle(COLORS.red).fillRoundedRect(-width / 2, -height, width, height, arch(width));
      g.lineStyle(3, COLORS.gold).lineBetween(0, -height, 0, 0);
      g.fillStyle(COLORS.gold).fillCircle(-14, -height * 0.4, 6).fillCircle(14, -height * 0.4, 6);
      this.door = g;
    }
    this.door.setDepth(DEPTH.door);

    // Ánh sáng nhấp nháy quanh cửa
    const glow = this.add
      .ellipse(x, GROUND - height / 2, width * 2.2, height * 1.3, COLORS.lamp, 0.22)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.door - 1);
    if (!reducedMotion()) {
      this.tweens.add({ targets: glow, alpha: { from: 0.12, to: 0.32 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }

    // Mũi tên nhún lên xuống phía trên cửa, ẩn khi guest đã tới
    this.doorArrow = this.add.graphics({ x, y: GROUND - height - 40 }).setDepth(DEPTH.door + 1);
    this.doorArrow.fillStyle(COLORS.gold).lineStyle(3, 0x7a4a32);
    this.doorArrow.fillTriangle(-16, -12, 16, -12, 0, 14).strokeTriangle(-16, -12, 16, -12, 0, 14);
    floatBob(this, this.doorArrow, { height: 10, duration: 900 });
  }

  addLayer(name) {
    const { visible, alpha, tint, blur, cropBottom } = LAYERS[name];
    if (!visible) return;
    let key = `gate_${name}`;
    if (!this.textures.exists(key)) return this.addFallback(name);
    if (blur > 1) key = this.softTexture(key, blur);

    const source = this.textures.get(key).getSourceImage();
    const width = Math.round(source.width * (GAME_HEIGHT / source.height));
    for (let x = 0; x < layerWidth(FACTOR[name]); x += width) {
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
    for (let x = 0; x < layerWidth(factor); x += gap) {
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
      .rectangle(0, GROUND, WORLD_WIDTH, GAME_HEIGHT - GROUND, color, alpha)
      .setOrigin(0)
      .setDepth(DEPTH.ground);
  }

  addDebug() {
    this.add.rectangle(0, GROUND, WORLD_WIDTH, 4, 0xff0000).setOrigin(0, 0.5).setDepth(DEPTH.debug);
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