(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const highScoreEl = document.getElementById("high-score");
  const speedLevelEl = document.getElementById("speed-level");
  const statusLayerEl = document.getElementById("status-layer");
  const statusTitleEl = document.getElementById("status-title");
  const statusTextEl = document.getElementById("status-text");
  const startBtn = document.getElementById("start-btn");
  const pauseBtn = document.getElementById("pause-btn");
  const restartBtn = document.getElementById("restart-btn");
  const touchButtons = document.querySelectorAll(".touch-btn");

  const boardSize = 28;
  const cellSize = canvas.width / boardSize;
  const baseTickMs = 140;
  const minTickMs = 74;
  const ratScore = 20;
  const ratSpawnChance = 0.04;
  const storageKey = "aesthetic-snake-high-score";
  const storedHighScore = Number(localStorage.getItem(storageKey));
  const stars = Array.from({ length: 62 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    size: Math.random() * 1.6 + 0.35,
    phase: Math.random() * Math.PI * 2,
  }));

  const state = {
    snake: [],
    direction: { x: 1, y: 0 },
    queuedDirection: { x: 1, y: 0 },
    food: { x: 0, y: 0 },
    rat: null,
    particles: [],
    score: 0,
    highScore: Number.isFinite(storedHighScore) ? storedHighScore : 0,
    running: false,
    paused: false,
    gameOver: false,
    lastStepAt: 0,
    tickMs: baseTickMs,
  };

  function showStatus(title, body, visible) {
    statusTitleEl.textContent = title;
    statusTextEl.textContent = body;
    statusLayerEl.classList.toggle("hidden", !visible);
  }

  function syncHud() {
    scoreEl.textContent = String(state.score);
    highScoreEl.textContent = String(state.highScore);
    const speed = Math.max(1, Math.round((baseTickMs / state.tickMs) * 10) / 10);
    speedLevelEl.textContent = `${speed}x`;
  }

  function placeFood() {
    let x;
    let y;
    do {
      x = Math.floor(Math.random() * boardSize);
      y = Math.floor(Math.random() * boardSize);
    } while (
      state.snake.some((part) => part.x === x && part.y === y) ||
      (state.rat && state.rat.x === x && state.rat.y === y)
    );
    state.food = { x, y };
  }

  function getOpenCell() {
    const openCells = [];

    for (let x = 0; x < boardSize; x += 1) {
      for (let y = 0; y < boardSize; y += 1) {
        const occupiedBySnake = state.snake.some((part) => part.x === x && part.y === y);
        const occupiedByFood = state.food.x === x && state.food.y === y;
        const occupiedByRat = state.rat && state.rat.x === x && state.rat.y === y;

        if (!occupiedBySnake && !occupiedByFood && !occupiedByRat) {
          openCells.push({ x, y });
        }
      }
    }

    if (openCells.length === 0) {
      return null;
    }

    return openCells[Math.floor(Math.random() * openCells.length)];
  }

  function maybeSpawnRat() {
    if (state.rat || Math.random() >= ratSpawnChance) {
      return;
    }

    const nextRatCell = getOpenCell();
    if (!nextRatCell) {
      return;
    }

    state.rat = nextRatCell;
  }

  function resetGame() {
    const center = Math.floor(boardSize / 2);
    state.snake = [
      { x: center, y: center },
      { x: center - 1, y: center },
      { x: center - 2, y: center },
    ];
    state.direction = { x: 1, y: 0 };
    state.queuedDirection = { x: 1, y: 0 };
    state.score = 0;
    state.running = false;
    state.paused = false;
    state.gameOver = false;
    state.tickMs = baseTickMs;
    state.rat = null;
    state.particles = [];
    placeFood();
    syncHud();
    showStatus("Press Start", "Use arrows/WASD. Space toggles pause.", true);
    draw(performance.now());
  }

  function setDirection(next) {
    if (state.gameOver) {
      return;
    }

    const opposite = state.direction.x + next.x === 0 && state.direction.y + next.y === 0;
    if (!opposite) {
      state.queuedDirection = next;
    }
  }

  function spawnParticles(x, y, amount, hue) {
    for (let i = 0; i < amount; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.3 + Math.random() * 1.4;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.015 + Math.random() * 0.02,
        size: 1.4 + Math.random() * 3.8,
        hue: hue + Math.random() * 22,
      });
    }
  }

  function awardPoints(points) {
    state.score += points;
    if (state.score > state.highScore) {
      state.highScore = state.score;
      localStorage.setItem(storageKey, String(state.highScore));
    }

    if (state.tickMs > minTickMs) {
      state.tickMs -= 2;
    }

    const fx = state.food.x * cellSize + cellSize / 2;
    const fy = state.food.y * cellSize + cellSize / 2;
    spawnParticles(fx, fy, 20, 20);
    syncHud();
  }

  function growAndScore() {
    awardPoints(10);
  }

  function eatRat() {
    const rat = state.rat;
    if (!rat) {
      return;
    }

    const fx = rat.x * cellSize + cellSize / 2;
    const fy = rat.y * cellSize + cellSize / 2;
    state.rat = null;
    awardPoints(ratScore);
    spawnParticles(fx, fy, 26, 10);
  }

  function endGame() {
    state.running = false;
    state.gameOver = true;
    const head = state.snake[0];
    const fx = head.x * cellSize + cellSize / 2;
    const fy = head.y * cellSize + cellSize / 2;
    spawnParticles(fx, fy, 40, 355);
    showStatus("Run Ended", `Final score ${state.score}. Hit restart for another round.`, true);
  }

  function step() {
    state.direction = state.queuedDirection;
    const head = state.snake[0];
    const nextHead = {
      x: head.x + state.direction.x,
      y: head.y + state.direction.y,
    };

    const wallCollision =
      nextHead.x < 0 || nextHead.x >= boardSize || nextHead.y < 0 || nextHead.y >= boardSize;
    const bodyCollision = state.snake.some((part) => part.x === nextHead.x && part.y === nextHead.y);

    if (wallCollision || bodyCollision) {
      endGame();
      return;
    }

    state.snake.unshift(nextHead);

    const ateFood = nextHead.x === state.food.x && nextHead.y === state.food.y;
    if (ateFood) {
      growAndScore();
      placeFood();
      maybeSpawnRat();
      return;
    }

    const ateRat = state.rat && nextHead.x === state.rat.x && nextHead.y === state.rat.y;
    if (ateRat) {
      eatRat();
      maybeSpawnRat();
      return;
    }

    state.snake.pop();
    maybeSpawnRat();
  }

  function updateParticles() {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.98;
      p.vy *= 0.98;
      p.life -= p.decay;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
      }
    }
  }

  function drawBackground(time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, "#081425");
    gradient.addColorStop(0.55, "#12273f");
    gradient.addColorStop(1, "#1a2f3b");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (const star of stars) {
      const twinkle = 0.45 + Math.sin(time * 0.0018 + star.phase) * 0.35;
      ctx.fillStyle = `rgba(255, 248, 210, ${twinkle})`;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }

    ctx.strokeStyle = "rgba(163, 205, 231, 0.1)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= boardSize; i += 1) {
      const pos = i * cellSize;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, canvas.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(canvas.width, pos);
      ctx.stroke();
    }
  }

  function drawFood(time) {
    const x = state.food.x * cellSize + cellSize / 2;
    const y = state.food.y * cellSize + cellSize / 2;
    const pulse = 0.74 + Math.sin(time * 0.01) * 0.1;
    const petalRadius = cellSize * 0.23 * pulse;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.0014);

    for (let i = 0; i < 6; i += 1) {
      const angle = (Math.PI * 2 * i) / 6;
      ctx.fillStyle = "rgba(255, 158, 130, 0.9)";
      ctx.beginPath();
      ctx.ellipse(
        Math.cos(angle) * (cellSize * 0.18),
        Math.sin(angle) * (cellSize * 0.18),
        petalRadius,
        petalRadius * 0.62,
        angle,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    ctx.fillStyle = "#ffe39b";
    ctx.beginPath();
    ctx.arc(0, 0, cellSize * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawRat(time) {
    if (!state.rat) {
      return;
    }

    const x = state.rat.x * cellSize + cellSize / 2;
    const y = state.rat.y * cellSize + cellSize / 2;
    const bob = Math.sin(time * 0.012) * cellSize * 0.05;

    ctx.save();
    ctx.translate(x, y + bob);

    ctx.strokeStyle = "rgba(247, 211, 175, 0.9)";
    ctx.lineWidth = Math.max(1.5, cellSize * 0.08);
    ctx.beginPath();
    ctx.moveTo(cellSize * 0.08, cellSize * 0.04);
    ctx.quadraticCurveTo(cellSize * 0.4, cellSize * 0.18, cellSize * 0.52, -cellSize * 0.12);
    ctx.stroke();

    ctx.fillStyle = "#b7b0bf";
    ctx.beginPath();
    ctx.ellipse(0, 0, cellSize * 0.28, cellSize * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#d4ccd8";
    ctx.beginPath();
    ctx.arc(cellSize * 0.2, -cellSize * 0.02, cellSize * 0.14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f6b9cf";
    ctx.beginPath();
    ctx.arc(cellSize * 0.15, -cellSize * 0.16, cellSize * 0.05, 0, Math.PI * 2);
    ctx.arc(cellSize * 0.28, -cellSize * 0.13, cellSize * 0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#182437";
    ctx.beginPath();
    ctx.arc(cellSize * 0.24, -cellSize * 0.05, cellSize * 0.025, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ff8e8e";
    ctx.beginPath();
    ctx.arc(cellSize * 0.34, cellSize * 0.01, cellSize * 0.035, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawSnake(time) {
    state.snake.forEach((part, index) => {
      const x = part.x * cellSize;
      const y = part.y * cellSize;
      const light = Math.max(34, 66 - index * 1.8);
      const hue = 156 - Math.min(index * 2.2, 46);

      ctx.fillStyle = `hsl(${hue}, 72%, ${light}%)`;
      ctx.beginPath();
      ctx.roundRect(x + 1.2, y + 1.2, cellSize - 2.4, cellSize - 2.4, 6);
      ctx.fill();
    });

    const head = state.snake[0];
    const centerX = head.x * cellSize + cellSize / 2;
    const centerY = head.y * cellSize + cellSize / 2;

    const glow = 0.18 + Math.sin(time * 0.014) * 0.06;
    ctx.shadowBlur = 18;
    ctx.shadowColor = `rgba(141, 234, 203, ${0.45 + glow})`;
    ctx.fillStyle = "rgba(184, 248, 223, 0.45)";
    ctx.beginPath();
    ctx.roundRect(head.x * cellSize + 1.2, head.y * cellSize + 1.2, cellSize - 2.4, cellSize - 2.4, 6);
    ctx.fill();
    ctx.shadowBlur = 0;

    const eyeSize = Math.max(1.8, cellSize * 0.12);
    ctx.fillStyle = "#132336";
    if (state.direction.x !== 0) {
      const offset = state.direction.x > 0 ? 0.2 : -0.2;
      ctx.beginPath();
      ctx.arc(centerX + cellSize * offset, centerY - cellSize * 0.14, eyeSize, 0, Math.PI * 2);
      ctx.arc(centerX + cellSize * offset, centerY + cellSize * 0.14, eyeSize, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const offset = state.direction.y > 0 ? 0.2 : -0.2;
      ctx.beginPath();
      ctx.arc(centerX - cellSize * 0.14, centerY + cellSize * offset, eyeSize, 0, Math.PI * 2);
      ctx.arc(centerX + cellSize * 0.14, centerY + cellSize * offset, eyeSize, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles() {
    for (const p of state.particles) {
      ctx.fillStyle = `hsla(${p.hue}, 90%, 70%, ${p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw(time = 0) {
    drawBackground(time);
    drawFood(time);
    drawRat(time);
    drawSnake(time);
    drawParticles();
  }

  function gameLoop(now) {
    if (state.running && !state.paused && !state.gameOver && now - state.lastStepAt >= state.tickMs) {
      state.lastStepAt = now;
      step();
    }

    updateParticles();
    draw(now);
    requestAnimationFrame(gameLoop);
  }

  function startGame() {
    if (state.gameOver) {
      resetGame();
    }

    state.running = true;
    state.paused = false;
    state.lastStepAt = performance.now();
    showStatus("", "", false);
  }

  function pauseGame() {
    if (!state.running || state.gameOver) {
      return;
    }

    state.paused = !state.paused;
    showStatus("Paused", "Press pause again or hit space to continue.", state.paused);
  }

  function handleKeyDown(event) {
    const key = event.key.toLowerCase();

    const map = {
      arrowup: { x: 0, y: -1 },
      w: { x: 0, y: -1 },
      arrowdown: { x: 0, y: 1 },
      s: { x: 0, y: 1 },
      arrowleft: { x: -1, y: 0 },
      a: { x: -1, y: 0 },
      arrowright: { x: 1, y: 0 },
      d: { x: 1, y: 0 },
    };

    if (key === " ") {
      event.preventDefault();
      if (state.running) {
        pauseGame();
      } else {
        startGame();
      }
      return;
    }

    const direction = map[key];
    if (!direction) {
      return;
    }

    event.preventDefault();

    if (!state.running && !state.gameOver) {
      startGame();
    }

    setDirection(direction);
  }

  startBtn.addEventListener("click", startGame);
  pauseBtn.addEventListener("click", pauseGame);
  restartBtn.addEventListener("click", resetGame);

  touchButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const dir = btn.dataset.direction;
      const map = {
        up: { x: 0, y: -1 },
        down: { x: 0, y: 1 },
        left: { x: -1, y: 0 },
        right: { x: 1, y: 0 },
      };

      if (!state.running && !state.gameOver) {
        startGame();
      }

      setDirection(map[dir]);
    });
  });

  window.addEventListener("keydown", handleKeyDown);

  resetGame();
  requestAnimationFrame(gameLoop);
})();
