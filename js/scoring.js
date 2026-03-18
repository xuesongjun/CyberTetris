'use strict';

import { LINE_SC, TSPIN_SC, TSPIN_MINI_SC, COMBO_BASE } from './constants.js';
import { SFX } from './audio.js';
import { state } from './state.js';

// ====== Back-to-Back 状态 ======
let backToBack = -1; // -1=无, 0+=连续次数

export function resetBackToBack() { backToBack = -1; }
export function getBackToBack() { return backToBack; }

/**
 * 计算得分
 * @param {number} linesCleared 消除行数
 * @param {string} tspinType 'none'|'tspin'|'tspin_mini'
 * @returns {{ score: number, isSpecial: boolean }}
 */
export function calcScore(linesCleared, tspinType) {
  const level = state.level;
  let base;
  const isSpecial = tspinType !== 'none' || linesCleared >= 4;

  if (tspinType === 'tspin') {
    base = (TSPIN_SC[linesCleared] !== undefined ? TSPIN_SC[linesCleared] : TSPIN_SC[3]);
  } else if (tspinType === 'tspin_mini') {
    base = (TSPIN_MINI_SC[linesCleared] !== undefined ? TSPIN_MINI_SC[linesCleared] : TSPIN_MINI_SC[2]);
  } else {
    base = (LINE_SC[linesCleared] ?? LINE_SC[4]);
  }

  // Back-to-Back：连续 T-Spin 或 Tetris 加成 50%
  if (isSpecial) {
    backToBack++;
    if (backToBack > 0) {
      base = Math.floor(base * 1.5);
      SFX.backToBack();
    }
  } else if (linesCleared > 0) {
    backToBack = -1;
  }

  return { score: base * level, isSpecial };
}
