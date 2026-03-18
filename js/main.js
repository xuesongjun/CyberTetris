'use strict';

import { initAudio } from './audio.js';
import {
  initDOM, initBg, startGame, setLevel, getDOM,
  registerDrawCallbacks, updateUI
} from './game.js';
import { drawBg, drawBoard } from './renderer.js';
import { initInput } from './input.js';

// ====== 应用初始化 ======
function init() {
  // 初始化 DOM 引用
  initDOM();

  const dom = getDOM();

  // 注册绘制回调
  registerDrawCallbacks(drawBg, drawBoard);

  // 初始化背景
  initBg();
  window.addEventListener('resize', initBg);

  // 初始化键盘输入
  initInput();

  // 按钮事件
  document.getElementById('start-btn').addEventListener('click', startGame);
  document.getElementById('restart-btn').addEventListener('click', startGame);

  // 调试面板事件
  dom.debugApplyBtn.addEventListener('click', () => {
    initAudio();
    const n = parseInt(dom.debugLevelInput.value, 10);
    if (n >= 1 && n <= 15) setLevel(n);
  });

  // 初始 UI
  updateUI();
}

// DOM 就绪后初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
