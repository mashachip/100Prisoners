// Гистограмма разброса: обе стратегии прогоняются пакетами (batch), для
// каждого пакета считаем % успеха — получаем распределение, а не одну точку.
// Показывает, что классическая стратегия стабильно колеблется вокруг ~31%,
// а хаотичная почти всегда даёт 0% (один вырожденный столбик).
//
// Цвета серий — из фиксированной категориальной палитры (слот 1 синий,
// слот 2 аква), а не наши --color-accent/--color-fail: две стратегии здесь
// сравниваются как равноправные именованные серии, а не как "успех/провал"
// одной и той же величины, поэтому не берём цвета-статусы.
const CHART_SERIES = {
  optimal: { color: "#3987e5", label: "Класична" },
  random: { color: "#199e70", label: "Хаотична" },
};

const CHART_GRID_COLOR = "rgba(234, 242, 239, 0.18)";
const CHART_AXIS_COLOR = "rgba(234, 242, 239, 0.4)";
const CHART_TEXT_COLOR = "#eaf2ef";

const BATCH_COUNT = 200;
const TRIALS_PER_BATCH = 200;
const BIN_COUNT = 20;

function runBatches(strategy) {
  const rates = [];
  for (let b = 0; b < BATCH_COUNT; b++) {
    rates.push(simulate(N, LIMIT, TRIALS_PER_BATCH, strategy) * 100);
  }
  return rates;
}

function buildBins(seriesRates) {
  const all = Object.values(seriesRates).flat();
  let min = Math.min(...all);
  let max = Math.max(...all);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const binWidth = (max - min) / BIN_COUNT;

  const bins = Array.from({ length: BIN_COUNT }, (_, i) => ({
    from: min + i * binWidth,
    to: min + (i + 1) * binWidth,
    counts: { optimal: 0, random: 0 },
  }));

  for (const strategy of Object.keys(seriesRates)) {
    for (const value of seriesRates[strategy]) {
      let idx = Math.floor((value - min) / binWidth);
      if (idx >= BIN_COUNT) idx = BIN_COUNT - 1;
      if (idx < 0) idx = 0;
      bins[idx].counts[strategy]++;
    }
  }

  return bins;
}

function drawHistogram(canvas, bins) {
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const marginLeft = 24;
  const marginBottom = 16;
  const marginTop = 8;
  const marginRight = 6;
  const plotW = W - marginLeft - marginRight;
  const plotH = H - marginTop - marginBottom;

  ctx.clearRect(0, 0, W, H);

  const maxCount = Math.max(1, ...bins.map((b) => Math.max(b.counts.optimal, b.counts.random)));

  // Гридлайны + подписи оси Y — тонкие, отступающие на фон, не громче данных
  ctx.strokeStyle = CHART_GRID_COLOR;
  ctx.fillStyle = CHART_TEXT_COLOR;
  ctx.font = "7px monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const ySteps = 4;
  for (let s = 0; s <= ySteps; s++) {
    const value = Math.round((maxCount * s) / ySteps);
    const y = marginTop + plotH - (plotH * s) / ySteps;
    ctx.beginPath();
    ctx.moveTo(marginLeft, y);
    ctx.lineTo(W - marginRight, y);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillText(String(value), marginLeft - 4, y);
  }

  // Ось X — базовая линия
  ctx.strokeStyle = CHART_AXIS_COLOR;
  ctx.beginPath();
  ctx.moveTo(marginLeft, marginTop + plotH);
  ctx.lineTo(W - marginRight, marginTop + plotH);
  ctx.stroke();

  const groupW = plotW / bins.length;
  const barGap = 1; // "surface gap" между двумя барами одной группы
  const barW = Math.min(11, (groupW - barGap) / 2); // спек: бар <= 24px, у нас и так тесно

  const hitRects = []; // для наведения мышью — сохраняем прямоугольники баров

  bins.forEach((bin, i) => {
    const groupX = marginLeft + i * groupW + (groupW - (barW * 2 + barGap)) / 2;

    for (const strategy of ["optimal", "random"]) {
      const count = bin.counts[strategy];
      const barH = (count / maxCount) * plotH;
      const x = strategy === "optimal" ? groupX : groupX + barW + barGap;
      const y = marginTop + plotH - barH;

      ctx.fillStyle = CHART_SERIES[strategy].color;
      ctx.fillRect(x, y, barW, barH);

      hitRects.push({ x, y, w: barW, h: Math.max(barH, 2), strategy, bin });
    }

    // Подписываем не каждый бин — иначе подписи слипаются (правило "выборочные метки")
    if (i % 4 === 0 || i === bins.length - 1) {
      ctx.fillStyle = CHART_TEXT_COLOR;
      ctx.font = "7px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(`${Math.round(bin.from)}%`, groupX + barW, marginTop + plotH + 3);
    }
  });

  return hitRects;
}

function renderChartTable(bins) {
  const tbody = document.querySelector("#chart-table tbody");
  tbody.textContent = "";
  for (const bin of bins) {
    const tr = document.createElement("tr");

    const tdRange = document.createElement("td");
    tdRange.textContent = `${bin.from.toFixed(1)}–${bin.to.toFixed(1)}%`;
    tr.appendChild(tdRange);

    const tdOptimal = document.createElement("td");
    tdOptimal.textContent = String(bin.counts.optimal);
    tr.appendChild(tdOptimal);

    const tdRandom = document.createElement("td");
    tdRandom.textContent = String(bin.counts.random);
    tr.appendChild(tdRandom);

    tbody.appendChild(tr);
  }
}

function setupChartHover(canvas, tooltip, getHitRects) {
  canvas.addEventListener("mousemove", (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;

    const hit = getHitRects().find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);

    if (!hit) {
      tooltip.hidden = true;
      return;
    }

    const label = CHART_SERIES[hit.strategy].label;
    const count = hit.bin.counts[hit.strategy];

    tooltip.textContent = "";
    const strong = document.createElement("strong");
    strong.textContent = `${count} пакетів`;
    tooltip.appendChild(strong);
    tooltip.appendChild(document.createElement("br"));
    tooltip.appendChild(
      document.createTextNode(`${label}, ${hit.bin.from.toFixed(1)}–${hit.bin.to.toFixed(1)}%`)
    );

    tooltip.hidden = false;
    tooltip.style.left = `${event.clientX - rect.left + 10}px`;
    tooltip.style.top = `${event.clientY - rect.top + 10}px`;
  });

  canvas.addEventListener("mouseleave", () => {
    tooltip.hidden = true;
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const button = document.getElementById("build-chart");
  const status = document.getElementById("chart-status");
  const canvas = document.getElementById("hist-canvas");
  const tooltip = document.getElementById("chart-tooltip");
  const legend = document.getElementById("chart-legend");
  const tableWrap = document.getElementById("chart-table-wrap");

  let hitRects = [];
  setupChartHover(canvas, tooltip, () => hitRects);

  button.addEventListener("click", () => {
    status.textContent = `Рахую ${BATCH_COUNT} пакетів по ${TRIALS_PER_BATCH} прогонів на кожну стратегію...`;

    setTimeout(() => {
      const t0 = performance.now();
      const seriesRates = {
        optimal: runBatches("optimal"),
        random: runBatches("random"),
      };
      const bins = buildBins(seriesRates);
      hitRects = drawHistogram(canvas, bins);
      renderChartTable(bins);

      legend.hidden = false;
      tableWrap.hidden = false;
      const elapsedMs = Math.round(performance.now() - t0);
      status.textContent = `Готово: ${BATCH_COUNT * 2} пакетів, ${elapsedMs} мс.`;
    }, 0);
  });
});
