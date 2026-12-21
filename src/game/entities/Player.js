import Actor from './Actor.js';

const MAX_SPEED = 320; // px/giây
const ACCEL = 1400;
const DECEL = 1800;

export default class Player extends Actor {
  constructor(scene, x, y, gender, { minX, maxX }) {
    super(scene, x, y, {
      idleKey: `guest_${gender}_idle`,
      walkKey: `guest_${gender}_walk`,
      height: 220,
      placeholderWidth: 110,
      shadowWidth: 110,
      step: 180,
    });
    this.minX = minX;
    this.maxX = maxX;
    this.velocity = 0;
    this.facing = 1;
  }

  /** direction: -1 | 0 | 1, dt tính bằng giây. */
  move(direction, dt) {
    const target = direction * MAX_SPEED;
    const step = (direction ? ACCEL : DECEL) * dt;
    this.velocity += Math.max(-step, Math.min(step, target - this.velocity));

    const next = this.x + this.velocity * dt;
    this.x = Math.max(this.minX, Math.min(this.maxX, next));
    if (this.x !== next) this.velocity = 0; // chạm biên

    if (direction) {
      this.facing = direction;
      this.face(direction);
    }
    // Thả nút là về idle ngay, dù còn trượt một đoạn ngắn
    this.setMoving(direction !== 0 && Math.abs(this.velocity) > 0);
    this.updateShadow();
  }
}