// Hạt trang trí nhẹ, tự vẽ texture bằng code (không cần file ảnh).
import Phaser from 'phaser';
import { reducedMotion } from './motion.js';

const rand = (min, max) => min + Math.random() * (max - min);

/**
 * Kiểu cánh phượng. Cánh phượng thật: phiến rộng tròn, mép gợn sóng, thắt lại thành cuống (móng) vàng.
 * Mỗi hoa có 1 cánh "cờ" vàng kem lốm đốm đỏ → thỉnh thoảng mới rơi (weight nhỏ).
 */
const PETAL_STYLES = [
  { name: 'red', claw: '#f6c445', mid: '#ef5a2a', edge: '#d9311f', weight: 4 },
  { name: 'orange', claw: '#f8d05a', mid: '#f57a35', edge: '#e2482a', weight: 3 },
  { name: 'deep', claw: '#f2b43c', mid: '#e0402a', edge: '#c22a1c', weight: 3 },
  { name: 'flag', claw: '#f7d870', mid: '#fdf0c4', edge: '#f6d36b', weight: 1, speckles: true },
];
const PETAL_W = 44; // vẽ to rồi thu nhỏ khi hiển thị cho nét mềm
const PETAL_H = 32;

/** Vẽ một cánh lên canvas (chỉ một lần mỗi kiểu). */
function petalTexture(scene, style) {
  const key = `fx_phuong_${style.name}`;
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, PETAL_W, PETAL_H);
  const ctx = texture.context;
  const cy = PETAL_H / 2;
  const cx = 30; // tâm phiến cánh (bên phải); bên trái là móng thon dài
  const r = 12.5;
  const edgePoint = (deg) => {
    const a = (deg * Math.PI) / 180;
    const crinkle = 1 + 0.04 * Math.sin(a * 5 + 0.6) + 0.025 * Math.sin(a * 11); // mép nhăn nhẹ, không đều
    return [cx + r * 1.05 * crinkle * Math.cos(a), cy + r * crinkle * Math.sin(a)];
  };

  // Viền: móng (cuống) thon dài → phiến tròn hình thìa
  const [topX, topY] = edgePoint(-150);
  const [botX, botY] = edgePoint(150);
  ctx.beginPath();
  ctx.moveTo(1, cy - 0.8);
  ctx.quadraticCurveTo(12, cy - 1.6, topX, topY);
  for (let deg = -146; deg <= 146; deg += 4) ctx.lineTo(...edgePoint(deg));
  ctx.lineTo(botX, botY);
  ctx.quadraticCurveTo(12, cy + 1.6, 1, cy + 0.8);
  ctx.closePath();
  const fill = ctx.createLinearGradient(1, cy, PETAL_W - 1, cy);
  fill.addColorStop(0, style.claw);
  fill.addColorStop(0.38, style.mid);
  fill.addColorStop(1, style.edge);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.save();
  ctx.clip();

  // Vài gân mảnh, mờ (nhiều quá sẽ giống vỏ sò)
  ctx.strokeStyle = style.speckles ? 'rgba(200, 60, 40, 0.3)' : 'rgba(130, 20, 10, 0.14)';
  ctx.lineWidth = 0.7;
  for (const deg of [-55, 0, 55]) {
    const [ex, ey] = edgePoint(deg);
    ctx.beginPath();
    ctx.moveTo(14, cy);
    ctx.quadraticCurveTo(cx, cy + (ey - cy) * 0.3, ex - 2, ey);
    ctx.stroke();
  }
  // Cánh cờ: chấm đỏ
  if (style.speckles) {
    ctx.fillStyle = 'rgba(214, 48, 31, 0.75)';
    for (let i = 0; i < 9; i += 1) {
      ctx.beginPath();
      ctx.arc(19 + Math.random() * 14, cy + (Math.random() - 0.5) * 14, 0.9 + Math.random() * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Ánh sáng mềm
  const shine = ctx.createRadialGradient(28, cy - 4, 1, 28, cy - 4, 11);
  shine.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
  shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = shine;
  ctx.fillRect(0, 0, PETAL_W, PETAL_H);
  ctx.restore();

  // Viền mảnh
  ctx.strokeStyle = 'rgba(120, 25, 12, 0.35)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  texture.refresh();
  return key;
}

function pickStyle() {
  const total = PETAL_STYLES.reduce((sum, s) => sum + s.weight, 0);
  let r = Math.random() * total;
  return PETAL_STYLES.find((s) => (r -= s.weight) < 0) ?? PETAL_STYLES[0];
}

/**
 * Hoa phượng rơi chậm trong khung nhìn camera, rơi tới mặt đất thì mờ dần rồi bay lại từ trên.
 * Trả về { destroy() }. Tôn trọng prefers-reduced-motion (không tạo hạt).
 */
export function fallingPetals(
  scene,
  { count = 14, depth = 1.5, ground, speed = [16, 30], alpha = 0.92 } = {},
) {
  if (reducedMotion()) return { destroy() {} };
  PETAL_STYLES.forEach((style) => petalTexture(scene, style));
  const camera = scene.cameras.main;
  const bottom = ground ?? camera.height;

  const spawn = (petal, anywhere) => {
    const view = camera.worldView;
    petal.baseX = rand(view.x - 80, view.x + view.width + 80);
    petal.y = anywhere ? rand(-20, bottom - 40) : rand(-60, -20);
    petal.fall = rand(...speed); // px/giây – chậm như slow motion
    petal.swayAmp = rand(18, 42);
    petal.swayFreq = rand(0.25, 0.45); // vòng/giây
    petal.spin = rand(-40, 40); // độ/giây
    petal.flipFreq = rand(0.3, 0.7); // lật mặt cánh (scaleX theo cos)
    petal.phase = rand(0, Math.PI * 2);
    petal.size = rand(0.48, 0.72); // texture vẽ to (44×32) → hiển thị ~21–32px
    petal.age = 0;
    petal.setTexture(`fx_phuong_${pickStyle().name}`).setAngle(rand(0, 360));
    petal.setAlpha(anywhere ? alpha : 0);
  };

  const petals = Array.from({ length: count }, () => {
    const petal = scene.add.image(0, 0, 'fx_phuong_red').setDepth(depth);
    spawn(petal, true);
    return petal;
  });

  const update = (time, delta) => {
    const dt = Math.min(delta, 50) / 1000;
    for (const p of petals) {
      p.age += dt;
      p.y += p.fall * dt;
      const t = p.age * Math.PI * 2;
      p.x = p.baseX + Math.sin(t * p.swayFreq + p.phase) * p.swayAmp;
      p.angle += p.spin * dt;
      p.setScale(p.size * Math.max(0.25, Math.abs(Math.cos(t * p.flipFreq + p.phase))), p.size);
      if (p.y < 20) p.setAlpha(Math.min(alpha, p.alpha + dt * 1.5)); // hiện dần lúc mới rơi
      if (p.y > bottom - 30) p.setAlpha(p.alpha - dt * 1.2); // chạm đất thì mờ dần
      const view = camera.worldView;
      const offscreen = p.baseX < view.x - 160 || p.baseX > view.x + view.width + 160;
      if (p.alpha <= 0 || p.y > bottom + 10 || offscreen) spawn(p, false);
    }
  };

  scene.events.on('update', update);
  const destroy = () => {
    scene.events.off('update', update);
    petals.forEach((p) => p.destroy());
  };
  scene.events.once('shutdown', destroy);
  return { destroy };
}

/** Ngôi sao 4 cánh nhỏ, trắng ánh vàng (vẽ một lần). */
function sparkleTexture(scene) {
  const key = 'fx_sparkle';
  if (scene.textures.exists(key)) return key;
  const size = 32;
  const texture = scene.textures.createCanvas(key, size, size);
  const ctx = texture.context;
  const c = size / 2;
  const glow = ctx.createRadialGradient(c, c, 0, c, c, c);
  glow.addColorStop(0, 'rgba(255, 240, 190, 0.9)');
  glow.addColorStop(0.35, 'rgba(255, 213, 138, 0.35)');
  glow.addColorStop(1, 'rgba(255, 213, 138, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#fffbea';
  ctx.beginPath();
  ctx.moveTo(c, 1);
  ctx.quadraticCurveTo(c + 2, c - 2, size - 1, c);
  ctx.quadraticCurveTo(c + 2, c + 2, c, size - 1);
  ctx.quadraticCurveTo(c - 2, c + 2, 1, c);
  ctx.quadraticCurveTo(c - 2, c - 2, c, 1);
  ctx.fill();
  texture.refresh();
  return key;
}

/**
 * Vài ngôi sao lấp lánh quanh một điểm (chìa khoá, tranh...), mỗi lần loé lại đổi chỗ.
 * Trả về container (setVisible / setPosition / destroy). Giảm chuyển động: sao đứng yên, mờ.
 */
export function sparkle(scene, x, y, { count = 4, spread = 46, depth = 5, size = 0.6 } = {}) {
  const key = sparkleTexture(scene);
  const holder = scene.add.container(x, y).setDepth(depth);
  for (let i = 0; i < count; i += 1) {
    const star = scene.add.image(rand(-spread, spread), rand(-spread, spread), key).setBlendMode('ADD');
    holder.add(star);
    if (reducedMotion()) {
      star.setScale(size * 0.7).setAlpha(0.5);
      continue;
    }
    star.setScale(0).setAlpha(0);
    scene.tweens.add({
      targets: star,
      scale: { from: 0, to: size * rand(0.7, 1.1) },
      alpha: { from: 0, to: 1 },
      angle: { from: 0, to: 45 },
      duration: rand(420, 620),
      yoyo: true,
      repeat: -1,
      repeatDelay: rand(300, 1100),
      delay: i * 260 + rand(0, 200),
      onRepeat: () => star.setPosition(rand(-spread, spread), rand(-spread, spread)),
    });
  }
  return holder;
}

/** Vòng gợn nước: elip viền sáng nở ra rồi mờ (chỗ mái chèo, nhẫn trồi lên...). */
export function ripple(scene, x, y, { depth = 5, width = 70, color = 0xe9fbff, scale = 2.2, duration = 900 } = {}) {
  const ring = scene.add.ellipse(x, y, width, width * 0.28).setStrokeStyle(2.5, color, 0.85).setDepth(depth);
  ring.isFilled = false;
  scene.tweens.add({
    targets: ring,
    scaleX: scale,
    scaleY: scale * 0.85,
    alpha: 0,
    duration: reducedMotion() ? 300 : duration,
    ease: 'Sine.out',
    onComplete: () => ring.destroy(),
  });
  return ring;
}

/** Hạt vàng bung ra rồi rơi (mở mâm quả, nhặt được đồ...). Giảm chuyển động: chỉ loé sáng. */
export function burst(scene, x, y, { depth = 6, count = 14, colors = [0xffd58a, 0xe8b04b, 0xfff4dc], spread = 160 } = {}) {
  const key = sparkleTexture(scene);
  if (reducedMotion()) {
    const flash = scene.add.image(x, y, key).setDepth(depth).setScale(1.6).setBlendMode('ADD');
    scene.tweens.add({ targets: flash, alpha: 0, duration: 500, onComplete: () => flash.destroy() });
    return;
  }
  for (let i = 0; i < count; i += 1) {
    const angle = rand(-Math.PI * 0.95, -Math.PI * 0.05); // nửa trên
    const speed = rand(spread * 0.5, spread);
    const dot = scene.add
      .image(x, y, key)
      .setDepth(depth)
      .setScale(rand(0.35, 0.6))
      .setTint(colors[i % colors.length])
      .setBlendMode('ADD');
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: rand(700, 1000),
      onUpdate: (tween) => {
        const t = tween.getValue();
        dot.setPosition(x + vx * t, y + vy * t + 260 * t * t); // rơi nhẹ theo trọng lực
        dot.setAlpha(1 - t);
      },
      onComplete: () => dot.destroy(),
    });
  }
}

/** Texture quầng sáng tròn mờ dần ra mép (trắng, tô màu bằng tint). */
function glowTexture(scene) {
  const key = 'fx_glow';
  if (scene.textures.exists(key)) return key;
  const size = 128;
  const texture = scene.textures.createCanvas(key, size, size);
  const ctx = texture.context;
  const c = size / 2;
  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.35, 'rgba(255, 255, 255, 0.55)');
  g.addColorStop(0.7, 'rgba(255, 255, 255, 0.15)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  texture.refresh();
  return key;
}

/**
 * Quầng sáng mềm (không lộ viền tròn như ellipse đặc) – thay cho add.ellipse(..., ADD).
 * Trả về container (scale = 1 là đúng cỡ width×height, nên tween scale/alpha như thường).
 */
export function softGlow(scene, x, y, width, height, color = 0xffd58a, alpha = 0.6) {
  const image = scene.add.image(0, 0, glowTexture(scene)).setDisplaySize(width, height).setTint(color).setBlendMode('ADD');
  return scene.add.container(x, y, [image]).setAlpha(alpha);
}

/**
 * Mưa nhẹ: vệt mưa mảnh rơi xiên theo gió, gắn màn hình (scrollFactor 0). wind < 0: gió thổi sang trái.
 * onSplash(x, y): gọi khi một giọt chạm mặt nước (toạ độ màn hình) – scene vẽ gợn nước. Giảm chuyển động: không mưa.
 */
export function rain(scene, { count = 70, depth = 20, wind = -0.22, speed = [620, 860], bottom, onSplash } = {}) {
  if (reducedMotion()) return { destroy() {} };
  const key = 'fx_raindrop';
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, 3, 26);
    const ctx = texture.context;
    const g = ctx.createLinearGradient(0, 0, 0, 26);
    g.addColorStop(0, 'rgba(235, 242, 255, 0)');
    g.addColorStop(1, 'rgba(235, 242, 255, 0.95)');
    ctx.fillStyle = g;
    ctx.fillRect(0.5, 0, 2, 26);
    texture.refresh();
  }
  const camera = scene.cameras.main;
  const floor = bottom ?? camera.height;
  const angle = (Math.atan2(-wind, 1) * 180) / Math.PI; // nghiêng theo hướng rơi
  const spawn = (drop, anywhere) => {
    drop.x = rand(-40, camera.width + 120);
    drop.y = anywhere ? rand(-30, floor) : rand(-80, -20);
    drop.vy = rand(...speed);
    drop.landY = rand(floor - 120, floor + 60); // chạm nước ở các độ sâu khác nhau → gợn nước rải đều
    drop.setAlpha(rand(0.35, 0.65)).setScale(1, rand(0.8, 1.25));
  };
  const drops = Array.from({ length: count }, () => {
    const drop = scene.add.image(0, 0, key).setScrollFactor(0).setDepth(depth).setAngle(angle);
    spawn(drop, true);
    return drop;
  });
  const update = (time, delta) => {
    const dt = Math.min(delta, 50) / 1000;
    for (const d of drops) {
      d.y += d.vy * dt;
      d.x += d.vy * wind * dt;
      if (d.y >= d.landY) {
        if (onSplash && Math.random() < 0.35) onSplash(d.x, d.landY);
        spawn(d, false);
      }
    }
  };
  scene.events.on('update', update);
  const destroy = () => {
    scene.events.off('update', update);
    drops.forEach((d) => d.destroy());
  };
  scene.events.once('shutdown', destroy);
  return { destroy };
}

/** Lá cây (hình hạt dẻ có gân giữa), vẽ một lần mỗi màu. */
function leafTexture(scene, name, fill, vein) {
  const key = `fx_leaf_${name}`;
  if (scene.textures.exists(key)) return key;
  const w = 40;
  const h = 22;
  const texture = scene.textures.createCanvas(key, w, h);
  const ctx = texture.context;
  ctx.beginPath();
  ctx.moveTo(2, h / 2);
  ctx.quadraticCurveTo(w * 0.45, -2, w - 2, h / 2);
  ctx.quadraticCurveTo(w * 0.45, h + 2, 2, h / 2);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = vein;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w - 4, h / 2);
  for (const t of [0.3, 0.5, 0.7]) {
    ctx.moveTo(w * t, h / 2);
    ctx.lineTo(w * t + 6, h / 2 - 5);
    ctx.moveTo(w * t, h / 2);
    ctx.lineTo(w * t + 6, h / 2 + 5);
  }
  ctx.stroke();
  texture.refresh();
  return key;
}

/** Vài chiếc lá bay ngang theo gió (gắn màn hình), chao lượn + lật. wind < 0: bay sang trái. */
export function windLeaves(scene, { count = 6, depth = 20, wind = -1, top = 60, bottom = 520 } = {}) {
  if (reducedMotion()) return { destroy() {} };
  const keys = [
    leafTexture(scene, 'green', '#6f9e3c', 'rgba(40, 70, 20, 0.6)'),
    leafTexture(scene, 'lime', '#a8b94a', 'rgba(80, 90, 20, 0.6)'),
    leafTexture(scene, 'amber', '#d9913a', 'rgba(120, 60, 10, 0.55)'),
  ];
  const camera = scene.cameras.main;
  const spawn = (leaf, anywhere) => {
    const fromRight = wind < 0;
    leaf.x = anywhere ? rand(0, camera.width) : fromRight ? camera.width + rand(20, 160) : -rand(20, 160);
    leaf.baseY = rand(top, bottom);
    leaf.vx = wind * rand(90, 170);
    leaf.vy = rand(4, 18); // chầm chậm hạ xuống
    leaf.amp = rand(14, 34);
    leaf.freq = rand(0.5, 1.1);
    leaf.spin = rand(-160, 160);
    leaf.flip = rand(1.2, 2.4);
    leaf.phase = rand(0, Math.PI * 2);
    leaf.age = 0;
    leaf.size = rand(0.55, 0.85);
    leaf.setTexture(Phaser.Utils.Array.GetRandom(keys));
  };
  const leaves = Array.from({ length: count }, () => {
    const leaf = scene.add.image(0, 0, keys[0]).setScrollFactor(0).setDepth(depth).setAlpha(0.95);
    spawn(leaf, true);
    return leaf;
  });
  const update = (time, delta) => {
    const dt = Math.min(delta, 50) / 1000;
    for (const l of leaves) {
      l.age += dt;
      l.x += l.vx * dt;
      l.baseY += l.vy * dt;
      const t = l.age * Math.PI * 2;
      l.y = l.baseY + Math.sin(t * l.freq + l.phase) * l.amp;
      l.angle += l.spin * dt;
      l.setScale(l.size * Math.max(0.2, Math.abs(Math.cos(t * l.flip * 0.5 + l.phase))), l.size);
      if (l.x < -80 || l.x > camera.width + 200 || l.baseY > bottom + 120) spawn(l, false);
    }
  };
  scene.events.on('update', update);
  const destroy = () => {
    scene.events.off('update', update);
    leaves.forEach((l) => l.destroy());
  };
  scene.events.once('shutdown', destroy);
  return { destroy };
}
