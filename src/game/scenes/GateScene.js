// Mở đầu – Cổng hoa. Cổng vòm Song Hỷ có sẵn trong ảnh gate_mid.
// Phải nói chuyện với Mimi xong (requires: ["mimi"] trong story.json) thì mới vào cổng được.
import Phaser from 'phaser';
import { COLORS } from '../config.js';
import { reducedMotion } from '../fx/motion.js';
import StoryScene, { DEPTH } from './StoryScene.js';

/** Quầng sáng trong lòng vòm cổng (độ cao tính từ mặt đất, px trong world). Mũi tên: arrowY trong story.json. */
const GATE_GLOW = { y: 250, width: 550, height: 520 };

export default class GateScene extends StoryScene {
  constructor() {
    super('Gate', {
      layers: {
        far: { alpha: 0.6, tint: 0xffe8c8, blur: 3 },
        mid: { alpha: 0.85 },
      },
    });
  }

  /** Quầng sáng nằm sau lớp mid, toả ra qua lòng vòm cổng. */
  createBehindMid(triggers) {
    const gate = triggers.find((item) => item.action === 'enter');
    if (!gate) return;
    this.gateGlow = this.add
      .ellipse(gate.x, this.ground - GATE_GLOW.y, GATE_GLOW.width, GATE_GLOW.height, COLORS.lamp, 0.4)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.behindMid);
    if (!reducedMotion()) {
      this.gateGlowPulse = this.tweens.add({
        targets: this.gateGlow,
        alpha: { from: 0.25, to: 0.6 },
        duration: 1200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut',
      });
    }
  }

  /** Vào cổng: lòng vòm sáng bừng rồi mờ dần sang School. */
  handleAction(item) {
    if (item.action === 'enter' && this.gateGlow) {
      this.gateGlowPulse?.pause();
      this.tweens.add({ targets: this.gateGlow, alpha: 0.95, scale: 1.25, duration: 450, ease: 'Sine.out' });
    }
    return super.handleAction(item);
  }

  /** Chưa có scene kế: quầng sáng trở lại nhịp thở. */
  onReturnFromMissingScene() {
    this.gateGlow?.setScale(1);
    this.gateGlowPulse?.resume();
  }
}
