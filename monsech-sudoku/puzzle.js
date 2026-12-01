export const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const levels = {
  easy: { label: 'Лёгкая', clues: 42 },
  medium: { label: 'Средняя', clues: 34 },
  hard: { label: 'Сложная', clues: 27 },
};

const all = 0b1111111110;
const indices = Array.from({ length: 81 }, (_, index) => index);
export const row = index => Math.floor(index / 9);
export const column = index => index % 9;
export const block = index => Math.floor(row(index) / 3) * 3 + Math.floor(column(index) / 3);

function shuffle(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function mixedGroups() {
  return shuffle([0, 1, 2]).flatMap(group => shuffle([0, 1, 2]).map(offset => 3 * group + offset));
}

function solutionGrid() {
  const rows = mixedGroups();
  const columns = mixedGroups();
  const digits = shuffle(numbers);
  return rows.flatMap(r => columns.map(c => digits[(3 * r + Math.floor(r / 3) + c) % 9]));
}

export function countSolutions(clues) {
  const grid = [...clues];
  const rows = Array(9).fill(0);
  const columns = Array(9).fill(0);
  const blocks = Array(9).fill(0);
  for (const index of indices) {
    const digit = grid[index];
    if (!digit) continue;
    const mask = 1 << digit;
    const r = row(index);
    const c = column(index);
    const b = block(index);
    if ((rows[r] | columns[c] | blocks[b]) & mask) return 0;
    rows[r] |= mask;
    columns[c] |= mask;
    blocks[b] |= mask;
  }

  function search(limit) {
    let bestIndex = -1;
    let bestOptions = [];
    for (const index of indices) {
      if (grid[index]) continue;
      const available = all & ~(rows[row(index)] | columns[column(index)] | blocks[block(index)]);
      if (!available) return 0;
      const options = numbers.filter(digit => available & (1 << digit));
      if (bestIndex === -1 || options.length < bestOptions.length) {
        bestIndex = index;
        bestOptions = options;
        if (options.length === 1) break;
      }
    }
    if (bestIndex === -1) return 1;

    const r = row(bestIndex);
    const c = column(bestIndex);
    const b = block(bestIndex);
    let count = 0;
    for (const digit of bestOptions) {
      const mask = 1 << digit;
      grid[bestIndex] = digit;
      rows[r] |= mask;
      columns[c] |= mask;
      blocks[b] |= mask;
      count += search(limit - count);
      grid[bestIndex] = 0;
      rows[r] ^= mask;
      columns[c] ^= mask;
      blocks[b] ^= mask;
      if (count >= limit) break;
    }
    return count;
  }

  return search(2);
}

export function generatePuzzle(level) {
  const target = levels[level].clues;
  let best;
  for (let attempt = 0; attempt < 4; attempt++) {
    const solution = solutionGrid();
    const clues = [...solution];
    let remaining = 81;
    for (const index of shuffle(indices)) {
      clues[index] = 0;
      if (countSolutions(clues) !== 1) {
        clues[index] = solution[index];
        continue;
      }
      remaining--;
      if (remaining === target) return { clues, solution };
    }
    if (!best || remaining < best.remaining) best = { clues, solution, remaining };
  }
  return { clues: best.clues, solution: best.solution };
}
