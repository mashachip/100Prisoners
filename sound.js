// Простые 8-битные звуки через Web Audio API — без аудиофайлов, чтобы не
// нарушать принцип "просто открыть index.html без сборки и сервера".
// Квадратная волна (square) — классика NES/GameBoy.

let audioCtx = null;

let soundMuted = false;
try {
  soundMuted = localStorage.getItem("prisoners100.muted") === "true";
} catch {
  // localStorage недоступен (приватный режим и т.п.) — просто не сохраняем настройку
}

function isSoundMuted() {
  return soundMuted;
}

function setSoundMuted(value) {
  soundMuted = value;
  try {
    localStorage.setItem("prisoners100.muted", String(value));
  } catch {
    // ignore
  }
}

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
}

function playBlip({ frequency = 440, duration = 0.06, type = "square", volume = 0.07 } = {}) {
  if (soundMuted) return;
  const ctx = getAudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.value = frequency;

  // Быстрый спад громкости — иначе каждый "блип" щёлкает на обрыве волны.
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start();
  osc.stop(ctx.currentTime + duration);
}

// Открытие одного ящика во время анимации.
function playStepSound() {
  playBlip({ frequency: 220, duration: 0.04, volume: 0.05 });
}

// Узник нашёл свой номер.
function playSuccessSound() {
  playBlip({ frequency: 660, duration: 0.1, volume: 0.09 });
  setTimeout(() => playBlip({ frequency: 880, duration: 0.12, volume: 0.09 }), 70);
}

// Узник не нашёл свой номер.
function playFailSound() {
  playBlip({ frequency: 140, duration: 0.18, type: "sawtooth", volume: 0.08 });
}

// Итог ВСЕГО прогона (все 100 узников): освободили — восходящее трезвучие,
// длиннее и выше отдельного playSuccessSound, чтобы не путать "один узник
// нашёл номер" с "весь прогон выигран".
function playGameWinSound() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((frequency, i) => {
    setTimeout(() => playBlip({ frequency, duration: 0.14, volume: 0.1 }), i * 90);
  });
}

// Итог ВСЕГО прогона: казнили — нисходящая минорная линия на пилообразной
// волне, заметно мрачнее и длиннее одиночного playFailSound.
function playGameLoseSound() {
  const notes = [220, 196, 175, 147];
  notes.forEach((frequency, i) => {
    setTimeout(
      () => playBlip({ frequency, duration: 0.22, type: "sawtooth", volume: 0.1 }),
      i * 130
    );
  });
}
