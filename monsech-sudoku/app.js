import { block, column, generatePuzzle, levels, numbers, row } from './puzzle.js';

const storageKey = 'sudoku.game.v1';
const byId = id => document.getElementById(id);
const board = byId('board');
const keypad = byId('keypad');
const undo = byId('undo');
const erase = byId('erase');
const notes = byId('notes');
const hint = byId('hint');
const feedback = byId('feedback');
const timer = byId('timer');
const dialog = byId('new-dialog');
let game = readSave() ?? newGame('medium');
let clockStart = document.hidden || !game.started || game.finished ? null : performance.now();

function newGame(level) {
  const { clues, solution } = generatePuzzle(level);
  return {
    level, clues, solution, values: [...clues], candidates: Array(81).fill(0),
    mistakes: 0, selected: null, notesMode: false, history: [],
    elapsed: 0, started: false, finished: false,
  };
}

function readSave() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || !Object.hasOwn(levels, saved.level)) return null;
    const grids = [saved.clues, saved.solution, saved.values, saved.candidates];
    if (grids.some(grid => !Array.isArray(grid) || grid.length !== 81)) return null;
    if (!Array.isArray(saved.history) || !Number.isFinite(saved.elapsed)) return null;
    return saved;
  } catch {
    return null;
  }
}

function elapsed() {
  return game.elapsed + (clockStart === null ? 0 : performance.now() - clockStart);
}

function pauseClock() {
  game.elapsed = elapsed();
  clockStart = null;
}

function writeSave() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ ...game, elapsed: elapsed() }));
  } catch {
    // Safari can restrict storage. The current game is still playable.
  }
}

function syncClock() {
  const seconds = Math.floor(elapsed() / 1000);
  const minutes = Math.floor(seconds / 60);
  const formatted = String(minutes).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  if (timer.textContent !== formatted) timer.textContent = formatted;
}

const cells = game.clues.map((_, index) => {
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'cell';
  const r = row(index);
  const c = column(index);
  cell.classList.toggle('alt', (Math.floor(r / 3) + Math.floor(c / 3)) % 2 === 1);
  cell.classList.toggle('block-right', c === 2 || c === 5);
  cell.classList.toggle('block-bottom', r === 2 || r === 5);
  cell.addEventListener('click', () => selectCell(index));
  board.append(cell);
  return cell;
});

const keys = numbers.map(digit => {
  const key = document.createElement('button');
  const count = document.createElement('span');
  key.type = 'button';
  count.className = 'remaining';
  count.setAttribute('aria-hidden', 'true');
  key.append(String(digit), count);
  key.addEventListener('click', () => enter(digit));
  keypad.append(key);
  return { key, count };
});

function peers(a, b) {
  return row(a) === row(b) || column(a) === column(b) || block(a) === block(b);
}

function renderCell(cell, index) {
  const digit = game.values[index];
  const pencilMarks = game.candidates[index];
  const active = game.selected;
  const given = Boolean(game.clues[index]);
  const wrong = Boolean(digit && digit !== game.solution[index]);
  cell.classList.toggle('given', given);
  cell.classList.toggle('selected', active === index);
  cell.classList.toggle('related', active !== null && peers(index, active));
  cell.classList.toggle('match', Boolean(digit && active !== null && digit === game.values[active]));
  cell.classList.toggle('wrong', wrong);
  cell.tabIndex = index === (active ?? game.clues.indexOf(0)) ? 0 : -1;
  cell.setAttribute('aria-pressed', String(active === index));

  const position = 'Строка ' + (row(index) + 1) + ', столбец ' + (column(index) + 1);
  if (digit || !pencilMarks) {
    cell.textContent = digit || '';
    const value = digit ? String(digit) : 'пусто';
    const status = given ? ', задано' : wrong ? ', ошибка' : '';
    cell.setAttribute('aria-label', position + ', ' + value + status);
    return;
  }

  const grid = document.createElement('span');
  grid.className = 'cell-notes';
  grid.setAttribute('aria-hidden', 'true');
  const marked = [];
  for (const number of numbers) {
    const mark = document.createElement('span');
    if (pencilMarks & (1 << number)) {
      mark.textContent = number;
      marked.push(number);
    }
    grid.append(mark);
  }
  cell.replaceChildren(grid);
  cell.setAttribute('aria-label', position + ', заметки ' + marked.join(', '));
}

function render(message) {
  byId('level').textContent = levels[game.level].label;
  byId('mistakes').textContent = game.mistakes;
  syncClock();
  cells.forEach(renderCell);

  const active = game.selected;
  const editable = active !== null && !game.clues[active] && !game.finished;
  undo.disabled = !game.history.length;
  erase.disabled = !editable || !(game.values[active] || game.candidates[active]);
  notes.disabled = game.finished;
  notes.setAttribute('aria-pressed', String(game.notesMode));
  hint.disabled = game.finished;
  const totals = Array(10).fill(9);
  game.values.forEach((value, index) => {
    if (value && value === game.solution[index]) totals[value]--;
  });
  keys.forEach(({ key, count }, index) => {
    const digit = index + 1;
    const remaining = totals[digit];
    key.disabled = game.finished || !remaining;
    key.setAttribute('aria-label', digit + ', осталось ' + remaining);
    count.textContent = remaining;
  });

  feedback.classList.toggle('success', game.finished);
  feedback.textContent = game.finished ? 'Готово! Судоку решено.' :
    message ?? (game.notesMode ? 'Режим заметок включён.' :
      active === null ? 'Выбери клетку, затем нажми цифру.' : '');
}

function selectCell(index) {
  game.selected = index;
  render();
  writeSave();
}

function prepareMove(index) {
  game.history.push({
    selected: index, values: [...game.values], candidates: [...game.candidates],
  });
  if (game.history.length > 100) game.history.shift();
  game.started = true;
  if (clockStart === null && !document.hidden) clockStart = performance.now();
}

function putDigit(index, digit) {
  game.values[index] = digit;
  game.candidates[index] = 0;
  if (digit !== game.solution[index]) {
    game.mistakes++;
    return;
  }
  game.candidates.forEach((marks, other) => {
    if (marks && peers(index, other)) game.candidates[other] = marks & ~(1 << digit);
  });
  if (game.values.every((value, position) => value === game.solution[position])) {
    game.finished = true;
    pauseClock();
  }
}

function enter(digit) {
  const active = game.selected;
  if (game.finished) return;
  if (active === null) {
    render('Сначала выбери клетку.');
    return;
  }
  if (game.clues[active]) {
    render('Эта цифра задана. Выбери другую клетку.');
    return;
  }
  if (keys[digit - 1].key.disabled) return;

  if (game.notesMode) {
    if (game.values[active]) {
      render('Для заметки выбери пустую клетку.');
      return;
    }
    prepareMove(active);
    game.candidates[active] ^= 1 << digit;
    render();
  } else {
    if (game.values[active] === digit) return;
    prepareMove(active);
    putDigit(active, digit);
    render(digit !== game.solution[active] ? 'Эта цифра сюда не подходит.' : undefined);
  }
  writeSave();
}

function clearCell() {
  if (erase.disabled) return;
  const active = game.selected;
  prepareMove(active);
  game.values[active] = 0;
  game.candidates[active] = 0;
  render();
  writeSave();
}

function undoMove() {
  const previous = game.history.pop();
  if (!previous) return;
  const shouldResume = game.finished;
  Object.assign(game, previous, { finished: false });
  if (shouldResume && !document.hidden) clockStart = performance.now();
  render('Ход отменён.');
  writeSave();
}

undo.addEventListener('click', undoMove);
erase.addEventListener('click', clearCell);
notes.addEventListener('click', () => {
  game.notesMode = !game.notesMode;
  render(game.notesMode ? 'Режим заметок включён.' : 'Режим заметок выключен.');
  writeSave();
});
hint.addEventListener('click', () => {
  const active = game.selected;
  const index = active !== null && game.values[active] !== game.solution[active] ?
    active : game.values.findIndex((value, position) => value !== game.solution[position]);
  if (index === -1) return;
  prepareMove(index);
  game.selected = index;
  putDigit(index, game.solution[index]);
  render('Правильная цифра подставлена.');
  writeSave();
});

byId('new-game').addEventListener('click', () => {
  byId('dialog-description').textContent = game.started && !game.finished ?
    'Новая игра заменит текущую партию. Выбери сложность.' : 'Выбери уровень сложности.';
  dialog.returnValue = 'cancel';
  dialog.showModal();
});
dialog.addEventListener('close', () => {
  const level = dialog.returnValue;
  if (!Object.hasOwn(levels, level)) return;
  game = newGame(level);
  clockStart = null;
  render();
  writeSave();
});

document.addEventListener('keydown', event => {
  if (dialog.open || event.altKey || event.metaKey || event.ctrlKey) return;
  if (/^[1-9]$/.test(event.key)) {
    event.preventDefault();
    enter(Number(event.key));
  } else if (event.key === 'Backspace' || event.key === 'Delete') {
    event.preventDefault();
    clearCell();
  } else if (board.contains(document.activeElement)) {
    const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const move = moves[event.key];
    if (!move) return;
    const index = game.selected ?? game.clues.indexOf(0);
    const r = row(index) + move[0];
    const c = column(index) + move[1];
    event.preventDefault();
    if (r < 0 || r > 8 || c < 0 || c > 8) return;
    const next = r * 9 + c;
    selectCell(next);
    cells[next].focus();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pauseClock();
    writeSave();
  } else if (game.started && !game.finished && clockStart === null) {
    clockStart = performance.now();
  }
});
window.addEventListener('pagehide', () => {
  pauseClock();
  writeSave();
});
window.addEventListener('pageshow', () => {
  if (!document.hidden && game.started && !game.finished && clockStart === null) {
    clockStart = performance.now();
  }
});

render();
writeSave();
window.setInterval(syncClock, 250);
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
