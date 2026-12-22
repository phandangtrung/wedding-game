// Hiệu ứng âm thanh: tổng hợp bằng Web Audio (không cần file). Tắt nút ♪ là tắt luôn.
// Muốn dùng file ghi âm thật thì đặt public/assets/audio/sfx_<tên>.mp3 (hoặc .m4a / .wav) – game tự ưu tiên file.
//   tên: step (bước chân), type (gõ chữ), interact (bấm nút tương tác), meow (mèo kêu),
//        chime (lấp lánh: nhặt chìa khoá, mở cổng), locked (cổng khoá lạch cạch)
import { getAudioContext, isSoundOn, onAudioUnlocked, findAudioFile } from './audio.js';

/**
 * Âm lượng bản tổng hợp (nhạc nền 0.2 ≈ đỉnh -17 dBFS). Đo bằng OfflineAudioContext:
 * step/type nhẹ hơn nhạc một chút, interact/meow rõ hơn nhạc.
 */
export const VOLUME = { step: 0.45, type: 0.22, interact: 0.55, meow: 1.3, chime: 0.42, locked: 0.7 };
/** Âm lượng khi dùng file ghi âm (file thường đã chuẩn hoá gần 0 dBFS). */
const RECORDED_VOLUME = { step: 0.25, type: 0.2, interact: 0.5, meow: 0.5, chime: 0.5, locked: 0.5 };
const NAMES = Object.keys(VOLUME);

const rand = (min, max) => min + Math.random() * (max - min);
const recorded = {}; // name → AudioBuffer (file ghi âm nếu có)
let noise = null;
let bus = null; // ctx → compressor → loa: nhiều âm chồng nhau không bị vỡ tiếng

function output(ctx) {
  if (bus?.context === ctx) return bus;
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -10;
  compressor.knee.value = 6;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.15;
  compressor.connect(ctx.destination);
  bus = compressor;
  return bus;
}

// Khi AudioContext có (lần chạm đầu): nạp file ghi âm tuỳ chọn
onAudioUnlocked(async (ctx) => {
  for (const name of NAMES) {
    const src = await findAudioFile(['mp3', 'm4a', 'wav'].map((ext) => `assets/audio/sfx_${name}.${ext}`));
    if (!src) continue;
    try {
      const data = await (await fetch(src)).arrayBuffer();
      recorded[name] = await new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject));
    } catch (error) {
      console.warn(`[sfx] Không đọc được ${src}`, error);
    }
  }
});

function noiseBuffer(ctx) {
  if (noise) return noise;
  noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return noise;
}

/** Đường bao: lên nhanh, tắt dần theo hàm mũ. */
function envelope(ctx, peak, attack, decay, at = ctx.currentTime) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  return g;
}

export const SYNTH = { // export để đo âm lượng khi chỉnh (không dùng ngoài sfx.js)
  /** Bước chân trên sân gạch: tiếng "tộp" ngắn, trầm, mỗi bước lệch cao độ một chút. */
  step(ctx, out, volume) {
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    src.playbackRate.value = rand(0.85, 1.1);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = rand(650, 900);
    const env = envelope(ctx, volume * rand(0.8, 1), 0.004, 0.07, t);
    src.connect(lp).connect(env).connect(out);
    src.start(t, rand(0, 0.3), 0.1);
    // nhịp trầm nhẹ cho có "trọng lượng"
    const thump = ctx.createOscillator();
    thump.frequency.setValueAtTime(rand(110, 140), t);
    thump.frequency.exponentialRampToValueAtTime(60, t + 0.06);
    const tEnv = envelope(ctx, volume * 0.6, 0.003, 0.05, t);
    thump.connect(tEnv).connect(out);
    thump.start(t);
    thump.stop(t + 0.1);
  },

  /** Gõ chữ: tiếng "tích" rất ngắn, cao, nhẹ. */
  type(ctx, out, volume) {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = rand(1500, 1900);
    const env = envelope(ctx, volume, 0.002, 0.025, t);
    osc.connect(env).connect(out);
    osc.start(t);
    osc.stop(t + 0.05);
  },

  /** Bấm nút tương tác: "pi-póp" hai nốt đi lên, dễ thương. */
  interact(ctx, out, volume) {
    const t = ctx.currentTime;
    [
      [660, 0],
      [990, 0.07],
    ].forEach(([freq, delay]) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.9, t + delay);
      osc.frequency.exponentialRampToValueAtTime(freq, t + delay + 0.03);
      const env = envelope(ctx, volume, 0.005, 0.14, t + delay);
      osc.connect(env).connect(out);
      osc.start(t + delay);
      osc.stop(t + delay + 0.2);
    });
  },

  /** Lấp lánh: chuỗi nốt chuông đi lên (rải hợp âm), ngân nhẹ. */
  chime(ctx, out, volume) {
    const t = ctx.currentTime;
    [1046.5, 1318.5, 1568, 2093].forEach((freq, i) => {
      const at = t + i * 0.07;
      [1, 2.01].forEach((ratio, k) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq * ratio;
        const env = envelope(ctx, volume * (k ? 0.25 : 1) * (1 - i * 0.12), 0.004, 0.55, at);
        osc.connect(env).connect(out);
        osc.start(at);
        osc.stop(at + 0.6);
      });
    });
  },

  /** Cổng khoá: hai tiếng "cạch cạch" gỗ + kim loại, trầm. */
  locked(ctx, out, volume) {
    const t = ctx.currentTime;
    [0, 0.11].forEach((delay, i) => {
      const at = t + delay;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = i ? 1700 : 1300;
      bp.Q.value = 3;
      const env = envelope(ctx, volume, 0.002, 0.07, at);
      src.connect(bp).connect(env).connect(out);
      src.start(at, rand(0, 0.3), 0.1);
      const knock = ctx.createOscillator();
      knock.type = 'triangle';
      knock.frequency.setValueAtTime(i ? 210 : 180, at);
      knock.frequency.exponentialRampToValueAtTime(90, at + 0.08);
      const kEnv = envelope(ctx, volume * 0.8, 0.002, 0.09, at);
      knock.connect(kEnv).connect(out);
      knock.start(at);
      knock.stop(at + 0.12);
    });
  },

  /**
   * Mèo con kêu "meo~" (tổng hợp): cao độ vút lên rồi hạ, bộ lọc formant trượt "i → a → o", rung nhẹ.
   * Muốn tiếng mèo thật thì đặt public/assets/audio/sfx_meow.mp3.
   */
  meow(ctx, out, volume) {
    const t = ctx.currentTime;
    const dur = 0.78;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const f = osc.frequency;
    f.setValueAtTime(620, t);
    f.exponentialRampToValueAtTime(940, t + 0.14);
    f.exponentialRampToValueAtTime(880, t + 0.34);
    f.exponentialRampToValueAtTime(540, t + dur);

    // rung giọng 6Hz
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 6;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 12;
    lfo.connect(lfoGain).connect(f);

    const formant = (points, q, level) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = q;
      points.forEach(([freq, at], i) =>
        i === 0 ? bp.frequency.setValueAtTime(freq, t + at) : bp.frequency.linearRampToValueAtTime(freq, t + at),
      );
      const g = ctx.createGain();
      g.gain.value = level;
      osc.connect(bp).connect(g);
      return g;
    };
    const f1 = formant([[800, 0], [1400, 0.18], [1100, 0.42], [700, dur]], 5, 1); // "i" → "a" → "o"
    const f2 = formant([[2800, 0], [2100, 0.3], [1500, dur]], 7, 0.45);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 4200;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(volume, t + 0.06);
    env.gain.setValueAtTime(volume, t + 0.45);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f1.connect(lowpass);
    f2.connect(lowpass);
    lowpass.connect(env).connect(out);

    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
  },
};

/** Phát hiệu ứng nếu âm thanh đang bật và AudioContext sẵn sàng; không thì bỏ qua (không lỗi). */
export function playSfx(name, { volume = 1 } = {}) {
  if (!isSoundOn()) return;
  const ctx = getAudioContext();
  if (!ctx || !(name in VOLUME)) return;
  const level = VOLUME[name] * volume;
  if (recorded[name]) {
    const src = ctx.createBufferSource();
    src.buffer = recorded[name];
    if (name === 'step' || name === 'type') src.playbackRate.value = rand(0.92, 1.08);
    const g = ctx.createGain();
    g.gain.value = RECORDED_VOLUME[name] * volume;
    src.connect(g).connect(output(ctx));
    src.start();
    return;
  }
  SYNTH[name](ctx, output(ctx), level);
}
