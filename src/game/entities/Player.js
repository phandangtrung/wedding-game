import Actor from './Actor.js';
import { ACTORS, SPEED_BOOST } from '../config.js';
import { playSfx } from '../../ui/sfx.js';

export const MAX_SPEED = 320 * (1 + SPEED_BOOST); // px/giây
const ACCEL = 1400;
const DECEL = 1800;

export default class Player extends Actor {
  constructor(scene, x, y, gender, { minX, maxX }) {
    super(scene, x, y, {
      idleKey: `guest_${gender}_idle`,
      walkPrefix: `guest_${gender}_walk`,
      placeholderWidth: 110,
      style: ACTORS.player,
    });
    this.minX = minX;
    this.maxX = maxX;
    this.velocity = 0;
    this.facing = 1;
    this.onStep = () => playSfx('step');
  }

  /** direction: -1 | 0 | 1, dt tính bằng giây. */
  move(direction, dt) {
    const target = direction * MAX_SPEED;
    const step = (direction ? ACCEL : DECEL) * dt;
    this.velocity += Math.max(-step, Math.min(step, target - this.velocity));

    const prevX = this.x;
    const next = this.x + this.velocity * dt;
    this.x = Math.max(this.minX, Math.min(this.maxX, next));
    if (this.x !== next) this.velocity = 0; // chạm biên

    if (direction) {
      this.facing = direction;
      this.face(direction);
    }
    this.animate(dt, Math.abs(this.velocity) / MAX_SPEED, this.x - prevX);
  }
}