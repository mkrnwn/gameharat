/**
 * Snake Game Engine (Canvas + Smooth Curved Fixed-Timestep Classic Logic)
 * -----------------------------------------------------------------------
 * Supports:
 * - Difficulty presets: Easy (+1 pt), Medium (+2 pts), Hard (+3 pts)
 * - Arena modes: Classic (solid walls) & Portal (wrap-around walls, self-collision only)
 * - Smooth rounded corner Bezier rendering & enlarged circular character head
 */
(function (global) {
  'use strict';

  const ns = (global.NeonSnake = global.NeonSnake || {});

  const GRID_SIZE = 16;

  const DIFFICULTIES = Object.freeze({
    easy: {
      id: 'easy',
      label: 'Easy',
      baseTickMs: 195,
      speedStepMs: 2.0,
      minTickMs: 112,
      pointsPerFood: 1
    },
    medium: {
      id: 'medium',
      label: 'Medium',
      baseTickMs: 148,
      speedStepMs: 2.4,
      minTickMs: 78,
      pointsPerFood: 2
    },
    hard: {
      id: 'hard',
      label: 'Hard',
      baseTickMs: 108,
      speedStepMs: 2.4,
      minTickMs: 56,
      pointsPerFood: 3
    }
  });

  const ARENA_MODES = Object.freeze({
    classic: {
      id: 'classic',
      label: 'Classic Wall'
    },
    portal: {
      id: 'portal',
      label: 'Portal Wrap'
    }
  });

  const DIRECTIONS = Object.freeze({
    UP: { x: 0, y: -1, angle: -Math.PI / 2 },
    DOWN: { x: 0, y: 1, angle: Math.PI / 2 },
    LEFT: { x: -1, y: 0, angle: Math.PI },
    RIGHT: { x: 1, y: 0, angle: 0 }
  });

  const OPPOSITE = Object.freeze({
    UP: 'DOWN',
    DOWN: 'UP',
    LEFT: 'RIGHT',
    RIGHT: 'LEFT'
  });

  function wrapDelta(from, to) {
    const raw = to - from;
    if (raw > 1) return -1;
    if (raw < -1) return 1;
    return raw;
  }

  function interpolateGridPoint(prev, curr, alpha) {
    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;

    // Normal adjacent step
    if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
      return {
        x: prev.x + dx * alpha,
        y: prev.y + dy * alpha
      };
    }

    // Wrap-around portal step: smoothly exit old edge, then enter opposite edge
    const stepX = wrapDelta(prev.x, curr.x);
    const stepY = wrapDelta(prev.y, curr.y);
    if (alpha < 0.5) {
      return {
        x: prev.x + stepX * alpha,
        y: prev.y + stepY * alpha
      };
    }
    return {
      x: curr.x - stepX * (1 - alpha),
      y: curr.y - stepY * (1 - alpha)
    };
  }

  class SnakeGame {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.callbacks = callbacks;

      this.logicalSize = 400;
      this.dpr = 1;

      this.difficulty = DIFFICULTIES.medium;
      this.arenaMode = ARENA_MODES.classic;

      const list = ns.CHARACTERS || [];
      this.character = list[0] || {
        id: 'char-1',
        name: 'Snake',
        image: '',
        focalX: 0.5,
        focalY: 0.35,
        zoom: 1.4,
        colors: {
          primary: '#38bdf8',
          secondary: '#2563eb',
          glow: 'rgba(56, 189, 248, 0.55)',
          accent: '#bae6fd'
        }
      };

      this.imageCache = new Map();
      this.preloadCharacterImages();

      this.snake = [];
      this.prevSnake = [];
      this.direction = 'RIGHT';
      this.inputQueue = [];
      this.food = { x: 12, y: 8 };
      this.grewThisTick = false;

      this.score = 0;
      this.foodEaten = 0;
      this.tickInterval = this.difficulty.baseTickMs;
      this.accumulator = 0;
      this.lastFrameTime = 0;
      this.rafId = null;

      this.isRunning = false;
      this.isPaused = false;
      this.isGameOver = false;

      this.particles = [];
      this.floatingTexts = [];
      this.animClock = 0;

      this.resize();
    }

    setDifficulty(difficultyId) {
      this.difficulty = DIFFICULTIES[difficultyId] || DIFFICULTIES.medium;
      if (!this.isRunning) {
        this.tickInterval = this.difficulty.baseTickMs;
      }
    }

    setArenaMode(modeId) {
      this.arenaMode = ARENA_MODES[modeId] || ARENA_MODES.classic;
      if (!this.isRunning && this.snake.length > 0) {
        this.render(1);
      }
    }

    preloadCharacterImages() {
      const list = ns.CHARACTERS || [];
      for (const char of list) {
        if (this.imageCache.has(char.id)) continue;
        const img = new global.Image();
        img.decoding = 'async';
        img.onload = () => {
          if (!this.isRunning && this.snake.length > 0) {
            this.render(1);
          }
        };
        img.src = char.image;
        this.imageCache.set(char.id, img);
      }
    }

    setCharacter(characterOrId) {
      const getChar = ns.getCharacterById;
      this.character =
        typeof characterOrId === 'string' && getChar
          ? getChar(characterOrId)
          : characterOrId || this.character;

      if (this.character && !this.imageCache.has(this.character.id) && this.character.image) {
        const img = new global.Image();
        img.src = this.character.image;
        this.imageCache.set(this.character.id, img);
      }
      if (!this.isRunning && this.snake.length > 0) {
        this.render(1);
      }
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const size = Math.max(240, Math.floor(rect.width || 400));
      this.dpr = Math.min(global.devicePixelRatio || 1, 2.5);
      this.logicalSize = size;

      const pixelSize = Math.floor(size * this.dpr);
      if (this.canvas.width !== pixelSize || this.canvas.height !== pixelSize) {
        this.canvas.width = pixelSize;
        this.canvas.height = pixelSize;
      }

      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (!this.isRunning && this.snake.length > 0) {
        this.render(1);
      }
    }

    prepareRound() {
      this.stopLoop();
      const midY = Math.floor(GRID_SIZE / 2);
      const startX = Math.floor(GRID_SIZE / 2) - 1;
      this.snake = [
        { x: startX, y: midY },
        { x: startX - 1, y: midY },
        { x: startX - 2, y: midY }
      ];
      this.prevSnake = this.snake.map((seg) => ({ ...seg }));
      this.direction = 'RIGHT';
      this.inputQueue = [];
      this.grewThisTick = false;

      this.score = 0;
      this.foodEaten = 0;
      this.tickInterval = this.difficulty.baseTickMs;
      this.accumulator = 0;
      this.particles = [];
      this.floatingTexts = [];
      this.isRunning = false;
      this.isPaused = false;
      this.isGameOver = false;

      this.spawnFood();
      this.emitScore();
      this.render(1);
    }

    start() {
      if (this.isRunning) return;
      this.isRunning = true;
      this.isPaused = false;
      this.isGameOver = false;
      this.accumulator = 0;
      this.lastFrameTime = performance.now();
      this.scheduleNextFrame();
    }

    pause() {
      if (!this.isRunning || this.isPaused) return;
      this.isPaused = true;
      this.stopLoop();
      this.render(Math.min(1, this.accumulator / this.tickInterval));
    }

    resume() {
      if (!this.isRunning || !this.isPaused || this.isGameOver) return;
      this.isPaused = false;
      this.lastFrameTime = performance.now();
      this.scheduleNextFrame();
    }

    stop() {
      this.isRunning = false;
      this.isPaused = false;
      this.stopLoop();
    }

    stopLoop() {
      if (this.rafId !== null) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    scheduleNextFrame() {
      this.stopLoop();
      this.rafId = global.requestAnimationFrame((now) => this.loop(now));
    }

    queueDirection(nextDir) {
      if (!DIRECTIONS[nextDir]) return false;
      if (this.isPaused || this.isGameOver) return false;

      const effectiveLast =
        this.inputQueue.length > 0 ? this.inputQueue[this.inputQueue.length - 1] : this.direction;

      if (nextDir === effectiveLast || OPPOSITE[effectiveLast] === nextDir) {
        return false;
      }

      if (this.inputQueue.length < 3) {
        this.inputQueue.push(nextDir);
        return true;
      }
      return false;
    }

    loop(now) {
      if (!this.isRunning || this.isPaused) return;

      const rawDelta = now - this.lastFrameTime;
      this.lastFrameTime = now;
      const dt = Math.min(Math.max(rawDelta, 0), 220);

      this.animClock += dt;
      this.accumulator += dt;
      this.updateEffects(dt);

      while (this.accumulator >= this.tickInterval && this.isRunning && !this.isGameOver) {
        this.accumulator -= this.tickInterval;
        this.stepLogic();
      }

      if (this.isGameOver) {
        this.render(1);
        return;
      }

      const alpha = Math.min(1, this.accumulator / this.tickInterval);
      this.render(alpha);

      if (this.isRunning && !this.isPaused) {
        this.rafId = global.requestAnimationFrame((ts) => this.loop(ts));
      }
    }

    stepLogic() {
      if (this.inputQueue.length > 0) {
        this.direction = this.inputQueue.shift();
      }

      const vec = DIRECTIONS[this.direction];
      const head = this.snake[0];
      let nextX = head.x + vec.x;
      let nextY = head.y + vec.y;

      if (this.arenaMode.id === 'portal') {
        nextX = (nextX + GRID_SIZE) % GRID_SIZE;
        nextY = (nextY + GRID_SIZE) % GRID_SIZE;
      } else if (nextX < 0 || nextX >= GRID_SIZE || nextY < 0 || nextY >= GRID_SIZE) {
        this.triggerGameOver();
        return;
      }

      const nextHead = { x: nextX, y: nextY };
      const willEat = nextHead.x === this.food.x && nextHead.y === this.food.y;

      // Self collision (tail vacates its cell when not eating on this tick)
      const bodyEnd = willEat ? this.snake.length : this.snake.length - 1;
      for (let i = 0; i < bodyEnd; i++) {
        if (this.snake[i].x === nextHead.x && this.snake[i].y === nextHead.y) {
          this.triggerGameOver();
          return;
        }
      }

      this.prevSnake = this.snake.map((seg) => ({ ...seg }));
      this.snake.unshift(nextHead);

      if (willEat) {
        const pts = this.difficulty.pointsPerFood;
        this.grewThisTick = true;
        this.foodEaten += 1;
        this.score += pts;
        this.tickInterval = Math.max(
          this.difficulty.minTickMs,
          this.difficulty.baseTickMs - this.foodEaten * this.difficulty.speedStepMs
        );
        this.spawnEatEffects(nextHead.x, nextHead.y, pts);
        this.spawnFood();
        this.emitScore();
        if (typeof this.callbacks.onEat === 'function') {
          this.callbacks.onEat(this.score);
        }
      } else {
        this.grewThisTick = false;
        this.snake.pop();
      }
    }

    triggerGameOver() {
      this.isGameOver = true;
      this.isRunning = false;
      this.stopLoop();
      if (typeof this.callbacks.onGameOver === 'function') {
        this.callbacks.onGameOver(this.score);
      }
    }

    spawnFood() {
      const occupied = new Set(this.snake.map((seg) => `${seg.x},${seg.y}`));
      const freeCells = [];
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          if (!occupied.has(`${x},${y}`)) {
            freeCells.push({ x, y });
          }
        }
      }

      if (freeCells.length === 0) {
        this.triggerGameOver();
        return;
      }

      const index = Math.floor(Math.random() * freeCells.length);
      this.food = freeCells[index];
    }

    emitScore() {
      if (typeof this.callbacks.onScoreChange === 'function') {
        const multiplier = (this.difficulty.baseTickMs / this.tickInterval).toFixed(1);
        this.callbacks.onScoreChange({
          score: this.score,
          speedMultiplier: `${multiplier}x`
        });
      }
    }

    spawnEatEffects(gridX, gridY, pointsAdded) {
      const cell = this.logicalSize / GRID_SIZE;
      const cx = (gridX + 0.5) * cell;
      const cy = (gridY + 0.5) * cell;
      const { primary, accent } = this.character.colors;

      for (let i = 0; i < 12; i++) {
        const angle = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.35;
        const speed = (1.6 + Math.random() * 2.4) * (cell * 0.08);
        this.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: Math.max(2, cell * (0.1 + Math.random() * 0.08)),
          color: i % 2 === 0 ? primary : accent,
          life: 0,
          maxLife: 380 + Math.random() * 140
        });
      }

      this.floatingTexts.push({
        x: cx,
        y: cy - cell * 0.25,
        text: `+${pointsAdded}`,
        life: 0,
        maxLife: 560,
        color: accent
      });
    }

    updateEffects(dt) {
      const stepFactor = dt / 16.67;
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * stepFactor;
        p.y += p.vy * stepFactor;
        p.vx *= 0.94;
        p.vy *= 0.94;
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.life += dt;
        if (ft.life >= ft.maxLife) {
          this.floatingTexts.splice(i, 1);
          continue;
        }
        ft.y -= 0.65 * stepFactor;
      }
    }

    // ==================== RENDERING ====================

    render(alpha = 1) {
      const ctx = this.ctx;
      const size = this.logicalSize;
      const cell = size / GRID_SIZE;

      ctx.clearRect(0, 0, size, size);
      this.drawBoard(ctx, size, cell);
      this.drawFood(ctx, cell);
      this.drawSnake(ctx, cell, alpha);
      this.drawEffects(ctx, cell);
    }

    drawBoard(ctx, size, cell) {
      const bgGrad = ctx.createLinearGradient(0, 0, size, size);
      bgGrad.addColorStop(0, '#091024');
      bgGrad.addColorStop(1, '#0d1733');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, size, size);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          if ((x + y) % 2 === 0) {
            ctx.fillRect(x * cell, y * cell, cell, cell);
          }
        }
      }

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < GRID_SIZE; i++) {
        const pos = Math.round(i * cell) + 0.5;
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, size);
        ctx.moveTo(0, pos);
        ctx.lineTo(size, pos);
      }
      ctx.stroke();

      // Subtle glowing portal edge indicator in Portal Wrap mode
      if (this.arenaMode.id === 'portal') {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -(this.animClock * 0.02);
        ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
        ctx.restore();
      }
    }

    drawFood(ctx, cell) {
      const cx = (this.food.x + 0.5) * cell;
      const cy = (this.food.y + 0.5) * cell;
      const pulse = 1 + Math.sin(this.animClock * 0.007) * 0.1;
      const radius = cell * 0.34 * pulse;

      const halo = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, cell * 0.72);
      halo.addColorStop(0, 'rgba(255, 92, 138, 0.52)');
      halo.addColorStop(0.55, 'rgba(251, 146, 60, 0.18)');
      halo.addColorStop(1, 'rgba(255, 92, 138, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.72, 0, Math.PI * 2);
      ctx.fill();

      const orbGrad = ctx.createRadialGradient(
        cx - radius * 0.3,
        cy - radius * 0.3,
        radius * 0.12,
        cx,
        cy,
        radius
      );
      orbGrad.addColorStop(0, '#ffe4e6');
      orbGrad.addColorStop(0.35, '#ff5c8a');
      orbGrad.addColorStop(1, '#e11d48');

      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(cx - radius * 0.28, cy - radius * 0.3, radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }

    /**
     * Splits the snake into contiguous visual chains (handling Portal edge wraps)
     * while preserving every corner joint so turns never snap or flicker.
     */
    getVisualChains(alpha) {
      if (this.snake.length === 0) return [];

      const rawPts = [];
      const prevHead = this.prevSnake[0] || this.snake[0];
      const head = this.snake[0];
      rawPts.push(interpolateGridPoint(prevHead, head, alpha));

      // Include ALL intermediate joints including snake[length - 1] so corners
      // stay anchored until the tail completely slides past them.
      for (let i = 1; i < this.snake.length; i++) {
        rawPts.push({ x: this.snake[i].x, y: this.snake[i].y });
      }

      if (this.snake.length > 1 && !this.grewThisTick) {
        const lastIdx = this.snake.length - 1;
        const tail = this.snake[lastIdx];
        const prevTail = this.prevSnake[lastIdx] || tail;
        rawPts.push(interpolateGridPoint(prevTail, tail, alpha));
      }

      // Deduplicate consecutive near-identical points (e.g. at alpha = 0 or 1)
      const gridPts = [rawPts[0]];
      for (let i = 1; i < rawPts.length; i++) {
        const prev = gridPts[gridPts.length - 1];
        const curr = rawPts[i];
        if (Math.abs(curr.x - prev.x) > 0.001 || Math.abs(curr.y - prev.y) > 0.001) {
          gridPts.push(curr);
        }
      }

      // Split into contiguous sub-chains whenever a segment wraps across a board edge
      const halfGrid = GRID_SIZE * 0.5;
      const chains = [];
      let current = [gridPts[0]];

      for (let i = 1; i < gridPts.length; i++) {
        const a = gridPts[i - 1];
        const b = gridPts[i];
        const distX = Math.abs(a.x - b.x);
        const distY = Math.abs(a.y - b.y);

        if (distX > 1.5 || distY > 1.5) {
          const exitX = distX > 1.5 ? (a.x < halfGrid ? -0.5 : GRID_SIZE - 0.5) : a.x;
          const exitY = distY > 1.5 ? (a.y < halfGrid ? -0.5 : GRID_SIZE - 0.5) : a.y;
          current.push({ x: exitX, y: exitY });
          chains.push(current);

          const enterX = distX > 1.5 ? (b.x < halfGrid ? -0.5 : GRID_SIZE - 0.5) : b.x;
          const enterY = distY > 1.5 ? (b.y < halfGrid ? -0.5 : GRID_SIZE - 0.5) : b.y;
          current = [{ x: enterX, y: enterY }, b];
        } else {
          current.push(b);
        }
      }
      chains.push(current);
      return chains;
    }

    traceSmoothChain(ctx, pts) {
      if (pts.length === 0) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);

      if (pts.length === 1) {
        ctx.lineTo(pts[0].x + 0.01, pts[0].y + 0.01);
        return;
      }

      if (pts.length === 2) {
        ctx.lineTo(pts[1].x, pts[1].y);
        return;
      }

      const firstMid = {
        x: (pts[0].x + pts[1].x) * 0.5,
        y: (pts[0].y + pts[1].y) * 0.5
      };
      ctx.lineTo(firstMid.x, firstMid.y);

      for (let i = 1; i < pts.length - 1; i++) {
        const midNext = {
          x: (pts[i].x + pts[i + 1].x) * 0.5,
          y: (pts[i].y + pts[i + 1].y) * 0.5
        };
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midNext.x, midNext.y);
      }

      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
    }

    drawSnake(ctx, cell, alpha) {
      const chains = this.getVisualChains(alpha);
      if (chains.length === 0) return;

      const size = this.logicalSize;
      const toPx = (p) => ({
        x: (p.x + 0.5) * cell,
        y: (p.y + 0.5) * cell
      });

      const pixelChains = chains.map((c) => c.map(toPx));
      const { primary, secondary, glow } = this.character.colors;
      const bodyWidth = cell * 0.72;

      // Clip snake rendering cleanly inside the board bounds
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, size, size);
      ctx.clip();

      for (const pts of pixelChains) {
        if (pts.length === 0) continue;
        const startPx = pts[0];
        const endPx = pts[pts.length - 1];
        const span = Math.hypot(endPx.x - startPx.x, endPx.y - startPx.y);

        // Outer neon aura
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = glow;
        ctx.shadowBlur = cell * 0.55;
        ctx.strokeStyle = secondary;
        ctx.lineWidth = bodyWidth;
        this.traceSmoothChain(ctx, pts);
        ctx.stroke();
        ctx.restore();

        // Main smooth gradient snake body (guard against zero-length gradients)
        let bodyFill = primary;
        if (span >= 2) {
          const bodyGrad = ctx.createLinearGradient(startPx.x, startPx.y, endPx.x, endPx.y);
          bodyGrad.addColorStop(0, primary);
          bodyGrad.addColorStop(1, secondary);
          bodyFill = bodyGrad;
        }

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = bodyFill;
        ctx.lineWidth = bodyWidth;
        this.traceSmoothChain(ctx, pts);
        ctx.stroke();

        // Glossy inner highlight stripe
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = bodyWidth * 0.24;
        this.traceSmoothChain(ctx, pts);
        ctx.stroke();
        ctx.restore();
      }

      // Enlarged circular character head (mirrored seamlessly across portal edges)
      const headPx = pixelChains[0][0];
      const headRadius = cell * 0.76;
      this.drawCharacterHead(ctx, headPx, cell);

      if (this.arenaMode.id === 'portal') {
        const margin = headRadius + cell * 0.25;
        const offsets = [0];
        if (headPx.x < margin) offsets.push(size);
        else if (headPx.x > size - margin) offsets.push(-size);

        const yOffsets = [0];
        if (headPx.y < margin) yOffsets.push(size);
        else if (headPx.y > size - margin) yOffsets.push(-size);

        for (const ox of offsets) {
          for (const oy of yOffsets) {
            if (ox === 0 && oy === 0) continue;
            this.drawCharacterHead(ctx, { x: headPx.x + ox, y: headPx.y + oy }, cell);
          }
        }
      }

      ctx.restore();
    }

    drawCharacterHead(ctx, headPx, cell) {
      const radius = cell * 0.76;
      const { primary, glow, accent } = this.character.colors;
      const img = this.imageCache.get(this.character.id);
      const dirInfo = DIRECTIONS[this.direction];

      // Direction indicator chevron right outside the circular portrait
      ctx.save();
      ctx.translate(headPx.x, headPx.y);
      ctx.rotate(dirInfo.angle);
      ctx.fillStyle = accent;
      ctx.shadowColor = glow;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(radius + cell * 0.16, 0);
      ctx.lineTo(radius - cell * 0.04, -cell * 0.14);
      ctx.lineTo(radius - cell * 0.04, cell * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Circular head glow & base
      ctx.save();
      ctx.shadowColor = glow;
      ctx.shadowBlur = cell * 0.6;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(headPx.x, headPx.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Clip to circle and draw enlarged portrait without distortion
      ctx.save();
      ctx.beginPath();
      ctx.arc(headPx.x, headPx.y, radius, 0, Math.PI * 2);
      ctx.clip();

      if (img && img.complete && img.naturalWidth > 0) {
        const iw = img.naturalWidth;
        const ih = img.naturalHeight;
        const d = radius * 2;
        const zoom = this.character.zoom || 1.3;
        const scale = Math.max(d / iw, d / ih) * zoom;
        const dw = iw * scale;
        const dh = ih * scale;

        const fx = this.character.focalX ?? 0.5;
        const fy = this.character.focalY ?? 0.35;

        const rawX = headPx.x - dw * fx;
        const rawY = headPx.y - dh * fy;

        const drawX = Math.min(headPx.x - radius, Math.max(headPx.x + radius - dw, rawX));
        const drawY = Math.min(headPx.y - radius, Math.max(headPx.y + radius - dh, rawY));

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, drawX, drawY, dw, dh);
      } else {
        ctx.fillStyle = primary;
        ctx.fillRect(headPx.x - radius, headPx.y - radius, radius * 2, radius * 2);
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${Math.round(radius)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.character.name.charAt(0).toUpperCase(), headPx.x, headPx.y);
      }
      ctx.restore();

      // Thin crisp framing ring so portrait remains maximally visible
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, cell * 0.065);
      ctx.beginPath();
      ctx.arc(headPx.x, headPx.y, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = primary;
      ctx.lineWidth = Math.max(1.1, cell * 0.04);
      ctx.beginPath();
      ctx.arc(headPx.x, headPx.y, radius + Math.max(1, cell * 0.03), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawEffects(ctx, cell) {
      for (const p of this.particles) {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const ft of this.floatingTexts) {
        const alpha = Math.max(0, 1 - ft.life / ft.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = ft.color;
        ctx.font = `800 ${Math.max(13, Math.round(cell * 0.62))}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.7)';
        ctx.shadowBlur = 4;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }
  }

  ns.GRID_SIZE = GRID_SIZE;
  ns.DIFFICULTIES = DIFFICULTIES;
  ns.ARENA_MODES = ARENA_MODES;
  ns.DIRECTIONS = DIRECTIONS;
  ns.SnakeGame = SnakeGame;
})(window);
