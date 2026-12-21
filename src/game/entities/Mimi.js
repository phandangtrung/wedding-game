import Actor from './Actor.js';
import { MAX_SPEED } from './Player.js';
import { ACTORS } from '../config.js';

const FOLLOW_DISTANCE = 130;
const EMOTIONS = ['idle', 'happy', 'jump', 'surprised', 'cry', 'wave'];

export default class Mimi extends Actor {
  constructor(scene, player) {
    super(scene, player.x - FOLLOW_DISTANCE, player.y, {
      idleKey: 'mimi_idle',
      walkKey: 'mimi_walk',
      placeholderWidth: 90,
      style: ACTORS.mimi,
    });
    this.player = player;
  }

  update(dt) {
    if (dt <= 0) return;
    const target = this.player.x - this.player.facing * FOLLOW_DISTANCE;
    const dx = (target - this.x) * (1 - Math.exp(-4 * dt)); // lerp không phụ thuộc FPS
    this.x += dx;
    this.face(this.player.facing);
    this.animate(dt, Math.min(1, Math.abs(dx) / dt / MAX_SPEED));
  }

  /** name: idle | happy | jump | surprised | cry | wave. Thiếu ảnh thì giữ idle. */
  setEmotion(name) {
    if (!EMOTIONS.includes(name)) return;
    const key = `mimi_${name}`;
    this.restKey = this.scene.textures.exists(key) ? key : this.idleKey;
    if (!this.walking) this.showTexture(this.restKey);
  }
}