import Actor from './Actor.js';
import { ACTORS } from '../config.js';

const TURN_DEAD_ZONE = 12; // px: guest đứng sát Mimi thì giữ hướng cũ, tránh lật qua lật lại
const EMOTIONS = ['idle', 'happy', 'jump', 'surprised', 'cry', 'wave'];

export default class Mimi extends Actor {
  /** Mimi đứng yên tại x (không đi theo). y mặc định là mặt đất của guest; River truyền y của sàn thuyền. */
  constructor(scene, player, x, { y = player.y, facing = 1 } = {}) {
    super(scene, x, y, {
      idleKey: 'mimi_idle',
      walkPrefix: 'mimi_walk',
      placeholderWidth: 90,
      style: ACTORS.mimi,
    });
    this.player = player;
    this.face(facing);
  }

  /** Luôn quay mặt về phía guest. Idle thở nhẹ do Actor lo. */
  update() {
    const side = this.player.x - this.x;
    if (Math.abs(side) > TURN_DEAD_ZONE) this.face(side > 0 ? 1 : -1);
  }

  /** name: idle | happy | jump | surprised | cry | wave. Thiếu ảnh thì giữ idle. */
  setEmotion(name) {
    if (!EMOTIONS.includes(name)) return;
    const key = `mimi_${name}`;
    this.restKey = this.scene.textures.exists(key) ? key : this.idleKey;
    if (!this.walking) this.showTexture(this.restKey);
  }
}
