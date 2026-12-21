import Phaser from 'phaser';
import { COLORS, BASE_WIDTH, MAX_WIDTH, GAME_HEIGHT } from '../config.js';
import { state, getGender } from '../../state.js';
import { preloadScene } from '../assets.js';
import Player from '../entities/Player.js';
import Mimi from '../entities/Mimi.js';
import { controls } from '../../ui/controls.js';

const WORLD_WIDTH = BASE_WIDTH * 3; // thế giới rộng như nhau trên mọi máy
const GROUND_Y = 560; // chừa chỗ cho nút điều khiển trên màn thấp
const GATE_CENTER_X = BASE_WIDTH / 2;

/** Bề rộng cần vẽ để lớp có scrollFactor này phủ hết hành trình camera. */
const layerWidth = (factor) => MAX_WIDTH + (WORLD_WIDTH - MAX_WIDTH) * factor;

/** 3 lớp parallax, camera bám theo player. */
export default class GateScene extends Phaser.Scene {
  constructor() {
    super('Gate');
  }

  preload() {
    preloadScene(this, 'Gate');
  }

  create() {
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, GAME_HEIGHT);
    this.labels = [];

    // Trời (đứng yên)
    this.add
      .graphics()
      .fillGradientStyle(0x2a0a12, 0x2a0a12, 0xb8505a, 0xb8505a, 1)
      .fillRect(0, 0, MAX_WIDTH, GROUND_Y)
      .setScrollFactor(0);

    // Có ảnh thì dùng ảnh, thiếu thì vẽ hình chữ nhật
    this.addLayer('gate_far', 0.2, () => this.createFarLayer());
    this.addLayer('gate_mid', 0.5, () => this.createMidLayer());
    this.addLayer('gate_near', 1, () => this.createNearLayer());

    this.addLabel(56, 'GateScene (placeholder)', 34);
    this.addLabel(100, state.code ? `Mã mời: ${state.code}` : 'Chưa có mã mời', 26);

    this.player = new Player(this, 260, GROUND_Y + 6, getGender(), { minX: 90, maxX: WORLD_WIDTH - 90 });
    this.mimi = new Mimi(this, this.player);
    this.cameras.main.startFollow(this.player, false, 0.12, 1);

    this.nearGate = false;
    controls.show({ skip: () => this.scene.start('Stage') });
    this.events.on('pause', controls.releaseAll); // xoay máy giữa lúc đang giữ nút

    const layout = () => this.labels.forEach((label) => label.setX(this.scale.width / 2));
    layout();
    this.scale.on('resize', layout);
    this.events.once('shutdown', () => {
      this.scale.off('resize', layout);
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

  /** Demo ✋: hiện khi đứng gần cổng, bấm thì Mimi vẫy tay. */
  updateInteract() {
    const near = Math.abs(this.player.x - GATE_CENTER_X) < 140;
    if (near === this.nearGate) return;
    this.nearGate = near;
    if (!near) return controls.hideInteract();
    controls.showInteract(() => {
      this.mimi.setEmotion('wave');
      this.time.delayedCall(1200, () => this.mimi.setEmotion('idle'));
    });
  }

  /** Ảnh nền cao bằng khung game, lặp ngang cho đủ hành trình camera. */
  addLayer(key, factor, fallback) {
    if (!this.textures.exists(key)) return fallback();
    const source = this.textures.get(key).getSourceImage();
    const width = Math.round(source.width * (GAME_HEIGHT / source.height));
    for (let x = 0; x < layerWidth(factor); x += width) {
      this.add.image(x, 0, key).setOrigin(0).setDisplaySize(width, GAME_HEIGHT).setScrollFactor(factor, 1);
    }
  }

  // Lớp xa: núi
  createFarLayer() {
    for (let i = 0; i * 300 < layerWidth(0.2); i++) {
      this.box(i * 300, GROUND_Y, 270, 230 + (i % 3) * 80, 0x5b2333, 0.2);
    }
  }

  // Lớp giữa: nhà + đèn lồng
  createMidLayer() {
    for (let i = 0; i * 300 < layerWidth(0.5); i++) {
      const x = i * 300 + 30;
      const h = 160 + (i % 2) * 70;
      this.box(x, GROUND_Y, 210, h, 0x8a2b36, 0.5);
      this.box(x + 80, GROUND_Y - 50, 50, 65, COLORS.lamp, 0.5);
      this.box(x + 240, GROUND_Y - h, 30, 44, COLORS.red, 0.5);
    }
  }

  // Lớp gần: nền đất + cổng cưới
  createNearLayer() {
    this.add.rectangle(0, GROUND_Y, WORLD_WIDTH, GAME_HEIGHT - GROUND_Y, 0x6e1423).setOrigin(0);
    this.add.rectangle(0, GROUND_Y, WORLD_WIDTH, 10, COLORS.gold).setOrigin(0);

    const gateX = GATE_CENTER_X - 210;
    this.box(gateX, GROUND_Y, 60, 330, COLORS.red);
    this.box(gateX + 360, GROUND_Y, 60, 330, COLORS.red);
    this.box(gateX - 30, GROUND_Y - 330, 480, 80, COLORS.red).setStrokeStyle(8, COLORS.gold);
  }

  /** Hình chữ nhật đứng trên đường `bottom`. */
  box(x, bottom, w, h, color, scrollFactor = 1) {
    return this.add.rectangle(x, bottom, w, h, color).setOrigin(0, 1).setScrollFactor(scrollFactor, 1);
  }

  addLabel(y, text, size) {
    const label = this.add
      .text(0, y, text, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: `${size}px`,
        color: '#FFFFFF',
      })
      .setOrigin(0.5)
      .setScrollFactor(0);
    this.labels.push(label);
  }
}