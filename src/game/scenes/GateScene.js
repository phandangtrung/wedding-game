import Phaser from 'phaser';
import { COLORS, BASE_WIDTH, MAX_WIDTH, GAME_HEIGHT, GROUND_Y } from '../config.js';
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
const DEPTH = { far: 0, mid: 1, ground: 2, actors: 10, near: 20, debug: 30 };

const WORLD_WIDTH = BASE_WIDTH * 3; // thế giới rộng như nhau trên mọi máy
const GROUND = Math.round(GAME_HEIGHT * GROUND_Y.Gate);
const GATE_CENTER_X = BASE_WIDTH / 2;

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
    this.mimi = new Mimi(this, this.player);
    this.player.setDepth(DEPTH.actors);
    this.mimi.setDepth(DEPTH.actors + 1);
    this.cameras.main.startFollow(this.player, false, 0.12, 1);

    if (DEBUG) this.addDebug();

    this.nearGate = false;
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
    this.mimi.update(dt);
    this.updateInteract();
  }

  /** Demo ✋: hiện khi đứng gần x=640, bấm thì Mimi vẫy tay. */
  updateInteract() {
    const near = Math.abs(this.player.x - GATE_CENTER_X) < 100;
    if (near === this.nearGate) return;
    this.nearGate = near;
    if (!near) return controls.hideInteract();
    controls.showInteract(() => {
      this.mimi.setEmotion('wave');
      this.time.delayedCall(1200, () => this.mimi.setEmotion('idle'));
    });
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
  }
}