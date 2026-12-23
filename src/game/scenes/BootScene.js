import Phaser from 'phaser';
import { IS_DEBUG } from '../config.js';
import { preloadScene } from '../assets.js';
import { loadFonts } from '../../ui/fonts.js';
import { state, loadGuest, hasInvite } from '../../state.js';
import { fillTemplate } from '../template.js';
import { createThreadLoader } from '../../ui/ThreadLoader.js';
import { setSceneMusic } from '../../ui/audio.js';

const MIN_MS = 900; // giữ màn tải đủ lâu để viền vàng chạy hết, không bị chớp
const ASSET_SHARE = 0.85; // phần % của tải ảnh; phần còn lại: font + thông tin khách + ảnh đúng giới tính

/** Chỉ mode debug: ?scene=Hallway để vào thẳng một màn (nút Debug dùng cách này). Mode release luôn bắt đầu ở Gate. */
function wantedScene(boot) {
  const wanted = IS_DEBUG ? new URLSearchParams(window.location.search).get('scene') : null;
  return wanted && boot.scene.get(wanted) ? wanted : null;
}
const startScene = (boot) => wantedScene(boot) ?? 'Gate';

/**
 * Màn tải = Mimi chạy trên sợi chỉ đỏ (src/ui/ThreadLoader.js). Tải xong → Mimi tới trái tim, "Chạm để mở thiệp":
 * cú chạm này là thao tác đầu tiên → nhạc nền Gate vào ngay → mờ dần sang Gate. Debug ?scene=…: bỏ qua màn tải, vào thẳng.
 */
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    this.startedAt = performance.now();
    this.loader = createThreadLoader();
    this.load.on('progress', (value) => this.loader.setProgress(value * ASSET_SHARE));
    preloadScene(this, 'Gate');
    // Bắt đầu ngay, song song với tải ảnh: máy chủ Apps Script mất ~2–4s mỗi lần trả lời
    this.fontsReady = loadFonts();
    this.guestReady = loadGuest();
  }

  async create() {
    // chữ viết tay trong canvas (bảng School) cần font sẵn trước khi vẽ; thông tin khách (?code=) cần trước Gate để xưng hô + chọn nhân vật
    this.loader.waiting(this.guestReady && state.code ? 'Mimi sắp tới nơi rồi…' : null); // % nhích dần khi chờ
    await Promise.all([
      this.fontsReady,
      this.guestReady,
      new Promise((resolve) => setTimeout(resolve, Math.max(0, MIN_MS - (performance.now() - this.startedAt)))),
    ]);
    await this.loadGuestSprites();

    const loader = this.loader;
    const next = startScene(this);
    if (wantedScene(this)) {
      loader.destroy();
      this.scene.start(next);
      return;
    }
    // Chọn sẵn bài của scene đầu (dò file là bất đồng bộ) → cú chạm mở thiệp (thao tác đầu tiên) phát nhạc ngay trong sự kiện chạm
    setSceneMusic(next);
    await loader.ready({ label: hasInvite() ? fillTemplate('{Xung} {name}') : '' });
    await loader.open({ onCardOut: () => this.scene.start(next) });
    loader.destroy();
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
}
