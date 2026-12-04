export const WIDTH = 7;
export const HEIGHT = 6;
export const PLAYER = 1;
export const COMPUTER = 2;

const ORDER = [3, 2, 4, 1, 5, 0, 6];
const DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]];
const inside = (column, row) => column >= 0 && column < WIDTH && row >= 0 && row < HEIGHT;
const index = (column, row) => row * WIDTH + column;
const windows = [];

for (let column = 0; column < WIDTH; column++) {
  for (let row = 0; row < HEIGHT; row++) {
    for (const [dx, dy] of DIRECTIONS) {
      if (!inside(column + 3 * dx, row + 3 * dy)) continue;
      windows.push([0, 1, 2, 3].map(step => index(column + step * dx, row + step * dy)));
    }
  }
}

export function createBoard() {
  return new Uint8Array(WIDTH * HEIGHT);
}

export function openRow(board, column) {
  if (!Number.isInteger(column) || column < 0 || column >= WIDTH) return -1;
  for (let row = 0; row < HEIGHT; row++) {
    if (!board[index(column, row)]) return row;
  }
  return -1;
}

export function place(board, column, piece) {
  const row = openRow(board, column);
  if (row >= 0) board[index(column, row)] = piece;
  return row;
}

export function winningLine(board, column, row) {
  const piece = board[index(column, row)];
  if (!piece || !inside(column, row)) return [];

  for (const [dx, dy] of DIRECTIONS) {
    const line = [[column, row]];
    for (const direction of [-1, 1]) {
      let x = column + dx * direction;
      let y = row + dy * direction;
      while (inside(x, y) && board[index(x, y)] === piece) {
        if (direction < 0) line.unshift([x, y]);
        else line.push([x, y]);
        x += dx * direction;
        y += dy * direction;
      }
    }
    if (line.length >= 4) return line;
  }
  return [];
}

function evaluate(board) {
  const weights = [0, 1, 9, 55];
  let total = 0;
  for (let row = 0; row < HEIGHT; row++) {
    const center = board[index(3, row)];
    if (center) total += center === COMPUTER ? 4 : -4;
  }

  for (const cells of windows) {
    let computer = 0;
    let player = 0;
    for (const cell of cells) {
      if (board[cell] === COMPUTER) computer++;
      else if (board[cell] === PLAYER) player++;
    }
    if (!player) total += weights[computer];
    else if (!computer) total -= weights[player];
  }
  return total;
}

function search(board, piece, depth, alpha, beta, empty) {
  if (!empty) return 0;
  if (!depth) return evaluate(board);

  const maximizing = piece === COMPUTER;
  let best = maximizing ? -Infinity : Infinity;
  for (const column of ORDER) {
    const row = place(board, column, piece);
    if (row < 0) continue;
    const score = winningLine(board, column, row).length
      ? (maximizing ? 1 : -1) * (10000 + depth)
      : search(board, maximizing ? PLAYER : COMPUTER, depth - 1, alpha, beta, empty - 1);

    board[index(column, row)] = 0;
    if (maximizing) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, best);
    }
    if (alpha >= beta) break;
  }
  return best;
}

function immediateWin(board, columns, piece) {
  for (const column of columns) {
    const row = place(board, column, piece);
    const wins = winningLine(board, column, row).length;
    board[index(column, row)] = 0;
    if (wins) return column;
  }
  return undefined;
}

export function chooseComputerMove(position, difficulty, random = Math.random) {
  const board = position.slice();
  const columns = ORDER.filter(column => openRow(board, column) >= 0);
  if (!columns.length) return -1;

  const immediate = immediateWin(board, columns, COMPUTER);
  if (immediate !== undefined) return immediate;
  if (difficulty === 'easy') {
    const block = immediateWin(board, columns, PLAYER);
    if (block !== undefined && random() < 0.52) return block;
    return columns[Math.floor(random() * columns.length)];
  }

  const depth = difficulty === 'hard' ? 6 : 3;
  const empty = board.reduce((count, cell) => count + Number(!cell), 0);
  let bestColumn = columns[0];
  let best = -Infinity;
  for (const column of columns) {
    const row = place(board, column, COMPUTER);
    const score = search(board, PLAYER, depth - 1, best, Infinity, empty - 1);
    board[index(column, row)] = 0;
    if (score > best) {
      best = score;
      bestColumn = column;
    }
  }
  return bestColumn;
}
