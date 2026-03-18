'use strict';

import {
  COLS, ROWS, BS, CW, CH, NCS, NBS,
  BASE_DROP, DROP_STEP, MIN_DROP,
  LINES_PER_LV, MAX_LV,
  FLASH_DUR, CLEAR_MS,
  SOFT_SC, HARD_SC, COMBO_BASE, LINE_SC,
  LOCK_DELAY, MAX_LOCK_RESETS,
  TSPIN_LABELS,
  BG_PARTICLE_COUNT
} from './constants.js';
import { LEVEL_THEMES } from './themes.js';
import { state } from './state.js';
import { initBoard, getBoard, isValid } from './board.js';
import { mkPiece, rndPiece, resetBag } from './piece.js';
import { rotateSRS, detectTSpin } from './rotation.js';
import { calcScore, resetBackToBack } from './scoring.js';
import { SFX, initAudio, isAudioEnabled } from './audio.js';
import {
  Particle, TextFX, Shockwave, Beam,
  spawnClear, spawnLand, spawnLevelUp, resetClearSfx
} from './particles.js';

// state 从 state.js 导入（避免循环依赖）
export { state };

// ====== 内部状态 ======
let cur = null;
let next = null;
let lastDrop = 0;
let frameId = null;
let comboTm = null;
let lvUpBannerTm = null;

// 粒子系统
let particles = [];
let texts = [];
let shockwaves = [];
let beams = [];
let bgParticles = [];

// 消除闪烁
let flashSet = new Set();
let flashT = 0;
let flashStart = 0;

// 视觉效果
let shake = 0;
let screenFlash = 0;
let clearing = false;
let prevLevel = 1;

// Hold 系统
let holdPiece = null;   // 暂存的方块类型（string）
let holdUsed = false;    // 本次方块是否已使用过 hold

// Lock Delay 状态
let lockTimer = 0;
let lockResets = 0;
let lockLowestY = 0;
let onGround = false;

// T-Spin 跟踪
let lastAction = '';     // 'rotate' | 'move' | 'drop'
let lastKickIndex = 0;
let pendingTSpin = 'none';

// 调试
let debugMode = false;

// ====== DOM 引用（延迟初始化） ======
let dom = {};

export function initDOM() {
  dom = {
    cvs: document.getElementById('game-canvas'),
    ctx: null,
    ncvs: document.getElementById('next-canvas'),
    nctx: null,
    hcvs: document.getElementById('hold-canvas'),
    hctx: null,
    bgCvs: document.getElementById('bg-canvas'),
    bgCtx: null,
    scoreEl: document.getElementById('score'),
    levelEl: document.getElementById('level'),
    linesEl: document.getElementById('lines'),
    dotsEl: document.getElementById('level-dots'),
    comboEl: document.getElementById('combo-text'),
    startOv: document.getElementById('start-overlay'),
    overOv: document.getElementById('game-over-overlay'),
    pauseOv: document.getElementById('pause-overlay'),
    finalEl: document.getElementById('final-score'),
    lvBanner: document.getElementById('level-up-banner'),
    progressFill: document.getElementById('level-progress-fill'),
    debugPanel: document.getElementById('debug-panel'),
    debugLevelInput: document.getElementById('debug-level'),
    debugApplyBtn: document.getElementById('debug-apply')
  };
  dom.ctx = dom.cvs.getContext('2d');
  dom.nctx = dom.ncvs.getContext('2d');
  dom.hctx = dom.hcvs.getContext('2d');
  dom.bgCtx = dom.bgCvs.getContext('2d');
}

// ====== Getter（供外部模块访问） ======
export function getCur() { return cur; }
export function getNext() { return next; }
export function getHoldPiece() { return holdPiece; }
export function isHoldUsed() { return holdUsed; }
export function isClearing() { return clearing; }
export function isOnGround() { return onGround; }
export function getLockTimer() { return lockTimer; }
export function getParticles() { return particles; }
export function getTexts() { return texts; }
export function getShockwaves() { return shockwaves; }
export function getBeams() { return beams; }
export function getBgParticles() { return bgParticles; }
export function getFlashSet() { return flashSet; }
export function getFlashT() { return flashT; }
export function getFlashStart() { return flashStart; }
export function getShake() { return shake; }
export function getScreenFlash() { return screenFlash; }
export function getDOM() { return dom; }
export function isDebugMode() { return debugMode; }

export function setShake(v) { shake = v; }
export function setScreenFlash(v) { screenFlash = v; }
export function decFlashT() { if (flashT > 0) flashT--; if (flashT <= 0) flashSet = new Set(); }

// ====== 工具函数 ======
export function hexToRgb(hex) {
  if (!hex || hex.length < 7) return '0,0,0';
  const r = parseInt(hex.slice(1, 3), 16) || 0;
  const g = parseInt(hex.slice(3, 5), 16) || 0;
  const b = parseInt(hex.slice(5, 7), 16) || 0;
  return `${r},${g},${b}`;
}

// ====== 背景粒子场 ======
export function initBg() {
  dom.bgCvs.width = window.innerWidth;
  dom.bgCvs.height = window.innerHeight;
  bgParticles = [];
  for (let i = 0; i < BG_PARTICLE_COUNT; i++) {
    bgParticles.push({
      x: Math.random() * dom.bgCvs.width,
      y: Math.random() * dom.bgCvs.height,
      size: 0.5 + Math.random() * 2,
      speed: 0.1 + Math.random() * 0.4,
      alpha: 0.1 + Math.random() * 0.3,
      drift: (Math.random() - 0.5) * 0.3
    });
  }
}

// ====== 方块操作 ======
function ghostY(p) {
  let g = p.y;
  while (isValid(p, 0, g - p.y + 1)) g++;
  return g;
}

export function getGhostY() { return cur ? ghostY(cur) : 0; }

// ====== Lock Delay 管理 ======
function resetLockDelay() {
  if (!onGround) return;
  if (lockResets >= MAX_LOCK_RESETS) return;
  lockResets++;
  lockTimer = performance.now();
}

function enterGround(ts) {
  if (!onGround) {
    onGround = true;
    lockTimer = ts || performance.now();
  }
}

function leaveGround() {
  onGround = false;
}

// ====== Spawn ======
function spawn() {
  cur = next || rndPiece();
  next = rndPiece();
  drawNext();
  // 重置 Lock Delay
  onGround = false;
  lockTimer = 0;
  lockResets = 0;
  lockLowestY = cur.y;
  // 重置 T-Spin 追踪
  lastAction = '';
  lastKickIndex = 0;
  if (!isValid(cur, 0, 0)) gameOver();
}

// ====== Lock ======
function doLock() {
  const board = getBoard();
  // T-Spin 检测（在写入 board 之前）
  pendingTSpin = detectTSpin(cur, lastKickIndex, lastAction);

  // 写入 board
  cur.blocks.forEach(([bx, by]) => {
    const ny = cur.y + by, nx = cur.x + bx;
    if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) board[ny][nx] = cur.color;
  });
  spawnLand(cur, particles, beams, state.theme);
  SFX.lock();

  // 重置 Hold 可用
  holdUsed = false;
  drawHold();

  // 重置 Lock Delay
  onGround = false;
  lockTimer = 0;
  lockResets = 0;
}

// ====== Clear Lines ======
function clearLines() {
  if (clearing) return;
  const board = getBoard();
  const full = [];
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(c => c !== null)) full.push(r);
  }

  // T-Spin 无消除也给分
  if (!full.length) {
    if (pendingTSpin !== 'none') {
      const tsc = pendingTSpin === 'tspin' ? TSPIN_LABELS.tspin[0] : TSPIN_LABELS.tspin_mini[0];
      const pts = (pendingTSpin === 'tspin' ? 400 : 100) * state.level;
      state.score += pts;
      const label = tsc;
      texts.push(new TextFX(CW / 2, cur ? cur.y * BS + BS : CH / 2, label, '#c040ff', false));
      SFX.tSpin(pendingTSpin === 'tspin_mini');
      pendingTSpin = 'none';
      updateUI();
    }
    state.combo = 0;
    return;
  }

  state.combo++; clearing = true;
  flashSet = new Set(full); flashT = FLASH_DUR; flashStart = FLASH_DUR;
  resetClearSfx();
  full.forEach(r => spawnClear(r, full.length, board, particles, shockwaves, beams, state.theme));
  shake = 5 + full.length * 5;

  // T-Spin 视觉效果
  let tSpinLabel = '';
  if (pendingTSpin === 'tspin') {
    tSpinLabel = TSPIN_LABELS.tspin[full.length] || TSPIN_LABELS.tspin[3];
    SFX.tSpin(false);
    screenFlash = Math.max(screenFlash, 0.5);
    shake = Math.max(shake, 8 + full.length * 4);
  } else if (pendingTSpin === 'tspin_mini') {
    tSpinLabel = TSPIN_LABELS.tspin_mini[full.length] || TSPIN_LABELS.tspin_mini[2];
    SFX.tSpin(true);
  }

  if (full.length >= 4) screenFlash = 0.7;
  else if (full.length >= 2) screenFlash = 0.3;

  // 文字特效
  const cr = full[Math.floor(full.length / 2)];
  const ty = cr * BS + BS / 2;

  if (tSpinLabel) {
    texts.push(new TextFX(CW / 2, ty - 30, tSpinLabel, '#c040ff', true));
  }

  // 普通消除文字
  const labels = ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'TETRIS!'];
  const cols = ['', '#00f0ff', '#00f060', '#f0e000', '#ff2060'];
  if (!tSpinLabel) {
    texts.push(new TextFX(CW / 2, ty, labels[full.length] || 'TETRIS!', cols[full.length] || '#ff2060', full.length >= 4));
  } else {
    // T-Spin 时也显示消除行数
    texts.push(new TextFX(CW / 2, ty + 20, labels[full.length] || '', cols[full.length] || '#ff2060', false));
  }

  // 消除音效
  if (pendingTSpin === 'none') {
    if (full.length >= 4) SFX.tetris();
    else if (full.length === 3) SFX.clear3();
    else if (full.length === 2) SFX.clear2();
    else SFX.clear1();
  }

  // Combo
  if (state.combo > 1) {
    if (comboTm) clearTimeout(comboTm);
    dom.comboEl.textContent = `COMBO x${state.combo}`;
    dom.comboEl.style.opacity = '1';
    comboTm = setTimeout(() => { dom.comboEl.style.opacity = '0'; comboTm = null; }, 1500);
    SFX.combo(state.combo);
  }

  // 延迟清除行
  setTimeout(() => {
    full.sort((a, b) => b - a);
    full.forEach(r => board.splice(r, 1));
    for (let i = 0; i < full.length; i++) board.unshift(Array(COLS).fill(null));
    clearing = false;
  }, CLEAR_MS);

  // 计分（含 T-Spin 和 Back-to-Back）
  const { score: gained } = calcScore(full.length, pendingTSpin);
  const cb = state.combo > 1 ? state.combo * COMBO_BASE * state.level : 0;
  state.score += gained + cb;
  state.lines += full.length;

  // 重置 T-Spin 状态
  pendingTSpin = 'none';

  // 升级检查
  const nl = Math.floor(state.lines / LINES_PER_LV) + 1;
  if (nl > state.level) {
    state.level = Math.min(nl, MAX_LV);
    state.dropInt = Math.max(MIN_DROP, BASE_DROP - (state.level - 1) * DROP_STEP);
    state.theme = LEVEL_THEMES[state.level] || LEVEL_THEMES[MAX_LV];
    spawnLevelUp(particles, shockwaves, state.theme);
    screenFlash = 0.5;
    shake = 12;
    SFX.levelUp();
    // 升级横幅
    dom.lvBanner.textContent = `LEVEL ${state.level} // ${state.theme.name}`;
    dom.lvBanner.style.color = state.theme.accent;
    dom.lvBanner.style.textShadow = `0 0 30px ${state.theme.accent}`;
    dom.lvBanner.style.opacity = '1';
    if (lvUpBannerTm) clearTimeout(lvUpBannerTm);
    lvUpBannerTm = setTimeout(() => { dom.lvBanner.style.opacity = '0'; lvUpBannerTm = null; }, 2000);
    updatePanelTheme();
  }
  updateUI();
}

// ====== Hold 系统 ======
export function hold() {
  if (holdUsed || clearing) return;
  holdUsed = true;
  const type = cur.type;
  if (holdPiece) {
    cur = mkPiece(holdPiece);
    holdPiece = type;
  } else {
    holdPiece = type;
    spawn();
  }
  // 重置 lock delay
  onGround = false;
  lockTimer = 0;
  lockResets = 0;
  lastAction = '';
  drawHold();
  SFX.hold();
}

// ====== Hard Drop ======
export function hardDrop() {
  if (clearing) return;
  while (isValid(cur, 0, 1)) { cur.y++; state.score += HARD_SC; }
  lastAction = 'drop'; // 硬降后 T-Spin 不成立
  SFX.hardDrop();
  doLock();
  clearLines();
  spawn();
  updateUI();
}

// ====== 移动 / 旋转（供 input.js 调用） ======
export function moveLeft() {
  if (clearing || !cur) return false;
  if (isValid(cur, -1, 0)) {
    cur.x--;
    lastAction = 'move';
    SFX.move(cur.type);
    resetLockDelay();
    if (isValid(cur, 0, 1)) leaveGround();
    else enterGround();
    return true;
  }
  return false;
}

export function moveRight() {
  if (clearing || !cur) return false;
  if (isValid(cur, 1, 0)) {
    cur.x++;
    lastAction = 'move';
    SFX.move(cur.type);
    resetLockDelay();
    if (isValid(cur, 0, 1)) leaveGround();
    else enterGround();
    return true;
  }
  return false;
}

export function softDrop() {
  if (clearing || !cur) return false;
  if (isValid(cur, 0, 1)) {
    cur.y++;
    state.score += SOFT_SC;
    lastAction = 'drop';
    SFX.softDrop();
    // 软降不重置 lock delay
    if (!isValid(cur, 0, 1)) enterGround();
    updateUI();
    return true;
  }
  return false;
}

export function rotateCW() {
  if (clearing || !cur) return false;
  const result = rotateSRS(cur, 1);
  if (result.success) {
    lastAction = 'rotate';
    lastKickIndex = result.kickIndex;
    SFX.rotate(cur.type);
    resetLockDelay();
    if (isValid(cur, 0, 1)) leaveGround();
    else enterGround();
    return true;
  }
  return false;
}

export function rotateCCW() {
  if (clearing || !cur) return false;
  const result = rotateSRS(cur, -1);
  if (result.success) {
    lastAction = 'rotate';
    lastKickIndex = result.kickIndex;
    SFX.rotateCCW(cur.type);
    resetLockDelay();
    if (isValid(cur, 0, 1)) leaveGround();
    else enterGround();
    return true;
  }
  return false;
}

// ====== 暂停 ======
export function togglePause() {
  state.paused = !state.paused;
  dom.pauseOv.style.display = state.paused ? 'flex' : 'none';
  if (!state.paused) {
    lastDrop = performance.now();
    SFX.resume();
  } else {
    SFX.pause();
  }
}

// ====== 调试模式 ======
export function toggleDebug() {
  debugMode = !debugMode;
  dom.debugPanel.style.display = debugMode ? 'flex' : 'none';
  dom.debugLevelInput.value = state.level;
}

export function setLevel(n) {
  n = Math.max(1, Math.min(MAX_LV, n));
  state.level = n;
  state.theme = LEVEL_THEMES[state.level] || LEVEL_THEMES[MAX_LV];
  state.dropInt = Math.max(MIN_DROP, BASE_DROP - (state.level - 1) * DROP_STEP);
  updatePanelTheme();
  updateUI();
  spawnLevelUp(particles, shockwaves, state.theme);
  screenFlash = 0.5;
  shake = 12;
  if (isAudioEnabled()) SFX.levelUp();
  dom.lvBanner.textContent = `LEVEL ${state.level} // ${state.theme.name}`;
  dom.lvBanner.style.color = state.theme.accent;
  dom.lvBanner.style.textShadow = `0 0 30px ${state.theme.accent}`;
  dom.lvBanner.style.opacity = '1';
  if (lvUpBannerTm) clearTimeout(lvUpBannerTm);
  lvUpBannerTm = setTimeout(() => { dom.lvBanner.style.opacity = '0'; lvUpBannerTm = null; }, 2000);
}

// ====== Game Over ======
function gameOver() {
  state.running = false;
  dom.finalEl.textContent = `最终得分: ${state.score}`;
  dom.overOv.style.display = 'flex';
  SFX.gameOver();
}

// ====== 绘制 Next / Hold 面板 ======
function drawNext() {
  const nctx = dom.nctx;
  nctx.fillStyle = 'rgba(8,10,20,0.95)';
  nctx.fillRect(0, 0, NCS, NCS);
  if (!next) return;
  let mx = 0, my = 0;
  next.blocks.forEach(([x, y]) => { mx = Math.max(mx, x); my = Math.max(my, y); });
  const ox = (NCS - (mx + 1) * NBS) / 2, oy = (NCS - (my + 1) * NBS) / 2;
  nctx.save(); nctx.translate(ox, oy);
  next.blocks.forEach(([bx, by]) => {
    const px = bx * NBS, py = by * NBS;
    nctx.fillStyle = next.color; nctx.globalAlpha = 0.85;
    nctx.fillRect(px + 1, py + 1, NBS - 2, NBS - 2);
    nctx.globalAlpha = 0.4; nctx.strokeStyle = next.color;
    nctx.shadowColor = next.color; nctx.shadowBlur = 6;
    nctx.strokeRect(px + 2, py + 2, NBS - 4, NBS - 4);
    nctx.shadowBlur = 0; nctx.globalAlpha = 1;
  });
  nctx.restore();
}

function drawHold() {
  const hctx = dom.hctx;
  hctx.fillStyle = 'rgba(8,10,20,0.95)';
  hctx.fillRect(0, 0, NCS, NCS);
  if (!holdPiece) return;
  const tmp = mkPiece(holdPiece);
  const shape = { blocks: tmp.blocks, color: tmp.color };
  let mx = 0, my = 0;
  shape.blocks.forEach(([x, y]) => { mx = Math.max(mx, x); my = Math.max(my, y); });
  const ox = (NCS - (mx + 1) * NBS) / 2, oy = (NCS - (my + 1) * NBS) / 2;
  hctx.save(); hctx.translate(ox, oy);
  // holdUsed 时降低透明度提示不可用
  const alpha = holdUsed ? 0.35 : 0.85;
  shape.blocks.forEach(([bx, by]) => {
    const px = bx * NBS, py = by * NBS;
    hctx.fillStyle = shape.color; hctx.globalAlpha = alpha;
    hctx.fillRect(px + 1, py + 1, NBS - 2, NBS - 2);
    hctx.globalAlpha = alpha * 0.47; hctx.strokeStyle = shape.color;
    hctx.shadowColor = shape.color; hctx.shadowBlur = 6;
    hctx.strokeRect(px + 2, py + 2, NBS - 4, NBS - 4);
    hctx.shadowBlur = 0; hctx.globalAlpha = 1;
  });
  hctx.restore();
}

// ====== UI 更新 ======
export function updateUI() {
  dom.scoreEl.textContent = state.score;
  dom.levelEl.textContent = state.level;
  dom.linesEl.textContent = state.lines;
  dom.dotsEl.innerHTML = '';
  const ad = state.level % 10 || 10;
  for (let i = 0; i < 10; i++) {
    const d = document.createElement('div');
    d.className = 'level-dot' + (i < ad ? ' active' : '');
    if (i < ad) {
      d.style.background = state.theme.accent;
      d.style.boxShadow = `0 0 6px ${state.theme.accent}88`;
    }
    dom.dotsEl.appendChild(d);
  }
  // 等级进度条（满级时固定 100%）
  const prog = state.level >= MAX_LV ? 1 : (state.lines % LINES_PER_LV) / LINES_PER_LV;
  dom.progressFill.style.width = (prog * 100) + '%';
  dom.progressFill.style.background = `linear-gradient(90deg, ${state.theme.accent}, #fff)`;
  dom.progressFill.style.boxShadow = `0 0 8px ${state.theme.accent}`;
}

export function updatePanelTheme() {
  const acc = state.theme.accent;
  document.querySelectorAll('.panel').forEach(p => {
    p.style.borderColor = `${acc}33`;
  });
  document.querySelectorAll('.panel-title').forEach(t => {
    t.style.color = `${acc}88`;
    t.style.borderBottomColor = `${acc}22`;
  });
  document.querySelectorAll('.stat-value').forEach(v => {
    v.style.textShadow = `0 0 10px ${acc}88`;
  });
  document.querySelectorAll('.stat-label').forEach(l => {
    l.style.color = `${acc}66`;
  });
  dom.cvs.style.borderColor = `${acc}55`;
  dom.cvs.style.boxShadow = `0 0 25px ${acc}22, inset 0 0 30px rgba(0,0,0,0.5)`;
}

// ====== 游戏主循环 ======
function loop(ts) {
  if (!state.running) { frameId = null; return; }
  try {
    state.gameTime++;
    if (!state.paused) {
      if (!clearing && cur) {
        if (onGround) {
          // Lock Delay 状态
          if (!isValid(cur, 0, 1)) {
            // 仍然触底 — 检查超时
            if (ts - lockTimer >= LOCK_DELAY) {
              doLock();
              clearLines();
              spawn();
              lastDrop = ts;
            }
          } else {
            // 不再触底（被移动/旋转到了空中）
            leaveGround();
          }
        } else {
          // 正常下落
          if (ts - lastDrop > state.dropInt) {
            if (isValid(cur, 0, 1)) {
              cur.y++;
              lastAction = 'drop';
              // 到达新低点时重置 lockResets
              if (cur.y > lockLowestY) {
                lockLowestY = cur.y;
                lockResets = 0;
              }
              // 下落后检查是否触底
              if (!isValid(cur, 0, 1)) {
                enterGround(ts);
              }
            } else {
              // 已经触底 → 启动 Lock Delay
              enterGround(ts);
            }
            lastDrop = ts;
          }
        }
      }
      // 绘制
      drawBgFn();
      drawBoardFn();
    }
  } catch (err) {
    console.error('[CyberTetris] loop error:', err);
  }
  frameId = requestAnimationFrame(loop);
}

// ====== 绘制回调（由 renderer.js 注册） ======
let drawBgFn = () => {};
let drawBoardFn = () => {};

export function registerDrawCallbacks(drawBg, drawBoard) {
  drawBgFn = drawBg;
  drawBoardFn = drawBoard;
}

// ====== 启动游戏 ======
export function startGame() {
  initAudio();
  SFX.start();
  if (frameId) { cancelAnimationFrame(frameId); frameId = null; }
  if (comboTm) { clearTimeout(comboTm); comboTm = null; }
  if (lvUpBannerTm) { clearTimeout(lvUpBannerTm); lvUpBannerTm = null; }

  initBoard();
  state.score = 0; state.level = 1; state.lines = 0;
  state.dropInt = BASE_DROP; state.combo = 0;
  particles = []; texts = []; shockwaves = []; beams = [];
  flashSet = new Set(); flashT = 0; flashStart = 0;
  shake = 0; clearing = false;
  state.running = true; state.paused = false;
  next = null; resetBag();
  screenFlash = 0; state.gameTime = 0; prevLevel = 1;
  state.theme = LEVEL_THEMES[1];

  // Hold 重置
  holdPiece = null; holdUsed = false;
  drawHold();

  // Lock Delay 重置
  onGround = false; lockTimer = 0; lockResets = 0; lockLowestY = 0;

  // T-Spin 重置
  lastAction = ''; lastKickIndex = 0; pendingTSpin = 'none';
  resetBackToBack();

  updatePanelTheme(); updateUI(); spawn();
  dom.startOv.style.display = 'none';
  dom.overOv.style.display = 'none';
  dom.pauseOv.style.display = 'none';
  dom.comboEl.style.opacity = '0';
  dom.lvBanner.style.opacity = '0';
  lastDrop = performance.now();
  frameId = requestAnimationFrame(loop);
}
