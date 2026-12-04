import { WIDTH, HEIGHT, PLAYER, COMPUTER, chooseComputerMove, createBoard, openRow, place, winningLine } from './game.mjs';
import { createBoardView } from './board.mjs';
import { formatScore, makeScorecard } from './scorecard.mjs';

const byId = id => document.getElementById(id);
const scoreKey = 'drop-four-score-v1';
const difficultyKey = 'drop-four-difficulty-v1';
const difficulties = {
  easy: 'The computer leaves more openings.',
  medium: 'The computer plans a few moves ahead.',
  hard: 'The computer looks deeper for traps.',
};
const names = { [PLAYER]: 'your disc', [COMPUTER]: 'computer disc' };
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function load(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function save(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Play continues without storage. */ }
}

function readScores(raw) {
  let stored = {};
  try { stored = JSON.parse(raw) ?? {}; } catch { /* An unreadable record starts at zero. */ }
  return Object.fromEntries(['player', 'computer', 'draws'].map(key => [
    key, Number.isSafeInteger(stored[key]) && stored[key] >= 0 ? Math.min(stored[key], 99999999) : 0,
  ]));
}

const columnKeys = [];
const targets = [];
for (let column = 0; column < WIDTH; column++) {
  const key = document.createElement('button');
  key.type = 'button';
  key.className = 'column-key';
  key.textContent = column + 1;
  key.addEventListener('focus', () => point(column));
  key.addEventListener('blur', () => point(null));
  byId('column-controls').append(key);
  columnKeys.push(key);

  const target = document.createElement('div');
  target.className = 'column-target';
  byId('board-columns').append(target);
  targets.push(target);

  for (const button of [key, target]) {
    button.addEventListener('click', () => dropPlayer(column));
    button.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch') point(column);
    });
    button.addEventListener('pointerleave', () => point(null));
  }
}

const scene = byId('scene');
const view = createBoardView({ canvas: byId('board'), scene, flatBoard: byId('flat-board'), targets });
const viewButton = byId('view-button');
viewButton.hidden = !view.has3D;
scene.addEventListener('flatview', () => { viewButton.hidden = true; });
viewButton.addEventListener('click', () => {
  const front = viewButton.getAttribute('aria-pressed') !== 'true';
  viewButton.setAttribute('aria-pressed', String(front));
  byId('view-label').textContent = front ? 'Angled view' : 'Front view';
  view.setFront(front);
});

let board = createBoard();
let scores = readScores(load(scoreKey));
let difficulty = 'medium';
let phase = 'player';
let result = null;
let line = [];
let timer = 0;
let pointed = null;
let round = completedRounds() + 1;

function completedRounds() {
  return scores.player + scores.computer + scores.draws;
}

function renderScores() {
  byId('player-score').textContent = scores.player;
  byId('computer-score').textContent = scores.computer;
  byId('draw-score').textContent = scores.draws;
  byId('player-unit').textContent = scores.player === 1 ? 'win' : 'wins';
  byId('computer-unit').textContent = scores.computer === 1 ? 'win' : 'wins';
  byId('round-label').textContent = `Round ${String(round).padStart(2, '0')}`;
}

function render() {
  const status = {
    player: 'Your turn',
    dropping: 'Disc dropping…',
    computer: 'Computer is thinking…',
    playerWon: 'You win!',
    computerWon: 'Computer wins',
    draw: 'It’s a draw',
  };

  byId('turn-label').textContent = status[result ?? phase];
  byId('turn').dataset.state = result === 'computerWon' || phase === 'computer' ? 'computer' : (result === 'draw' ? 'draw' : 'player');
  byId('new-round-label').textContent = result ? 'Play again' : 'New round';
  for (const [column, key] of columnKeys.entries()) {
    const row = openRow(board, column);
    const spaces = row < 0 ? 0 : HEIGHT - row;
    const pieces = Array.from({ length: HEIGHT - spaces }, (_, rowIndex) => names[board[rowIndex * WIDTH + column]]);
    const description = [`Column ${column + 1}`, spaces ? `${spaces} open ${spaces === 1 ? 'space' : 'spaces'}` : 'full'];
    if (pieces.length) description.push(`from bottom: ${pieces.join(', ')}`);
    const enabled = phase === 'player' && spaces > 0;
    key.setAttribute('aria-label', description.join(', '));
    key.setAttribute('aria-disabled', String(!enabled));
    targets[column].classList.toggle('unavailable', !enabled);
  }
  renderScores();
  view.update({ board, line });
  point(pointed);
}

function point(column) {
  pointed = column;
  const row = phase === 'player' && column !== null ? openRow(board, column) : -1;
  const preview = row >= 0 ? { column, row } : null;
  for (const [index, key] of columnKeys.entries()) key.classList.toggle('pointed', preview?.column === index);
  view.point(preview);
}

function usingTimer(callback, duration) {
  clearTimeout(timer);
  if (duration <= 0) callback();
  else timer = setTimeout(callback, duration);
}

function recordRound(bucket, status) {
  phase = 'finished';
  result = status;
  const stored = load(scoreKey);
  if (stored !== null) scores = readScores(stored);
  scores[bucket] = Math.min(99999999, scores[bucket] + 1);
  save(scoreKey, JSON.stringify(scores));
}

function finishDrop(piece, column, row) {
  line = winningLine(board, column, row);
  if (line.length) {
    if (piece === PLAYER) recordRound('player', 'playerWon');
    else recordRound('computer', 'computerWon');
  } else if (board.every(Boolean)) {
    recordRound('draws', 'draw');
  } else if (piece === PLAYER) {
    phase = 'computer';
    usingTimer(() => drop(COMPUTER, chooseComputerMove(board, difficulty)), motion.matches ? 230 : 380);
  } else {
    phase = 'player';
  }
  render();
}

function drop(piece, column) {
  const row = place(board, column, piece);
  if (row < 0) return;
  phase = piece === PLAYER ? 'dropping' : 'computer';
  render();
  usingTimer(() => finishDrop(piece, column, row), view.drop(column, row));
}

function dropPlayer(column) {
  if (phase === 'player') drop(PLAYER, column);
}

byId('new-round').addEventListener('click', () => {
  clearTimeout(timer);
  view.reset();
  board = createBoard();
  line = [];
  result = null;
  phase = 'player';
  round = completedRounds() + 1;
  render();
});

function selectDifficulty(value) {
  difficulty = Object.hasOwn(difficulties, value) ? value : 'medium';
  for (const input of document.querySelectorAll('input[name="difficulty"]')) input.checked = input.value === difficulty;
  byId('difficulty-note').textContent = difficulties[difficulty];
}

selectDifficulty(load(difficultyKey));
for (const input of document.querySelectorAll('input[name="difficulty"]')) {
  input.addEventListener('change', () => {
    if (!input.checked) return;
    selectDifficulty(input.value);
    save(difficultyKey, difficulty);
  });
}

window.addEventListener('storage', event => {
  if (event.key === scoreKey || event.key === null) {
    scores = readScores(event.key === null ? null : event.newValue);
    renderScores();
  }
  if (event.key === difficultyKey || event.key === null) selectDifficulty(event.key === null ? null : event.newValue);
});

const helpDialog = byId('help-dialog');
const shareDialog = byId('share-dialog');
for (const dialog of [helpDialog, shareDialog]) {
  for (const button of dialog.querySelectorAll('[data-close]')) {
    button.addEventListener('click', () => dialog.close());
  }
}

window.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
  if (helpDialog.open || shareDialog.open || event.target.closest?.('input, textarea, [contenteditable]')) return;
  if (!/^[1-7]$/.test(event.key)) return;
  event.preventDefault();
  dropPlayer(Number(event.key) - 1);
});

let scoreText;
let shareFile;
const cardImage = byId('scorecard');
const downloadScore = byId('download-score');
const nativeShare = byId('native-share');
const shareStatus = byId('share-status');
const manualCopy = byId('score-text');

byId('help-button').addEventListener('click', () => helpDialog.showModal());

byId('share-button').addEventListener('click', () => {
  scoreText = formatScore(scores);
  const card = makeScorecard(scores).toDataURL('image/png');
  cardImage.src = card;
  cardImage.alt = scoreText.replaceAll('\n', '. ');
  downloadScore.href = card;
  shareStatus.textContent = '';
  manualCopy.hidden = true;
  nativeShare.hidden = true;
  shareFile = null;

  if (navigator.canShare && navigator.share) {
    const bytes = Uint8Array.from(atob(card.split(',')[1]), character => character.charCodeAt(0));
    const file = new File([bytes], 'drop-four-score.png', { type: 'image/png' });
    if (navigator.canShare({ files: [file] })) {
      shareFile = file;
      nativeShare.hidden = false;
    }
  }
  shareDialog.showModal();
});

byId('copy-score').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(scoreText);
    shareStatus.textContent = 'Score copied.';
  } catch {
    manualCopy.value = scoreText;
    manualCopy.hidden = false;
    manualCopy.focus();
    manualCopy.select();
    shareStatus.textContent = 'Copy the selected score text.';
  }
});

nativeShare.addEventListener('click', async () => {
  if (!shareFile) return;
  try {
    await navigator.share({ files: [shareFile], title: 'Drop Four score' });
  } catch (error) {
    if (error.name !== 'AbortError') shareStatus.textContent = 'Couldn’t share the image. You can save it instead.';
  }
});

render();
