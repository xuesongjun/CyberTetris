'use strict';

import { BASE_DROP } from './constants.js';
import { LEVEL_THEMES } from './themes.js';

// ====== 全局共享游戏状态 ======
// 所有模块通过引用此对象来读写状态，避免循环依赖
export const state = {
  level: 1,
  score: 0,
  lines: 0,
  running: false,
  paused: false,
  dropInt: BASE_DROP,
  combo: 0,
  gameTime: 0,
  theme: LEVEL_THEMES[1]
};
