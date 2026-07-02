// Этап 4: 8-бит отрисовка сетки из 100 ящиков.
// Внутреннее разрешение канваса намеренно маленькое (200x200), а в CSS
// оно растянуто в 3 раза с image-rendering: pixelated — это и даёт
// крупные "чёткие" пиксели вместо сглаживания.
//
// Цвета ящиков-подложки (закрыт/открыт) совпадают с переменными :root
// в style.css. COLOR_BOX_FOUND/COLOR_BOX_FAIL — отдельная пара для
// подсветки результата КОНКРЕТНОГО узника на канвасе (синий/красный),
// она сознательно отличается от --color-accent/--color-fail, которыми
// подсвечивается итог ВСЕГО прогона (рамка канваса, текст статуса).

const GRID_SIZE = 10; // 10 x 10 = 100 ящиков
const CELL = 20; // внутренний размер одной клетки в пикселях
const CANVAS_SIZE = GRID_SIZE * CELL; // 200

const COLOR_BOX_CLOSED = "#35374b";
const COLOR_BOX_OPENED = "#f4a442";
const COLOR_BOX_FOUND = "#4d96ff"; // синий: этот конкретный узник нашёл номер
const COLOR_BOX_FAIL = "#ff5e5e"; // красный: этот конкретный узник не нашёл номер
const COLOR_SHADOW = "#000000";
const COLOR_TEXT = "#eaf2ef";

function drawGrid(ctx, boxes, openedBoxes, foundBox, failBox) {
  ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let box = 0; box < boxes.length; box++) {
    const row = Math.floor(box / GRID_SIZE);
    const col = box % GRID_SIZE;
    const x = col * CELL;
    const y = row * CELL;

    const isFound = box === foundBox;
    const isFail = box === failBox;
    const isOpened = openedBoxes.has(box);
    const fill = isFound
      ? COLOR_BOX_FOUND
      : isFail
        ? COLOR_BOX_FAIL
        : isOpened
          ? COLOR_BOX_OPENED
          : COLOR_BOX_CLOSED;

    // тень-подложка — простой пиксельный "спрайт" ящика вместо голого прямоугольника
    ctx.fillStyle = COLOR_SHADOW;
    ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
    ctx.fillStyle = fill;
    ctx.fillRect(x + 1, y + 1, CELL - 4, CELL - 4);

    if (isFound) {
      drawSpark(ctx, x, y);
    } else if (isFail) {
      drawFailMark(ctx, x, y);
    } else if (isOpened) {
      drawNotch(ctx, x, y);
    } else {
      drawLidSeam(ctx, x, y);
    }

    ctx.fillStyle = COLOR_TEXT;
    const label = isOpened ? String(boxes[box] + 1) : String(box + 1);
    // При трёх цифрах ("100") шрифт чуть меньше, чтобы влезал в клетку.
    ctx.font = `${label.length >= 3 ? 6 : 8}px "Press Start 2P", monospace`;
    ctx.fillText(label, x + CELL / 2 - 1, y + CELL / 2);
  }
}

// Закрытый ящик: тёмная полоска-шов сверху, как крышка.
function drawLidSeam(ctx, x, y) {
  ctx.fillStyle = COLOR_SHADOW;
  ctx.fillRect(x + 3, y + 5, CELL - 6, 2);
}

// Открытый, но не тот номер: небольшая выемка сверху (откинутая крышка).
function drawNotch(ctx, x, y) {
  ctx.fillStyle = COLOR_SHADOW;
  ctx.fillRect(x + 4, y + 2, CELL - 8, 2);
}

// Найден номер: маленькая пиксельная "искра" (крест) в углу клетки.
function drawSpark(ctx, x, y) {
  ctx.fillStyle = COLOR_TEXT;
  ctx.fillRect(x + CELL - 6, y + 2, 2, 2);
  ctx.fillRect(x + CELL - 5, y + 1, 2, 2);
  ctx.fillRect(x + CELL - 5, y + 3, 2, 2);
}

// Последний ящик, на котором узник исчерпал лимит и не нашёл номер:
// тёмные точки по углам клетки.
function drawFailMark(ctx, x, y) {
  ctx.fillStyle = COLOR_SHADOW;
  ctx.fillRect(x + 3, y + 3, 2, 2);
  ctx.fillRect(x + CELL - 5, y + 3, 2, 2);
  ctx.fillRect(x + 3, y + CELL - 5, 2, 2);
  ctx.fillRect(x + CELL - 5, y + CELL - 5, 2, 2);
}
