'use strict';

import { state } from './state.js';
import {
  moveLeft, moveRight, softDrop, rotateCW, rotateCCW,
  hardDrop, hold, togglePause, toggleDebug
} from './game.js';

// ====== DAS/ARR 常量 ======
const DAS_DELAY = 170;   // 长按首次重复延迟 (ms)
const ARR_INTERVAL = 50; // 长按后续重复间隔 (ms)

// ====== 按键状态追踪 ======
const keyState = {};       // 当前按下的键
let dasTimer = null;       // DAS 计时器
let arrTimer = null;       // ARR 计时器
let dasKey = null;         // 当前 DAS 激活的键

// 可长按重复的操作
const DAS_ACTIONS = {
  'ArrowLeft':  moveLeft,
  'ArrowRight': moveRight,
  'ArrowDown':  softDrop
};

function clearDAS() {
  if (dasTimer) { clearTimeout(dasTimer); dasTimer = null; }
  if (arrTimer) { clearInterval(arrTimer); arrTimer = null; }
  dasKey = null;
}

function startDAS(key) {
  clearDAS();
  dasKey = key;
  const action = DAS_ACTIONS[key];
  if (!action) return;
  // 首次延迟后开始重复
  dasTimer = setTimeout(() => {
    action();
    // 进入 ARR 连续重复
    arrTimer = setInterval(() => {
      if (!state.running || state.paused) { clearDAS(); return; }
      action();
    }, ARR_INTERVAL);
  }, DAS_DELAY);
}

// ====== 键盘输入处理 ======
export function initInput() {
  document.addEventListener('keydown', e => {
    // 调试面板切换（任何时候都可用）
    if (e.code === 'Backquote') {
      e.preventDefault();
      toggleDebug();
      return;
    }

    if (!state.running) return;

    // 暂停
    if (e.key === 'p' || e.key === 'P') {
      togglePause();
      return;
    }

    if (state.paused) return;

    // 防止 keydown 重复触发（按住不放时浏览器自动重发 keydown）
    if (keyState[e.key]) return;
    keyState[e.key] = true;

    switch (e.key) {
      // 顺时针旋转：↑ / X
      case 'ArrowUp':
      case 'x': case 'X':
        e.preventDefault();
        rotateCW();
        break;

      // 逆时针旋转：Z / Ctrl
      case 'z': case 'Z':
      case 'Control':
        e.preventDefault();
        rotateCCW();
        break;

      // 左移（DAS 支持）
      case 'ArrowLeft':
        e.preventDefault();
        moveLeft();
        startDAS('ArrowLeft');
        break;

      // 右移（DAS 支持）
      case 'ArrowRight':
        e.preventDefault();
        moveRight();
        startDAS('ArrowRight');
        break;

      // 软降（DAS 支持）
      case 'ArrowDown':
        e.preventDefault();
        softDrop();
        startDAS('ArrowDown');
        break;

      // 硬降
      case ' ':
        e.preventDefault();
        hardDrop();
        break;

      // Hold
      case 'c': case 'C':
      case 'Shift':
        e.preventDefault();
        hold();
        break;
    }
  });

  document.addEventListener('keyup', e => {
    delete keyState[e.key];
    // 松开 DAS 激活的键时清除重复
    if (e.key === dasKey) {
      clearDAS();
    }
  });

  // 窗口失焦时清理所有状态
  window.addEventListener('blur', () => {
    clearDAS();
    Object.keys(keyState).forEach(k => delete keyState[k]);
  });
}
