// 牌の表面は画像のスプライトシート（public/tiles/tiles-sheet.png, 9列×5行）から切り出す。
// 配置（行, 列）:
//   行0: 1筒〜9筒      行1: 1索〜9索（1索は鳥）   行2: 一萬〜九萬
//   行3: 東 南 西 北 白 發 中（列0〜6）
// 行4 は花牌など未使用。

const COLS = 9;
const ROWS = 5;
const SHEET_URL = '/tiles/tiles-sheet.png';

/** 牌の種類（0..33）→ スプライトの（行, 列） */
export function spriteCell(kind: number): { row: number; col: number } {
  if (kind < 9) return { row: 2, col: kind }; // 萬子
  if (kind < 18) return { row: 0, col: kind - 9 }; // 筒子
  if (kind < 27) return { row: 1, col: kind - 18 }; // 索子
  return { row: 3, col: kind - 27 }; // 字牌
}

/** 牌の表面（kind: 0..33） */
export function TileFace({ kind }: { kind: number }) {
  const { row, col } = spriteCell(kind);
  // background-size を 900%×500% にして1セルぶんだけ見せる。位置は 列/8, 行/4 の割合
  const style = {
    backgroundImage: `url(${SHEET_URL})`,
    backgroundSize: `${COLS * 100}% ${ROWS * 100}%`,
    backgroundPosition: `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`,
  };
  return <span className="tile-sprite" style={style} aria-hidden="true" />;
}
