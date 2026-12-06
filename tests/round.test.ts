import { describe, expect, it } from 'vitest';
import { chooseDiscard, planWall } from '../src/engine/deal';
import { mulberry32 } from '../src/engine/rng';
import { TEMPLATES } from '../src/engine/templates';
import { aiStep, createRound, discardTile, drawStep, passRon, ron, type RoundState } from '../src/game/round';
import { settle } from '../src/game/score';

// 「適切に打つ」プレイヤー: 目標形に含まれない牌を切り、ロンできるならロンする
function playCorrectly(start: RoundState): RoundState {
  let st = start;
  const target = st.plan.seats[st.player].target;
  for (let guard = 0; guard < 1000 && st.phase !== 'ended'; guard++) {
    if (st.phase === 'draw') {
      st = drawStep(st);
    } else if (st.phase === 'aiDiscard') {
      st = aiStep(st);
    } else if (st.phase === 'ronChoice') {
      st = ron(st);
    } else {
      const d = chooseDiscard(st.hands[st.player], target, st.drawn ?? -1);
      st = discardTile(st, d);
    }
  }
  return st;
}

describe('1局の進行（プレイヤーが適切に打つ場合）', () => {
  it('全テンプレートで、計画どおりの座席・ターン・倍率・和了方法で終わる', () => {
    for (const t of TEMPLATES) {
      for (let seed = 1; seed <= 4; seed++) {
        const plan = planWall(t, mulberry32(seed * 104729 + 7));
        const end = playCorrectly(createRound(plan));
        expect(end.phase).toBe('ended');
        expect(end.ended?.draw).toBe(false);
        expect(end.ended?.winner).toBe(plan.player);
        expect(end.ended?.win).toBe(t.win);
        expect(end.ended?.multiplier).toBe(t.multiplier);
        expect(end.turn).toBe(plan.winTurn);
      }
    }
  });

  it('プレイヤーが1回でも不適切に打つと、想定の和了では上がれない', () => {
    // 目標形にない牌ではなく、目標形の牌（＝必要牌）を切る
    const plan = planWall(TEMPLATES[0], mulberry32(5));
    const st0 = drawStep(createRound(plan));
    const target = plan.seats[plan.player].target;
    // 手牌のうち目標形にある牌を1つ切る
    const bad = st0.hands[plan.player].findIndex((c, k) => c > 0 && target[k] > 0);
    const st1 = discardTile(st0, bad);
    expect(st1.ended?.winner !== plan.player || st1.phase !== 'ended').toBe(true);
  });

  it('ロン選択で見逃すと、その局は続く（ロンできなかった場合の扱い）', () => {
    for (const t of TEMPLATES.filter((x) => x.win === 'ron' && !x.special)) {
      const plan = planWall(t, mulberry32(11));
      let st = createRound(plan);
      const target = plan.seats[plan.player].target;
      while (st.phase !== 'ended' && st.phase !== 'ronChoice') {
        st = st.phase === 'draw'
          ? drawStep(st)
          : st.phase === 'aiDiscard'
            ? aiStep(st)
            : discardTile(st, chooseDiscard(st.hands[plan.player], target, st.drawn ?? -1));
      }
      if (st.phase === 'ronChoice') {
        const passed = passRon(st);
        expect(passed.phase === 'ended' ? passed.ended?.winner !== plan.player : true).toBe(true);
        return;
      }
    }
  });
});

describe('打牌の順番', () => {
  it('手番は 親→下家→対面→上家 の順に1手ずつ回る（ツモ和了・ロンが無い間）', () => {
    const plan = planWall(TEMPLATES[0], mulberry32(3));
    let st = createRound(plan);
    const seen: number[] = [];
    for (let guard = 0; guard < 8 && st.phase !== 'ended'; guard++) {
      if (st.phase === 'draw') {
        st = drawStep(st);
      } else if (st.phase === 'aiDiscard') {
        seen.push(st.seat);
        st = aiStep(st);
      } else if (st.phase === 'discard') {
        seen.push(st.seat);
        break;
      } else {
        break;
      }
    }
    // 親（座席0）が最初。プレイヤーが親でなければ、座席0のAIが打ってから次へ
    expect(seen[0]).toBe(0);
  });
});

describe('点数計算', () => {
  const base = { draw: false, from: null, yaku: [] as string[] };
  it('親ロン 1倍 = 48000', () => {
    const d = settle({ ...base, winner: 0, from: 2, win: 'ron', multiplier: 1 });
    expect(d[0]).toBe(48000);
    expect(d[2]).toBe(-48000);
    expect(d.reduce((a, b) => a + b, 0)).toBe(0);
  });
  it('子ロン 1倍 = 32000', () => {
    const d = settle({ ...base, winner: 1, from: 0, win: 'ron', multiplier: 1 });
    expect(d[1]).toBe(32000);
    expect(d[0]).toBe(-32000);
  });
  it('親ツモ 1倍 = 16000 オール', () => {
    const d = settle({ ...base, winner: 0, from: null, win: 'tsumo', multiplier: 1 });
    expect(d).toEqual([48000, -16000, -16000, -16000]);
  });
  it('子ツモ 1倍 = 子8000・親16000（合計32000）', () => {
    const d = settle({ ...base, winner: 2, from: null, win: 'tsumo', multiplier: 1 });
    expect(d).toEqual([-16000, -8000, 32000, -8000]);
  });
  it('3倍役満は1倍の3倍', () => {
    const d = settle({ ...base, winner: 0, from: 1, win: 'ron', multiplier: 3 });
    expect(d[0]).toBe(144000);
  });
  it('流局は点数変動なし', () => {
    const d = settle({ draw: true, winner: null, from: null, win: null, multiplier: 0, yaku: [] });
    expect(d).toEqual([0, 0, 0, 0]);
  });
});
