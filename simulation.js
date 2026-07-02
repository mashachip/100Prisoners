// Логика задачи о 100 узниках. Без UI и без Canvas — только расчёт.
// Порт из ../prisoners.py, числа должны совпадать с Python-версией
// в пределах статистической погрешности.

function randomPermutation(n) {
  const boxes = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [boxes[i], boxes[j]] = [boxes[j], boxes[i]];
  }
  return boxes;
}

function prisonerFindsNumberOptimal(boxes, prisoner, limit) {
  let box = prisoner;
  for (let i = 0; i < limit; i++) {
    if (boxes[box] === prisoner) return true;
    box = boxes[box];
  }
  return false;
}

function sampleDistinct(n, count) {
  // Частичная тасовка Фишера-Йетса: даёт `count` различных индексов из [0, n).
  const pool = Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(Math.random() * (n - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function prisonerFindsNumberRandom(boxes, prisoner, limit) {
  const opened = sampleDistinct(boxes.length, limit);
  return opened.some((box) => boxes[box] === prisoner);
}

// Пошаговые версии для анимации одного узника: возвращают массив
// { box, value } в порядке открытия, останавливаясь, как только
// найден номер узника, либо после `limit` шагов.

function optimalOpenSequence(boxes, prisoner, limit) {
  const sequence = [];
  let box = prisoner;
  for (let i = 0; i < limit; i++) {
    const value = boxes[box];
    sequence.push({ box, value });
    if (value === prisoner) break;
    box = value;
  }
  return sequence;
}

function randomOpenSequence(boxes, prisoner, limit) {
  const order = sampleDistinct(boxes.length, limit);
  const sequence = [];
  for (const box of order) {
    const value = boxes[box];
    sequence.push({ box, value });
    if (value === prisoner) break;
  }
  return sequence;
}

const STRATEGIES = {
  optimal: prisonerFindsNumberOptimal,
  random: prisonerFindsNumberRandom,
};

function runTrial(n, limit, strategyFn) {
  const boxes = randomPermutation(n);
  for (let prisoner = 0; prisoner < n; prisoner++) {
    if (!strategyFn(boxes, prisoner, limit)) return false;
  }
  return true;
}

function simulate(n, limit, trials, strategyName) {
  const strategyFn = STRATEGIES[strategyName];
  let successes = 0;
  for (let i = 0; i < trials; i++) {
    if (runTrial(n, limit, strategyFn)) successes++;
  }
  return successes / trials;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    randomPermutation,
    prisonerFindsNumberOptimal,
    prisonerFindsNumberRandom,
    optimalOpenSequence,
    randomOpenSequence,
    runTrial,
    simulate,
  };
}
