import Actor from './Actor.js';

const FOLLOW_DISTANCE = 130;
const EMOTIONS = ['idle', 'happy', 'jump', 'surprised', 'cry', 'wave'];

export default class Mimi extends Actor {
  constructor(scene, player) {
    super(scene, player.x - FOLLOW_DISTANCE, player.y, {
      idleKey: 'mimi_idle',
      walkKey: 'mimi_walk',
      height: 120,
      placeholderWidth: 90,
      shadowWidth: 70,
      step: 150, // nhún nhanh hơn player
    });
    this.player = player;
  }

  update(dt) {
    const target = this.player.x - this.player.facing * FOLLOW_DISTANCE;
    this.x += (target - this.x) * (1 - Math.exp(-4 * dt)); // lerp không phụ thuộc FPS
    this.face(this.player.facing);
    // Hai ngưỡng khác nhau để không nhấp nháy giữa walk và idle
    this.setMoving(Math.abs(target - this.x) > (this.moving ? 8 : 20));
    this.updateShadow();
  }

  /** name: idle | happy | jump | surprised | cry | wave. Thiếu ảnh thì giữ idle. */
  setEmotion(name) {
    if (!EMOTIONS.includes(name)) return;
    const key = `mimi_${name}`;
    this.restKey = this.scene.textures.exists(key) ? key : this.idleKey;
    if (!this.moving) this.applyMotion();
  }
}