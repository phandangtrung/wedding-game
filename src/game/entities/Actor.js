// Bóng tại mặt đất + thân + 2 ảnh chồng nhau (cross-fade khi đổi cảm xúc).
// Walk: 4 frame đổi theo quãng đường đã đi (STEP_PX), frame 2 và 4 nhấc nhẹ lên.
import Phaser from 'phaser';
import { idleBreath, reducedMotion } from '../fx/motion.js';
import { COLORS, STEP_PX, WALK_LIFT_PX } from '../config.js';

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
  constructor(scene, x, y, { idleKey, walkPrefix, placeholderWidth, style }) {
    super(scene, x, y);
    ensureTexture(scene, idleKey, placeholderWidth, style.height);
    this.style = style;
    this.idleKey = idleKey;
    // <prefix>_1..4; frame nào thiếu thì tạm dùng ảnh idle, không crash
    this.walkKeys = [1, 2, 3, 4].map((i) => {
      const key = `${walkPrefix}_${i}`;
      return scene.textures.exists(key) ? key : idleKey;
    });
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
    this.frame = 0; // 0..3 ↔ walk_1..4
    this.dist = 0; // quãng đường cộng dồn từ lần đổi frame gần nhất (px)
    this.breath = idleBreath(scene, this.body2d);
  }

  fit(sprite, key) {
    sprite.setTexture(key).setOrigin(0.5, 1);
    sprite.setScale(this.style.height / sprite.height); // không phụ thuộc cỡ file
  }

  showTexture(key, instant = false) {
    const from = this.sprites[this.front];
    if (from.texture.key === key) return;
    if (instant) {
      // Đổi ngay, không fade: walk đổi frame mỗi ~28px nên fade sẽ bị mờ/chồng hình
      this.fade?.stop();
      const other = this.sprites[1 - this.front];
      this.fit(from, key);
      from.setAlpha(1);
      other.setAlpha(0);
      return;
    }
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

  /** Gọi mỗi frame; speed 0..1 so với tốc độ tối đa, dx = quãng đường vừa đi (px, có dấu). */
  animate(dt, speed, dx = 0) {
    if (!this.walking && speed > 0.1) {
      this.walking = true;
      this.frame = 0;
      this.dist = 0;
      this.breath.stop();
      this.body2d.setScale(1);
      this.showWalkFrame();
    } else if (this.walking && speed < 0.05) {
      this.stopWalk();
    }

    if (!this.walking) return;
    this.dist += Math.abs(dx); // đổi hướng chỉ flipX, không reset frame/quãng đường
    let changed = false;
    while (this.dist >= STEP_PX) {
      this.dist -= STEP_PX;
      this.frame = (this.frame + 1) % 4;
      changed = true;
    }
    if (changed) this.showWalkFrame();
  }

  /** Hiện frame hiện tại; frame 2 và 4 (index lẻ) nhấc lên WALK_LIFT_PX, chỉ phần hiển thị. */
  showWalkFrame() {
    if (this.frame % 2 === 0) this.onStep?.(); // frame 1 và 3 = chân chạm đất
    const lifted = this.frame % 2 === 1 && !reducedMotion();
    this.showTexture(this.walkKeys[this.frame], true);
    this.body2d.y = lifted ? -WALK_LIFT_PX : 0;
    this.shadow.setScale(lifted ? 1 - this.style.shadowShrink : 1);
  }

  /** Dừng: về idle ngay, reset quãng đường và bob. */
  stopWalk() {
    this.walking = false;
    this.frame = 0;
    this.dist = 0;
    this.body2d.setPosition(0, 0).setAngle(0).setScale(1);
    this.shadow.setScale(1);
    this.showTexture(this.restKey, true);
    this.breath = idleBreath(this.scene, this.body2d);
  }

  /** Cho ?debug=1, ví dụ "2/4 · 13.5/28px" hoặc "idle". */
  walkInfo() {
    return this.walking ? `${this.frame + 1}/4 · ${this.dist.toFixed(1)}/${STEP_PX}px` : 'idle';
  }

  /** Ảnh gốc vẽ quay mặt sang phải. */
  face(direction) {
    this.sprites.forEach((sprite) => sprite.setFlipX(direction < 0));
  }
}