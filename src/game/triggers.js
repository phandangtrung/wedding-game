// Đọc điểm tương tác (cửa, Mimi...) từ src/data/story.json và chọn điểm đang đứng gần.
import story from '../data/story.json';

/**
 * { triggers: [{ id, x, radius, label, action }], mimiSpots: [{ x, facing, radius, label, dialogId }],
 *   walk: { startX?, minX?, maxX? } } – walk thiếu trường nào thì scene dùng giá trị mặc định của nó.
 */
export function getSceneStory(sceneName) {
  const scene = story.scenes?.[sceneName] ?? {};
  return { triggers: scene.triggers ?? [], mimiSpots: scene.mimiSpots ?? [], walk: scene.walk ?? {} };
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