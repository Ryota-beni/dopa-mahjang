import { describe, expect, it } from 'vitest';
import { evaluateWin } from '../src/engine/yakuman';
import { kindOf, parseHand } from '../src/engine/tiles';
import { TEMPLATES } from '../src/engine/templates';

function judge(
  hand: string,
  winTile: string,
  tsumo: boolean,
  extra: { tenhou?: boolean; chiihou?: boolean; renhou?: boolean; kans?: string[] } = {},
) {
  return evaluateWin({
    closed: parseHand(hand),
    kans: (extra.kans ?? []).map(kindOf),
    winTile: kindOf(winTile),
    tsumo,
    tenhou: extra.tenhou,
    chiihou: extra.chiihou,
    renhou: extra.renhou,
  });
}

describe('evaluateWin: テンプレートの倍率と役', () => {
  for (const t of TEMPLATES) {
    it(`${t.id} = ${t.multiplier}倍 (${t.win}${t.special ? ' / ' + t.special : ''})`, () => {
      const r = judge(t.hand, t.winTile, t.win === 'tsumo', {
        tenhou: t.special === 'tenhou',
        chiihou: t.special === 'chiihou',
        renhou: t.special === 'renhou',
      });
      expect(r.isWin).toBe(true);
      expect(r.multiplier).toBe(t.multiplier);
      const names = r.yakuman.map((h) => h.name);
      for (const y of t.yaku) expect(names).toContain(y);
    });
  }
});

describe('evaluateWin: ローカル役満', () => {
  it('大七星: 字牌7種を各2枚（数牌が混じると不成立）', () => {
    const r = judge('1z1z2z2z3z3z4z4z5z5z6z6z7z7z', '7z', false);
    expect(r.isWin).toBe(true);
    expect(r.yakuman.map((h) => h.name)).toEqual(['大七星']);
    expect(judge('1z1z2z2z3z3z4z4z5z5z6z6z7z9m', '9m', false).isWin).toBe(false);
  });

  it('大車輪: 2p〜8pを各2枚（9pや他の牌が混じると不成立）', () => {
    const r = judge('22334455667788p', '8p', false);
    expect(r.isWin).toBe(true);
    expect(r.yakuman.map((h) => h.name)).toEqual(['大車輪']);
    expect(judge('2233445566778 9p', '9p', false).isWin).toBe(false);
  });

  it('大車輪は2倍、小車輪（1-7・3-9）は1倍', () => {
    expect(judge('22334455667788p', '8p', false).multiplier).toBe(2);
    expect(judge('11223344556677p', '7p', false).multiplier).toBe(1);
    expect(judge('33445566778899p', '9p', true).multiplier).toBe(1);
    expect(judge('1122334455667 8p', '8p', false).isWin).toBe(false);
  });

  it('人和: ロンのときだけ付く（ツモでは付かない）', () => {
    expect(judge('123m456m789m123p5s5s', '5s', false, { renhou: true }).multiplier).toBe(1);
    expect(judge('123m456m789m123p5s5s', '5s', true, { renhou: true }).isWin).toBe(false);
  });

  it('人和フラグがなければ、普通の形は和了にならない', () => {
    expect(judge('123m456m789m123p5s5s', '5s', false).isWin).toBe(false);
  });
});

describe('evaluateWin: 境界条件', () => {
  it('四暗刻はロンで和了れない（和了牌で刻子が明刻になるため）', () => {
    // 111m555p999s 1z1z1z 2z2z、9s をロン → 四暗刻不成立、役満なし
    const r = judge('111m555p999s1z1z1z2z2z', '9s', false);
    expect(r.isWin).toBe(false);
  });

  it('四暗刻はツモなら成立', () => {
    const r = judge('111m555p999s1z1z1z2z2z', '9s', true);
    expect(r.multiplier).toBe(1);
  });

  it('四暗刻単騎はロンでも2倍（四暗刻の1倍ではない）', () => {
    const r = judge('111m555p999s1z1z1z2z2z', '2z', false);
    expect(r.multiplier).toBe(2);
    expect(r.yakuman.map((h) => h.name)).toEqual(['四暗刻単騎']);
  });

  it('大四喜があれば小四喜は付かない', () => {
    const r = judge('1z1z1z2z2z2z3z3z3z4z4z4z9m9m', '1z', false);
    expect(r.yakuman.map((h) => h.name)).not.toContain('小四喜');
    expect(r.multiplier).toBe(2);
  });

  it('国士無双: 和了牌が重複の牌なら13面待ち（2倍）、それ以外は1倍', () => {
    const hand = '1m1m9m1p9p1s9s1z2z3z4z5z6z7z';
    expect(judge(hand, '1m', false).multiplier).toBe(2);
    expect(judge(hand, '7z', false).multiplier).toBe(1);
  });

  it('国士無双: 国士の13種以外の牌が1枚混ざると不成立', () => {
    // 13種そろって14枚目が2m（数牌）→ 国士ではない（以前のバグの回帰テスト）
    const r = judge('1m9m1p9p1s9s1z2z3z4z5z6z7z2m', '2m', false);
    expect(r.isWin).toBe(false);
  });

  it('天和は親の配牌からのツモでのみ付く（和了形は普通の形でも役満になる）', () => {
    expect(judge('123m456m789m123p55s', '5s', true, { tenhou: true }).multiplier).toBe(1);
    expect(judge('123m456m789m123p55s', '5s', true).isWin).toBe(false);
    expect(judge('123m456m789m123p55s', '5s', false, { tenhou: true }).isWin).toBe(false);
  });

  it('四槓子＋四暗刻単騎は 3倍（カン4つ＋雀頭の単騎待ち）', () => {
    // 1m〜4m をカン、雀頭 5m5m で 5m 単騎。カン時は closed が2枚になる
    const r = evaluateWin({
      closed: parseHand('5m5m'),
      kans: [0, 1, 2, 3],
      winTile: kindOf('5m'),
      tsumo: true,
    });
    expect(r.multiplier).toBe(3);
    expect(r.yakuman.map((h) => h.name).sort()).toEqual(['四暗刻単騎', '四槓子'].sort());
  });

  it('役満でない形は和了にならない', () => {
    const r = judge('123m456m789m123p55s', '5s', true);
    expect(r.isWin).toBe(false);
  });

  it('14枚（カンなし）以外の入力は例外', () => {
    expect(() =>
      evaluateWin({ closed: parseHand('123m'), winTile: kindOf('1m'), tsumo: true }),
    ).toThrow();
  });
});
