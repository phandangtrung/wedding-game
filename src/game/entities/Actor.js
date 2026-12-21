// Bóng tại mặt đất + thân (nhún, lắc) + 2 ảnh chồng nhau để cross-fade idle ↔ walk.
import Phaser from 'phaser';
import { idleBreath, walkPose } from '../fx/motion.js';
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
  /** (x, y) là điểm chân chạm đất. */
  constructor(scene, x, y, { idleKey, walkKey, placeholderWidth, style }) {
    super(scene, x, y);
    ensureTexture(scene, idleKey, placeholderWidth, style.height);
    this.style = style;
    this.idleKey = idleKey;
    this.walkKey = scene.textures.exists(walkKey) ? walkKey : idleKey;
    this.restKey = idleKey; // ảnh khi đứng yên (Mimi đổi theo cảm xúc)

    const { shadowWidth } = style;
    this.shadow = scene.add.ellipse(0, 0, shadowWidth, shadowWidth * 0.22, 0x000000, 0.25);
    this.sprites = [0, 1].map(() => scene.add.image(0, 0, idleKey).setOrigin(0.5, 1));
    this.sprites.forEach((sprite) => this.fit(sprite, idleKey));
    this.sprites[1].setAlpha(0);
    this.front = 0;
    this.body2d = scene.add.container(0, 0, this.sprites);
    this.add([this.shadow, this.body2d]);
    scene.add.existing(this);

    this.walking = false;
    this.level = 0; // biên độ bước đi 0..1
    this.phase = 0;
    this.breath = idleBreath(scene, this.body2d);
  }

  fit(sprite, key) {
    sprite.setTexture(key).setOrigin(0.5, 1);
    sprite.setScale(this.style.height / sprite.height); // không phụ thuộc cỡ file
  }

  showTexture(key) {
    const from = this.sprites[this.front];
    if (from.texture.key === key) return;
    this.front = 1 - this.front;
    const to = this.sprites[this.front];
    this.fade?.stop();
    this.fit(to, key);
    to.setFlipX(from.flipX).setAlpha(0);
    this.body2d.bringToTop(to);
    this.fade = this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: this.style.fadeMs,
      onUpdate: (tween) => {
        const t = tween.getValue();
        to.setAlpha(t);
        from.setAlpha(1 - t * t); // giữ ảnh cũ đậm lâu hơn để không bị "trong suốt"
      },
    });
  }

  /** Gọi mỗi frame; speed 0..1 so với tốc độ tối đa. */
  animate(dt, speed) {
    this.level += (speed - this.level) * (1 - Math.exp(-14 * dt));

    if (!this.walking && speed > 0.1) {
      this.walking = true;
      this.phase = 0;
      this.breath.stop();
      this.body2d.setScale(1);
      this.showTexture(this.walkKey);
    } else if (this.walking && speed < 0.05 && this.level < 0.08) {
      this.walking = false;
      this.body2d.setPosition(0, 0).setAngle(0).setScale(1);
      this.shadow.setScale(1);
      this.showTexture(this.restKey);
      this.breath = idleBreath(this.scene, this.body2d);
    }

    if (!this.walking) return;
    this.phase += (dt * 1000 * Math.PI) / this.style.bobMs;
    const lift = walkPose(this.body2d, this.phase, this.level, this.style);
    this.shadow.setScale(1 - this.style.shadowShrink * lift);
  }

  /** Ảnh gốc vẽ quay mặt sang phải. */
  face(direction) {
    this.sprites.forEach((sprite) => sprite.setFlipX(direction < 0));
  }
}