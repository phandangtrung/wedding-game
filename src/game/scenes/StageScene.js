import Phaser from 'phaser';
import { GAME_HEIGHT, ACTORS } from '../config.js';
import { preloadScene } from '../assets.js';
import { getDialog } from '../triggers.js';
import { getGender } from '../../state.js';
import { idleBreath, reducedMotion } from '../fx/motion.js';
import { sparkle, burst, softGlow } from '../fx/particles.js';
import { mountUI } from '../../ui/overlay.js';
import { setSceneMusic } from '../../ui/audio.js';
import { playSfx } from '../../ui/sfx.js';
import { playDialog } from '../../ui/DialogBox.js';
import { showInviteCard } from '../../ui/InviteCard.js';

/**
 * Kết – Sân khấu tiệc cưới (ảnh stage.webp 2400×800, co theo cao 720 → rộng 2160, camera đứng yên giữa ảnh).
 * Mở màn: sân khấu tối → đèn rọi bật lần lượt → sáng dần, Trung & Thuý hiện ra vẫy tay, cánh hoa hồng rơi.
 * Mimi + khách đứng dưới sân khấu (không thoại lúc đầu) → thiệp mời (DOM, bên phải) → "Tham gia" → RSVP
 * → gửi xong: pháo hoa, đôi uyên ương tạo dáng (couple_pose), Mimi thoại cảm ơn (stage_thanks).
 * Mở từ "Xem thiệp ngay" (data.returnTo): mở màn ngắn, có nút "‹ Quay lại câu chuyện".
 * Đi hết truyện tới đây: thiệp có nút "Xem lại câu chuyện" (về Gate).
 */

/** Vị trí theo khung nhìn (tỉ lệ bề rộng màn hình) để thiệp bên phải không che nhân vật ở mọi tỉ lệ 960–1680. */
const LAYOUT = {
  couple: { x: 0.36, feet: 548, height: 270 }, // đứng trên sàn sân khấu (mặt sàn ảnh y ~610/800)
  guest: { x: 0.17, feet: 706 }, // dưới sân khấu, trên thảm đỏ
  mimi: { x: 0.07, feet: 708 },
};
/** Đèn rọi trên trần (x theo ảnh 2400 rộng, y đầu đèn). */
const SPOTS = { xs: [630, 855, 1020, 1200, 1375, 1545, 1765], y: 20, stepMs: 130 };
const PETALS = { count: 16, speed: [40, 70] };

export default class StageScene extends Phaser.Scene {
  constructor() {
    super('Stage');
  }

  preload() {
    preloadScene(this, 'Stage');
  }

  create(data = {}) {
    this.card = null;
    this.returnTo = data.returnTo && this.scene.get(data.returnTo) ? data.returnTo : null;
    this.addBackground();
    this.addActors();
    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.layout, this);
      this.card?.destroy();
      this.card = null;
    });

    this.cameras.main.fadeIn(400);
    setSceneMusic('Stage'); // bài valse tiệc cưới
    if (this.returnTo) this.addBackButton(this.returnTo);
    this.playIntro();
  }

  // ---------- Dựng cảnh ----------

  addBackground() {
    if (this.textures.exists('stage')) {
      this.bg = this.add.image(0, 0, 'stage').setOrigin(0, 0);
      this.bg.setScale(GAME_HEIGHT / this.bg.height);
    }
    this.worldWidth = this.bg ? this.bg.displayWidth : 2160;
    this.imageScale = this.bg ? this.bg.scale : 0.9;
    this.cameras.main.setBackgroundColor(0x2a0a12);

    // Lớp tối phủ lúc mở màn (rộng dư cho mọi tỉ lệ màn hình) + quầng sáng ở các đèn rọi trên trần
    this.dim = this.add.rectangle(0, 0, this.worldWidth, GAME_HEIGHT, 0x12040a, 0.78).setOrigin(0).setDepth(20);
    this.spots = SPOTS.xs.map((x) =>
      softGlow(this, x * this.imageScale, SPOTS.y + 30, 150, 110, 0xffe2a8, 0.85).setDepth(21).setAlpha(0),
    );
  }

  addActors() {
    const { couple } = LAYOUT;
    this.coupleShadow = this.add.ellipse(0, couple.feet, 230, 30, 0x000000, 0.25).setDepth(4);
    this.couple = this.add.container(0, couple.feet).setDepth(5);
    this.coupleImages = ['couple_wave', 'couple_pose']
      .filter((key) => this.textures.exists(key))
      .map((key, i) => {
        const image = this.add.image(0, 0, key).setOrigin(0.5, 1).setAlpha(i === 0 ? 1 : 0);
        image.setScale(couple.height / image.height);
        return image;
      });
    this.couple.add(this.coupleImages);

    const guestKey = `guest_${getGender()}_idle`;
    if (this.textures.exists(guestKey)) {
      this.guestShadow = this.add
        .ellipse(0, LAYOUT.guest.feet, ACTORS.player.shadowWidth, 18, 0x000000, 0.25)
        .setDepth(7);
      this.guest = this.add.image(0, LAYOUT.guest.feet, guestKey).setOrigin(0.5, 1).setDepth(8);
      this.guest.setScale(ACTORS.player.height / this.guest.height);
      idleBreath(this, this.guest);
    }
    if (this.textures.exists('mimi_happy')) {
      this.mimi = this.add.image(0, LAYOUT.mimi.feet, 'mimi_happy').setOrigin(0.5, 1).setDepth(8);
      this.mimiScale = ACTORS.mimi.height / this.mimi.height;
      this.mimi.setScale(this.mimiScale);
      idleBreath(this, this.mimi, { duration: 1300 });
    }
  }

  /** Camera giữa ảnh; nhân vật đặt theo tỉ lệ khung nhìn (gọi lại khi đổi kích thước). */
  layout() {
    const width = this.scale.width;
    this.cameras.main.centerOn(this.worldWidth / 2, GAME_HEIGHT / 2);
    const left = this.worldWidth / 2 - width / 2;
    const at = (ratio) => left + width * ratio;
    this.couple.x = this.coupleShadow.x = at(LAYOUT.couple.x);
    if (this.guest) this.guest.x = this.guestShadow.x = at(LAYOUT.guest.x);
    if (this.mimi) this.mimi.x = at(LAYOUT.mimi.x);
  }

  // ---------- Mở màn ----------

  async playIntro() {
    const quick = reducedMotion();
    const short = Boolean(this.returnTo); // mở từ "Xem thiệp ngay": mở màn nhanh hơn
    this.couple.setAlpha(0);
    if (!quick) this.couple.setScale(0.92);

    if (!quick) {
      await this.wait(short ? 150 : 450);
      for (const spot of this.spots) {
        this.tweens.add({ targets: spot, alpha: 1, duration: 260 });
        await this.wait(short ? 60 : SPOTS.stepMs);
      }
      playSfx('chime', { volume: 0.7 });
    }
    this.tweens.add({ targets: this.dim, alpha: 0, duration: quick ? 0 : 900, ease: 'Sine.out' });
    this.tweens.add({ targets: this.spots, alpha: 0.35, duration: quick ? 0 : 900, delay: quick ? 0 : 300 });
    this.tweens.add({
      targets: this.couple,
      alpha: 1,
      scale: 1,
      duration: quick ? 0 : 600,
      delay: quick ? 0 : 250,
      ease: 'Back.out',
    });
    if (!quick) {
      this.time.delayedCall(450, () => {
        burst(this, this.couple.x, this.couple.y - 180, { depth: 9, count: 16 });
        sparkle(this, this.couple.x, this.couple.y - 150, { count: 5, spread: 150, depth: 9, size: 0.7 });
      });
      this.startPetals();
    }
    await this.wait(quick ? 0 : 1100);

    this.showCard();
  }

  /** Cánh hoa hồng (petal_red / petal_white) rơi chậm, lặp lại. */
  startPetals() {
    const keys = ['petal_red', 'petal_white'].filter((key) => this.textures.exists(key));
    if (!keys.length) return;
    const drop = (petal, first) => {
      const view = this.cameras.main.worldView;
      const startY = first ? Phaser.Math.Between(-40, GAME_HEIGHT - 120) : -30;
      petal.setTexture(Phaser.Utils.Array.GetRandom(keys));
      petal.setPosition(Phaser.Math.Between(view.x, view.right), startY).setAngle(Phaser.Math.Between(0, 360));
      petal.setScale(Phaser.Math.FloatBetween(18, 28) / petal.width).setAlpha(0.9);
      const speed = Phaser.Math.Between(...PETALS.speed);
      this.tweens.add({
        targets: petal,
        y: GAME_HEIGHT + 30,
        x: petal.x + Phaser.Math.Between(-90, 90),
        angle: petal.angle + Phaser.Math.Between(-240, 240),
        duration: ((GAME_HEIGHT + 30 - startY) / speed) * 1000,
        ease: 'Sine.inOut',
        onComplete: () => drop(petal, false),
      });
    };
    for (let i = 0; i < PETALS.count; i++) drop(this.add.image(0, 0, keys[0]).setDepth(12), true);
  }

  // ---------- Thoại, thiệp ----------

  async talk(dialogId) {
    await playDialog(getDialog(dialogId), {
      id: dialogId,
      onLine: (line) => line.speaker.id === 'mimi' && this.setMimi(line.emotion ?? 'happy'),
    });
    this.setMimi('happy');
  }

  setMimi(emotion) {
    const key = `mimi_${emotion}`;
    if (!this.mimi || !this.textures.exists(key)) return;
    this.mimi.setTexture(key);
  }

  showCard() {
    if (this.card || !this.sys.isActive()) return;
    this.card = showInviteCard({
      onJoined: () => this.celebrate(),
      onReplay: this.returnTo ? null : () => this.replayStory(),
    });
  }

  /** Gửi xác nhận xong: pháo hoa, đôi uyên ương tạo dáng, Mimi nhảy cẫng + cảm ơn. */
  async celebrate() {
    playSfx('chime');
    const [wave, pose] = this.coupleImages;
    if (pose) {
      this.tweens.add({ targets: wave, alpha: 0, duration: 250 });
      this.tweens.add({ targets: pose, alpha: 1, duration: 250 });
    }
    if (!reducedMotion()) {
      this.fireworks();
      if (this.mimi) {
        this.tweens.add({ targets: this.mimi, y: LAYOUT.mimi.feet - 26, duration: 220, yoyo: true, repeat: 3, ease: 'Sine.out' });
      }
    }
    await this.wait(700);
    await this.talk('stage_thanks');
  }

  fireworks() {
    const view = this.cameras.main.worldView;
    const colors = [
      [0xffd58a, 0xe8b04b, 0xfff4dc],
      [0xff5a7a, 0xffb3c1, 0xfff4dc],
      [0xc8102e, 0xff8fa8, 0xffd58a],
    ];
    for (let i = 0; i < 7; i++) {
      this.time.delayedCall(i * 280, () => {
        const x = Phaser.Math.Between(view.x + view.width * 0.08, view.x + view.width * 0.6);
        const y = Phaser.Math.Between(90, 300);
        burst(this, x, y, { depth: 13, count: 18, spread: 220, colors: colors[i % colors.length] });
        sparkle(this, x, y, { count: 3, spread: 60, depth: 13, size: 0.6 });
        if (i % 2 === 0) playSfx('chime', { volume: 0.35 });
      });
    }
  }

  replayStory() {
    this.card?.destroy();
    this.card = null;
    this.cameras.main.fadeOut(500, 42, 10, 18);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Gate'));
  }

  wait(ms) {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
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
}
