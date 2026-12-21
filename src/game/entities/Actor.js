// Bóng + thân (được tween) + ảnh tĩnh đứng trên chân. Walk = đổi 2 ảnh idle/walk.
import Phaser from 'phaser';
import { idleBreath, walkBob } from '../fx/motion.js';
import { COLORS } from '../config.js';

/** Ảnh idle bị thiếu thì thay bằng hình chữ nhật. */
function ensureTexture(scene, key, width, height) {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ add: false });
  g.fillStyle(COLORS.gold).fillRect(0, 0, width, height);
  g.lineStyle(6, COLORS.red).strokeRect(3, 3, width - 6, height - 6);
  g.generateTexture(key, width, height);
  g.destroy();
}

export default class Actor extends Phaser.GameObjects.Container {
  constructor(scene, x, y, { idleKey, walkKey, height, placeholderWidth, shadowWidth, step }) {
    super(scene, x, y);
    ensureTexture(scene, idleKey, placeholderWidth, height);
    this.idleKey = idleKey;
    this.walkKey = walkKey;
    this.restKey = idleKey; // ảnh khi đứng yên (Mimi đổi theo cảm xúc)
    this.targetHeight = height;
    this.step = step;

    this.shadow = scene.add.ellipse(0, 0, shadowWidth, shadowWidth * 0.22, 0x000000, 0.35);
    this.sprite = scene.add.image(0, 0, idleKey).setOrigin(0.5, 1);
    // Tween tác động lên body, còn sprite chỉ lo ảnh và tỉ lệ → đổi texture không nhảy cỡ
    this.body2d = scene.add.container(0, 0, [this.sprite]);
    this.add([this.shadow, this.body2d]);
    scene.add.existing(this);

    this.moving = false;
    this.applyMotion();
  }

  setFrameKey(key) {
    this.sprite.setTexture(key).setOrigin(0.5, 1);
    this.sprite.setScale(this.targetHeight / this.sprite.height); // không phụ thuộc cỡ file
  }

  applyMotion() {
    this.motion?.stop();
    this.body2d.setPosition(0, 0).setAngle(0).setScale(1);
    this.setFrameKey(this.restKey);
    if (!this.moving) {
      this.motion = idleBreath(this.scene, this.body2d);
      return;
    }
    const walk = this.scene.textures.exists(this.walkKey) ? this.walkKey : null;
    const frames = walk ? [walk, this.idleKey] : [this.idleKey];
    this.setFrameKey(frames[0]);
    this.motion = walkBob(this.scene, this.body2d, {
      step: this.step,
      onStep: (index) => this.setFrameKey(frames[index % frames.length]), // lúc chạm đất
    });
  }

  setMoving(moving) {
    if (moving === this.moving) return;
    this.moving = moving;
    this.applyMotion();
  }

  /** Ảnh gốc vẽ quay mặt sang phải. */
  face(direction) {
    this.sprite.setFlipX(direction < 0);
  }

  updateShadow() {
    this.shadow.setScale(1 + this.body2d.y * 0.015);
  }
}