import { describe, expect, it } from 'vitest';
import { DISTRIBUTION, sampleOutcome } from '../src/engine/distribution';
import { mulberry32 } from '../src/engine/rng';
import { KIND_COUNT, WALL_SIZE } from '../src/engine/tiles';
import { planWall, simulateRound } from '../src/engine/deal';
import { TEMPLATES, templatesFor } from '../src/engine/templates';

describe('確率テーブル', () => {
  it('合計は100%', () => {
    const total = DISTRIBUTION.reduce((a, r) => a + r.ron + r.tsumo, 0);
    expect(total).toBeCloseTo(100, 10);
  });

  it('重みが正の (倍率, ロン/ツモ) には必ず和了形がある', () => {
    for (const row of DISTRIBUTION) {
      const local = !!row.local;
      if (row.ron > 0) expect(templatesFor(row.multiplier, 'ron', local).length).toBeGreaterThan(0);
      if (row.tsumo > 0) expect(templatesFor(row.multiplier, 'tsumo', local).length).toBeGreaterThan(0);
    }
  });

  it('テンプレートの ID は重複しない', () => {
    const ids = TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('山の生成（4人分）', () => {
  it('136枚で、各種類は4枚ずつ', () => {
    const rng = mulberry32(1);
    for (const t of TEMPLATES) {
      const plan = planWall(t, rng);
      expect(plan.wall.length).toBe(WALL_SIZE);
      const count = new Array<number>(KIND_COUNT).fill(0);
      for (const k of plan.wall) count[k]++;
      for (const c of count) expect(c).toBe(4);
    }
  });

  it('全テンプレートで、適切な打牌をすれば想定どおりの役満で最初に上がれる', () => {
    for (const t of TEMPLATES) {
      for (let seed = 1; seed <= 8; seed++) {
        const plan = planWall(t, mulberry32(seed * 7919 + 13));
        expect(plan.multiplier).toBe(t.multiplier);
        expect(plan.win).toBe(t.win);

        // 外から見ても同じ結果になることを確認（各座席の目標は plan に入っている）
        const sim = simulateRound(
          plan.wall,
          plan.seats.map((s) => s.target),
          plan.player,
        );
        expect(sim.ok).toBe(true);
        if (sim.ok) {
          expect(sim.win.seat).toBe(plan.player);
          expect(sim.win.turn).toBe(plan.winTurn);
          expect(sim.win.win).toBe(t.win);
          expect(sim.win.multiplier).toBe(t.multiplier);
        }
      }
    }
  });

  it('AIの和了は、プレイヤーの想定和了より後になる', () => {
    const rng = mulberry32(99);
    for (let i = 0; i < 200; i++) {
      const o = sampleOutcome(rng);
      const plan = planWall(o.template, rng);
      for (const s of plan.seats) {
        if (s.seat === plan.player || s.templateId === 'none') continue;
        expect(s.winTurn).toBeGreaterThan(plan.winTurn);
      }
    }
  });

  it('抽選の出現率が確率テーブルとおおむね一致する（20000回）', () => {
    const rng = mulberry32(7);
    const n = 20000;
    const key = (m: number, local: boolean) => `${m}:${local ? 'local' : 'std'}`;
    const byMult = new Map<string, number>();
    const byWin = { ron: 0, tsumo: 0 };
    for (let i = 0; i < n; i++) {
      const o = sampleOutcome(rng);
      byMult.set(key(o.multiplier, o.local), (byMult.get(key(o.multiplier, o.local)) ?? 0) + 1);
      byWin[o.win]++;
    }
    for (const row of DISTRIBUTION) {
      const expected = (row.ron + row.tsumo) / 100;
      const observed = (byMult.get(key(row.multiplier, !!row.local)) ?? 0) / n;
      // 0.05% のような稀な枠は揺れが大きいので絶対値の許容を広くする
      expect(Math.abs(observed - expected)).toBeLessThan(0.01);
    }
    // ロン/ツモは約50:50
    expect(Math.abs(byWin.ron / n - 0.5)).toBeLessThan(0.02);
  });

  it('確率どおりに引いた結果を山にできる（100回）', () => {
    const rng = mulberry32(42);
    const seen = new Map<number, number>();
    for (let i = 0; i < 100; i++) {
      const o = sampleOutcome(rng);
      const plan = planWall(o.template, rng);
      expect(plan.multiplier).toBe(o.multiplier);
      seen.set(o.multiplier, (seen.get(o.multiplier) ?? 0) + 1);
    }
    // 1倍が大半になっていること（85%の配分）
    expect(seen.get(1) ?? 0).toBeGreaterThan(60);
  });
});
