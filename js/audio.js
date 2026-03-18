'use strict';

import { PIECE_AUDIO_MAP } from './constants.js';
import { state } from './state.js';

// ====== 音效引擎（现代电子音合成） ======
let audioCtx = null;
let audioEnabled = false;
let masterGain = null;
let compressor = null;
let reverbBuf = null;
let sharedRevConv = null;  // 共享 ConvolverNode（避免重复创建）
let sharedRevWet = null;   // 共享 reverb wet gain

export function initAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  compressor = audioCtx.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 10;
  compressor.ratio.value = 8;
  compressor.connect(audioCtx.destination);
  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0.7;
  masterGain.connect(compressor);
  createReverb();
  initSharedReverb();
  audioEnabled = true;
}

export function isAudioEnabled() { return audioEnabled; }

// 生成混响脉冲响应（合成，无需外部文件）
function createReverb() {
  const rate = audioCtx.sampleRate;
  const len = rate * 1.2;
  const buf = audioCtx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
    }
  }
  reverbBuf = buf;
}

// 初始化共享混响总线（仅创建一次 ConvolverNode）
function initSharedReverb() {
  sharedRevConv = audioCtx.createConvolver();
  sharedRevConv.buffer = reverbBuf;
  sharedRevWet = audioCtx.createGain();
  sharedRevWet.gain.value = 1.0;
  sharedRevConv.connect(sharedRevWet);
  sharedRevWet.connect(masterGain);
}

// 获取混响发送节点（共享 ConvolverNode，仅创建轻量 GainNode 控制湿度）
function getRevSend(wetLevel) {
  const wet = audioCtx.createGain();
  wet.gain.value = wetLevel || 0.2;
  wet.connect(sharedRevConv);
  return wet;
}

// 随机微调
function rnd(base, range) { return base + (Math.random() - 0.5) * range * 2; }

// 等级相关音高偏移
function lvPitch() { return 1 + (state.level - 1) * 0.02; }
function lvFilter() { return 800 + state.level * 200; }

// ====== 高级效果工具 ======

function createDelay(time, feedback, wetLevel) {
  if (!audioEnabled) return null;
  const delay = audioCtx.createDelay(2.0);
  delay.delayTime.value = time || 0.15;
  const fb = audioCtx.createGain();
  fb.gain.value = feedback || 0.3;
  const wet = audioCtx.createGain();
  wet.gain.value = wetLevel || 0.2;
  delay.connect(fb);
  fb.connect(delay);
  delay.connect(wet);
  wet.connect(masterGain);
  return delay;
}

// ====== 底层合成模块 ======

function playFM(carrier, modFreq, modDepth, dur, vol, opts) {
  if (!audioEnabled) return;
  const t = audioCtx.currentTime;
  const o = opts || {};

  const mod = audioCtx.createOscillator();
  const modGain = audioCtx.createGain();
  mod.type = 'sine';
  mod.frequency.value = modFreq;
  modGain.gain.value = modDepth;
  mod.connect(modGain);

  const osc = audioCtx.createOscillator();
  osc.type = o.type || 'sine';
  osc.frequency.value = carrier;
  modGain.connect(osc.frequency);

  const filter = audioCtx.createBiquadFilter();
  filter.type = o.filterType || 'lowpass';
  filter.frequency.value = o.filterFreq || 4000;
  filter.Q.value = o.filterQ || 1;
  if (o.filterSweep) {
    filter.frequency.setValueAtTime(o.filterFreq || 4000, t);
    filter.frequency.exponentialRampToValueAtTime(o.filterSweepTo || 200, t + dur * 0.9);
  }

  const gain = audioCtx.createGain();
  const attack = o.attack || 0.005;
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(vol, t + attack);
  if (o.sustain) {
    gain.gain.setValueAtTime(vol, t + attack);
    gain.gain.linearRampToValueAtTime(vol * 0.6, t + dur * 0.5);
  }
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);

  if (o.reverb) {
    const rev = getRevSend(o.reverb);
    gain.connect(rev);
  }

  mod.start(t);
  osc.start(t + (o.delay || 0));
  mod.stop(t + dur + 0.05);
  osc.stop(t + dur + 0.05);
}

function playFilteredNoise(dur, vol, opts) {
  if (!audioEnabled) return;
  const t = audioCtx.currentTime;
  const o = opts || {};
  const bufSize = Math.floor(audioCtx.sampleRate * dur);
  const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

  const src = audioCtx.createBufferSource();
  src.buffer = buf;

  const filter = audioCtx.createBiquadFilter();
  filter.type = o.filterType || 'bandpass';
  filter.frequency.value = o.filterFreq || 2000;
  filter.Q.value = o.filterQ || 2;
  if (o.filterSweep) {
    filter.frequency.setValueAtTime(o.filterFreq || 2000, t);
    filter.frequency.exponentialRampToValueAtTime(o.filterSweepTo || 100, t + dur * 0.8);
  }

  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(vol, t);
  if (o.attack) {
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + o.attack);
  }
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  if (o.reverb) gain.connect(getRevSend(o.reverb));

  src.start(t + (o.delay || 0));
  src.stop(t + dur + 0.05);
}

function playQuickTone(freq, dur, type, vol, opts) {
  if (!audioEnabled) return;
  const t = audioCtx.currentTime;
  const o = opts || {};
  const osc = audioCtx.createOscillator();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  if (o.pitchSlide) {
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(o.pitchSlide, t + dur * 0.8);
  }
  if (o.detune) osc.detune.value = o.detune;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = o.filterFreq || 6000;

  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(vol || 0.06, t + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  if (o.reverb) gain.connect(getRevSend(o.reverb));

  osc.start(t + (o.delay || 0));
  osc.stop(t + dur + 0.05);
}

// ====== 场景音效 ======
export const SFX = {
  move(pieceType) {
    const pm = PIECE_AUDIO_MAP[pieceType] || PIECE_AUDIO_MAP.I;
    const f = rnd(pm.freq * 0.42, 40) * lvPitch();
    playFM(f, f * pm.modRatio, pm.modDepth * 0.5, 0.04, 0.04, {
      type: pm.type, filterFreq: lvFilter(), filterType: 'bandpass', filterQ: 3
    });
  },

  rotate(pieceType) {
    const pm = PIECE_AUDIO_MAP[pieceType] || PIECE_AUDIO_MAP.I;
    const base = rnd(pm.freq * 0.67, 30) * lvPitch();
    playFM(base, base * pm.modRatio, pm.modDepth, 0.1, 0.06, {
      type: pm.type, filterFreq: 5000, filterSweep: true, filterSweepTo: 8000, filterQ: 2, reverb: 0.15
    });
    playQuickTone(base * 2, 0.06, 'square', 0.03, { delay: 0.02, filterFreq: 3000 });
  },

  // 逆时针旋转：下行扫频（与顺时针区分）
  rotateCCW(pieceType) {
    const pm = PIECE_AUDIO_MAP[pieceType] || PIECE_AUDIO_MAP.I;
    const base = rnd(pm.freq * 0.67, 30) * lvPitch();
    playFM(base * 1.3, base * pm.modRatio * 0.8, pm.modDepth, 0.1, 0.06, {
      type: pm.type, filterFreq: 8000, filterSweep: true, filterSweepTo: 3000, filterQ: 2, reverb: 0.15
    });
    playQuickTone(base * 1.5, 0.06, 'square', 0.03, { delay: 0.02, filterFreq: 2500 });
  },

  softDrop() {
    playFM(rnd(100, 20), 60, 40, 0.035, 0.03, { filterFreq: 1200 });
  },

  hardDrop() {
    playFM(rnd(45, 10), 30, 100, 0.35, 0.12, {
      filterFreq: 300, filterSweep: true, filterSweepTo: 60
    });
    playFilteredNoise(0.18, 0.08, {
      filterFreq: 3000, filterSweep: true, filterSweepTo: 200, filterQ: 1.5
    });
    playFM(rnd(800, 100), 1200, 300, 0.08, 0.04, { filterFreq: 4000, filterQ: 5 });
  },

  lock() {
    const f = rnd(180, 30) * lvPitch();
    playFM(f, f * 3, 150, 0.08, 0.04, {
      filterFreq: 2500, filterSweep: true, filterSweepTo: 800, filterQ: 3
    });
  },

  clear1() {
    const p = lvPitch();
    playFM(523 * p, 350, 400, 0.2, 0.07, {
      filterFreq: 4000, filterSweep: true, filterSweepTo: 6000, reverb: 0.2
    });
    playFilteredNoise(0.12, 0.04, { filterFreq: 3000, filterSweep: true, filterSweepTo: 500 });
    playQuickTone(rnd(1047, 50) * p, 0.15, 'square', 0.04, { delay: 0.06, reverb: 0.15 });
  },

  clear2() {
    const p = lvPitch();
    playFM(440 * p, 300, 500, 0.25, 0.08, {
      filterFreq: 3000, filterSweep: true, filterSweepTo: 8000, filterQ: 3, reverb: 0.25
    });
    playFM(660 * p, 450, 400, 0.2, 0.06, { delay: 0.04, filterFreq: 5000, reverb: 0.2 });
    playFilteredNoise(0.18, 0.06, {
      filterFreq: 4000, filterSweep: true, filterSweepTo: 300, filterQ: 2
    });
    playQuickTone(1320 * p, 0.2, 'sawtooth', 0.03, { delay: 0.1, reverb: 0.3 });
  },

  clear3() {
    const p = lvPitch();
    playFM(rnd(55, 10), 40, 200, 0.4, 0.1, { filterFreq: 400, filterSweep: true, filterSweepTo: 100 });
    playFM(330 * p, 250, 600, 0.3, 0.08, {
      filterFreq: 2000, filterSweep: true, filterSweepTo: 10000, filterQ: 4, reverb: 0.3
    });
    playFM(880 * p, 1200, 500, 0.2, 0.05, { delay: 0.05, filterFreq: 6000, filterQ: 5 });
    playFilteredNoise(0.25, 0.07, {
      filterFreq: 5000, filterSweep: true, filterSweepTo: 200, filterQ: 3
    });
    [1047, 1319, 1568].forEach((f, i) => {
      playQuickTone(f * p, 0.12, 'square', 0.04, { delay: 0.03 + i * 0.04, reverb: 0.2 });
    });
  },

  tetris() {
    const p = lvPitch();
    playFM(30, 20, 150, 0.6, 0.14, { filterFreq: 200, filterSweep: true, filterSweepTo: 40 });
    playFM(55, 35, 200, 0.5, 0.1, { delay: 0.05 });
    playFilteredNoise(0.4, 0.1, {
      filterFreq: 6000, filterSweep: true, filterSweepTo: 150, filterQ: 2, reverb: 0.3
    });
    playFM(200 * p, 150, 800, 0.4, 0.08, {
      filterFreq: 1000, filterSweep: true, filterSweepTo: 12000, filterQ: 5, reverb: 0.35
    });
    const arp = [523, 659, 784, 1047, 1319, 1568, 2093];
    arp.forEach((f, i) => {
      playFM(f * p, f * 0.5, rnd(300, 100), 0.15, 0.05, {
        delay: 0.06 + i * 0.035, filterFreq: 8000, reverb: 0.25
      });
    });
    setTimeout(() => {
      playFM(1047 * p, 200, 100, 0.6, 0.04, { type: 'sawtooth', filterFreq: 3000, reverb: 0.5, sustain: true });
      playFM(1319 * p, 250, 80, 0.6, 0.035, { type: 'sawtooth', filterFreq: 3500, reverb: 0.5, sustain: true });
      playFM(1568 * p, 300, 60, 0.7, 0.03, { type: 'sawtooth', filterFreq: 4000, reverb: 0.5, sustain: true });
    }, 300);
  },

  shockwave() {
    const f = rnd(120, 40);
    playFM(f, f * 0.7, 80, 0.3, 0.05, {
      filterFreq: 2000, filterSweep: true, filterSweepTo: 100, reverb: 0.3
    });
  },

  lightning() {
    playFilteredNoise(rnd(0.12, 0.04), 0.05, {
      filterType: 'bandpass', filterFreq: rnd(4000, 2000), filterQ: rnd(8, 4),
      filterSweep: true, filterSweepTo: rnd(800, 400)
    });
    playFM(rnd(2000, 800), rnd(3000, 1000), 500, 0.06, 0.03, { filterFreq: 8000, filterQ: 6 });
  },

  particleBurst(intensity) {
    const vol = 0.02 + intensity * 0.01;
    playFilteredNoise(0.08 + intensity * 0.04, vol, {
      filterType: 'highpass', filterFreq: rnd(3000, 1000), filterQ: 2,
      filterSweep: true, filterSweepTo: rnd(6000, 2000)
    });
    for (let i = 0; i < Math.min(intensity, 3); i++) {
      playFM(rnd(1500, 500), rnd(2000, 500), 100, 0.04, 0.015, {
        delay: i * 0.02, filterFreq: 5000 + i * 1000, filterQ: 4
      });
    }
  },

  ring() {
    const f = rnd(600, 100) * lvPitch();
    playFM(f, f * 0.5, 50, 0.3, 0.03, {
      filterFreq: 3000, filterSweep: true, filterSweepTo: 500, reverb: 0.4
    });
  },

  combo(count) {
    const c = Math.min(count, 12);
    const base = (300 + c * 100) * lvPitch();
    playFM(base, base * (1 + c * 0.1), 200 + c * 50, 0.15, 0.06, {
      filterFreq: 3000 + c * 500, filterQ: 2 + c * 0.5, reverb: 0.2
    });
    playQuickTone(base * 1.5, 0.1, 'square', 0.04, { delay: 0.04, reverb: 0.15 });
    if (c >= 5) {
      playFilteredNoise(0.1, 0.03, { filterFreq: 5000 + c * 300, filterQ: 4, delay: 0.02 });
    }
  },

  levelUp() {
    const p = lvPitch();
    playFM(40, 25, 200, 0.5, 0.1, { filterFreq: 250, filterSweep: true, filterSweepTo: 60 });
    playFilteredNoise(0.3, 0.06, { filterFreq: 3000, filterSweep: true, filterSweepTo: 200, reverb: 0.2 });
    const scale = [261, 293, 329, 392, 440, 523, 659, 784, 1047, 1319];
    scale.forEach((f, i) => {
      playFM(f * p, f * 0.7, 150 + i * 30, 0.18, 0.04, {
        delay: i * 0.045, filterFreq: 2000 + i * 600, filterQ: 2, reverb: 0.2
      });
    });
    setTimeout(() => {
      playFM(1568 * p, 400, 100, 0.5, 0.05, {
        type: 'sawtooth', filterFreq: 6000, reverb: 0.5, sustain: true
      });
      playFM(2093 * p, 500, 80, 0.5, 0.04, {
        type: 'sawtooth', filterFreq: 7000, reverb: 0.5, sustain: true
      });
      playFilteredNoise(0.3, 0.03, { filterType: 'highpass', filterFreq: 8000, filterQ: 3, reverb: 0.4 });
    }, 480);
  },

  gameOver() {
    [440, 350, 280, 220, 175, 140].forEach((f, i) => {
      playFM(f, f * 1.5, 300 + i * 50, 0.3, 0.06, {
        delay: i * 0.12, filterFreq: 3000 - i * 400, filterQ: 3, reverb: 0.3
      });
    });
    playFilteredNoise(0.8, 0.06, {
      delay: 0.3, filterFreq: 2000, filterSweep: true, filterSweepTo: 80, filterQ: 1, reverb: 0.4
    });
    setTimeout(() => {
      playFM(35, 20, 100, 1.0, 0.08, { filterFreq: 120, filterSweep: true, filterSweepTo: 30, reverb: 0.4 });
    }, 750);
  },

  start() {
    playFilteredNoise(0.15, 0.04, {
      filterType: 'bandpass', filterFreq: 1500, filterSweep: true, filterSweepTo: 4000, filterQ: 4
    });
    [261, 329, 392, 523].forEach((f, i) => {
      playFM(f, f * 1.2, 150, 0.12, 0.05, {
        delay: 0.08 + i * 0.07, filterFreq: 2000 + i * 1000, reverb: 0.2
      });
    });
    setTimeout(() => {
      playFM(523, 200, 80, 0.4, 0.04, { type: 'sawtooth', filterFreq: 4000, reverb: 0.4, sustain: true });
      playFM(659, 250, 60, 0.4, 0.035, { type: 'sawtooth', filterFreq: 4500, reverb: 0.4, sustain: true });
      playFM(784, 300, 50, 0.45, 0.03, { type: 'sawtooth', filterFreq: 5000, reverb: 0.4, sustain: true });
    }, 400);
  },

  pause() {
    playFM(800, 200, 100, 0.2, 0.04, {
      filterFreq: 4000, filterSweep: true, filterSweepTo: 500, reverb: 0.4
    });
    playQuickTone(500, 0.2, 'sine', 0.03, { pitchSlide: 300, reverb: 0.3 });
  },

  resume() {
    playFM(300, 150, 100, 0.2, 0.04, {
      filterFreq: 500, filterSweep: true, filterSweepTo: 4000, reverb: 0.4
    });
    playQuickTone(400, 0.2, 'sine', 0.03, { pitchSlide: 800, reverb: 0.3 });
  },

  // ====== 新增音效 ======

  // Hold 操作：电子切换音（短促上行+下行双音）
  hold() {
    const f = rnd(600, 50) * lvPitch();
    playFM(f, f * 1.5, 100, 0.12, 0.05, {
      filterFreq: 4000, filterSweep: true, filterSweepTo: 2000, reverb: 0.2
    });
    playQuickTone(f * 0.5, 0.08, 'square', 0.03, { delay: 0.03 });
  },

  // T-Spin 音效
  tSpin(isMini) {
    const p = lvPitch();
    if (isMini) {
      playFM(700 * p, 350, 300, 0.15, 0.06, {
        filterFreq: 5000, filterSweep: true, filterSweepTo: 8000, reverb: 0.2
      });
    } else {
      // 全 T-Spin：重低音冲击 + 高频金属闪烁
      playFM(500 * p, 250, 500, 0.3, 0.08, {
        filterFreq: 3000, filterSweep: true, filterSweepTo: 10000, filterQ: 4, reverb: 0.3
      });
      playFilteredNoise(0.2, 0.06, {
        filterFreq: 4000, filterSweep: true, filterSweepTo: 300, filterQ: 2
      });
      [784, 988, 1175].forEach((f, i) => {
        playQuickTone(f * p, 0.12, 'square', 0.04, { delay: 0.04 + i * 0.03, reverb: 0.2 });
      });
    }
  },

  // Back-to-Back 触发：叠加回响
  backToBack() {
    const p = lvPitch();
    playFM(400 * p, 600, 200, 0.25, 0.05, {
      filterFreq: 2000, filterSweep: true, filterSweepTo: 6000, reverb: 0.4
    });
    playQuickTone(1200 * p, 0.15, 'sine', 0.03, { delay: 0.05, reverb: 0.5 });
  }
};
