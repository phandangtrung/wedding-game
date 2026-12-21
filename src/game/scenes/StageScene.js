import Phaser from 'phaser';
import { COLORS, BASE_WIDTH, GAME_HEIGHT } from '../config.js';

/** Placeholder màn kết: nút Tham gia → RSVP sẽ làm ở bước sau. */
export default class StageScene extends Phaser.Scene {
  constructor() {
    super('Stage');
  }

  create() {
    const center = () => this.cameras.main.centerOn(BASE_WIDTH / 2, GAME_HEIGHT / 2);
    center();
    this.scale.on('resize', center);
    this.events.once('shutdown', () => this.scale.off('resize', center));

    this.addText(GAME_HEIGHT / 2 - 40, 'Đăng Trung ♥ Thanh Thuý', 56, '#E8B04B');
    this.addText(GAME_HEIGHT / 2 + 50, 'StageScene (placeholder thiệp mời)', 30, '#FFFFFF');
    this.cameras.main.setBackgroundColor(COLORS.night);
  }

  addText(y, text, size, color) {
    this.add
      .text(BASE_WIDTH / 2, y, text, { fontFamily: 'system-ui, sans-serif', fontSize: `${size}px`, color })
      .setOrigin(0.5);
  }
}