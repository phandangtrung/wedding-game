// Tạo nhạc nền hộp nhạc (music box) tự soạn, lặp liền mạch: public/assets/audio/bgm.m4a
// Fa trưởng, 80 bpm, 16 ô nhịp (~48s). Tổng hợp bằng code → WAV → afconvert (macOS) sang AAC.
// Chạy: npm run make-bgm   (muốn dùng bài khác thì đặt file public/assets/audio/bgm.mp3, game ưu tiên mp3)
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const RATE = 44100;
const BPM = 80;
const BEAT = 60 / BPM;
const BARS = 16;
const LOOP = BARS * 4 * BEAT; // giây
const TAIL = 4; // đuôi vang, cộng vòng về đầu để lặp không bị hụt
const OUT_DIR = 'public/assets/audio';

const midiHz = (m) => 440 * 2 ** ((m - 69) / 12);
const N = { A2: 45, Bb2: 46, C3: 48, D3: 50, E3: 52, F3: 53, G2: 43, G3: 55, A3: 57, Bb3: 58, C4: 60, D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, Bb4: 70, C5: 72, D5: 74, E5: 76, F5: 77, G5: 79, A5: 81, Bb5: 82, C6: 84 };

// Hợp âm mỗi ô nhịp: [bass, ...3 nốt]
const CHORDS = [
  ['F3', 'F3', 'A3', 'C4'], ['E3', 'C4', 'E4', 'G4'], ['D3', 'D4', 'F4', 'A4'], ['Bb2', 'Bb3', 'D4', 'F4'],
  ['A2', 'A3', 'C4', 'F4'], ['G2', 'G3', 'Bb3', 'D4'], ['C3', 'C4', 'E4', 'G4'], ['C3', 'C4', 'E4', 'Bb3'],
  ['F3', 'F3', 'A3', 'C4'], ['E3', 'C4', 'E4', 'G4'], ['D3', 'D4', 'F4', 'A4'], ['Bb2', 'Bb3', 'D4', 'F4'],
  ['A2', 'A3', 'C4', 'F4'], ['G2', 'G3', 'Bb3', 'D4'], ['C3', 'C4', 'E4', 'G4'], ['F3', 'F3', 'A3', 'C4'],
];

// Giai điệu: mỗi ô nhịp [nốt, số phách]
const MELODY = [
  [['A4', 1], ['C5', 1], ['F5', 1.5], ['E5', 0.5]],
  [['E5', 1], ['D5', 1], ['C5', 2]],
  [['D5', 1], ['F5', 1], ['A5', 1.5], ['G5', 0.5]],
  [['F5', 1], ['D5', 1], ['Bb4', 2]],
  [['C5', 1], ['F5', 1], ['A5', 1], ['G5', 1]],
  [['G5', 1.5], ['F5', 0.5], ['D5', 2]],
  [['E5', 1], ['G5', 1], ['C6', 1], ['Bb5', 1]],
  [['G5', 4]],
  [['A4', 1], ['C5', 1], ['F5', 1.5], ['E5', 0.5]],
  [['E5', 1], ['G5', 1], ['C6', 2]],
  [['D5', 1], ['F5', 1], ['A5', 1.5], ['G5', 0.5]],
  [['F5', 1], ['D5', 1], ['F5', 2]],
  [['C5', 1], ['F5', 1], ['A5', 1], ['C6', 1]],
  [['Bb5', 1.5], ['A5', 0.5], ['G5', 2]],
  [['A5', 1], ['G5', 1], ['E5', 1], ['G5', 1]],
  [['F5', 4]],
];

const total = Math.ceil((LOOP + TAIL) * RATE);
const dry = new Float32Array(total);

/** Tiếng hộp nhạc: vài hoạ âm (có một hoạ âm lệch như chuông) tắt dần theo hàm mũ. */
function bell(time, midi, gain, decay = 1.1) {
  const f = midiHz(midi);
  const partials = [
    [1, 1, decay],
    [2, 0.32, decay * 0.5],
    [3, 0.1, decay * 0.3],
    [4.2, 0.05, decay * 0.15],
  ];
  const start = Math.floor(time * RATE);
  const length = Math.min(total - start, Math.floor(decay * 5 * RATE));
  for (let i = 0; i < length; i += 1) {
    const t = i / RATE;
    const attack = Math.min(1, t / 0.004);
    let v = 0;
    for (const [mul, amp, tau] of partials) v += amp * Math.exp(-t / tau) * Math.sin(2 * Math.PI * f * mul * t);
    dry[start + i] += v * gain * attack;
  }
}

/** Nền êm: sin nhẹ, lên chậm, xuống chậm. */
function pad(time, duration, midi, gain) {
  const f = midiHz(midi);
  const start = Math.floor(time * RATE);
  const length = Math.min(total - start, Math.floor((duration + 1.2) * RATE));
  for (let i = 0; i < length; i += 1) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.8) * (t > duration ? Math.exp(-(t - duration) / 0.4) : 1);
    dry[start + i] += gain * env * (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2.003 * t));
  }
}

const bar = 4 * BEAT;
CHORDS.forEach(([bass, ...notes], b) => {
  const t0 = b * bar;
  // Bass: phách 1 và 3
  bell(t0, N[bass] - 12, 0.16, 1.6);
  bell(t0 + 2 * BEAT, N[bass] - 12, 0.1, 1.4);
  // Arpeggio móc đơn: 1-5-8-10-12-10-8-5 (tính theo nốt hợp âm, đẩy lên một quãng tám cho sáng)
  const [r, third, fifth] = notes.map((n) => N[n]);
  const pattern = [r, fifth, r + 12, third + 12, fifth + 12, third + 12, r + 12, fifth];
  pattern.forEach((m, i) => bell(t0 + (i * BEAT) / 2, m, 0.09, 0.7));
  // Nền
  for (const m of [r, third, fifth]) pad(t0, bar, m, 0.018);
});

MELODY.forEach((notes, b) => {
  let beat = 0;
  for (const [note, beats] of notes) {
    bell(b * bar + beat * BEAT, N[note], 0.26, 1.3);
    beat += beats;
  }
});

// Vang phòng đơn giản (Schroeder: comb song song + allpass), khác nhau giữa 2 kênh cho rộng
function reverb(input, combs, allpasses, feedback = 0.78, damp = 0.25) {
  const out = new Float32Array(input.length);
  for (const delayMs of combs) {
    const d = Math.floor((delayMs / 1000) * RATE);
    const buf = new Float32Array(d);
    let idx = 0;
    let lp = 0;
    for (let i = 0; i < input.length; i += 1) {
      const y = buf[idx];
      lp = y * (1 - damp) + lp * damp;
      buf[idx] = input[i] + lp * feedback;
      out[i] += y / combs.length;
      idx = (idx + 1) % d;
    }
  }
  for (const delayMs of allpasses) {
    const d = Math.floor((delayMs / 1000) * RATE);
    const buf = new Float32Array(d);
    let idx = 0;
    for (let i = 0; i < out.length; i += 1) {
      const b = buf[idx];
      const x = out[i];
      buf[idx] = x + b * 0.5;
      out[i] = b - x * 0.5;
      idx = (idx + 1) % d;
    }
  }
  return out;
}

const wetL = reverb(dry, [29.7, 37.1, 41.1, 43.7], [5.0, 1.7]);
const wetR = reverb(dry, [31.3, 35.9, 40.3, 44.9], [5.3, 1.9]);

const loopLength = Math.floor(LOOP * RATE);
const left = new Float32Array(loopLength);
const right = new Float32Array(loopLength);
for (let i = 0; i < total; i += 1) {
  const j = i % loopLength; // phần đuôi cộng vòng về đầu → lặp liền mạch
  left[j] += dry[i] * 0.8 + wetL[i] * 0.45;
  right[j] += dry[i] * 0.8 + wetR[i] * 0.45;
}

// Chuẩn hoá đỉnh -3 dBFS
let peak = 0;
for (let i = 0; i < loopLength; i += 1) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
const scale = 0.707 / peak;

const wav = Buffer.alloc(44 + loopLength * 4);
wav.write('RIFF', 0);
wav.writeUInt32LE(36 + loopLength * 4, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(2, 22);
wav.writeUInt32LE(RATE, 24);
wav.writeUInt32LE(RATE * 4, 28);
wav.writeUInt16LE(4, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(loopLength * 4, 40);
for (let i = 0; i < loopLength; i += 1) {
  wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, left[i] * scale)) * 32767), 44 + i * 4);
  wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, right[i] * scale)) * 32767), 46 + i * 4);
}

await mkdir(OUT_DIR, { recursive: true });
const wavPath = path.join(OUT_DIR, 'bgm.tmp.wav');
const outPath = path.join(OUT_DIR, 'bgm.m4a');
await writeFile(wavPath, wav);
execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '96000', wavPath, outPath]);
await rm(wavPath);
console.log(`Đã tạo ${outPath} (${LOOP.toFixed(1)}s, lặp liền mạch)`);
