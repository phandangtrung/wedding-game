// Điểm tương tác của một scene: chọn điểm gần nhất, hiện nút pill, điều kiện mở khoá (requires) và mũi tên chỉ đường.
import { COLORS } from './config.js';
import { findActive } from './triggers.js';
import { floatBob, reducedMotion } from './fx/motion.js';
import { controls } from '../ui/controls.js';
import { playSfx } from '../ui/sfx.js';

/** Nhấp nháy (mờ – rõ) để gây chú ý hơn nữa: item.blink trong story.json. */
function blink(scene, target) {
  if (reducedMotion()) return;
  scene.tweens.add({ targets: target, alpha: { from: 1, to: 0.25 }, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
}

/** Mũi tên vàng viền nâu chỉ xuống, nhún lên xuống (không có quầng sáng). */
export function createGuideArrow(scene, x, y, depth) {
  const arrow = scene.add.graphics({ x, y }).setDepth(depth);
  arrow.fillStyle(COLORS.gold).lineStyle(4, 0x7a4a32);
  arrow.fillTriangle(-24, -16, 24, -16, 0, 20).strokeTriangle(-24, -16, 24, -16, 0, 20);
  floatBob(scene, arrow, { height: 12, duration: 900 });
  return arrow;
}

const EDGE_MARGIN = 44; // px từ mép màn hình tới mũi tên ở mép
const ON_SCREEN_PAD = 30; // điểm cách mép khung nhìn hơn chừng này mới tính là "đã thấy"

/** Cùng kiểu mũi tên nhưng nằm ngang, gắn vào màn hình (không trôi theo thế giới), nhún theo hướng cần đi. */
export function createEdgeArrow(scene, depth) {
  const holder = scene.add.container(0, 0).setScrollFactor(0).setDepth(depth).setVisible(false);
  const arrow = scene.add.graphics();
  arrow.fillStyle(COLORS.gold).lineStyle(4, 0x7a4a32);
  arrow.fillTriangle(-16, -24, -16, 24, 20, 0).strokeTriangle(-16, -24, -16, 24, 20, 0); // chỉ sang phải
  holder.add(arrow);
  if (!reducedMotion()) {
    scene.tweens.add({ targets: arrow, x: { from: -6, to: 6 }, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
  return holder;
}

export default class TriggerSystem {
  /**
   * items: [{ id, x, radius, label, kind: 'trigger' | 'mimi', requires?: [id], arrowY? (px trên mặt đất),
   *           edgeArrow? (mặc định true: điểm ngoài khung nhìn thì hiện mũi tên ở mép màn hình chỉ về phía đó),
   *           blink? (mũi tên nhấp nháy), once? (làm xong thì tắt hẳn: không hiện nút nữa) }]
   * onActivate(item) → Promise<boolean | void>; trả false = chưa tính là xong (ví dụ chưa có scene kế).
   * canGuide(item) → boolean: scene tạm ẩn mũi tên của một điểm (ví dụ cổng khoá khi chưa có chìa).
   * canInteract(item) → boolean: scene tạm tắt hẳn một điểm (không hiện nút, không chọn), ví dụ tranh khi đang tìm chìa.
   */
  constructor(scene, { items, ground, arrowDepth, onActivate, onFocus, canGuide, canInteract }) {
    this.scene = scene;
    this.items = items;
    this.onActivate = onActivate;
    this.onFocus = onFocus;
    this.canGuide = canGuide ?? (() => true);
    this.canInteract = canInteract ?? (() => true);
    this.done = new Set();
    this.busy = false;
    this.active = null;
    this.shownId = null; // điểm đang hiện nút tương tác
    this.ground = ground;

    // Mũi tên chỉ đường: chỉ cho điểm có arrowY
    this.arrows = new Map(
      items
        .filter((item) => item.arrowY != null)
        .map((item) => [item.id, createGuideArrow(scene, item.x, ground - item.arrowY, arrowDepth).setVisible(false)]),
    );
    this.edgeArrows = new Map(
      items
        .filter((item) => item.arrowY != null && item.edgeArrow !== false)
        .map((item) => [item.id, createEdgeArrow(scene, arrowDepth + 1)]),
    );
    for (const item of items.filter((i) => i.blink)) {
      for (const arrow of [this.arrows.get(item.id), this.edgeArrows.get(item.id)]) if (arrow) blink(scene, arrow);
    }
  }

  /** Mũi tên đang cần hiện cho điểm này không (đã mở khoá, chưa xong, không đang thoại). */
  isGuiding(item) {
    return !this.busy && this.isUnlocked(item) && !this.done.has(item.id) && this.canGuide(item);
  }

  /** Điểm khuất khỏi màn hình: hiện mũi tên ở mép phía đó; thấy điểm rồi thì ẩn (mũi tên trên điểm thay thế). */
  updateEdgeArrows() {
    const camera = this.scene.cameras.main;
    const view = camera.worldView;
    for (const [id, edge] of this.edgeArrows) {
      const item = this.items.find((i) => i.id === id);
      const side = item.x > view.right - ON_SCREEN_PAD ? 1 : item.x < view.x + ON_SCREEN_PAD ? -1 : 0;
      edge.setVisible(side !== 0 && this.isGuiding(item));
      if (!side) continue;
      edge.setPosition(side > 0 ? camera.width - EDGE_MARGIN : EDGE_MARGIN, this.ground - item.arrowY).setScale(side, 1);
    }
  }

  isUnlocked(item) {
    return (item.requires ?? []).every((id) => this.done.has(id));
  }

  markDone(id) {
    this.done.add(id);
  }

  /** Bắt buộc hiện lại nút tương tác ở frame kế (sau khi đóng thoại, quay lại từ thiệp...). */
  refresh() {
    this.shownId = null;
  }

  update(x) {
    const available = this.items.filter(
      (item) => this.isUnlocked(item) && this.canInteract(item) && !(item.once && this.done.has(item.id)),
    );
    const active = this.busy ? null : findActive(available, x);
    if (active !== this.active) {
      this.onFocus?.(active, this.active);
      this.active = active;
    }

    // Mũi tên: hiện khi đã mở khoá và chưa xong. Ẩn khi đang thoại/xem ảnh.
    // Điểm thường còn ẩn khi khách đã đứng tới (nút pill thay thế); Mimi chỉ ẩn khi đang hoặc đã nói chuyện.
    for (const [id, arrow] of this.arrows) {
      const item = this.items.find((i) => i.id === id);
      const reached = item.kind !== 'mimi' && active === item;
      arrow.setVisible(this.isGuiding(item) && !reached);
    }
    this.updateEdgeArrows();

    const id = active?.id ?? null;
    if (id === this.shownId) return;
    this.shownId = id;
    if (!active) return controls.hideInteract();
    controls.showInteract(active.label, () => this.activate(active));
  }

  async activate(item) {
    if (this.busy) return;
    this.busy = true;
    playSfx('interact');
    controls.hideInteract();
    try {
      const result = await this.onActivate(item);
      if (result !== false) this.markDone(item.id);
    } finally {
      this.busy = false;
      this.refresh();
    }
  }
}
