// Tạo nhạc nền tự soạn cho từng scene, lặp liền mạch: public/assets/audio/bgm_<scene>.m4a
// Tổng hợp bằng code → WAV → afconvert (macOS) sang AAC. Mỗi bài khác giọng, nhịp độ, nhạc cụ để đỡ nhàm:
//   gate     – hộp nhạc, Fa trưởng, 80 bpm (mở đầu, ngọt ngào)
//   school   – guitar dây nylon gảy, Sol trưởng, 92 bpm (hoài niệm tuổi học trò)
//   hallway  – celesta + pad, Mi giáng trưởng, 66 bpm (mơ màng, cánh cổng thời gian)
//   river    – đàn hạc + piano, Rê thứ, 72 bpm (chiều mưa, lãng mạn)
//   ceremony – sáo + đàn gảy ngũ cung + mõ, Đô trưởng, 100 bpm (rộn ràng ngày lễ)
//   stage    – valse 3/4, chuông + pizzicato + sáo, Rê trưởng, 132 bpm (tưng bừng tiệc cưới)
// Chạy: npm run make-bgm            (tất cả)   |   node scripts/make-bgm.mjs river   (một bài)
// Muốn dùng bài khác cho scene nào thì đặt public/assets/audio/bgm_<scene>.mp3 – game ưu tiên mp3.
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const RATE = 44100;
const TAIL = 4; // đuôi vang (giây), cộng vòng về đầu để lặp không bị hụt
const OUT_DIR = 'public/assets/audio';
const BITRATE = '80000';

// ---------- Nốt ----------

const PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'C#4' | 'Bb3' → số MIDI. */
function midi(name) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`Nốt không hợp lệ: ${name}`);
  return 12 * (Number(m[3]) + 1) + PITCH[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
/** 'F2 F3 A3 C4 | E2 C4 E4 G4' → [[bass, ...nốt hợp âm]] */
const chords = (text) => text.split('|').map((bar) => bar.trim().split(/\s+/).map(midi));
/** 'A4:1 C5:1 | r:4' → [[[midi|null, phách]]] */
const melody = (text) =>
  text.split('|').map((bar) =>
    bar
      .trim()
      .split(/\s+/)
      .map((token) => {
        const [note, beats] = token.split(':');
        return [note === 'r' ? null : midi(note), Number(beats)];
      }),
  );

// ---------- Nhạc cụ (ghi cộng dồn vào buffer mono) ----------

function makeTrack(seconds) {
  return new Float32Array(Math.ceil((seconds + TAIL) * RATE));
}

/** Chuông/hộp nhạc/celesta: vài hoạ âm tắt dần theo hàm mũ. */
function bell(buf, time, m, gain, decay = 1.1, partials = [[1, 1, 1], [2, 0.32, 0.5], [3, 0.1, 0.3], [4.2, 0.05, 0.15]]) {
  const f = hz(m);
  const start = Math.floor(time * RATE);
  const length = Math.min(buf.length - start, Math.floor(decay * 5 * RATE));
  for (let i = 0; i < length; i += 1) {
    const t = i / RATE;
    const attack = Math.min(1, t / 0.004);
    let v = 0;
    for (const [mul, amp, k] of partials) v += amp * Math.exp(-t / (decay * k)) * Math.sin(2 * Math.PI * f * mul * t);
    buf[start + i] += v * gain * attack;
  }
}
const CELESTA = [[1, 1, 1], [2, 0.18, 0.45], [4, 0.06, 0.2]];
const PIANO = [[1, 1, 1], [2, 0.4, 0.6], [3, 0.15, 0.35], [4, 0.06, 0.2], [5.01, 0.03, 0.12]];

/** Dây gảy (Karplus–Strong): guitar nylon / đàn hạc / pizzicato tuỳ độ sáng + độ ngân. */
function pluck(buf, time, m, gain, { decay = 1.6, bright = 0.5, bend = 0 } = {}) {
  const f = hz(m);
  const period = RATE / f;
  const n = Math.max(2, Math.round(period));
  const ring = new Float32Array(n);
  let lp = 0;
  for (let i = 0; i < n; i += 1) {
    lp += (Math.random() * 2 - 1 - lp) * bright; // nhiễu đã lọc: bright nhỏ → tiếng mềm
    ring[i] = lp;
  }
  // hệ số giữ năng lượng mỗi vòng để tắt -60dB sau ~decay giây
  const keep = Math.pow(0.001, 1 / (decay * f));
  const start = Math.floor(time * RATE);
  const length = Math.min(buf.length - start, Math.floor(decay * 1.2 * RATE));
  let idx = 0;
  for (let i = 0; i < length; i += 1) {
    const next = (idx + 1) % n;
    const v = ring[idx];
    ring[idx] = (v + ring[next]) * 0.5 * keep;
    idx = next;
    // "luyến": hạ cao độ nhẹ lúc đầu rồi về đúng nốt (đàn tranh) – làm bằng cách lặp lại mẫu ở đầu
    if (bend && i < RATE * 0.12 && i % Math.round(1 / bend) === 0) idx = (idx + n - 1) % n;
    const attack = Math.min(1, i / 40);
    buf[start + i] += v * gain * attack;
  }
}

/** Nền êm: sin nhẹ, lên chậm, xuống chậm. */
function pad(buf, time, duration, m, gain, attack = 0.8) {
  const f = hz(m);
  const start = Math.floor(time * RATE);
  const length = Math.min(buf.length - start, Math.floor((duration + 1.2) * RATE));
  for (let i = 0; i < length; i += 1) {
    const t = i / RATE;
    const env = Math.min(1, t / attack) * (t > duration ? Math.exp(-(t - duration) / 0.4) : 1);
    buf[start + i] += gain * env * (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2.003 * t));
  }
}

/** Sáo: sin + hoạ âm 2, rung (vibrato) vào sau, hơi thổi nhẹ. */
function flute(buf, time, duration, m, gain) {
  const f = hz(m);
  const start = Math.floor(time * RATE);
  const release = 0.12;
  const length = Math.min(buf.length - start, Math.floor((duration + release * 4) * RATE));
  let phase = 0;
  let breath = 0;
  for (let i = 0; i < length; i += 1) {
    const t = i / RATE;
    const vib = 1 + 0.006 * Math.min(1, Math.max(0, (t - 0.18) / 0.3)) * Math.sin(2 * Math.PI * 5.2 * t);
    phase += (2 * Math.PI * f * vib) / RATE;
    breath += ((Math.random() * 2 - 1) - breath) * 0.08;
    const env = Math.min(1, t / 0.05) * (t > duration ? Math.exp(-(t - duration) / release) : 1);
    buf[start + i] += gain * env * (Math.sin(phase) + 0.18 * Math.sin(2 * phase) + 0.05 * Math.sin(3 * phase) + 0.12 * breath);
  }
}

/** Mõ gỗ nhỏ. */
function block(buf, time, gain, freq = 820) {
  const start = Math.floor(time * RATE);
  const length = Math.min(buf.length - start, Math.floor(0.12 * RATE));
  for (let i = 0; i < length; i += 1) {
    const t = i / RATE;
    buf[start + i] += gain * Math.exp(-t / 0.025) * (Math.sin(2 * Math.PI * freq * t) + 0.4 * Math.sin(2 * Math.PI * freq * 2.7 * t));
  }
}

/** Đặt giai điệu: gọi play(time, midi, giây) cho từng nốt (bỏ dấu lặng). */
function playMelody(bars, beatsPerBar, beat, play, offsetBars = 0) {
  bars.forEach((notes, b) => {
    let at = 0;
    for (const [m, beats] of notes) {
      if (m !== null) play((b + offsetBars) * beatsPerBar * beat + at * beat, m, beats * beat);
      at += beats;
    }
  });
}

// ---------- Các bài ----------

const TRACKS = {
  gate: {
    bpm: 80,
    meter: 4,
    reverb: 0.45,
    chords: chords(
      'F3 F3 A3 C4 | E3 C4 E4 G4 | D3 D4 F4 A4 | Bb2 Bb3 D4 F4 | A2 A3 C4 F4 | G2 G3 Bb3 D4 | C3 C4 E4 G4 | C3 C4 E4 Bb3 |' +
        'F3 F3 A3 C4 | E3 C4 E4 G4 | D3 D4 F4 A4 | Bb2 Bb3 D4 F4 | A2 A3 C4 F4 | G2 G3 Bb3 D4 | C3 C4 E4 G4 | F3 F3 A3 C4',
    ),
    melody: melody(
      'A4:1 C5:1 F5:1.5 E5:0.5 | E5:1 D5:1 C5:2 | D5:1 F5:1 A5:1.5 G5:0.5 | F5:1 D5:1 Bb4:2 |' +
        'C5:1 F5:1 A5:1 G5:1 | G5:1.5 F5:0.5 D5:2 | E5:1 G5:1 C6:1 Bb5:1 | G5:4 |' +
        'A4:1 C5:1 F5:1.5 E5:0.5 | E5:1 G5:1 C6:2 | D5:1 F5:1 A5:1.5 G5:0.5 | F5:1 D5:1 F5:2 |' +
        'C5:1 F5:1 A5:1 C6:1 | Bb5:1.5 A5:0.5 G5:2 | A5:1 G5:1 E5:1 G5:1 | F5:4',
    ),
    render(buf, { chords: cs, melody: mel, beat, bar }) {
      cs.forEach(([bass, ...notes], b) => {
        const t0 = b * bar;
        bell(buf, t0, bass - 12, 0.16, 1.6);
        bell(buf, t0 + 2 * beat, bass - 12, 0.1, 1.4);
        const [r, third, fifth] = notes;
        [r, fifth, r + 12, third + 12, fifth + 12, third + 12, r + 12, fifth].forEach((m, i) => bell(buf, t0 + (i * beat) / 2, m, 0.09, 0.7));
        for (const m of [r, third, fifth]) pad(buf, t0, bar, m, 0.018);
      });
      playMelody(mel, 4, beat, (t, m) => bell(buf, t, m, 0.26, 1.3));
    },
  },

  school: {
    bpm: 92,
    meter: 4,
    reverb: 0.35,
    chords: chords(
      'G2 G3 B3 D4 | F#2 D3 F#3 A3 | E2 E3 G3 B3 | C3 C3 E3 G3 | G2 G3 B3 D4 | D3 D3 F#3 A3 | C3 C3 E3 G3 | D3 D3 F#3 A3 |' +
        'E2 E3 G3 B3 | C3 C3 E3 G3 | G2 G3 B3 D4 | D3 D3 F#3 A3 | C3 C3 E3 G3 | D3 D3 F#3 A3 | G2 G3 B3 D4 | G2 G3 B3 D4',
    ),
    melody: melody(
      'B4:1 D5:1 G5:1.5 F#5:0.5 | F#5:1 E5:1 D5:2 | E5:1 G5:1 B5:1.5 A5:0.5 | G5:1 E5:1 C5:2 |' +
        'D5:1 G5:1 B5:1 A5:1 | A5:1.5 G5:0.5 F#5:2 | E5:1 G5:1 C6:1 B5:1 | A5:4 |' +
        'G5:1 F#5:1 E5:1.5 B4:0.5 | C5:1 E5:1 G5:2 | B4:1 D5:1 G5:1.5 A5:0.5 | F#5:1 A5:1 D5:2 |' +
        'E5:1 G5:1 C6:1.5 B5:0.5 | A5:1 F#5:1 D5:1 F#5:1 | G5:1 D5:1 B4:1 D5:1 | G5:4',
    ),
    render(buf, { chords: cs, melody: mel, beat, bar }) {
      cs.forEach(([bass, ...notes], b) => {
        const t0 = b * bar;
        pluck(buf, t0, bass, 0.32, { decay: 2.2, bright: 0.35 });
        pluck(buf, t0 + 2 * beat, bass + 7, 0.2, { decay: 1.8, bright: 0.35 });
        // gảy kiểu "fingerpicking": trầm – cao – giữa – cao
        const [a, c, e] = notes;
        [a + 12, e + 12, c + 12, e + 12, a + 12, e + 12, c + 12, e + 12].forEach((m, i) =>
          pluck(buf, t0 + (i * beat) / 2, m, 0.1, { decay: 1.2, bright: 0.45 }),
        );
        for (const m of notes) pad(buf, t0, bar, m + 12, 0.008);
      });
      playMelody(mel, 4, beat, (t, m) => {
        pluck(buf, t, m, 0.3, { decay: 1.6, bright: 0.6 });
        bell(buf, t, m + 12, 0.025, 0.6, CELESTA); // lấp lánh nhẹ phía trên
      });
    },
  },

  hallway: {
    bpm: 66,
    meter: 4,
    reverb: 0.7,
    chords: chords(
      'Eb3 G3 Bb3 D4 | C3 Eb3 G3 Bb3 | Ab2 C3 Eb3 G3 | Bb2 D3 F3 Bb3 | Eb3 G3 Bb3 D4 | G2 Bb2 D3 F3 | Ab2 C3 Eb3 G3 | Bb2 D3 F3 Bb3 |' +
        'C3 Eb3 G3 Bb3 | Ab2 C3 Eb3 G3 | G2 Eb3 G3 Bb3 | F2 Ab2 C3 Eb3 | Ab2 C3 Eb3 G3 | Bb2 D3 F3 Bb3 | Eb3 G3 Bb3 D4 | Eb3 G3 Bb3 D4',
    ),
    melody: melody(
      'G5:2 Bb5:1 D6:1 | C6:3 Bb5:1 | G5:2 Eb5:1 C5:1 | D5:4 |' +
        'Bb4:1 Eb5:1 G5:1 Bb5:1 | D6:2 Bb5:2 | C6:1.5 Bb5:0.5 G5:2 | F5:4 |' +
        'Eb5:1 G5:1 Bb5:1 C6:1 | Eb6:2 C6:2 | Bb5:2 G5:2 | Ab5:1 G5:1 F5:2 |' +
        'Eb5:1 G5:1 C6:2 | D6:2 Bb5:1 F5:1 | G5:4 | r:4',
    ),
    render(buf, { chords: cs, melody: mel, beat, bar }) {
      cs.forEach(([bass, ...notes], b) => {
        const t0 = b * bar;
        pad(buf, t0, bar, bass - 12, 0.03, 1.2);
        for (const m of notes) pad(buf, t0, bar, m, 0.016, 1.2);
        // rải chậm từng phách, tiếng celesta mờ
        [notes[0] + 12, notes[1] + 12, notes[2] + 12, notes[1] + 12].forEach((m, i) => bell(buf, t0 + i * beat, m, 0.06, 1.4, CELESTA));
      });
      playMelody(mel, 4, beat, (t, m) => {
        bell(buf, t, m, 0.22, 1.8, CELESTA);
        bell(buf, t + beat * 0.75, m + 12, 0.04, 1.2, CELESTA); // tiếng vọng như hành lang dài
      });
    },
  },

  river: {
    bpm: 72,
    meter: 4,
    reverb: 0.6,
    chords: chords(
      'D3 D4 F4 A4 | Bb2 Bb3 D4 F4 | F2 F3 A3 C4 | C3 C4 E4 G4 | D3 D4 F4 A4 | Bb2 Bb3 D4 F4 | G2 G3 Bb3 D4 | A2 A3 C#4 E4 |' +
        'D3 D4 F4 A4 | Bb2 Bb3 D4 F4 | F2 F3 A3 C4 | C3 C4 E4 G4 | G2 G3 Bb3 D4 | Bb2 Bb3 D4 F4 | C3 C4 E4 G4 | A2 A3 C#4 E4',
    ),
    melody: melody(
      'A4:1.5 D5:0.5 F5:2 | F5:1 D5:1 Bb4:2 | C5:1 F5:1 A5:1.5 G5:0.5 | G5:1 E5:1 C5:2 |' +
        'D5:1 F5:1 A5:1.5 D6:0.5 | D6:1 C6:1 Bb5:2 | Bb5:1 A5:1 G5:1 D5:1 | E5:1 C#5:1 A4:2 |' +
        'A4:1 D5:1 F5:1.5 E5:0.5 | D5:1 F5:1 Bb5:2 | A5:1 C6:1 A5:1 F5:1 | G5:1.5 E5:0.5 C5:2 |' +
        'Bb4:1 D5:1 G5:1.5 F5:0.5 | F5:1 D5:1 Bb4:2 | C5:1 E5:1 G5:1 Bb5:1 | A5:1.5 G5:0.5 E5:1 C#5:1',
    ),
    render(buf, { chords: cs, melody: mel, beat, bar }) {
      cs.forEach(([bass, ...notes], b) => {
        const t0 = b * bar;
        pluck(buf, t0, bass - 12, 0.3, { decay: 3, bright: 0.3 });
        // đàn hạc rải lên rồi xuống, móc đơn
        const [r, third, fifth] = notes;
        [r - 12, fifth - 12, r, third, fifth, third, r, fifth - 12].forEach((m, i) =>
          pluck(buf, t0 + (i * beat) / 2, m, 0.12, { decay: 2.2, bright: 0.4 }),
        );
        for (const m of notes) pad(buf, t0, bar, m - 12, 0.012, 1);
      });
      playMelody(mel, 4, beat, (t, m) => bell(buf, t, m, 0.2, 1.4, PIANO));
    },
  },

  ceremony: {
    bpm: 100,
    meter: 4,
    reverb: 0.4,
    chords: chords(
      'C3 C4 E4 G4 | A2 A3 C4 E4 | F2 F3 A3 C4 | G2 G3 B3 D4 | C3 C4 E4 G4 | A2 A3 C4 E4 | D3 D4 F4 A4 | G2 G3 B3 D4 |' +
        'C3 C4 E4 G4 | A2 A3 C4 E4 | F2 F3 A3 C4 | G2 G3 B3 D4 | F2 F3 A3 C4 | G2 G3 B3 D4 | C3 C4 E4 G4 | C3 C4 E4 G4',
    ),
    melody: melody(
      'E5:0.5 G5:0.5 A5:1 G5:1 E5:1 | D5:0.5 E5:0.5 G5:1 E5:2 | A5:0.5 C6:0.5 A5:1 G5:1 A5:1 | G5:1 E5:1 D5:2 |' +
        'C5:0.5 D5:0.5 E5:1 G5:1 A5:1 | C6:1 A5:1 E5:2 | D5:0.5 E5:0.5 A5:1 G5:0.5 E5:0.5 D5:1 | D5:1 G4:1 D5:2 |' +
        'E5:0.5 G5:0.5 A5:1 C6:1 A5:1 | G5:1 E5:1 A4:2 | C5:0.5 D5:0.5 A5:1 G5:1 E5:1 | D5:1 E5:1 G5:2 |' +
        'A5:1 C6:1 A5:1 G5:1 | E5:0.5 G5:0.5 D5:1 E5:0.5 D5:0.5 G4:1 | C5:1 E5:1 G5:1 E5:1 | C5:4',
    ),
    render(buf, { chords: cs, melody: mel, beat, bar }) {
      cs.forEach(([bass, ...notes], b) => {
        const t0 = b * bar;
        pluck(buf, t0, bass - 12, 0.3, { decay: 1.6, bright: 0.4 });
        pluck(buf, t0 + 2 * beat, bass - 5, 0.22, { decay: 1.4, bright: 0.4 });
        // đàn gảy ngũ cung, có luyến nhẹ
        const [r, third, fifth] = notes;
        [r + 12, fifth, third + 12, fifth].forEach((m, i) =>
          pluck(buf, t0 + i * beat + beat / 2, m, 0.12, { decay: 1, bright: 0.7, bend: i % 2 ? 0 : 0.02 }),
        );
        block(buf, t0 + beat, 0.07);
        block(buf, t0 + 3 * beat, 0.07);
        block(buf, t0 + 3.5 * beat, 0.04, 1050);
        for (const m of notes) pad(buf, t0, bar, m, 0.008);
      });
      playMelody(mel, 4, beat, (t, m, d) => flute(buf, t, Math.max(0.1, d * 0.92), m, 0.14));
    },
  },

  stage: {
    bpm: 132,
    meter: 3,
    reverb: 0.45,
    repeat: 2, // 16 ô nhịp × 2 (lần hai thêm sáo bè dưới)
    chords: chords(
      'D3 D4 F#4 A4 | A2 A3 C#4 E4 | B2 B3 D4 F#4 | G2 G3 B3 D4 | D3 D4 F#4 A4 | A2 A3 C#4 E4 | G2 G3 B3 D4 | A2 A3 C#4 E4 |' +
        'D3 D4 F#4 A4 | A2 A3 C#4 E4 | B2 B3 D4 F#4 | F#2 F#3 A3 C#4 | G2 G3 B3 D4 | A2 A3 C#4 E4 | D3 D4 F#4 A4 | D3 D4 F#4 A4',
    ),
    melody: melody(
      'F#5:1 A5:1 D6:1 | C#6:2 A5:1 | B5:1 D6:1 F#5:1 | G5:2 B5:1 |' +
        'A5:1.5 F#5:0.5 D5:1 | E5:2 C#5:1 | D5:1 G5:1 B5:1 | A5:3 |' +
        'F#5:1 A5:1 D6:1 | E6:2 C#6:1 | D6:1 B5:1 F#5:1 | A5:2 C#6:1 |' +
        'B5:1 D6:1 B5:1 | A5:1 G5:1 E5:1 | D5:1 F#5:1 A5:1 | D6:3',
    ),
    render(buf, { chords: cs, melody: mel, beat, bar }) {
      for (let pass = 0; pass < 2; pass += 1) {
        const offset = pass * cs.length;
        cs.forEach(([bass, ...notes], b) => {
          const t0 = (b + offset) * bar;
          // oom – pah – pah
          pluck(buf, t0, bass - 12, 0.34, { decay: 1.2, bright: 0.45 });
          for (const k of [1, 2]) for (const m of notes) pluck(buf, t0 + k * beat, m, 0.07, { decay: 0.5, bright: 0.6 });
          for (const m of notes) pad(buf, t0, bar, m, 0.01);
        });
        playMelody(mel, 3, beat, (t, m) => bell(buf, t, m, 0.24, 1.1), offset);
        if (pass === 1) playMelody(mel, 3, beat, (t, m, d) => flute(buf, t, d * 0.9, m - 12, 0.09), offset);
      }
      // chuông lấp lánh cuối mỗi câu
      for (const b of [7, 15, 23, 31]) [0, 0.25, 0.5].forEach((d, i) => bell(buf, b * bar + (1 + d) * beat, midi('A6') + [0, 4, 7][i], 0.05, 0.8, CELESTA));
    },
  },
};

// ---------- Trộn + xuất ----------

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

function wavBuffer(left, right, scale) {
  const n = left.length;
  const wav = Buffer.alloc(44 + n * 4);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + n * 4, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i += 1) {
    wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, left[i] * scale)) * 32767), 44 + i * 4);
    wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, right[i] * scale)) * 32767), 46 + i * 4);
  }
  return wav;
}

async function build(name, track) {
  const beat = 60 / track.bpm;
  const bar = track.meter * beat;
  const loop = track.chords.length * (track.repeat ?? 1) * bar;
  const dry = makeTrack(loop);
  track.render(dry, { chords: track.chords, melody: track.melody, beat, bar });

  const wetL = reverb(dry, [29.7, 37.1, 41.1, 43.7], [5.0, 1.7]);
  const wetR = reverb(dry, [31.3, 35.9, 40.3, 44.9], [5.3, 1.9]);
  const loopLength = Math.floor(loop * RATE);
  const left = new Float32Array(loopLength);
  const right = new Float32Array(loopLength);
  for (let i = 0; i < dry.length; i += 1) {
    const j = i % loopLength; // phần đuôi cộng vòng về đầu → lặp liền mạch
    left[j] += dry[i] * 0.8 + wetL[i] * track.reverb;
    right[j] += dry[i] * 0.8 + wetR[i] * track.reverb;
  }

  // Chuẩn hoá theo độ to trung bình (RMS) để các bài nghe đều nhau khi đổi scene, giới hạn đỉnh -1 dBFS
  let sum = 0;
  let peak = 0;
  for (let i = 0; i < loopLength; i += 1) {
    sum += left[i] ** 2 + right[i] ** 2;
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  const rms = Math.sqrt(sum / (2 * loopLength));
  const scale = Math.min(0.16 / rms, 0.89 / peak); // ≈ -16 dBFS RMS

  await mkdir(OUT_DIR, { recursive: true });
  const wavPath = path.join(OUT_DIR, `bgm_${name}.tmp.wav`);
  const outPath = path.join(OUT_DIR, `bgm_${name}.m4a`);
  await writeFile(wavPath, wavBuffer(left, right, scale));
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', BITRATE, wavPath, outPath]);
  await rm(wavPath);
  console.log(`Đã tạo ${outPath} (${loop.toFixed(1)}s, ${track.bpm} bpm, ${track.meter}/4, lặp liền mạch)`);
}

const wanted = process.argv.slice(2);
for (const [name, track] of Object.entries(TRACKS)) {
  if (!wanted.length || wanted.includes(name)) await build(name, track);
}
