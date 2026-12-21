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

/**
 * Đặt dáng đi theo pha (π = một chiều lên/xuống). level 0..1 là biên độ theo tốc độ.
 * Trả về độ nhấc chân 0..1 để co bóng.
 */
export function walkPose(target, phase, level, { bobHeight, angle, scaleMin, scaleMax }) {
  const k = amount(level);
  const lift = (1 - Math.cos(phase)) / 2; // Sine.inOut, yoyo
  const stretch = (1 - Math.cos(phase + Math.PI / 2)) / 2; // lệch pha với bob
  target.y = -lift * bobHeight * k;
  target.angle = Math.sin(phase / 2) * angle * k; // mỗi bước nghiêng một bên
  target.scaleY = 1 + (scaleMin + (scaleMax - scaleMin) * stretch - 1) * k;
  return lift * k;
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