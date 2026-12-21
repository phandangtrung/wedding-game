// Chuyển động bằng tween trên ảnh tĩnh. Mỗi hàm trả về tween (persist) để stop()/restart().
// Người dùng bật "giảm chuyển động" thì biên độ = 0.

const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = () => reduceQuery.matches;
const amount = (value) => (reducedMotion() ? 0 : value);

/** Tween một pha 0 → 2π lặp vô hạn, apply(phase) tự tính transform. */
function cycle(scene, duration, apply) {
  return scene.tweens.addCounter({
    from: 0,
    to: Math.PI * 2,
    duration,
    repeat: -1,
    persist: true,
    onUpdate: (tween) => apply(tween.getValue()),
  });
}

/** Nhún ±5px, lắc ±4°, bẹp nhẹ khi chạm đất. step = ms giữa 2 lần chạm đất; onStep(0|1) báo đổi chân. */
export function walkBob(scene, target, { height = 5, angle = 4, step = 180, squash = 0.06, onStep } = {}) {
  const { y, scaleX, scaleY } = target;
  const h = amount(height);
  const a = amount(angle);
  const q = amount(squash);
  let foot = 0;
  return cycle(scene, step * 2, (phase) => {
    const next = phase % (Math.PI * 2) < Math.PI ? 0 : 1;
    const landed = next !== foot;
    if (landed) {
      foot = next;
      onStep?.(foot);
    }
    const lift = landed ? 0 : Math.abs(Math.sin(phase)); // khung đổi ảnh luôn chạm đất
    const land = Math.max(0, 1 - lift * 3); // 1 ngay lúc chạm đất
    target.y = y - lift * h * 2;
    target.angle = Math.sin(phase) * a;
    target.setScale(scaleX * (1 + land * q), scaleY * (1 - land * q));
  });
}
/** Thở: scaleY 1 → 1.03. */
export function idleBreath(scene, target, { scale = 0.03, duration = 1500 } = {}) {
  const { scaleY } = target;
  const s = amount(scale);
  return cycle(scene, duration * 2, (phase) => {
    target.scaleY = scaleY * (1 + (s * (1 - Math.cos(phase))) / 2);
  });
}

/** Lơ lửng lên xuống. */
export function floatBob(scene, target, { height = 6, duration = 1800 } = {}) {
  const { y } = target;
  const h = amount(height);
  return cycle(scene, duration, (phase) => {
    target.y = y + Math.sin(phase) * h;
  });
}

/** Đung đưa trái phải. */
export function sway(scene, target, { angle = 3, duration = 2400 } = {}) {
  const base = target.angle;
  const a = amount(angle);
  return cycle(scene, duration, (phase) => {
    target.angle = base + Math.sin(phase) * a;
  });
}

/** Phóng to thu nhỏ để gây chú ý. */
export function pulse(scene, target, { scale = 0.08, duration = 900 } = {}) {
  const { scaleX, scaleY } = target;
  const s = amount(scale);
  return cycle(scene, duration, (phase) => {
    const k = 1 + (s * (1 - Math.cos(phase))) / 2;
    target.setScale(scaleX * k, scaleY * k);
  });
}