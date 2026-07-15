const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");

const ui = {
  score: document.querySelector("#score"),
  level: document.querySelector("#level"),
  tools: document.querySelector("#tools"),
  modeName: document.querySelector("#modeName"),
  overlay: document.querySelector("#overlay"),
  overlayTitle: document.querySelector("#overlayTitle"),
  overlayText: document.querySelector("#overlayText"),
  overlayButton: document.querySelector("#overlayButton"),
  basicMode: document.querySelector("#basicMode"),
  advancedMode: document.querySelector("#advancedMode"),
  startPause: document.querySelector("#startPause"),
  restart: document.querySelector("#restart"),
};

const grid = 20;
const tile = canvas.width / grid;
const dirs = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

let state;
let timer = null;

function createState(mode = "basic") {
  return {
    mode,
    snake: [
      { x: 9, y: 10 },
      { x: 8, y: 10 },
      { x: 7, y: 10 },
    ],
    direction: dirs.right,
    nextDirection: dirs.right,
    food: { x: 14, y: 10 },
    mines: [],
    toolItems: [],
    score: 0,
    level: 1,
    tools: 0,
    eaten: 0,
    running: false,
    gameOver: false,
  };
}

function startLoop() {
  stopLoop();
  state.running = true;
  ui.startPause.textContent = "暂停";
  timer = window.setInterval(tick, getSpeed());
}

function stopLoop() {
  if (timer) {
    window.clearInterval(timer);
    timer = null;
  }
}

function resetLoopSpeed() {
  if (state.running) startLoop();
}

function getSpeed() {
  return Math.max(70, 170 - (state.level - 1) * 6);
}

function sameCell(a, b) {
  return a.x === b.x && a.y === b.y;
}

function keyOf(cell) {
  return `${cell.x},${cell.y}`;
}

function occupiedCells() {
  const cells = new Set(state.snake.map(keyOf));
  cells.add(keyOf(state.food));
  state.mines.forEach((cell) => cells.add(keyOf(cell)));
  state.toolItems.forEach((cell) => cells.add(keyOf(cell)));
  return cells;
}

function randomEmptyCell(extraBlocked = new Set()) {
  const blocked = occupiedCells();
  extraBlocked.forEach((cell) => blocked.add(keyOf(cell)));

  const available = [];
  for (let y = 0; y < grid; y += 1) {
    for (let x = 0; x < grid; x += 1) {
      if (!blocked.has(`${x},${y}`)) available.push({ x, y });
    }
  }

  return available[Math.floor(Math.random() * available.length)] ?? { x: 1, y: 1 };
}

function placeFood() {
  state.food = randomEmptyCell();
}

function addMinePair() {
  if (state.mode !== "advanced") return;
  const mine = randomEmptyCell();
  const toolItem = randomEmptyCell(new Set([mine]));
  state.mines.push(mine);
  state.toolItems.push(toolItem);
}

function expectedMineCount() {
  if (state.mode !== "advanced" || state.level < 3) return 0;
  return Math.floor((state.level - 3) / 3) + 1;
}

function syncHazards() {
  while (state.mines.length < expectedMineCount()) addMinePair();
}

function setDirection(next) {
  const current = state.direction;
  if (current.x + next.x === 0 && current.y + next.y === 0) return;
  state.nextDirection = next;
}

function tick() {
  state.direction = state.nextDirection;
  const head = state.snake[0];
  const nextHead = {
    x: head.x + state.direction.x,
    y: head.y + state.direction.y,
  };

  if (nextHead.x < 0 || nextHead.x >= grid || nextHead.y < 0 || nextHead.y >= grid) {
    endGame("撞墙了");
    return;
  }

  const bodyWithoutTail = state.snake.slice(0, -1);
  if (bodyWithoutTail.some((part) => sameCell(part, nextHead))) {
    endGame("撞到自己了");
    return;
  }

  const mineIndex = state.mines.findIndex((mine) => sameCell(mine, nextHead));
  if (mineIndex >= 0) {
    if (state.tools <= 0) {
      endGame("没有排雷工具，碰到地雷了");
      return;
    }
    state.tools -= 1;
    state.mines.splice(mineIndex, 1);
    state.level += 5;
    state.score += 50;
    state.snake.unshift(nextHead);
    state.snake.pop();
    syncHazards();
    updateUi();
    resetLoopSpeed();
    draw();
    return;
  }

  state.snake.unshift(nextHead);

  const toolIndex = state.toolItems.findIndex((tool) => sameCell(tool, nextHead));
  if (toolIndex >= 0) {
    state.tools += 1;
    state.score += 15;
    state.toolItems.splice(toolIndex, 1);
  }

  if (sameCell(nextHead, state.food)) {
    state.eaten += 1;
    state.level += 1;
    state.score += 10 + state.level * 2;
    placeFood();
    syncHazards();
    resetLoopSpeed();
  } else {
    state.snake.pop();
  }

  updateUi();
  draw();
}

function endGame(reason) {
  state.running = false;
  state.gameOver = true;
  stopLoop();
  ui.startPause.textContent = "开始";
  showOverlay("游戏结束", `${reason}。最终分数 ${state.score}，等级 ${state.level}。`, "再来一局");
  draw();
}

function showOverlay(title, text, buttonText) {
  ui.overlayTitle.textContent = title;
  ui.overlayText.textContent = text;
  ui.overlayButton.textContent = buttonText;
  ui.overlay.classList.remove("hidden");
}

function hideOverlay() {
  ui.overlay.classList.add("hidden");
}

function startOrPause() {
  if (state.gameOver) {
    restart();
    startLoop();
    hideOverlay();
    return;
  }

  if (state.running) {
    state.running = false;
    stopLoop();
    ui.startPause.textContent = "继续";
    showOverlay("已暂停", "稍微喘口气，准备好再继续。", "继续游戏");
  } else {
    hideOverlay();
    startLoop();
  }
}

function restart(mode = state.mode) {
  stopLoop();
  state = createState(mode);
  updateUi();
  draw();
  ui.startPause.textContent = "开始";
  const text =
    mode === "advanced"
      ? "进食升级会出现地雷和排雷工具，带着工具碰地雷可排雷并连升 5 级。"
      : "普通贪吃蛇，吃食物升级加速，撞墙或撞自己结束。";
  showOverlay(mode === "advanced" ? "加强版" : "基础版", text, "开始游戏");
}

function switchMode(mode) {
  ui.basicMode.classList.toggle("active", mode === "basic");
  ui.advancedMode.classList.toggle("active", mode === "advanced");
  restart(mode);
}

function updateUi() {
  ui.score.textContent = state.score;
  ui.level.textContent = state.level;
  ui.tools.textContent = state.tools;
  ui.modeName.textContent = state.mode === "advanced" ? "加强" : "基础";
}

function drawGrid() {
  for (let y = 0; y < grid; y += 1) {
    for (let x = 0; x < grid; x += 1) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#dce7d4" : "#cfdfc4";
      ctx.fillRect(x * tile, y * tile, tile, tile);
    }
  }
}

function drawRoundedCell(cell, color, inset = 4) {
  const x = cell.x * tile + inset;
  const y = cell.y * tile + inset;
  const size = tile - inset * 2;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 8);
  ctx.fill();
}

function drawFood(cell) {
  const cx = cell.x * tile + tile / 2;
  const cy = cell.y * tile + tile / 2;
  ctx.fillStyle = "#d33f49";
  ctx.beginPath();
  ctx.arc(cx, cy, tile * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff3d1";
  ctx.beginPath();
  ctx.arc(cx - tile * 0.1, cy - tile * 0.12, tile * 0.09, 0, Math.PI * 2);
  ctx.fill();
}

function drawMine(cell) {
  const cx = cell.x * tile + tile / 2;
  const cy = cell.y * tile + tile / 2;
  ctx.strokeStyle = "#2a2930";
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i += 1) {
    const angle = (Math.PI * 2 * i) / 8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * tile * 0.38, cy + Math.sin(angle) * tile * 0.38);
    ctx.stroke();
  }
  ctx.fillStyle = "#2a2930";
  ctx.beginPath();
  ctx.arc(cx, cy, tile * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f5d24b";
  ctx.beginPath();
  ctx.arc(cx - tile * 0.07, cy - tile * 0.07, tile * 0.06, 0, Math.PI * 2);
  ctx.fill();
}

function drawTool(cell) {
  const cx = cell.x * tile + tile / 2;
  const cy = cell.y * tile + tile / 2;
  ctx.strokeStyle = "#2478a8";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - tile * 0.24, cy + tile * 0.22);
  ctx.lineTo(cx + tile * 0.22, cy - tile * 0.24);
  ctx.stroke();
  ctx.fillStyle = "#2478a8";
  ctx.beginPath();
  ctx.arc(cx + tile * 0.23, cy - tile * 0.25, tile * 0.13, 0, Math.PI * 2);
  ctx.fill();
}

function draw() {
  drawGrid();
  drawFood(state.food);
  state.toolItems.forEach(drawTool);
  state.mines.forEach(drawMine);
  state.snake.forEach((part, index) => {
    drawRoundedCell(part, index === 0 ? "#102e21" : "#245d3b", index === 0 ? 3 : 5);
  });
}

document.addEventListener("keydown", (event) => {
  const map = {
    ArrowUp: dirs.up,
    KeyW: dirs.up,
    ArrowDown: dirs.down,
    KeyS: dirs.down,
    ArrowLeft: dirs.left,
    KeyA: dirs.left,
    ArrowRight: dirs.right,
    KeyD: dirs.right,
  };

  if (map[event.code]) {
    event.preventDefault();
    setDirection(map[event.code]);
  }

  if (event.code === "Space") {
    event.preventDefault();
    startOrPause();
  }
});

document.querySelectorAll("[data-dir]").forEach((button) => {
  button.addEventListener("click", () => setDirection(dirs[button.dataset.dir]));
});

ui.overlayButton.addEventListener("click", startOrPause);
ui.startPause.addEventListener("click", startOrPause);
ui.restart.addEventListener("click", () => restart());
ui.basicMode.addEventListener("click", () => switchMode("basic"));
ui.advancedMode.addEventListener("click", () => switchMode("advanced"));

restart("basic");
