import Phaser from 'phaser';
import { COLORS, BASE_WIDTH, GAME_HEIGHT, IS_DEBUG } from '../config.js';
import { preloadScene } from '../assets.js';
import { loadFonts } from '../../ui/fonts.js';
import { loadGuest } from '../../state.js';

const MIN_MS = 700; // giữ loading bar đủ lâu để không bị chớp

/** Chỉ mode debug: ?scene=Hallway để vào thẳng một màn (nút Debug dùng cách này). Mode release luôn bắt đầu ở Gate. */
function startScene(boot) {
  const wanted = IS_DEBUG ? new URLSearchParams(window.location.search).get('scene') : null;
  return wanted && boot.scene.get(wanted) ? wanted : 'Gate';
}

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    this.startedAt = performance.now();
    this.progress = 0;
    this.createLoadingBar();
    this.load.on('progress', (value) => this.drawBar(value));
    preloadScene(this, 'Gate');
  }

  create() {
    const wait = Math.max(0, MIN_MS - (performance.now() - this.startedAt));
    // chữ viết tay trong canvas (bảng School) cần font sẵn trước khi vẽ; thông tin khách (?code=) cần trước Gate để xưng hô + chọn nhân vật
    const ready = Promise.all([loadFonts(), loadGuest()]);
    this.tweens.addCounter({
      from: this.progress,
      to: 1,
      duration: wait,
      onUpdate: (tween) => this.drawBar(tween.getValue()),
      onComplete: () => ready.then(() => this.loadGuestSprites().then(() => this.scene.start(startScene(this)))),
    });
  }

  /** preload chạy trước khi biết khách (nam mặc định): khách nữ → tải thêm ảnh nhân vật đúng giới tính trước khi vào scene. */
  loadGuestSprites() {
    const first = startScene(this);
    preloadScene(this, first);
    if (!this.load.list.size) return Promise.resolve();
    return new Promise((resolve) => {
      this.load.once('complete', resolve);
      this.load.start();
    });
  }

  createLoadingBar() {
    // Bố cục theo khung mốc, camera giữ nó ở giữa với mọi chiều rộng
    const width = BASE_WIDTH;
    const height = GAME_HEIGHT;
    const center = () => this.cameras.main.centerOn(width / 2, height / 2);
    center();
    this.scale.on('resize', center);
    this.events.once('shutdown', () => this.scale.off('resize', center));
    this.barRect = { x: width * 0.25, y: height / 2, w: width * 0.5, h: 36 };

    this.add
      .text(width / 2, height / 2 - 80, 'Đang chuẩn bị thiệp...', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '34px',
        color: '#FFFFFF',
      })
      .setOrigin(0.5);

    this.bar = this.add.graphics();
    this.drawBar(0);
  }

  drawBar(value) {
    this.progress = value;
    const { x, y, w, h } = this.barRect;
    this.bar.clear();
    this.bar.fillStyle(COLORS.white, 0.15).fillRoundedRect(x, y, w, h, h / 2);
    if (value > 0) {
      const fill = Math.max(h - 8, (w - 8) * value);
      this.bar.fillStyle(COLORS.red).fillRoundedRect(x + 4, y + 4, fill, h - 8, (h - 8) / 2);
    }
    this.bar.lineStyle(4, COLORS.gold).strokeRoundedRect(x, y, w, h, h / 2);
  }
}