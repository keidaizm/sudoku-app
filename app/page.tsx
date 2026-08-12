"use client";

import { useEffect, useMemo, useState } from "react";
import { hasConflict, STAGES } from "./sudoku";

type Snapshot = { board: number[]; notes: number[] };
type SavedGame = Snapshot & { elapsed: number };
type SaveData = { unlocked: number; completed: number[]; games: Record<number, SavedGame> };

const EMPTY_SAVE: SaveData = { unlocked: 1, completed: [], games: {} };
const SAVE_KEY = "hitoteki-sudoku-v1";

const formatTime = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

export default function Home() {
  const [save, setSave] = useState<SaveData>(EMPTY_SAVE);
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState<"stages" | "game">("stages");
  const [stageIndex, setStageIndex] = useState(0);
  const [board, setBoard] = useState<number[]>(STAGES[0].puzzle);
  const [notes, setNotes] = useState<number[]>(Array(81).fill(0));
  const [selected, setSelected] = useState<number | null>(null);
  const [noteMode, setNoteMode] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [complete, setComplete] = useState(false);

  const stage = STAGES[stageIndex];

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const stored = localStorage.getItem(SAVE_KEY);
        if (stored) setSave({ ...EMPTY_SAVE, ...JSON.parse(stored) });
      } catch { /* keep a fresh local game */ }
      setReady(true);
    });
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  }, [save, ready]);

  useEffect(() => {
    if (screen !== "game" || complete) return;
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [screen, complete]);

  useEffect(() => {
    if (!ready || screen !== "game") return;
    const frame = requestAnimationFrame(() => {
      setSave((current) => ({ ...current, games: { ...current.games, [stage.id]: { board, notes, elapsed } } }));
    });
    return () => cancelAnimationFrame(frame);
  }, [board, notes, elapsed, ready, screen, stage.id]);

  const remaining = useMemo(() => board.filter((value) => value === 0).length, [board]);

  function openStage(index: number) {
    const nextStage = STAGES[index];
    const saved = save.games[nextStage.id];
    setStageIndex(index);
    setBoard(saved?.board ?? nextStage.puzzle);
    setNotes(saved?.notes ?? Array(81).fill(0));
    setElapsed(saved?.elapsed ?? 0);
    setSelected(null);
    setHistory([]);
    setComplete(false);
    setScreen("game");
  }

  function commit(nextBoard: number[], nextNotes = notes) {
    setHistory((items) => [...items.slice(-39), { board: [...board], notes: [...notes] }]);
    setBoard(nextBoard);
    setNotes(nextNotes);
    if (nextBoard.every((value, index) => value === stage.solution[index])) {
      setComplete(true);
      setSave((current) => ({
        ...current,
        unlocked: Math.min(20, Math.max(current.unlocked, stage.id + 1)),
        completed: current.completed.includes(stage.id) ? current.completed : [...current.completed, stage.id],
      }));
    }
  }

  function enterNumber(value: number) {
    if (selected === null || stage.puzzle[selected] !== 0 || complete) return;
    if (noteMode) {
      const next = [...notes];
      next[selected] ^= 1 << value;
      commit(board, next);
      return;
    }
    const next = [...board];
    next[selected] = value;
    const nextNotes = [...notes];
    nextNotes[selected] = 0;
    commit(next, nextNotes);
  }

  function erase() {
    if (selected === null || stage.puzzle[selected] !== 0) return;
    const next = [...board];
    const nextNotes = [...notes];
    next[selected] = 0;
    nextNotes[selected] = 0;
    commit(next, nextNotes);
  }

  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    setBoard(previous.board);
    setNotes(previous.notes);
    setHistory((items) => items.slice(0, -1));
  }

  function hint() {
    const target = selected !== null && stage.puzzle[selected] === 0 && board[selected] !== stage.solution[selected]
      ? selected
      : board.findIndex((value, index) => value !== stage.solution[index]);
    if (target < 0) return;
    const next = [...board];
    next[target] = stage.solution[target];
    const nextNotes = [...notes];
    nextNotes[target] = 0;
    setSelected(target);
    commit(next, nextNotes);
  }

  if (!ready) return <main className="loading">盤面を準備しています…</main>;

  if (screen === "stages") {
    return (
      <main className="stage-screen">
        <header className="brand-block">
          <div className="eyebrow">SUDOKU JOURNEY</div>
          <h1>ひと駅数独</h1>
          <p>すきま時間に、少しだけ頭の体操。</p>
        </header>
        <section className="journey-card">
          <div className="progress-copy"><span>あなたの旅</span><strong>{save.completed.length} / 20 クリア</strong></div>
          <div className="progress-track"><i style={{ width: `${save.completed.length * 5}%` }} /></div>
          <div className="stage-grid">
            {STAGES.map((item, index) => {
              const locked = item.id > save.unlocked;
              const done = save.completed.includes(item.id);
              return (
                <button key={item.id} className={`stage-tile ${done ? "done" : ""}`} disabled={locked} onClick={() => openStage(index)} aria-label={`ステージ${item.id} ${locked ? "ロック中" : item.difficulty}`}>
                  <span>{locked ? "—" : item.id}</span>
                  <small>{locked ? "LOCK" : done ? "CLEAR" : item.difficulty}</small>
                </button>
              );
            })}
          </div>
        </section>
        <p className="local-note">進み具合は、この端末に自動で保存されます。</p>
      </main>
    );
  }

  return (
    <main className="game-screen">
      <header className="game-header">
        <button className="icon-button" onClick={() => setScreen("stages")} aria-label="ステージ一覧へ戻る">←</button>
        <div><span>STAGE {String(stage.id).padStart(2, "0")}</span><strong>{stage.difficulty}</strong></div>
        <time>{formatTime(elapsed)}</time>
      </header>
      <section className="status-line"><span>残り <strong>{remaining}</strong> マス</span><span>自動保存中</span></section>
      <div className="board" role="grid" aria-label={`数独 ステージ${stage.id}`}>
        {board.map((value, index) => {
          const row = Math.floor(index / 9);
          const col = index % 9;
          const selectedRow = selected === null ? -1 : Math.floor(selected / 9);
          const selectedCol = selected === null ? -1 : selected % 9;
          const sameGroup = selected !== null && (row === selectedRow || col === selectedCol || (Math.floor(row / 3) === Math.floor(selectedRow / 3) && Math.floor(col / 3) === Math.floor(selectedCol / 3)));
          const sameNumber = selected !== null && value !== 0 && value === board[selected];
          const wrong = value !== 0 && stage.puzzle[index] === 0 && (hasConflict(board, index) || value !== stage.solution[index]);
          return (
            <button key={index} role="gridcell" className={`cell ${stage.puzzle[index] ? "given" : ""} ${selected === index ? "selected" : ""} ${sameGroup ? "related" : ""} ${sameNumber ? "same" : ""} ${wrong ? "wrong" : ""} ${col % 3 === 2 && col !== 8 ? "box-right" : ""} ${row % 3 === 2 && row !== 8 ? "box-bottom" : ""}`} onClick={() => setSelected(index)} aria-label={`${row + 1}行${col + 1}列 ${value || "空欄"}`}>
              {value || notes[index] === 0 ? value || "" : <span className="notes">{[1,2,3,4,5,6,7,8,9].map((n) => <i key={n}>{notes[index] & (1 << n) ? n : ""}</i>)}</span>}
            </button>
          );
        })}
      </div>
      <section className="tool-row">
        <button onClick={undo} disabled={!history.length}><b>↶</b><span>戻す</span></button>
        <button className={noteMode ? "active" : ""} onClick={() => setNoteMode((value) => !value)}><b>✎</b><span>メモ {noteMode ? "ON" : ""}</span></button>
        <button onClick={erase}><b>⌫</b><span>消す</span></button>
        <button onClick={hint}><b>◇</b><span>ヒント</span></button>
      </section>
      <section className="number-pad" aria-label="数字を入力">
        {[1,2,3,4,5,6,7,8,9].map((number) => <button key={number} onClick={() => enterNumber(number)}>{number}</button>)}
      </section>
      {complete && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="ステージクリア">
          <div className="clear-card"><span>STAGE {stage.id}</span><h2>クリア！</h2><p>{formatTime(elapsed)} で解けました。<br />いい頭の体操になりましたね。</p><button onClick={() => stage.id < 20 ? openStage(stageIndex + 1) : setScreen("stages")}>{stage.id < 20 ? "次のステージへ" : "旅の記録を見る"}</button><button className="subtle" onClick={() => setScreen("stages")}>ステージ一覧へ</button></div>
        </div>
      )}
    </main>
  );
}
