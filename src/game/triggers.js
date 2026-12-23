// Đọc dữ liệu scene (điểm tương tác, Mimi, vùng đi) và thoại từ src/data/story.json.
import story from '../data/story.json';
import { ASSETS } from './assets.js';
import { fillTemplate } from './template.js';

/**
 * { triggers: [{ id, x, radius, label, action, requires?, arrowY?, ... }],
 *   mimiSpots: [{ x, facing, radius, label, dialogId, arrowY? }],
 *   walk: { startX?, minX?, maxX? } – walk thiếu trường nào thì scene dùng giá trị mặc định của nó,
 *   options: { ... } – dữ liệu riêng của scene (vd. River: introDialog, ringDialog) }
 */
export function getSceneStory(sceneName) {
  const scene = story.scenes?.[sceneName] ?? {};
  return {
    triggers: scene.triggers ?? [],
    mimiSpots: scene.mimiSpots ?? [],
    walk: scene.walk ?? {},
    options: scene.options ?? {},
  };
}

/** Các câu của một đoạn thoại, đã điền template và gắn { name, avatar } của người nói. */
export function getDialog(dialogId) {
  const lines = story.dialogs?.[dialogId];
  if (!lines) {
    console.warn(`[story] Không có đoạn thoại "${dialogId}"`);
    return [];
  }
  return lines.map((line) => {
    const speaker = story.speakers?.[line.speaker] ?? {};
    return {
      ...line,
      text: fillTemplate(line.text),
      speaker: { id: line.speaker, name: speaker.name, avatar: ASSETS[speaker.avatar] ?? speaker.avatar },
    };
  });
}

/** Điểm gần nhất mà x đang nằm trong bán kính; không có thì trả null. */
export function findActive(items, x) {
  let best = null;
  let bestDistance = Infinity;
  for (const item of items) {
    const distance = Math.abs(x - item.x);
    if (distance <= item.radius && distance < bestDistance) {
      best = item;
      bestDistance = distance;
    }
  }
  return best;
}
