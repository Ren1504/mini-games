/**
 * Doodle Drop rules. A game is just the list of columns played; purple
 * always drops first, so everything else is worked out from that list.
 */
import { COLS, LINE, ROWS } from "./config";

export type Side = "purple" | "green";
/** row 0 is the bottom of the jar. */
export type Cell = { col: number; row: number };
export type Piece = Cell & { side: Side };

export const other = (side: Side): Side =>
  side === "purple" ? "green" : "purple";

export const sideToMove = (moves: readonly number[]): Side =>
  moves.length % 2 === 0 ? "purple" : "green";

/** Every button on the board, in the order they were dropped. */
export function pieces(moves: readonly number[]): Piece[] {
  const height = Array<number>(COLS).fill(0);
  return moves.map((col, i) => ({
    col,
    row: height[col]++,
    side: i % 2 === 0 ? "purple" : "green",
  }));
}

export const columnHeight = (moves: readonly number[], col: number) =>
  moves.filter((c) => c === col).length;

export const canDrop = (moves: readonly number[], col: number) =>
  Number.isInteger(col) &&
  col >= 0 &&
  col < COLS &&
  columnHeight(moves, col) < ROWS;

/**
 * The cells of every line the LAST drop completed (one drop can finish
 * several at once, and a line can be longer than four). Empty: no win.
 */
export function winningCells(moves: readonly number[]): Cell[] {
  const all = pieces(moves);
  const last = all.at(-1);
  if (!last) return [];
  const mine = new Set(
    all.filter((p) => p.side === last.side).map((p) => `${p.col},${p.row}`),
  );
  const won = new Map<string, Cell>();
  for (const [dc, dr] of [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ]) {
    const line: Cell[] = [{ col: last.col, row: last.row }];
    for (const dir of [1, -1]) {
      let col = last.col + dc * dir;
      let row = last.row + dr * dir;
      while (mine.has(`${col},${row}`)) {
        line.push({ col, row });
        col += dc * dir;
        row += dr * dir;
      }
    }
    if (line.length >= LINE)
      for (const c of line) won.set(`${c.col},${c.row}`, c);
  }
  return [...won.values()];
}

/** Whether the last drop ended the game. */
export function gameEnd(moves: readonly number[]): "LINE" | "FULL" | null {
  if (winningCells(moves).length) return "LINE";
  return moves.length >= COLS * ROWS ? "FULL" : null;
}
