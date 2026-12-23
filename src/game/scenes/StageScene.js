import Phaser from 'phaser';
import { COLORS, BASE_WIDTH, GAME_HEIGHT } from '../config.js';
import wedding from '../../data/wedding.json';
import { mountUI } from '../../ui/overlay.js';
import { setSceneMusic } from '../../ui/audio.js';

/**
 * Placeholder màn kết: nút Tham gia → RSVP sẽ làm ở bước sau.
 * Mở từ "Xem thiệp ngay" thì có data.returnTo (scene đang ngủ) → hiện nút quay lại đúng chỗ đang chơi.
 */
export default class StageScene extends Phaser.Scene {
  constructor() {
    super('Stage');
  }

  create(data = {}) {
    const center = () => this.cameras.main.centerOn(BASE_WIDTH / 2, GAME_HEIGHT / 2);
    center();
    this.scale.on('resize', center);
    this.events.once('shutdown', () => this.scale.off('resize', center));

    this.addText(GAME_HEIGHT / 2 - 40, `${wedding.groom.name} ♥ ${wedding.bride.name}`, 56, '#E8B04B');
    this.addText(GAME_HEIGHT / 2 + 50, 'StageScene (placeholder thiệp mời)', 30, '#FFFFFF');
    this.cameras.main.setBackgroundColor(COLORS.night);
    this.cameras.main.fadeIn(300);
    setSceneMusic('Stage'); // bài valse tiệc cưới

    if (data.returnTo && this.scene.get(data.returnTo)) this.addBackButton(data.returnTo);
  }

  /** Nút "‹ Quay lại câu chuyện" góc trái trên: đánh thức scene cũ, giữ nguyên vị trí + tiến trình. */
  addBackButton(returnTo) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ctl ctl--pill ctl--skip ctl--back';
    button.textContent = '‹ Quay lại câu chuyện';
    button.setAttribute('aria-label', 'Quay lại màn chơi đang dở');
    button.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    const back = () => {
      unmount();
      this.scene.wake(returnTo);
      this.scene.stop();
    };
    button.addEventListener('pointerup', back, { once: true });
    button.addEventListener('click', (e) => e.detail === 0 && back()); // Enter từ bàn phím
    const unmount = mountUI(button, 'top-left');
    this.events.once('shutdown', unmount);
  }

  addText(y, text, size, color) {
    this.add
      .text(BASE_WIDTH / 2, y, text, { fontFamily: 'system-ui, sans-serif', fontSize: `${size}px`, color })
      .setOrigin(0.5);
  }
}
