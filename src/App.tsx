import { useEffect, useState } from 'react';
import { planWall } from './engine/deal';
import { sampleOutcome } from './engine/distribution';
import { mulberry32 } from './engine/rng';
import { expandCounts, labelOf } from './engine/tiles';
import { aiStep, createRound, discardTile, drawStep, passRon, ron, type RoundState } from './game/round';
import { START_POINTS, settle } from './game/score';
import { Tile } from './ui/Tile';
import { CallBadge, Discards, NamePlate, OpponentRack, WindChips } from './ui/Table';

// ?debug=1 で、今局の想定役満と「切ると想定どおりになる牌」を表示する（確認用）
const DEBUG = new URLSearchParams(window.location.search).has('debug');
// 1手ごとの間（ms）。引く・打つの前に一拍置いて、誰の番か追えるようにする
// 1手ごとの間（ms）。引く前・打つ前の「ワンテンポ」。CPUの手番もこの間隔で進む
const TURN_MS = 320;
// 和了の瞬間の間（ms）。この間は「ツモ！」「ロン！」の演出を見せてから結果を出す
const WIN_FREEZE_MS = 1600;
const WALL_TOTAL = 136;
const DEALER_TURN_OFFSET = 53;

function multiplierLabel(m: number): string {
  return m === 1 ? '役満' : `${m}倍役満`;
}

export function App() {
  const [rng] = useState(() => mulberry32(Math.floor(Math.random() * 0x100000000)));
  const [round, setRound] = useState<RoundState | null>(null);
  const [roundNo, setRoundNo] = useState(0);
  const [scores, setScores] = useState<number[]>([START_POINTS, START_POINTS, START_POINTS, START_POINTS]);

  // 手番を1テンポずつ進める（引く → 打つ の順。AIの打牌もここで進む）
  useEffect(() => {
    if (round?.phase !== 'draw' && round?.phase !== 'aiDiscard') return;
    const t = window.setTimeout(() => {
      setRound((s) => {
        if (!s) return s;
        if (s.phase === 'draw') return drawStep(s);
        if (s.phase === 'aiDiscard') return aiStep(s);
        return s;
      });
    }, TURN_MS);
    return () => window.clearTimeout(t);
  }, [round]);

  // 和了の瞬間の演出 → 結果画面。流局は演出なしで即表示
  const [resultReady, setResultReady] = useState(false);
  useEffect(() => {
    if (round?.phase !== 'ended') {
      setResultReady(false);
      return;
    }
    if (round.ended?.draw) {
      setResultReady(true);
      return;
    }
    const t = window.setTimeout(() => setResultReady(true), WIN_FREEZE_MS);
    return () => window.clearTimeout(t);
  }, [round?.phase]);

  function startRound() {
    const outcome = sampleOutcome(rng);
    const plan = planWall(outcome.template, rng);
    setRound(createRound(plan));
    setRoundNo((n) => n + 1);
  }

  function nextRound() {
    if (round?.ended) {
      const delta = settle(round.ended);
      setScores((s) => s.map((v, i) => v + delta[i]));
    }
    setRound(null);
  }

  return (
    <div className="app">
      <header className="topbar">
        <h1 className="brand">どぱ麻雀</h1>
        <div className="topbar-info">{round && <span>第{roundNo}局</span>}</div>
      </header>

      {round ? (
        <Board round={round} roundNo={roundNo} scores={scores} onDiscard={(k) => setRound(discardTile(round, k))} onRon={() => setRound(ron(round))} onPass={() => setRound(passRon(round))} />
      ) : (
        <StartPanel scores={scores} roundNo={roundNo} onStart={startRound} />
      )}

      {/* 和了の余韻中は画面タップで結果へ飛ばせる */}
      {round?.ended && !resultReady && <div className="freeze-catch" onClick={() => setResultReady(true)} />}
      {round?.ended && resultReady && <ResultOverlay round={round} onNext={nextRound} />}
    </div>
  );
}

function StartPanel({ scores, roundNo, onStart }: { scores: number[]; roundNo: number; onStart: () => void }) {
  return (
    <main className="start-panel">
      <div className="start-card">
        <p className="start-lead">全員が適切に打てば、必ず役満で上がれる。</p>
        <button type="button" className="primary-btn" onClick={onStart}>
          {roundNo === 0 ? '対局を始める' : '次の局を配る'}
        </button>
        <ul className="score-list">
          {scores.map((v, i) => (
            <li key={i}>
              <span>{['東家（親）', '南家', '西家', '北家'][i]}</span>
              <span>{v.toLocaleString()}</span>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

interface BoardProps {
  round: RoundState;
  roundNo: number;
  scores: number[];
  onDiscard: (kind: number) => void;
  onRon: () => void;
  onPass: () => void;
}

function Board({ round, roundNo, scores, onDiscard, onRon, onPass }: BoardProps) {
  const p = round.player;
  const canDiscard = round.phase === 'discard';
  const target = round.plan.seats[p].target;
  const counts = round.hands[p];
  const drawn = canDiscard ? round.drawn : null;

  // 手牌（ツモ牌は右側に分けて表示）
  let rest = expandCounts(counts);
  if (drawn !== null) {
    const idx = rest.indexOf(drawn);
    rest = [...rest.slice(0, idx), ...rest.slice(idx + 1)];
  }

  const fromName = round.pendingFrom !== null ? ['あなた', '下家', '対面', '上家'][(round.pendingFrom - p + 4) % 4] : '';
  // 和了者の近くにだけ「ツモ！」「ロン！」を出す
  const e = round.ended;
  const winRel = e && !e.draw && e.winner !== null ? (e.winner - p + 4) % 4 : -1;
  const winCall = winRel >= 0 && e
    ? {
        label: e.win === 'tsumo' ? (e.winner === p ? 'ツモ！' : 'ツモ') : e.winner === p ? 'ロン！' : 'ロン',
        tile: e.win === 'tsumo' ? round.drawn : e.from !== null ? (round.discards[e.from].at(-1) ?? null) : null,
      }
    : null;
  const callOf = (rel: number) => (rel === winRel ? winCall : null);

  // 文字は操作が必要なときだけ出す（CPUのツモ・打牌では出さない）
  const turnText = round.phase === 'ronChoice'
    ? `${fromName}の捨て牌にロンできます`
    : round.phase === 'discard'
      ? 'あなたの打牌です。切る牌を選んでください'
      : '';

  return (
    <main className="board">
      <div className="stage">
        {/* 名札・手牌ラック・捨て牌はそれぞれ固定位置に置く（ツモや打牌で位置が動かないように） */}
        <div className="plate plate-top"><NamePlate round={round} rel={2} scores={scores} /></div>
        <div className="rack-slot rack-top"><OpponentRack round={round} rel={2} vertical={false} />{callOf(2) && <CallBadge call={callOf(2)!} />}</div>
        <div className="disc disc-top"><Discards round={round} rel={2} /></div>

        <div className="plate plate-left"><NamePlate round={round} rel={3} scores={scores} /></div>
        <div className="rack-slot rack-left"><OpponentRack round={round} rel={3} vertical />{callOf(3) && <CallBadge call={callOf(3)!} />}</div>
        <div className="disc disc-left"><Discards round={round} rel={3} /></div>

        <div className="plate plate-right"><NamePlate round={round} rel={1} scores={scores} /></div>
        <div className="rack-slot rack-right"><OpponentRack round={round} rel={1} vertical />{callOf(1) && <CallBadge call={callOf(1)!} />}</div>
        <div className="disc disc-right"><Discards round={round} rel={1} /></div>

        <div className="disc disc-bottom"><Discards round={round} rel={0} /></div>
        <div className="plate plate-bottom"><NamePlate round={round} rel={0} scores={scores} /></div>

        <div className="center">
          <div className="center-inner">
          <WindChips round={round} />
          <div className="center-info">
            <div className="center-round">第{roundNo}局</div>
            <div className="center-wall">
              残り <strong>{Math.max(0, WALL_TOTAL - DEALER_TURN_OFFSET - round.turn)}</strong>
            </div>
          </div>
          <p className="turn-text">{turnText}</p>
          {round.phase === 'ronChoice' && round.pendingDiscard !== null && (
            <div className="ron-box">
              <Tile kind={round.pendingDiscard} size="lg" />
              <div className="ron-buttons">
                <button type="button" className="ron-btn" onClick={onRon}>ロン！</button>
                <button type="button" className="pass-btn" onClick={onPass}>見逃す</button>
              </div>
            </div>
          )}
          {DEBUG && (
            <details className="debug-wrap">
              <summary>デバッグ情報</summary>
              <DebugPanel round={round} />
            </details>
          )}
          </div>
        </div>
      </div>

      <section className="hand-area">
        {callOf(0) && <CallBadge call={callOf(0)!} />}
        <div className="hand">
          {rest.map((k, i) => (
            <Tile
              key={`h${i}`}
              kind={k}
              size="lg"
              onClick={canDiscard ? () => onDiscard(k) : undefined}
              hint={DEBUG && canDiscard && counts[k] > target[k]}
            />
          ))}
          {/* ツモ牌の枠は常に確保しておく（ツモや打牌で手牌の位置が動かないように） */}
          <span className="draw-gap" />
          {drawn !== null ? (
            <Tile
              kind={drawn}
              size="lg"
              onClick={() => onDiscard(drawn)}
              hint={DEBUG && counts[drawn] > target[drawn]}
            />
          ) : (
            <span className="draw-slot" aria-hidden="true" />
          )}
        </div>
      </section>
    </main>
  );
}

function DebugPanel({ round }: { round: RoundState }) {
  const plan = round.plan;
  const pSeat = plan.seats[plan.player];
  return (
    <div className="debug">
      <div>想定: {plan.templateId}（{multiplierLabel(plan.multiplier)} / {plan.win === 'ron' ? 'ロン' : 'ツモ'}）</div>
      <div>想定ターン: {plan.winTurn}（座席{plan.player}）</div>
      <div>目標形: {expandCounts(pSeat.target).map(labelOf).join(' ')}</div>
      <div>
        AI: {plan.seats.filter((s) => s.seat !== plan.player).map((s) => `座席${s.seat}=${s.templateId}`).join(' / ')}
      </div>
    </div>
  );
}

/** 0 から target まで、ゆっくり数える（点数の表示用） */
function useCountUp(target: number, duration = 900, delay = 350): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = 1 - Math.pow(1 - t, 3);
      setV(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, delay]);
  return v;
}

function ResultOverlay({ round, onNext }: { round: RoundState; onNext: () => void }) {
  const e = round.ended!;
  const p = round.player;
  const delta = settle(e);
  const mine = delta[p];
  const shownPoints = useCountUp(Math.abs(mine));

  let title: string;
  let sub: string;
  if (e.draw) {
    title = '流局';
    sub = '山が尽きました';
  } else if (e.winner === p) {
    title = e.win === 'tsumo' ? 'ツモ和了！' : 'ロン和了！';
    sub = '';
  } else if (e.from === p) {
    title = '放銃…';
    sub = `${['あなた', '下家', '対面', '上家'][(e.winner! - p + 4) % 4]}に和了られました`;
  } else {
    title = e.win === 'tsumo' ? '相手のツモ和了' : '相手のロン和了';
    sub = `${['あなた', '下家', '対面', '上家'][(e.winner! - p + 4) % 4]}が和了`;
  }

  return (
    <div className="overlay">
      <div className="result-card">
        <h2 className={`result-title ${mine > 0 ? 'win' : mine < 0 ? 'lose' : ''}`}>{title}</h2>
        {sub && <p className="result-sub">{sub}</p>}
        {!e.draw && (
          <>
            <ul className="yaku-list">
              {e.yaku.map((y, i) => (
                <li key={y} style={{ animationDelay: `${0.25 + i * 0.12}s` }}>
                  {y}
                </li>
              ))}
            </ul>
            <p className="result-mult">{multiplierLabel(e.multiplier)}</p>
          </>
        )}
        <p className={`result-points ${mine > 0 ? 'plus' : mine < 0 ? 'minus' : ''}`}>
          {mine > 0 ? '+' : mine < 0 ? '−' : ''}
          {shownPoints.toLocaleString()}
        </p>
        {DEBUG && (
          <p className="debug-line">
            想定 {round.plan.templateId} / 実際 {e.yaku.join('・') || '-'}（{e.multiplier}倍）
          </p>
        )}
        <button type="button" className="primary-btn" onClick={onNext}>次の局へ</button>
      </div>
    </div>
  );
}
