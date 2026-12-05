// 局の結果の確率配分（仮決定）。単位は%。合計100。
// ロン/ツモは各倍率ごとに 50:50 を基本にしている。6倍はツモ（天和）のみ。

import type { Rng } from './rng';
import { templatesFor, type Template, type WinMode } from './templates';

export interface DistributionRow {
  multiplier: number;
  ron: number;
  tsumo: number;
}

export const DISTRIBUTION: DistributionRow[] = [
  { multiplier: 1, ron: 42.5, tsumo: 42.5 },
  { multiplier: 2, ron: 4, tsumo: 4 },
  { multiplier: 3, ron: 2, tsumo: 2 },
  { multiplier: 4, ron: 1, tsumo: 1 },
  { multiplier: 5, ron: 0.5, tsumo: 0.45 },
  { multiplier: 6, ron: 0, tsumo: 0.05 },
];

export interface Outcome {
  multiplier: number;
  win: WinMode;
  template: Template;
}

/** 確率テーブルから「倍率＋和了方法」を選び、該当する和了形を1つ選ぶ */
export function sampleOutcome(rng: Rng): Outcome {
  const slots: { multiplier: number; win: WinMode; weight: number }[] = [];
  for (const row of DISTRIBUTION) {
    if (row.ron > 0) slots.push({ multiplier: row.multiplier, win: 'ron', weight: row.ron });
    if (row.tsumo > 0) slots.push({ multiplier: row.multiplier, win: 'tsumo', weight: row.tsumo });
  }
  const total = slots.reduce((a, s) => a + s.weight, 0);
  let r = rng() * total;
  let picked = slots[slots.length - 1];
  for (const s of slots) {
    if (r < s.weight) {
      picked = s;
      break;
    }
    r -= s.weight;
  }
  const pool = templatesFor(picked.multiplier, picked.win);
  if (pool.length === 0) {
    throw new Error(`no template for ${picked.multiplier}x ${picked.win}`);
  }
  const template = pool[Math.floor(rng() * pool.length)];
  return { multiplier: picked.multiplier, win: picked.win, template };
}
