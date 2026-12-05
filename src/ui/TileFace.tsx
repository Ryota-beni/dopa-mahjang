// 牌の図柄をSVGで描く（実物の麻雀牌に近い配置）。
// 萬子: 漢数字＋赤い「萬」 / 筒子: 丸の組み合わせ / 索子: 竹の組み合わせ（1索は鳥）
// 字牌: 東南西北（黒）・白（枠のみ）・發（緑）・中（赤）

const KANJI_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const HONOR = ['東', '南', '西', '北', '白', '發', '中'];

// 図柄の座標系: 幅100 × 高さ140（牌の表面）
const COL = { L: 36, C: 50, R: 64 };
const ROW = { T: 52, M: 74, B: 96 };

const PIN_LAYOUT: Record<number, [number, number][]> = {
  2: [[COL.C, ROW.T + 4], [COL.C, ROW.B + 4]],
  3: [[COL.L, ROW.T], [COL.C, ROW.M], [COL.R, ROW.B]],
  4: [[COL.L, ROW.T], [COL.R, ROW.T], [COL.L, ROW.B], [COL.R, ROW.B]],
  5: [[COL.L, ROW.T], [COL.R, ROW.T], [COL.C, ROW.M], [COL.L, ROW.B], [COL.R, ROW.B]],
  6: [[COL.L, ROW.T], [COL.L, ROW.M], [COL.L, ROW.B], [COL.R, ROW.T], [COL.R, ROW.M], [COL.R, ROW.B]],
  7: [[COL.C, ROW.T - 8], [COL.L, ROW.M - 4], [COL.L, ROW.B + 4], [COL.R, ROW.M - 4], [COL.R, ROW.B + 4], [COL.C, ROW.M + 10], [COL.C, ROW.B + 14]],
  8: [[COL.L, ROW.T - 8], [COL.L, ROW.M - 6], [COL.L, ROW.B + 4], [COL.L, ROW.B + 16], [COL.R, ROW.T - 8], [COL.R, ROW.M - 6], [COL.R, ROW.B + 4], [COL.R, ROW.B + 16]],
  9: [[COL.L, ROW.T - 6], [COL.C, ROW.T - 6], [COL.R, ROW.T - 6], [COL.L, ROW.M], [COL.C, ROW.M], [COL.R, ROW.M], [COL.L, ROW.B + 6], [COL.C, ROW.B + 6], [COL.R, ROW.B + 6]],
};

const PIN_RADIUS: Record<number, number> = { 2: 13, 3: 11, 4: 11, 5: 10, 6: 10, 7: 9, 8: 8, 9: 8 };

function Pin({ x, y, r, red }: { x: number; y: number; r: number; red?: boolean }) {
  const ring = red ? '#b3261e' : '#1e4fb0';
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#fffdf6" stroke={ring} strokeWidth={2.4} />
      <circle cx={x} cy={y} r={r * 0.55} fill="none" stroke={ring} strokeWidth={1.6} />
      <circle cx={x} cy={y} r={r * 0.22} fill={ring} />
    </g>
  );
}

function PinFace({ n }: { n: number }) {
  if (n === 1) {
    return (
      <g>
        <circle cx={50} cy={70} r={30} fill="#fffdf6" stroke="#1e4fb0" strokeWidth={3} />
        <circle cx={50} cy={70} r={15} fill="#b3261e" />
        <circle cx={50} cy={70} r={22} fill="none" stroke="#1e4fb0" strokeWidth={1.8} />
      </g>
    );
  }
  const r = PIN_RADIUS[n];
  return (
    <g>
      {PIN_LAYOUT[n].map(([x, y], i) => (
        <Pin key={i} x={x} y={y} r={r} red={n >= 4 && i === 0} />
      ))}
    </g>
  );
}

// 竹の列: 本数ごとの位置（x, 上端y, 下端y）
const SOU_LAYOUT: Record<number, [number, number, number][]> = {
  2: [[40, 40, 104], [60, 40, 104]],
  3: [[32, 40, 104], [50, 40, 104], [68, 40, 104]],
  4: [[36, 40, 70], [64, 40, 70], [36, 76, 104], [64, 76, 104]],
  5: [[32, 40, 70], [68, 40, 70], [50, 56, 88], [32, 76, 104], [68, 76, 104]],
  6: [[32, 40, 70], [50, 40, 70], [68, 40, 70], [32, 76, 104], [50, 76, 104], [68, 76, 104]],
  7: [[50, 36, 56], [34, 62, 88], [66, 62, 88], [50, 62, 88], [34, 96, 118], [50, 96, 118], [66, 96, 118]],
  8: [[30, 36, 66], [50, 36, 66], [70, 36, 66], [40, 76, 106], [60, 76, 106], [30, 76, 106], [70, 76, 106], [50, 92, 120]],
  9: [[30, 36, 62], [50, 36, 62], [70, 36, 62], [30, 70, 96], [50, 70, 96], [70, 70, 96], [30, 104, 128], [50, 104, 128], [70, 104, 128]],
};

function Stalk({ x, y0, y1 }: { x: number; y0: number; y1: number }) {
  const w = 8;
  const segs: number[] = [];
  for (let y = y0 + 9; y < y1 - 4; y += 9) segs.push(y);
  return (
    <g>
      <rect x={x - w / 2} y={y0} width={w} height={y1 - y0} rx={3} fill="#2f9a4f" stroke="#17642f" strokeWidth={1.4} />
      {segs.map((y) => (
        <line key={y} x1={x - w / 2} x2={x + w / 2} y1={y} y2={y} stroke="#17642f" strokeWidth={1.2} />
      ))}
    </g>
  );
}

function SouFace({ n }: { n: number }) {
  if (n === 1) {
    // 1索は鳥（簡略化した図柄）
    return (
      <g>
        <ellipse cx={50} cy={76} rx={22} ry={18} fill="#2f9a4f" stroke="#17642f" strokeWidth={2} />
        <circle cx={66} cy={58} r={9} fill="#2f9a4f" stroke="#17642f" strokeWidth={2} />
        <circle cx={69} cy={56} r={2.4} fill="#fffdf6" />
        <path d="M70 62 L82 66 L70 68 Z" fill="#e0a526" />
        <path d="M40 80 Q32 98 46 112 Q48 96 56 88 Z" fill="#c6402f" />
        <line x1={44} y1={108} x2={44} y2={124} stroke="#17642f" strokeWidth={3} />
      </g>
    );
  }
  return <g>{SOU_LAYOUT[n].map(([x, y0, y1], i) => <Stalk key={i} x={x} y0={y0} y1={y1} />)}</g>;
}

function HonorFace({ idx }: { idx: number }) {
  const ch = HONOR[idx];
  if (idx === 4) {
    // 白: 中央に枠だけ
    return <rect x={22} y={40} width={56} height={80} rx={4} fill="none" stroke="#2d4aa0" strokeWidth={3} />;
  }
  const color = idx === 5 ? '#1b7a3a' : idx === 6 ? '#c62828' : '#1d1d1f';
  return (
    <text x={50} y={108} textAnchor="middle" fontSize={78} fontWeight={700} fill={color} fontFamily="'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',serif">
      {ch}
    </text>
  );
}

/** 牌の表面（kind: 0..33）。viewBox は 100×140 */
export function TileFace({ kind }: { kind: number }) {
  const common = { viewBox: '0 0 100 140', width: '100%', height: '100%', 'aria-hidden': true as const };
  if (kind >= 27) {
    return (
      <svg {...common}>
        <HonorFace idx={kind - 27} />
      </svg>
    );
  }
  const suit = Math.floor(kind / 9);
  const n = (kind % 9) + 1;
  if (suit === 0) {
    // 萬子: 上に漢数字、下に赤い「萬」
    return (
      <svg {...common}>
        <text x={50} y={72} textAnchor="middle" fontSize={50} fontWeight={700} fill="#1d1d1f" fontFamily="'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',serif">
          {KANJI_NUM[n - 1]}
        </text>
        <text x={50} y={122} textAnchor="middle" fontSize={44} fontWeight={700} fill="#b3261e" fontFamily="'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',serif">
          萬
        </text>
      </svg>
    );
  }
  if (suit === 1) {
    return (
      <svg {...common}>
        <PinFace n={n} />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <SouFace n={n} />
    </svg>
  );
}
