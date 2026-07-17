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
  cafeteriaMode: document.querySelector("#cafeteriaMode"),
  leijunMode: document.querySelector("#leijunMode"),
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

const cafeteriaFoods = [
  { name: "砂锅", icon: "🍲", plate: "#f0b24a", accent: "#b84c32" },
  { name: "炒饭", icon: "🍚", plate: "#f7d87a", accent: "#4f8c4a" },
  { name: "面条", icon: "🍜", plate: "#f3c66b", accent: "#c0553b" },
  { name: "鱼", icon: "🐟", plate: "#77b6d8", accent: "#236e8e" },
];

let state;
let timer = null;
const leijunHeadImage = new Image();
leijunHeadImage.src = "./assets/leijun-head.png";
leijunHeadImage.addEventListener("load", () => {
  if (state?.mode === "leijun") draw();
});
const leijunSong = new Audio("./assets/leijun-song.mp3");
leijunSong.preload = "auto";
let leijunSongAvailable = false;
leijunSong.addEventListener("canplaythrough", () => {
  leijunSongAvailable = true;
});
leijunSong.addEventListener("error", () => {
  leijunSongAvailable = false;
});

function randomCafeteriaFood() {
  return cafeteriaFoods[Math.floor(Math.random() * cafeteriaFoods.length)];
}

function speakAreYouOk() {
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance("are you OK");
  utterance.lang = "en-US";
  utterance.rate = 0.95;
  utterance.pitch = 1.05;
  utterance.volume = 1;
  window.speechSynthesis.speak(utterance);
}

function playLeiJunAudio() {
  if (!leijunSongAvailable && leijunSong.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) {
    speakAreYouOk();
    return;
  }

  leijunSong.currentTime = 0;
  leijunSong.play().catch(speakAreYouOk);
}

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
    food: { x: 14, y: 10, item: mode === "cafeteria" ? randomCafeteriaFood() : null },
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
  state.food = {
    ...randomEmptyCell(),
    item: state.mode === "cafeteria" ? randomCafeteriaFood() : null,
  };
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
    if (state.mode === "leijun" && state.eaten % 5 === 0) playLeiJunAudio();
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
  const modeIntro = {
    basic: {
      title: "基础版",
      text: "普通贪吃蛇，吃食物升级加速，撞墙或撞自己结束。",
    },
    advanced: {
      title: "加强版",
      text: "进食升级会出现地雷和排雷工具，带着工具碰地雷可排雷并连升 5 级。",
    },
    cafeteria: {
      title: "食堂主题",
      text: "食堂主题的基础玩法，去吃砂锅、炒饭、面条和鱼，升级加速。",
    },
    leijun: {
      title: "雷军模式",
      text: "蛇头换成雷军头像，积分点是武汉热干面，每吃 5 个播放“友商是傻逼”音频。",
    },
  };
  showOverlay(modeIntro[mode].title, modeIntro[mode].text, "开始游戏");
}

function switchMode(mode) {
  ui.basicMode.classList.toggle("active", mode === "basic");
  ui.advancedMode.classList.toggle("active", mode === "advanced");
  ui.cafeteriaMode.classList.toggle("active", mode === "cafeteria");
  ui.leijunMode.classList.toggle("active", mode === "leijun");
  restart(mode);
}

function updateUi() {
  ui.score.textContent = state.score;
  ui.level.textContent = state.level;
  ui.tools.textContent = state.tools;
  ui.modeName.textContent = {
    basic: "基础",
    advanced: "加强",
    cafeteria: "食堂",
    leijun: "雷军",
  }[state.mode];
  document.body.classList.toggle("cafeteria-theme", state.mode === "cafeteria");
  document.body.classList.toggle("leijun-theme", state.mode === "leijun");
}

function drawGrid() {
  const palette = {
    basic: ["#dce7d4", "#cfdfc4"],
    advanced: ["#dce7d4", "#cfdfc4"],
    cafeteria: ["#f7e0ac", "#f2d08d", "#dbe8d3", "#f8f0db"],
    leijun: ["#f3f7fb", "#e4edf7", "#fff1df", "#e9f4ee"],
  }[state.mode];

  for (let y = 0; y < grid; y += 1) {
    for (let x = 0; x < grid; x += 1) {
      ctx.fillStyle =
        state.mode === "cafeteria" || state.mode === "leijun"
          ? palette[(Math.floor(x / 2) + Math.floor(y / 2)) % palette.length]
          : palette[(x + y) % palette.length];
      ctx.fillRect(x * tile, y * tile, tile, tile);
    }
  }

  if (state.mode === "cafeteria") {
    ctx.strokeStyle = "rgba(126, 91, 45, 0.16)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= grid; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i * tile, 0);
      ctx.lineTo(i * tile, canvas.height);
      ctx.moveTo(0, i * tile);
      ctx.lineTo(canvas.width, i * tile);
      ctx.stroke();
    }
  }

  if (state.mode === "leijun") {
    ctx.strokeStyle = "rgba(255, 103, 0, 0.16)";
    ctx.lineWidth = 2;
    for (let i = -grid; i < grid * 2; i += 5) {
      ctx.beginPath();
      ctx.moveTo(i * tile, 0);
      ctx.lineTo((i + grid) * tile, canvas.height);
      ctx.stroke();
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
  if (state.mode === "cafeteria") {
    drawCafeteriaFood(cell);
    return;
  }

  if (state.mode === "leijun") {
    drawHotDryNoodles(cell);
    return;
  }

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

function drawCafeteriaFood(cell) {
  const item = cell.item ?? cafeteriaFoods[0];
  const cx = cell.x * tile + tile / 2;
  const cy = cell.y * tile + tile / 2;

  ctx.fillStyle = "rgba(88, 54, 24, 0.2)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + tile * 0.24, tile * 0.3, tile * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fff9e8";
  ctx.beginPath();
  ctx.arc(cx, cy, tile * 0.36, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = item.plate;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, tile * 0.3, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = item.accent;
  ctx.font = `${Math.floor(tile * 0.58)}px Apple Color Emoji, Segoe UI Emoji, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(item.icon, cx, cy + tile * 0.02);
}

function drawHotDryNoodles(cell) {
  const cx = cell.x * tile + tile / 2;
  const cy = cell.y * tile + tile / 2;

  ctx.fillStyle = "rgba(107, 57, 18, 0.22)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + tile * 0.25, tile * 0.32, tile * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fff7e7";
  ctx.beginPath();
  ctx.roundRect(cx - tile * 0.35, cy - tile * 0.18, tile * 0.7, tile * 0.42, 8);
  ctx.fill();

  ctx.strokeStyle = "#ff7a1a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - tile * 0.28, cy - tile * 0.14);
  ctx.quadraticCurveTo(cx, cy + tile * 0.06, cx + tile * 0.28, cy - tile * 0.14);
  ctx.stroke();

  ctx.strokeStyle = "#c7872d";
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    const offset = i * tile * 0.08;
    ctx.beginPath();
    ctx.moveTo(cx - tile * 0.2 + offset, cy - tile * 0.08);
    ctx.quadraticCurveTo(cx + offset, cy + tile * 0.08, cx + tile * 0.2 + offset, cy);
    ctx.stroke();
  }

  ctx.fillStyle = "#2f7f5f";
  ctx.beginPath();
  ctx.arc(cx + tile * 0.2, cy - tile * 0.04, tile * 0.05, 0, Math.PI * 2);
  ctx.arc(cx - tile * 0.05, cy - tile * 0.09, tile * 0.04, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#8b4a16";
  ctx.font = "8px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("热干面", cx, cy + tile * 0.19);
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
    if (index === 0 && state.mode === "leijun") {
      drawLeiJunHead(part);
      return;
    }

    const headColor = state.mode === "cafeteria" ? "#6a3b1d" : "#102e21";
    const bodyColor =
      state.mode === "leijun" ? "#ff6700" : state.mode === "cafeteria" ? "#2f7f5f" : "#245d3b";
    drawRoundedCell(part, index === 0 ? headColor : bodyColor, index === 0 ? 3 : 5);
  });
}

function drawLeiJunHead(cell) {
  const x = cell.x * tile + 2;
  const y = cell.y * tile + 2;
  const size = tile - 4;

  ctx.fillStyle = "#ff6700";
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 9);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, size - 4, size - 4, 8);
  ctx.clip();

  if (leijunHeadImage.complete && leijunHeadImage.naturalWidth > 0) {
    const sourceSize = Math.min(leijunHeadImage.naturalWidth, leijunHeadImage.naturalHeight);
    const sx = (leijunHeadImage.naturalWidth - sourceSize) / 2;
    const sy = (leijunHeadImage.naturalHeight - sourceSize) / 2;
    ctx.drawImage(leijunHeadImage, sx, sy, sourceSize, sourceSize, x + 2, y + 2, size - 4, size - 4);
  } else {
    ctx.fillStyle = "#fff1df";
    ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
    ctx.fillStyle = "#ff6700";
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("雷", x + size / 2, y + size / 2);
  }

  ctx.restore();

  ctx.strokeStyle = "#ff6700";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, size - 2, size - 2, 9);
  ctx.stroke();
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
ui.cafeteriaMode.addEventListener("click", () => switchMode("cafeteria"));
ui.leijunMode.addEventListener("click", () => switchMode("leijun"));

restart("basic");
