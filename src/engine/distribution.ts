// 局の結果の確率配分（仮決定）。単位は%。合計100。
// ロン/ツモは各倍率ごとに 50:50 を基本にしている。6倍はツモ（天和）のみ。
// ローカル役満は別枠で、合計1%（薄め）。1倍（大七星・小車輪・人和）と2倍（大車輪）をそれぞれ0.5%ずつ。

import type { Rng } from './rng';
import { templatesFor, type Template, type WinMode } from './templates';

export interface DistributionRow {
  multiplier: number;
  /** ローカル役満の枠（通常の1倍とは別に抽選する） */
  local?: boolean;
  ron: number;
  tsumo: number;
}

export const DISTRIBUTION: DistributionRow[] = [
  { multiplier: 1, ron: 42, tsumo: 42 },
  { multiplier: 1, local: true, ron: 0.25, tsumo: 0.25 },
  { multiplier: 2, local: true, ron: 0.25, tsumo: 0.25 },
  { multiplier: 2, ron: 4, tsumo: 4 },
  { multiplier: 3, ron: 2, tsumo: 2 },
  { multiplier: 4, ron: 1, tsumo: 1 },
  { multiplier: 5, ron: 0.5, tsumo: 0.45 },
  { multiplier: 6, ron: 0, tsumo: 0.05 },
];

export interface Outcome {
  multiplier: number;
  local: boolean;
  win: WinMode;
  template: Template;
}

/** 確率テーブルから「倍率＋和了方法」を選び、該当する和了形を1つ選ぶ */
export function sampleOutcome(rng: Rng): Outcome {
  const slots: { multiplier: number; local: boolean; win: WinMode; weight: number }[] = [];
  for (const row of DISTRIBUTION) {
    const local = !!row.local;
    if (row.ron > 0) slots.push({ multiplier: row.multiplier, local, win: 'ron', weight: row.ron });
    if (row.tsumo > 0) slots.push({ multiplier: row.multiplier, local, win: 'tsumo', weight: row.tsumo });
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
  const pool = templatesFor(picked.multiplier, picked.win, picked.local);
  if (pool.length === 0) {
    throw new Error(`no template for ${picked.multiplier}x ${picked.win}${picked.local ? ' (local)' : ''}`);
  }
  const template = pool[Math.floor(rng() * pool.length)];
  return { multiplier: picked.multiplier, local: picked.local, win: picked.win, template };
}
