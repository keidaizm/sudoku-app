export type Stage = {
  id: number;
  difficulty: "やさしい" | "ふつう" | "むずかしい";
  puzzle: number[];
  solution: number[];
};

function random(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function shuffle<T>(items: T[], rand: () => number) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function countSolutions(board: number[], limit = 2) {
  const cells = [...board];
  let count = 0;
  const solve = () => {
    if (count >= limit) return;
    let best = -1;
    let bestCandidates: number[] = [];
    for (let index = 0; index < 81; index += 1) {
      if (cells[index] !== 0) continue;
      const row = Math.floor(index / 9);
      const col = index % 9;
      const used = new Set<number>();
      for (let i = 0; i < 9; i += 1) {
        used.add(cells[row * 9 + i]);
        used.add(cells[i * 9 + col]);
      }
      const boxRow = Math.floor(row / 3) * 3;
      const boxCol = Math.floor(col / 3) * 3;
      for (let r = boxRow; r < boxRow + 3; r += 1) {
        for (let c = boxCol; c < boxCol + 3; c += 1) used.add(cells[r * 9 + c]);
      }
      const candidates = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => !used.has(n));
      if (candidates.length === 0) return;
      if (best === -1 || candidates.length < bestCandidates.length) {
        best = index;
        bestCandidates = candidates;
        if (candidates.length === 1) break;
      }
    }
    if (best === -1) {
      count += 1;
      return;
    }
    for (const value of bestCandidates) {
      cells[best] = value;
      solve();
      cells[best] = 0;
    }
  };
  solve();
  return count;
}

function createStage(id: number): Stage {
  const rand = random(240517 + id * 7919);
  const digitMap = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rand);
  const bands = shuffle([0, 1, 2], rand);
  const stacks = shuffle([0, 1, 2], rand);
  const rows = bands.flatMap((band) => shuffle([0, 1, 2], rand).map((row) => band * 3 + row));
  const cols = stacks.flatMap((stack) => shuffle([0, 1, 2], rand).map((col) => stack * 3 + col));
  const solution = rows.flatMap((row) => cols.map((col) => digitMap[(row * 3 + Math.floor(row / 3) + col) % 9]));
  const puzzle = [...solution];
  const targetClues = id <= 5 ? 38 - id : id <= 15 ? 34 - Math.floor((id - 6) / 4) : 29 - Math.floor((id - 16) / 2);
  for (const index of shuffle(Array.from({ length: 81 }, (_, i) => i), rand)) {
    if (puzzle.filter(Boolean).length <= targetClues) break;
    const previous = puzzle[index];
    puzzle[index] = 0;
    if (countSolutions(puzzle) !== 1) puzzle[index] = previous;
  }
  return {
    id,
    difficulty: id <= 5 ? "やさしい" : id <= 15 ? "ふつう" : "むずかしい",
    puzzle,
    solution,
  };
}

export const STAGES = Array.from({ length: 20 }, (_, index) => createStage(index + 1));

export function hasConflict(board: number[], index: number) {
  const value = board[index];
  if (!value) return false;
  const row = Math.floor(index / 9);
  const col = index % 9;
  return board.some((other, otherIndex) => {
    if (otherIndex === index || other !== value) return false;
    const otherRow = Math.floor(otherIndex / 9);
    const otherCol = otherIndex % 9;
    return row === otherRow || col === otherCol || (Math.floor(row / 3) === Math.floor(otherRow / 3) && Math.floor(col / 3) === Math.floor(otherCol / 3));
  });
}
