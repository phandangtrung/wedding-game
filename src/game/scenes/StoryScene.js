// Khung chung cho các scene cốt truyện đi bộ (Gate, School, ...):
// nền parallax (far lặp, mid đi cùng thế giới), guest + Mimi, điểm tương tác từ story.json,
// thoại, xem ảnh, chuyển scene, và "Xem thiệp ngay" (scene ngủ, quay lại đúng chỗ cũ).
import Phaser from 'phaser';
import { COLORS, BASE_WIDTH, MAX_WIDTH, GAME_HEIGHT, GROUND_Y, ACTORS } from '../config.js';
import { getSceneStory, getDialog } from '../triggers.js';
import { fillTemplate } from '../template.js';
import { state, getGender, DEBUG } from '../../state.js';
import { preloadScene, ASSETS } from '../assets.js';
import TriggerSystem from '../TriggerSystem.js';
import Player from '../entities/Player.js';
import Mimi from '../entities/Mimi.js';
import { controls, lockControls } from '../../ui/controls.js';
import { playDialog } from '../../ui/DialogBox.js';
import { showPhoto } from '../../ui/PhotoViewer.js';
import { gameRectToUI, setUIState } from '../../ui/overlay.js';
import { playSfx } from '../../ui/sfx.js';
import { setSceneMusic } from '../../ui/audio.js';

/** Mặc định cho từng lớp; scene con ghi đè qua options.layers. */
const DEFAULT_LAYERS = {
  far: { visible: true, alpha: 1, tint: 0xffffff, blur: 1, factor: 0.2 }, // blur: 1 = nét, càng lớn càng mờ
  // mid = 1: vật trong ảnh mid (cổng, bảng...) phải đi cùng thế giới để nhân vật không bị trôi so với nền
  mid: { visible: true, alpha: 1, tint: 0xffffff, blur: 1, factor: 1 },
  ground: { visible: false, alpha: 0.9, color: 0x6e1423 }, // dải đất trơn dưới chân
  near: { visible: false, alpha: 1, tint: 0xffffff, blur: 1, factor: 1, cropBottom: 0.2 }, // chỉ giữ 20% dưới
};
export const DEPTH = { far: 0, behindMid: 0.5, mid: 1, ground: 2, props: 4, arrow: 6, actors: 10, near: 20, debug: 30 };

const FALLBACK_WORLD_WIDTH = BASE_WIDTH * 2; // khi thiếu ảnh mid
const DEFAULT_WALK = { startX: 360, minX: 90 }; // maxX mặc định = mép phải thế giới
const MIMI_ARROW_GAP = 55; // mũi tên trên đầu Mimi, cách đỉnh đầu (px)
const FADE_MS = 600;
const FADE_COLOR = [255, 245, 225]; // trắng ấm
const MEOW_HINT_MS = [5000, 10000]; // chưa nói chuyện với Mimi thì sau chừng này Mimi kêu "meo" một lần

export default class StoryScene extends Phaser.Scene {
  /** options: { layers: { far: {...}, mid: {...} }, sky: [top, bottom], actorsDepth? } */
  constructor(key, options = {}) {
    super(key);
    const layers = Object.fromEntries(
      Object.entries(DEFAULT_LAYERS).map(([name, value]) => [name, { ...value, ...options.layers?.[name] }]),
    );
    this.options = { sky: [0x2a0a12, 0xb8505a], ...options, layers };
  }

  preload() {
    preloadScene(this, this.scene.key);
  }

  create() {
    const key = this.scene.key;
    const { triggers, mimiSpots, walk } = getSceneStory(key);
    this.ground = Math.round(GAME_HEIGHT * (GROUND_Y[key] ?? 0.86));
    this.entering = false;

    // Thế giới rộng đúng bằng ảnh mid (vẽ một lần, không lặp) để vật trong ảnh luôn ở cùng một chỗ
    this.worldWidth = this.layerDisplayWidth('mid') ?? FALLBACK_WORLD_WIDTH;
    this.cameras.main.setBounds(0, 0, this.worldWidth, GAME_HEIGHT);

    // Trời (đứng yên) – chỉ thấy khi thiếu ảnh far
    const [top, bottom] = this.options.sky;
    this.add.graphics().fillGradientStyle(top, top, bottom, bottom, 1).fillRect(0, 0, MAX_WIDTH, GAME_HEIGHT).setScrollFactor(0);

    this.addLayer('far');
    this.createBehindMid?.(triggers);
    this.addLayer('mid');
    this.addGround();
    this.addLayer('near');
    this.createProps?.(triggers);

    // Vùng đi được khai báo theo scene trong story.json (walk)
    const { startX, minX, maxX } = { ...DEFAULT_WALK, maxX: this.worldWidth - 90, ...walk };
    // actorsDepth: scene có thể đặt nhân vật vào giữa các lớp nền (vd. Hallway: sau hàng cột mid, trước tường far)
    const actorsDepth = this.options.actorsDepth ?? DEPTH.actors;
    this.player = new Player(this, startX, this.ground, getGender(), { minX, maxX }).setDepth(actorsDepth);

    const spot = mimiSpots[0]; // mỗi scene một Mimi, đứng yên tại điểm này; không khai báo thì không có Mimi
    // Mimi luôn nằm dưới guest
    if (spot) this.mimi = new Mimi(this, this.player, spot.x, { facing: spot.facing }).setDepth(actorsDepth - 0.05);

    this.triggers = new TriggerSystem(this, {
      items: [
        ...triggers.map((item) => ({ ...item, kind: 'trigger' })),
        ...(spot ? [{ arrowY: ACTORS.mimi.height + MIMI_ARROW_GAP, ...spot, id: 'mimi', kind: 'mimi' }] : []),
      ],
      ground: this.ground,
      arrowDepth: DEPTH.arrow,
      onActivate: (item) => this.handleAction(item),
      onFocus: (item, previous) => this.onFocus?.(item, previous),
      canGuide: (item) => this.canGuide?.(item) ?? true,
      canInteract: (item) => this.canInteract?.(item) ?? true,
    });

    if (this.mimi) this.scheduleMeowHint();

    this.cameras.main.startFollow(this.player, false, 0.12, 1);
    this.cameras.main.fadeIn(FADE_MS / 2, ...FADE_COLOR);
    if (DEBUG) this.addDebug();
    this.bindLifecycle();
  }

  update(time, delta) {
    const dt = Math.min(delta, 50) / 1000;
    this.player.move(controls.direction, dt);
    this.mimi?.update();
    this.walkText?.setText(`player ${this.player.walkInfo()}\nmimi   ${this.mimi?.walkInfo() ?? '-'}`);
    this.triggers.update(this.player.x);
  }

  /** Gợi ý: một lần mỗi scene, nếu tới lúc đó khách vẫn chưa nói chuyện với Mimi. Hẹn giờ dừng theo scene (sleep/pause). */
  scheduleMeowHint() {
    const [min, max] = MEOW_HINT_MS;
    this.time.delayedCall(Phaser.Math.Between(min, max), () => {
      if (this.triggers.done.has('mimi') || this.triggers.busy) return;
      playSfx('meow');
      this.mimi.setEmotion('wave');
      this.time.delayedCall(1100, () => !this.triggers.busy && this.mimi.setEmotion('idle'));
    });
  }

  // ---------- Hành động (từ story.json) ----------

  /** Trả Promise; false = chưa tính là xong. Scene con có thể ghi đè từng action. */
  handleAction(item) {
    if (item.kind === 'mimi') return this.talk(item.dialogId);
    switch (item.action) {
      case 'dialog':
        return this.talk(item.dialogId);
      case 'photo':
        return this.viewPhoto(item);
      case 'enter':
        return this.goNext(item.next);
      default:
        console.warn(`[${this.scene.key}] action "${item.action}" chưa hỗ trợ`, item);
        return Promise.resolve(false);
    }
  }

  /** Phát đoạn thoại, Mimi đổi cảm xúc theo từng câu (line.emotion). */
  async talk(dialogId) {
    const lines = getDialog(dialogId);
    lockControls(true);
    try {
      await playDialog(lines, {
        id: dialogId,
        onLine: (line) => line.speaker.id === 'mimi' && this.mimi?.setEmotion(line.emotion ?? 'happy'),
      });
    } finally {
      this.mimi?.setEmotion('idle');
      lockControls(false);
    }
  }

  /** Thoại do scene tự gọi (gợi ý, phản ứng): ẩn mũi tên + nút pill như khi khách bấm tương tác. */
  async say(dialogId) {
    this.triggers.busy = true;
    try {
      await this.talk(dialogId);
    } finally {
      this.triggers.busy = false;
      this.triggers.refresh();
    }
  }

  /** Phóng ảnh từ vật thể (target: GameObject có getBounds) ra giữa màn hình, đóng xong phát thoại tiếp theo nếu có. */
  async viewPhoto(item, target) {
    lockControls(true);
    try {
      const source = this.textures.exists(item.photo) ? this.textures.get(item.photo).getSourceImage() : null;
      await showPhoto({
        src: ASSETS[item.photo] ?? item.photo,
        caption: fillTemplate(item.caption ?? ''), // caption cũng dùng được {groom}, {bride}...
        from: target ? this.screenRect(target) : undefined,
        aspect: source ? source.width / source.height : 1, // ảnh dọc → khung dọc
      });
    } finally {
      lockControls(false);
    }
    if (item.afterDialog) await this.talk(item.afterDialog);
  }

  /** Mờ dần sang scene kế; chưa có scene đó thì hiện lại như cũ và trả false (thử lại được). */
  goNext(next) {
    if (this.entering) return Promise.resolve(false);
    this.entering = true;
    lockControls(true);
    const camera = this.cameras.main;
    return new Promise((resolve) => {
      camera.fadeOut(FADE_MS, ...FADE_COLOR);
      camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        lockControls(false);
        if (next && this.scene.get(next)) {
          this.scene.start(next);
          return resolve(true);
        }
        console.info(`[${this.scene.key}] Scene "${next}" chưa có, tạm ở lại.`);
        camera.fadeIn(FADE_MS / 2, ...FADE_COLOR);
        this.entering = false;
        this.onReturnFromMissingScene?.();
        resolve(false);
      });
    });
  }

  /** Hình chữ nhật của vật trên màn hình, theo px của #ui. */
  screenRect(target) {
    const bounds = target.getBounds();
    const view = this.cameras.main.worldView;
    return gameRectToUI({ x: bounds.x - view.x, y: bounds.y - view.y, width: bounds.width, height: bounds.height });
  }

  // ---------- Xem thiệp ngay / quay lại ----------

  skipToCard() {
    this.scene.launch('Stage', { returnTo: this.scene.key });
    this.scene.sleep();
  }

  /**
   * Hiện nút điều khiển theo trạng thái scene: rowControls (River, chỉ đi tới) → một nút "Chèo" thay cho ◀ ▶;
   * canMove === false → ẩn nút đi (vd. thuyền đã tới nơi).
   */
  showControls() {
    controls.show({ skip: () => this.skipToCard(), row: this.rowControls === true, move: this.canMove !== false });
  }

  bindLifecycle() {
    const showControls = () => this.showControls();
    const onSleep = () => {
      controls.hide();
      setUIState('is-suspended', true); // giấu thoại/ảnh đang mở dở
    };
    const onWake = () => {
      setUIState('is-suspended', false);
      setSceneMusic(this.scene.key); // quay lại từ Stage: bài của scene phát tiếp
      showControls();
      this.triggers.refresh();
    };
    showControls();
    setSceneMusic(this.scene.key); // mỗi scene một bài nhạc nền (crossfade)
    this.events.on(Phaser.Scenes.Events.PAUSE, controls.releaseAll); // xoay máy giữa lúc đang giữ nút
    this.events.on(Phaser.Scenes.Events.SLEEP, onSleep);
    this.events.on(Phaser.Scenes.Events.WAKE, onWake);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, controls.releaseAll);
      this.events.off(Phaser.Scenes.Events.SLEEP, onSleep);
      this.events.off(Phaser.Scenes.Events.WAKE, onWake);
      controls.hide();
    });
  }

  // ---------- Nền ----------

  /** Bề rộng hiển thị của một lớp nền (ảnh co theo chiều cao game); thiếu ảnh thì null. */
  layerDisplayWidth(name) {
    const key = `${this.scene.key.toLowerCase()}_${name}`;
    if (!this.textures.exists(key)) return null;
    const source = this.textures.get(key).getSourceImage();
    return Math.round(source.width * (GAME_HEIGHT / source.height));
  }

  /** Bề rộng cần vẽ để lớp có scrollFactor này phủ hết hành trình camera. */
  layerWidth(factor) {
    return Math.max(MAX_WIDTH, MAX_WIDTH + (this.worldWidth - MAX_WIDTH) * factor);
  }

  addLayer(name) {
    const { visible, alpha, tint, blur, cropBottom, factor, mirror } = this.options.layers[name];
    if (!visible) return;
    let key = `${this.scene.key.toLowerCase()}_${name}`;
    if (!this.textures.exists(key)) return this.addFallback(name);
    if (blur > 1) key = this.softTexture(key, blur);

    const source = this.textures.get(key).getSourceImage();
    const width = Math.round(source.width * (GAME_HEIGHT / source.height));
    // lớp trôi chậm (far) hoặc nhanh hơn thế giới (near > 1) thì lặp cho phủ kín; factor 1 vẽ một lần
    const total = factor !== 1 ? this.layerWidth(factor) : width;
    for (let x = 0; x < total; x += width) {
      const image = this.add
        .image(x, 0, key)
        .setOrigin(0)
        .setDisplaySize(width, GAME_HEIGHT)
        .setScrollFactor(factor, 1)
        .setAlpha(alpha)
        .setTint(tint)
        .setDepth(DEPTH[name]);
      if (cropBottom) image.setCrop(0, source.height * (1 - cropBottom), source.width, source.height * cropBottom);
      if (mirror && (x / width) % 2 === 1) image.setFlipX(true); // lặp kiểu soi gương để không lộ đường nối
    }
  }

  /** Làm mờ một lần lúc tạo (thu nhỏ rồi phóng lại): chạy được cả Canvas, không tốn FPS. */
  softTexture(key, factor) {
    const softKey = `${key}_soft${factor}`;
    if (this.textures.exists(softKey)) return softKey;
    const source = this.textures.get(key).getSourceImage();
    const canvas = this.textures.createCanvas(softKey, Math.round(source.width / factor), Math.round(source.height / factor));
    canvas.context.imageSmoothingQuality = 'high';
    canvas.context.drawImage(source, 0, 0, canvas.width, canvas.height);
    canvas.refresh();
    return softKey;
  }

  /** Thiếu ảnh: vài hình khối thưa, đơn giản. */
  addFallback(name) {
    if (name === 'near') return;
    const { alpha, factor } = this.options.layers[name];
    const [gap, width, height, color] = name === 'far' ? [620, 520, 300, 0x5b2333] : [760, 220, 180, 0x8a2b36];
    for (let x = 0; x < this.layerWidth(factor); x += gap) {
      const shape =
        name === 'far'
          ? this.add.ellipse(x + width / 2, this.ground, width, height, color)
          : this.add.rectangle(x + 120, this.ground, width, height, color).setOrigin(0, 1);
      shape.setScrollFactor(factor, 1).setAlpha(alpha).setDepth(DEPTH[name]);
    }
  }

  addGround() {
    const { visible, alpha, color } = this.options.layers.ground;
    if (!visible) return;
    this.add
      .rectangle(0, this.ground, this.worldWidth, GAME_HEIGHT - this.ground, color, alpha)
      .setOrigin(0)
      .setDepth(DEPTH.ground);
  }

  // ---------- ?debug=1 ----------

  addDebug() {
    const key = this.scene.key;
    this.add.rectangle(0, this.ground, this.worldWidth, 4, 0xff0000).setOrigin(0, 0.5).setDepth(DEPTH.debug);
    for (const x of [this.player.minX, this.player.maxX]) {
      this.add.rectangle(x, this.ground, 4, 360, COLORS.gold).setOrigin(0.5, 1).setDepth(DEPTH.debug); // giới hạn đi
    }
    this.add
      .text(16, 16, `${key} · GROUND_Y=${GROUND_Y[key] ?? 0.86} (${this.ground}px) · code: ${state.code ?? '-'}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '22px',
        color: '#ffffff',
      })
      .setScrollFactor(0)
      .setDepth(DEPTH.debug);
    // Khung vùng tương tác: xanh lá = trigger, xanh dương = Mimi
    for (const item of this.triggers.items) {
      const color = item.kind === 'mimi' ? 0x4aa3ff : 0x3ddc84;
      this.add
        .rectangle(item.x, this.ground, item.radius * 2, 320, color, 0.12)
        .setOrigin(0.5, 1)
        .setStrokeStyle(2, color)
        .setDepth(DEPTH.debug);
      const requires = item.requires?.length ? ` ← ${item.requires.join(', ')}` : '';
      this.add
        .text(item.x, this.ground - 326, `${item.id}${requires}`, {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '16px',
          color: '#ffffff',
        })
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.debug);
    }
    this.walkText = this.add
      .text(16, 48, '', { fontFamily: 'ui-monospace, monospace', fontSize: '18px', color: '#ffd58a' })
      .setScrollFactor(0)
      .setDepth(DEPTH.debug);
  }
}
