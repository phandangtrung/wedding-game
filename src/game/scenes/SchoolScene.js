// Ch1 – 2017, sân trường hoa phượng. Bảng nhỏ trên giá (vẽ bằng code, ảnh nền không có bảng)
// có ảnh polaroid dán băng keo → chạm để xem ảnh thật cấp 3. Xem xong mới đi tiếp vào hành lang.
// Nền: hoa phượng rơi chậm, thưa.
import { pulse } from '../fx/motion.js';
import { fallingPetals } from '../fx/particles.js';
import StoryScene, { DEPTH } from './StoryScene.js';
import { HANDWRITING } from '../../ui/fonts.js';

/** Bảng (px trong world). y: tâm bảng tính từ mặt đất. */
const BOARD = { y: 215, width: 210, height: 150, radius: 16, inset: 10 };
const POLAROID = { width: 66, photo: 56, angle: -5 };
const OUTLINE = 0x6b4226; // viền nâu kiểu hoạt hình
const WOOD = 0xd9a066;
const WOOD_LIGHT = 0xe8bb83;
const CHALKBOARD = 0x3f6e5a;
const CHALK = '#f6f1e4';
const CHALK_FONT = HANDWRITING;
const BUNTING = [0xf4b8c5, 0xfff4dc, 0xe8453c]; // hồng, kem, đỏ

export default class SchoolScene extends StoryScene {
  constructor() {
    super('School', {
      layers: {
        far: { blur: 2 },
      },
    });
  }

  create() {
    super.create();
    // Hoa phượng rơi ở nền: trước lớp mid, sau bảng + nhân vật
    fallingPetals(this, { count: 14, depth: DEPTH.mid + 0.5, ground: this.ground });
  }

  createProps(triggers) {
    const board = triggers.find((item) => item.id === 'blackboard');
    if (board) this.addChalkboard(board.x);
  }

  addChalkboard(x) {
    const { width: w, height: h, radius, inset } = BOARD;
    const cy = this.ground - BOARD.y;
    const top = cy - h / 2;
    const bottom = cy + h / 2;
    const depth = DEPTH.props;

    // Giá chữ A: chân sau + 2 chân trước choãi, nét bo tròn có viền
    const easel = this.add.graphics().setDepth(depth);
    easel.fillStyle(0x000000, 0.18).fillEllipse(x, this.ground, w * 0.95, 16);
    const leg = (x1, y1, x2, y2, color, size) => {
      easel.lineStyle(size + 6, OUTLINE).lineBetween(x1, y1, x2, y2);
      easel.lineStyle(size, color).lineBetween(x1, y1, x2, y2);
      easel.fillStyle(OUTLINE).fillCircle(x2, y2, (size + 6) / 2);
      easel.fillStyle(color).fillCircle(x2, y2, size / 2);
    };
    leg(x, top + 20, x, this.ground - 6, 0xb07a45, 7);
    leg(x - w * 0.28, top + 10, x - w * 0.42, this.ground - 4, WOOD, 9);
    leg(x + w * 0.28, top + 10, x + w * 0.42, this.ground - 4, WOOD, 9);

    // Bảng: khung gỗ bo tròn + mặt bảng xanh + ánh sáng nhẹ
    const g = this.add.graphics().setDepth(depth);
    g.fillStyle(OUTLINE).fillRoundedRect(x - w / 2 - 3, top - 3, w + 6, h + 6, radius + 3);
    g.fillStyle(WOOD).fillRoundedRect(x - w / 2, top, w, h, radius);
    g.fillStyle(WOOD_LIGHT).fillRoundedRect(x - w / 2 + 4, top + 3, w - 8, 6, 3);
    g.fillStyle(CHALKBOARD).fillRoundedRect(x - w / 2 + inset, top + inset, w - inset * 2, h - inset * 2, radius - 6);
    g.fillStyle(0xffffff, 0.06).fillRoundedRect(x - w / 2 + inset, top + inset, w - inset * 2, 26, {
      tl: radius - 6,
      tr: radius - 6,
      bl: 0,
      br: 0,
    });

    // Máng phấn + 2 viên phấn
    g.fillStyle(OUTLINE).fillRoundedRect(x - w / 2 + 14, bottom - 2, w - 28, 12, 5);
    g.fillStyle(WOOD).fillRoundedRect(x - w / 2 + 16, bottom, w - 32, 8, 4);
    g.fillStyle(0xffffff).fillRoundedRect(x + w * 0.18, bottom - 4, 18, 6, 3);
    g.fillStyle(0xf4b8c5).fillRoundedRect(x + w * 0.18 + 22, bottom - 4, 14, 6, 3);

    // Dây cờ đuôi nheo phía trên bảng
    const flags = this.add.graphics().setDepth(depth + 0.2);
    const sag = 14;
    const ropeY = (t) => top - 4 + Math.sin(t * Math.PI) * sag;
    flags.lineStyle(2, OUTLINE);
    flags.beginPath();
    for (let i = 0; i <= 20; i += 1) {
      const t = i / 20;
      const px = x - w / 2 + 6 + t * (w - 12);
      if (i === 0) flags.moveTo(px, ropeY(t));
      else flags.lineTo(px, ropeY(t));
    }
    flags.strokePath();
    const FLAGS = 7;
    for (let i = 0; i < FLAGS; i += 1) {
      const t = (i + 0.5) / FLAGS;
      const px = x - w / 2 + 6 + t * (w - 12);
      const py = ropeY(t);
      flags.fillStyle(BUNTING[i % BUNTING.length]).lineStyle(2, OUTLINE);
      flags.fillTriangle(px - 9, py, px + 9, py, px, py + 16).strokeTriangle(px - 9, py, px + 9, py, px, py + 16);
    }

    // Nét phấn: năm, tim, sao nhỏ
    const chalk = (tx, ty, text, size, color = CHALK, origin = 0) =>
      this.add
        .text(tx, ty, text, { fontFamily: CHALK_FONT, fontStyle: 'bold', fontSize: `${size}px`, color })
        .setOrigin(origin)
        .setAlpha(0.9)
        .setDepth(depth + 0.1);
    chalk(x - w / 2 + inset + 8, top + inset + 20, '2017', 20);
    chalk(x - w / 2 + inset + 12, bottom - inset - 30, '✿', 18, '#f4b8c5');
    chalk(x + w / 2 - inset - 10, top + inset + 10, '♡', 20, '#f4b8c5', [1, 0]);
    chalk(x + w / 2 - inset - 12, bottom - inset - 28, '✦', 14, CHALK, [1, 0]);

    this.addPolaroid(x + 22, cy + 8, depth + 0.3);
  }

  /** Ảnh polaroid nghiêng nhẹ, băng keo hồng; có real_school thì hiện ảnh, chưa có thì tim phấn. */
  addPolaroid(x, y, depth) {
    const { width, photo, angle } = POLAROID;
    const height = width + 14; // lề dưới dày kiểu polaroid
    const card = this.add.container(x, y).setDepth(depth).setAngle(angle);
    const paper = this.add.graphics();
    paper.fillStyle(0x000000, 0.18).fillRoundedRect(-width / 2 + 3, -height / 2 + 4, width, height, 4); // bóng
    paper.fillStyle(0xfffdf7).fillRoundedRect(-width / 2, -height / 2, width, height, 4);
    paper.lineStyle(2, 0xe6dccb).strokeRoundedRect(-width / 2, -height / 2, width, height, 4);
    const photoY = -height / 2 + (width - photo) / 2 + photo / 2;
    card.add(paper);

    if (this.textures.exists('real_school')) {
      // Cắt vuông giữa ảnh rồi thu nhỏ vừa ô ảnh
      const image = this.add.image(0, photoY, 'real_school');
      const side = Math.min(image.width, image.height);
      image.setCrop((image.width - side) / 2, (image.height - side) / 2, side, side).setScale(photo / side);
      card.add(image);
    } else {
      const empty = this.add.graphics();
      empty.fillStyle(0xf9dfe5).fillRect(-photo / 2, photoY - photo / 2, photo, photo);
      card.add(empty);
      card.add(this.add.text(0, photoY, '♡', { fontFamily: CHALK_FONT, fontStyle: 'bold', fontSize: '28px', color: '#e98fa6' }).setOrigin(0.5));
    }

    // Băng keo washi hồng dán chéo phía trên
    const tape = this.add.rectangle(0, -height / 2 + 2, 34, 12, 0xf4b8c5, 0.85).setAngle(8);
    card.add(tape);
    this.polaroid = card;
  }

  /** Lại gần bảng: ảnh polaroid nhịp to nhỏ để gây chú ý. */
  onFocus(item) {
    this.polaroidPulse?.stop();
    this.polaroidPulse = null;
    this.polaroid?.setScale(1);
    if (item?.id === 'blackboard' && this.polaroid) this.polaroidPulse = pulse(this, this.polaroid);
  }

  handleAction(item) {
    if (item.action === 'photo') {
      this.onFocus(null);
      return this.viewPhoto(item, this.polaroid);
    }
    return super.handleAction(item);
  }
}
