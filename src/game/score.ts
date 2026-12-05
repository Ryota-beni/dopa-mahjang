// 役満の点数（一般的な点数）。座席0が親。1倍 = 親ロン48000 / 子ロン32000。
// 親ツモ 16000 オール、子ツモ 子8000 / 親16000。流局は動かない（ノーテン罰符なし）。

import type { Ended } from './round';

export const SEATS = 4;
export const START_POINTS = 25000;

/** 局の結果による座席ごとの点数変動（合計0） */
export function settle(ended: Ended): number[] {
  const delta = [0, 0, 0, 0];
  if (ended.draw || ended.winner === null || ended.win === null) return delta;
  const m = ended.multiplier;
  const w = ended.winner;
  if (ended.win === 'ron' && ended.from !== null) {
    const amt = (w === 0 ? 48000 : 32000) * m;
    delta[w] += amt;
    delta[ended.from] -= amt;
  } else {
    if (w === 0) {
      for (let s = 1; s < SEATS; s++) {
        delta[s] -= 16000 * m;
        delta[w] += 16000 * m;
      }
    } else {
      delta[0] -= 16000 * m;
      delta[w] += 16000 * m;
      for (let s = 1; s < SEATS; s++) {
        if (s === w) continue;
        delta[s] -= 8000 * m;
        delta[w] += 8000 * m;
      }
    }
  }
  return delta;
}
