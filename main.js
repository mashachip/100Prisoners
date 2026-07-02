// Скелет интерфейса: переключатель стратегии, поле числа прогонов,

// кнопка запуска, текстовый результат + анимация на Canvas.

const N = 100;
const LIMIT = 50;
const MAX_TRIALS = 100000;

const trialsInput = document.getElementById("trials");
const output = document.getElementById("output");
const singleRunCheckbox = document.getElementById("single-run");

const canvas = document.getElementById("boxes-canvas");
const ctx = canvas.getContext("2d");
const animStatus = document.getElementById("anim-status");
const prisonerInput = document.getElementById("prisoner-number");
const speedSlider = document.getElementById("anim-speed");

const scoreboardEls = {
  optimal: document.getElementById("score-optimal"),
  random: document.getElementById("score-random"),
};

function currentStrategy() {
  return document.querySelector('input[name="strategy"]:checked').value;
}

function currentStepDelay() {
  return parseInt(speedSlider.value, 10);
}

// Табло: последний результат по каждой стратегии, чтобы обе были видны
// одновременно и их не приходилось запоминать между запусками.
function updateScoreboard(strategy, rate, trials) {
  scoreboardEls[strategy].textContent = `${(rate * 100).toFixed(2)}% з ${trials}`;
}

// Стартовое состояние: 100 закрытых ящиков сразу при загрузке страницы,
// а не пустой canvas до первого клика.
drawGrid(ctx, randomPermutation(N), new Set(), null, null);

// --- Кнопка mute ---

const muteButton = document.getElementById("mute-toggle");

function renderMuteButton() {
  const muted = isSoundMuted();
  muteButton.textContent = muted ? "🔇 Без звуку" : "🔊 Звук";
  muteButton.setAttribute("aria-pressed", String(muted));
}

muteButton.addEventListener("click", () => {
  setSoundMuted(!isSoundMuted());
  renderMuteButton();
});

renderMuteButton();

// --- Шестерёнка настроек ---

const settingsToggle = document.getElementById("settings-toggle");
const settingsPanel = document.getElementById("settings-panel");
const readableFontToggle = document.getElementById("readable-font-toggle");

settingsToggle.addEventListener("click", () => {
  const willShow = settingsPanel.hidden;
  settingsPanel.hidden = !willShow;
  settingsToggle.setAttribute("aria-expanded", String(willShow));
});

function applyReadableFont(enabled) {
  document.body.classList.toggle("readable-font", enabled);
  readableFontToggle.checked = enabled;
}

readableFontToggle.addEventListener("change", () => {
  applyReadableFont(readableFontToggle.checked);
  try {
    localStorage.setItem("prisoners100.readableFont", String(readableFontToggle.checked));
  } catch {
    // localStorage недоступен — настройка просто не сохранится между перезагрузками
  }
});

(() => {
  let saved = false;
  try {
    saved = localStorage.getItem("prisoners100.readableFont") === "true";
  } catch {
    // ignore
  }
  applyReadableFont(saved);
})();

// Не даём двум анимациям (например, старой и только что запущенной)
// одновременно писать в один и тот же canvas.
let animationToken = 0;

function setOutcomeStyle(el, success) {
  el.classList.toggle("status-success", success);
  el.classList.toggle("status-fail", !success);
}

// --- Кнопка "Сброс" ---

document.getElementById("reset").addEventListener("click", () => {
  animationToken++; // обрывает любую текущую анимацию (см. проверку в step())

  drawGrid(ctx, randomPermutation(N), new Set(), null, null);
  canvas.classList.remove("result-success", "result-fail");

  animStatus.textContent = "";
  animStatus.classList.remove("status-success", "status-fail");

  output.textContent = "";
  output.classList.remove("status-success", "status-fail");

  singleRunCheckbox.checked = false;
  trialsInput.disabled = false;
  trialsInput.value = trialsInput.dataset.prevValue || "1000";

  prisonerInput.value = "1";
  speedSlider.value = "150";

  scoreboardEls.optimal.textContent = "—";
  scoreboardEls.random.textContent = "—";

  const histCanvas = document.getElementById("hist-canvas");
  histCanvas.getContext("2d").clearRect(0, 0, histCanvas.width, histCanvas.height);
  document.getElementById("chart-status").textContent = "";
  document.getElementById("chart-legend").hidden = true;
  document.getElementById("chart-table-wrap").hidden = true;
});

// --- Переключатель "Показать один прогон" ---

singleRunCheckbox.addEventListener("change", () => {
  if (singleRunCheckbox.checked) {
    trialsInput.dataset.prevValue = trialsInput.value;
    trialsInput.value = "1";
    trialsInput.disabled = true;
  } else {
    trialsInput.disabled = false;
    trialsInput.value = trialsInput.dataset.prevValue || "1000";
  }
});

// --- Кнопка "Запустить" ---

document.getElementById("run").addEventListener("click", () => {
  const strategy = currentStrategy();

  if (singleRunCheckbox.checked) {
    runSingleTrialAnimated(strategy);
    return;
  }

  let trials = parseInt(trialsInput.value, 10);
  if (!Number.isFinite(trials) || trials < 1) trials = 1000;
  trials = Math.min(trials, MAX_TRIALS);
  trialsInput.value = trials;

  output.classList.remove("status-success", "status-fail");
  output.textContent = "Рахую...";

  // setTimeout даёт браузеру отрисовать "Рахую..." перед синхронным расчётом
  setTimeout(() => {
    const t0 = performance.now();
    const rate = simulate(N, LIMIT, trials, strategy);
    const elapsedMs = Math.round(performance.now() - t0);
    const label = strategy === "optimal" ? "Класична" : "Хаотична";

    output.textContent =
      `${label} стратегія: ${(rate * 100).toFixed(2)}% успіху з ${trials} прогонів ` +
      `(${N} в'язнів, ліміт ${LIMIT} скриньок)\n` +
      `Час розрахунку: ${elapsedMs} мс`;
    updateScoreboard(strategy, rate, trials);
  }, 0);
});

// Один прогон = одна раскладка ящиков, все 100 узников проходят по очереди,
// каждый анимируется на canvas. Успех прогона — только если нашли ВСЕ.
function runSingleTrialAnimated(strategy) {
  const boxes = randomPermutation(N);
  const token = ++animationToken;

  canvas.classList.remove("result-success", "result-fail");
  output.classList.remove("status-success", "status-fail");
  output.textContent = "Йду по в'язнях...";

  let prisoner = 0;
  let allSucceeded = true;
  const succeeded = [];
  const failed = [];

  function animateNext() {
    if (token !== animationToken) return;

    if (prisoner >= N) {
      const label = strategy === "optimal" ? "Класична" : "Хаотична";
      output.textContent =
        `${label} стратегія: ${allSucceeded ? "100.00" : "0.00"}% успіху з 1 прогону ` +
        `(${N} в'язнів, ліміт ${LIMIT} скриньок)\n` +
        (allSucceeded ? "В'язнів відпустили: усі знайшли свій номер!\n" : "В'язнів стратили: не всі знайшли свій номер.\n") +
        `Успішні (${succeeded.length}): ${succeeded.join(", ") || "немає"}\n` +
        `Неуспішні (${failed.length}): ${failed.join(", ") || "немає"}`;
      setOutcomeStyle(output, allSucceeded);
      updateScoreboard(strategy, allSucceeded ? 1 : 0, 1);
      if (allSucceeded) playGameWinSound();
      else playGameLoseSound();
      return;
    }

    const sequence =
      strategy === "optimal"
        ? optimalOpenSequence(boxes, prisoner, LIMIT)
        : randomOpenSequence(boxes, prisoner, LIMIT);
    const success = sequence[sequence.length - 1].value === prisoner;
    if (success) {
      succeeded.push(prisoner + 1);
    } else {
      allSucceeded = false;
      failed.push(prisoner + 1);
    }

    animatePrisonerSequence(boxes, prisoner, sequence, token, () => {
      prisoner++;
      animateNext();
    });
  }

  animateNext();
}

// --- Кнопка "Показать анимацию" (конкретный узник по номеру) ---

document.getElementById("show-animation").addEventListener("click", () => {
  const strategy = currentStrategy();

  let prisonerNumber = parseInt(prisonerInput.value, 10);
  if (!Number.isFinite(prisonerNumber) || prisonerNumber < 1 || prisonerNumber > N) {
    prisonerNumber = 1;
  }
  prisonerInput.value = prisonerNumber;
  const prisoner = prisonerNumber - 1;

  const boxes = randomPermutation(N);
  const sequence =
    strategy === "optimal"
      ? optimalOpenSequence(boxes, prisoner, LIMIT)
      : randomOpenSequence(boxes, prisoner, LIMIT);

  const token = ++animationToken;
  canvas.classList.remove("result-success", "result-fail");
  animatePrisonerSequence(boxes, prisoner, sequence, token);
});

// Анимирует одного узника на canvas. `onDone(success)` вызывается по
// завершении — используется, чтобы сцепить прогон всех 100 узников подряд.
function animatePrisonerSequence(boxes, prisoner, sequence, token, onDone) {
  const opened = new Set();
  drawGrid(ctx, boxes, opened, null);

  let i = 0;
  function step() {
    if (token !== animationToken) return;

    const { box, value } = sequence[i];
    opened.add(box);
    const isLastStep = i === sequence.length - 1;
    const success = value === prisoner;
    const foundBox = success ? box : null;
    const failBox = !success && isLastStep ? box : null;

    drawGrid(ctx, boxes, opened, foundBox, failBox);
    animStatus.textContent = `В'язень №${prisoner + 1}: відкрито ${opened.size} з ${LIMIT} можливих скриньок`;
    playStepSound();

    i++;
    if (i < sequence.length) {
      setTimeout(step, currentStepDelay());
    } else {
      const label = success
        ? `Успіх: в'язень №${prisoner + 1} знайшов свій номер`
        : `Провал: в'язень №${prisoner + 1} не знайшов свій номер`;
      animStatus.textContent = `${label}, відкривши ${sequence.length} з ${LIMIT} скриньок.`;
      setOutcomeStyle(animStatus, success);
      canvas.classList.toggle("result-success", success);
      canvas.classList.toggle("result-fail", !success);
      if (success) playSuccessSound();
      else playFailSound();
      // Пауза перед следующим узником — иначе подсветку последней ячейки
      // не успевают отрисовать: canvas тут же очищается под следующего.
      if (onDone) setTimeout(() => onDone(success), currentStepDelay());
    }
  }

  step();
}
