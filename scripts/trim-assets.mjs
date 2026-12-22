// Cắt phần trong suốt thừa của ảnh nhân vật để chân chạm đúng mép dưới.
// Ảnh gốc được giữ ở assets-original/ và luôn đọc từ đó, chạy lại nhiều lần vẫn an toàn.
import { mkdir, readdir, copyFile, access } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const SRC = 'public/assets/characters';
const BACKUP = 'assets-original/characters';
const SKIP = ['mimi_avatar.webp']; // ảnh chân dung, không cắt
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

/** Các pose của cùng nhân vật dùng chung khung để đổi ảnh không bị lệch hay đổi cỡ. */
const groupOf = (name) =>
  name.match(/^(guest_(?:male|female))_(?:idle|walk(?:_\d)?)\./)?.[1] ??
  name.match(/^(mimi|groom|bride)_/)?.[1] ??
  name;

/** Vùng có nội dung của ảnh, lấy từ sharp().trim(). */
async function contentBox(file) {
  const { width, height } = await sharp(file).metadata();
  const { info } = await sharp(file)
    .ensureAlpha()
    .trim({ background: CLEAR, threshold: 10 })
    .toBuffer({ resolveWithObject: true });
  const left = -(info.trimOffsetLeft ?? 0);
  const top = -(info.trimOffsetTop ?? 0);
  return { file, width, height, left, top, right: left + info.width, bottom: top + info.height };
}

await mkdir(BACKUP, { recursive: true });
const names = (await readdir(SRC)).filter((n) => n.endsWith('.webp') && !SKIP.includes(n));

const groups = new Map();
for (const name of names) {
  const original = path.join(BACKUP, name);
  await access(original).catch(() => copyFile(path.join(SRC, name), original));
  try {
    const box = { name, ...(await contentBox(original)) };
    const key = `${groupOf(name)}|${box.width}x${box.height}`;
    groups.set(key, [...(groups.get(key) ?? []), box]);
  } catch (error) {
    console.warn(`Bỏ qua ${name}: ${error.message}`);
  }
}

for (const boxes of groups.values()) {
  // Trái/phải/cao dùng chung, còn đáy lấy theo chân của từng ảnh
  const left = Math.min(...boxes.map((b) => b.left));
  const right = Math.max(...boxes.map((b) => b.right));
  const height = Math.max(...boxes.map((b) => b.bottom - b.top));

  for (const b of boxes) {
    const top = b.bottom - height;
    const extra = Math.max(0, -top); // thiếu phía trên thì chèn thêm nền trong
    const padded = await sharp(b.file)
      .ensureAlpha()
      .extend({ top: extra, background: CLEAR })
      .png()
      .toBuffer();
    await sharp(padded)
      .extract({ left, top: top + extra, width: right - left, height })
      .webp({ quality: 92, alphaQuality: 100 })
      .toFile(path.join(SRC, b.name));
    console.log(`${b.name}: ${b.width}x${b.height} → ${right - left}x${height} (đáy thừa ${b.height - b.bottom}px)`);
  }
}