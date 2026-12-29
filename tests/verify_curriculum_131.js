/**
 * tests/verify_curriculum_131.js — 轉發至唯一 SSOT 驗證器 tools/verify_curriculum_131.js
 * 保留既有驗證指令 node tests/verify_curriculum_131.js 可用，exit code 原樣轉發。
 */
'use strict';
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const target = path.resolve(__dirname, '..', 'tools', 'verify_curriculum_131.js');
const result = spawnSync(process.execPath, [target], { cwd: path.resolve(__dirname, '..'), stdio: 'inherit' });
if (result.error) {
  console.error('驗證器執行失敗:', result.error.message);
  process.exit(1);
}
process.exit(result.status === null ? 1 : result.status);
