// 和了形のテンプレート。局の開始前に「どの役満で上がるか」を決めるときの元になる形。
// 各テンプレートは14枚の完成形＋和了牌＋和了方法（ロン/ツモ/天和/地和）。
// multiplier は yakuman.ts の判定結果と一致している必要があり、テストで確認している。

export type WinMode = 'ron' | 'tsumo';
export type SpecialWin = 'tenhou' | 'chiihou' | 'renhou';

export interface Template {
  id: string;
  /** 役名（表示用） */
  name: string;
  /** 14枚の完成形（和了牌を含む） */
  hand: string;
  /** 和了牌 */
  winTile: string;
  win: WinMode;
  special?: SpecialWin;
  /** ローカル役満（確率テーブルで別枠に抽選する） */
  local?: boolean;
  multiplier: number;
  /** 期待される役（テスト用） */
  yaku: string[];
}

export const TEMPLATES: Template[] = [
  // ---------- 1倍 ----------
  {
    id: 'kokushi-ron',
    name: '国士無双（ロン）',
    hand: '1m1m9m1p9p1s9s1z2z3z4z5z6z7z',
    winTile: '7z',
    win: 'ron',
    multiplier: 1,
    yaku: ['国士無双'],
  },
  {
    id: 'kokushi-tsumo',
    name: '国士無双（ツモ）',
    hand: '1m1m9m1p9p1s9s1z2z3z4z5z6z7z',
    winTile: '7z',
    win: 'tsumo',
    multiplier: 1,
    yaku: ['国士無双'],
  },
  {
    id: 'suuankou-tsumo',
    name: '四暗刻（ツモ）',
    hand: '111m555p999s1z1z1z2z2z',
    winTile: '9s',
    win: 'tsumo',
    multiplier: 1,
    yaku: ['四暗刻'],
  },
  {
    id: 'daisangen-ron',
    name: '大三元（ロン）',
    hand: '123m555z666z777z99p',
    winTile: '9p',
    win: 'ron',
    multiplier: 1,
    yaku: ['大三元'],
  },
  {
    id: 'daisangen-tsumo',
    name: '大三元（ツモ）',
    hand: '123m555z666z777z99p',
    winTile: '9p',
    win: 'tsumo',
    multiplier: 1,
    yaku: ['大三元'],
  },
  {
    id: 'shousuushii-ron',
    name: '小四喜（ロン）',
    hand: '123m111z222z333z44z',
    winTile: '1m',
    win: 'ron',
    multiplier: 1,
    yaku: ['小四喜'],
  },
  {
    id: 'shousuushii-tsumo',
    name: '小四喜（ツモ）',
    hand: '123m111z222z333z44z',
    winTile: '1m',
    win: 'tsumo',
    multiplier: 1,
    yaku: ['小四喜'],
  },
  {
    id: 'tsuuiisou-ron',
    name: '字一色（ロン）',
    hand: '1z1z1z2z2z2z3z3z3z5z5z5z6z6z',
    winTile: '5z',
    win: 'ron',
    multiplier: 1,
    yaku: ['字一色'],
  },
  {
    id: 'ryuuiisou-ron',
    name: '緑一色（ロン）',
    hand: '222s333s444s666s88s',
    winTile: '4s',
    win: 'ron',
    multiplier: 1,
    yaku: ['緑一色'],
  },
  {
    id: 'chinroutou-ron',
    name: '清老頭（ロン）',
    hand: '111m999m111p999p11s',
    winTile: '1p',
    win: 'ron',
    multiplier: 1,
    yaku: ['清老頭'],
  },
  {
    id: 'chuuren-ron',
    name: '九蓮宝燈（ロン）',
    hand: '11123456789995m',
    winTile: '5m',
    win: 'ron',
    multiplier: 1,
    yaku: ['九蓮宝燈'],
  },
  {
    id: 'chuuren-tsumo',
    name: '九蓮宝燈（ツモ）',
    hand: '11123456789995m',
    winTile: '5m',
    win: 'tsumo',
    multiplier: 1,
    yaku: ['九蓮宝燈'],
  },

  // ---------- 2倍 ----------
  {
    id: 'daisuushii-ron',
    name: '大四喜（ロン）',
    hand: '1z1z1z2z2z2z3z3z3z4z4z4z9m9m',
    winTile: '1z',
    win: 'ron',
    multiplier: 2,
    yaku: ['大四喜'],
  },
  {
    id: 'kokushi13-ron',
    name: '国士無双13面（ロン）',
    hand: '1m1m9m1p9p1s9s1z2z3z4z5z6z7z',
    winTile: '1m',
    win: 'ron',
    multiplier: 2,
    yaku: ['国士無双13面'],
  },
  {
    id: 'kokushi13-tsumo',
    name: '国士無双13面（ツモ）',
    hand: '1m1m9m1p9p1s9s1z2z3z4z5z6z7z',
    winTile: '1m',
    win: 'tsumo',
    multiplier: 2,
    yaku: ['国士無双13面'],
  },
  {
    id: 'suuankou-tanki-ron',
    name: '四暗刻単騎（ロン）',
    hand: '111m555p999s1z1z1z2z2z',
    winTile: '2z',
    win: 'ron',
    multiplier: 2,
    yaku: ['四暗刻単騎'],
  },
  {
    id: 'suuankou-tanki-tsumo',
    name: '四暗刻単騎（ツモ）',
    hand: '111m555p999s1z1z1z2z2z',
    winTile: '2z',
    win: 'tsumo',
    multiplier: 2,
    yaku: ['四暗刻単騎'],
  },
  {
    id: 'tsuuiisou-suuankou-tsumo',
    name: '字一色＋四暗刻（ツモ）',
    hand: '1z1z1z2z2z2z3z3z3z5z5z5z6z6z',
    winTile: '1z',
    win: 'tsumo',
    multiplier: 2,
    yaku: ['字一色', '四暗刻'],
  },
  {
    id: 'chinroutou-suuankou-tsumo',
    name: '清老頭＋四暗刻（ツモ）',
    hand: '111m999m111p999p11s',
    winTile: '1m',
    win: 'tsumo',
    multiplier: 2,
    yaku: ['清老頭', '四暗刻'],
  },

  // ---------- 3倍 ----------
  {
    id: 'daisuushii-tsuuiisou-ron',
    name: '大四喜＋字一色（ロン）',
    hand: '1z1z1z2z2z2z3z3z3z4z4z4z5z5z',
    winTile: '1z',
    win: 'ron',
    multiplier: 3,
    yaku: ['大四喜', '字一色'],
  },
  {
    id: 'daisuushii-suuankou-tsumo',
    name: '大四喜＋四暗刻（ツモ）',
    hand: '1z1z1z2z2z2z3z3z3z4z4z4z9m9m',
    winTile: '1z',
    win: 'tsumo',
    multiplier: 3,
    yaku: ['大四喜', '四暗刻'],
  },
  {
    id: 'daisangen-tsuuiisou-suuankou-tsumo',
    name: '字一色大三元四暗刻（ツモ）',
    hand: '5z5z5z6z6z6z7z7z7z1z1z1z2z2z',
    winTile: '1z',
    win: 'tsumo',
    multiplier: 3,
    yaku: ['字一色', '大三元', '四暗刻'],
  },

  // ---------- 4倍 ----------
  {
    id: 'daisuushii-suuankou-tanki-ron',
    name: '大四喜＋四暗刻単騎（ロン）',
    hand: '1z1z1z2z2z2z3z3z3z4z4z4z9m9m',
    winTile: '9m',
    win: 'ron',
    multiplier: 4,
    yaku: ['大四喜', '四暗刻単騎'],
  },
  {
    id: 'daisuushii-suuankou-tanki-tsumo',
    name: '大四喜＋四暗刻単騎（ツモ）',
    hand: '1z1z1z2z2z2z3z3z3z4z4z4z9m9m',
    winTile: '9m',
    win: 'tsumo',
    multiplier: 4,
    yaku: ['大四喜', '四暗刻単騎'],
  },
  {
    id: 'daisangen-tsuuiisou-tanki-ron',
    name: '字一色大三元四暗刻単騎（ロン）',
    hand: '5z5z5z6z6z6z7z7z7z1z1z1z2z2z',
    winTile: '2z',
    win: 'ron',
    multiplier: 4,
    yaku: ['字一色', '大三元', '四暗刻単騎'],
  },
  {
    id: 'daisangen-tsuuiisou-tanki-tsumo',
    name: '字一色大三元四暗刻単騎（ツモ）',
    hand: '5z5z5z6z6z6z7z7z7z1z1z1z2z2z',
    winTile: '2z',
    win: 'tsumo',
    multiplier: 4,
    yaku: ['字一色', '大三元', '四暗刻単騎'],
  },

  // ---------- 5倍 ----------
  {
    id: 'daisuushii-tsuuiisou-tanki-ron',
    name: '大四喜＋字一色＋四暗刻単騎（ロン）',
    hand: '1z1z1z2z2z2z3z3z3z4z4z4z5z5z',
    winTile: '5z',
    win: 'ron',
    multiplier: 5,
    yaku: ['大四喜', '字一色', '四暗刻単騎'],
  },
  {
    id: 'daisuushii-tsuuiisou-tanki-tsumo',
    name: '大四喜＋字一色＋四暗刻単騎（ツモ）',
    hand: '1z1z1z2z2z2z3z3z3z4z4z4z5z5z',
    winTile: '5z',
    win: 'tsumo',
    multiplier: 5,
    yaku: ['大四喜', '字一色', '四暗刻単騎'],
  },
  {
    id: 'daisuushii-suuankou-tanki-tenhou',
    name: '大四喜＋四暗刻単騎＋天和',
    hand: '1z1z1z2z2z2z3z3z3z4z4z4z9m9m',
    winTile: '9m',
    win: 'tsumo',
    special: 'tenhou',
    multiplier: 5,
    yaku: ['大四喜', '四暗刻単騎', '天和'],
  },
  {
    id: 'daisangen-tsuuiisou-tanki-tenhou',
    name: '字一色大三元四暗刻単騎＋天和',
    hand: '5z5z5z6z6z6z7z7z7z1z1z1z2z2z',
    winTile: '2z',
    win: 'tsumo',
    special: 'tenhou',
    multiplier: 5,
    yaku: ['字一色', '大三元', '四暗刻単騎', '天和'],
  },

  // ---------- 6倍（マックス） ----------
  {
    id: 'max-tenhou',
    name: '大四喜＋字一色＋四暗刻単騎＋天和（6倍）',
    hand: '1z1z1z2z2z2z3z3z3z4z4z4z5z5z',
    winTile: '5z',
    win: 'tsumo',
    special: 'tenhou',
    multiplier: 6,
    yaku: ['大四喜', '字一色', '四暗刻単騎', '天和'],
  },

  // ---------- ローカル役満（1倍・別枠） ----------
  {
    id: 'daichiisei-ron',
    name: '大七星（ロン）',
    hand: '1z1z2z2z3z3z4z4z5z5z6z6z7z7z',
    winTile: '7z',
    win: 'ron',
    local: true,
    multiplier: 1,
    yaku: ['大七星'],
  },
  {
    id: 'daichiisei-tsumo',
    name: '大七星（ツモ）',
    hand: '1z1z2z2z3z3z4z4z5z5z6z6z7z7z',
    winTile: '7z',
    win: 'tsumo',
    local: true,
    multiplier: 1,
    yaku: ['大七星'],
  },
  {
    id: 'daichirin-ron',
    name: '大車輪（ロン）',
    hand: '22334455667788p',
    winTile: '8p',
    win: 'ron',
    local: true,
    multiplier: 2,
    yaku: ['大車輪'],
  },
  {
    id: 'daichirin-tsumo',
    name: '大車輪（ツモ）',
    hand: '22334455667788p',
    winTile: '8p',
    win: 'tsumo',
    local: true,
    multiplier: 2,
    yaku: ['大車輪'],
  },
  {
    id: 'shousharin-17-ron',
    name: '小車輪 1-7（ロン）',
    hand: '11223344556677p',
    winTile: '7p',
    win: 'ron',
    local: true,
    multiplier: 1,
    yaku: ['小車輪'],
  },
  {
    id: 'shousharin-17-tsumo',
    name: '小車輪 1-7（ツモ）',
    hand: '11223344556677p',
    winTile: '7p',
    win: 'tsumo',
    local: true,
    multiplier: 1,
    yaku: ['小車輪'],
  },
  {
    id: 'shousharin-39-ron',
    name: '小車輪 3-9（ロン）',
    hand: '33445566778899p',
    winTile: '9p',
    win: 'ron',
    local: true,
    multiplier: 1,
    yaku: ['小車輪'],
  },
  {
    id: 'shousharin-39-tsumo',
    name: '小車輪 3-9（ツモ）',
    hand: '33445566778899p',
    winTile: '9p',
    win: 'tsumo',
    local: true,
    multiplier: 1,
    yaku: ['小車輪'],
  },
  {
    id: 'renhou-ron',
    name: '人和（ロン）',
    hand: '123m456m789m123p5s5s',
    winTile: '5s',
    win: 'ron',
    special: 'renhou',
    local: true,
    multiplier: 1,
    yaku: ['人和'],
  },
];

export function templatesFor(multiplier: number, win: WinMode, local = false): Template[] {
  return TEMPLATES.filter((t) => t.multiplier === multiplier && t.win === win && !!t.local === local);
}
