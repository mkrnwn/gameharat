/**
 * Main Application Controller
 * ---------------------------
 * Coordinates UI states (Menu, Character Selection, Countdown, Playing,
 * Paused, Game Over), difficulty & arena mode settings, input handling
 * (Keyboard, D-Pad, Swipe), audio, and LocalStorage persistence.
 */
(function (global) {
  'use strict';

  const ns = (global.NeonSnake = global.NeonSnake || {});
  const { CHARACTERS, getCharacterById, storage, audio, SnakeGame, DIFFICULTIES, ARENA_MODES } = ns;

  const STATES = Object.freeze({
    MENU: 'MENU',
    CHARACTERS: 'CHARACTERS',
    COUNTDOWN: 'COUNTDOWN',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    GAMEOVER: 'GAMEOVER'
  });

  const KEY_TO_DIRECTION = Object.freeze({
    ArrowUp: 'UP',
    KeyW: 'UP',
    ArrowDown: 'DOWN',
    KeyS: 'DOWN',
    ArrowLeft: 'LEFT',
    KeyA: 'LEFT',
    ArrowRight: 'RIGHT',
    KeyD: 'RIGHT'
  });

  // ==================== DOM REFERENCES ====================

  const screens = {
    menu: document.getElementById('screen-menu'),
    characters: document.getElementById('screen-characters'),
    game: document.getElementById('screen-game')
  };

  const overlays = {
    countdown: document.getElementById('overlay-countdown'),
    paused: document.getElementById('overlay-paused'),
    gameover: document.getElementById('overlay-gameover')
  };

  const els = {
    menuBestLabel: document.getElementById('menu-best-label'),
    menuBestScore: document.getElementById('menu-best-score'),
    menuLastScore: document.getElementById('menu-last-score'),
    menuCharImg: document.getElementById('menu-char-img'),
    menuCharName: document.getElementById('menu-char-name'),
    menuMusicBtn: document.getElementById('btn-menu-music'),
    menuMusicStatus: document.getElementById('menu-music-status'),
    menuSfxBtn: document.getElementById('btn-menu-sfx'),
    menuSfxStatus: document.getElementById('menu-sfx-status'),
    difficultyBtns: document.querySelectorAll('.seg-btn[data-difficulty]'),
    modeBtns: document.querySelectorAll('.seg-btn[data-mode]'),

    charGrid: document.getElementById('character-grid'),
    charPreviewImg: document.getElementById('char-preview-img'),
    charPreviewName: document.getElementById('char-preview-name'),

    boardFrame: document.getElementById('board-frame'),
    canvas: document.getElementById('game-canvas'),
    hudCharImg: document.getElementById('hud-char-img'),
    hudScore: document.getElementById('hud-score'),
    hudBest: document.getElementById('hud-best'),
    hudModeLabel: document.getElementById('hud-mode-label'),
    hudSpeed: document.getElementById('hud-speed'),
    hudMusicBtn: document.getElementById('btn-hud-music'),
    hudSfxBtn: document.getElementById('btn-hud-sfx'),
    pauseBtn: document.getElementById('btn-pause'),

    countdownCharImg: document.getElementById('countdown-char-img'),
    countdownValue: document.getElementById('countdown-value'),
    countdownModePill: document.getElementById('countdown-mode-pill'),
    pauseMusicBtn: document.getElementById('btn-pause-music'),
    pauseMusicStatus: document.getElementById('pause-music-status'),
    pauseSfxBtn: document.getElementById('btn-pause-sfx'),
    pauseSfxStatus: document.getElementById('pause-sfx-status'),

    goRecordBadge: document.getElementById('gameover-record-badge'),
    goFinalScore: document.getElementById('go-final-score'),
    goBestScore: document.getElementById('go-best-score'),
    goLastScore: document.getElementById('go-last-score')
  };

  // ==================== STATE ====================

  let appState = STATES.MENU;
  let persisted = storage.getState();
  let pendingCharacterId = persisted.selectedCharacterId;
  let countdownTimerId = null;

  const game = new SnakeGame(els.canvas, {
    onScoreChange: ({ score, speedMultiplier }) => {
      els.hudScore.textContent = String(score);
      els.hudSpeed.textContent = speedMultiplier;
      const diffStats = storage.getDifficultyStats(persisted.difficulty);
      els.hudBest.textContent = String(Math.max(diffStats.bestScore, score));
    },
    onEat: () => {
      audio.playEat();
    },
    onGameOver: (finalScore) => {
      handleGameOver(finalScore);
    }
  });

  // ==================== INITIALIZATION ====================

  function init() {
    audio.configure({
      musicEnabled: persisted.musicEnabled,
      sfxEnabled: persisted.sfxEnabled
    });

    applyCharacterTheme(getCharacterById(persisted.selectedCharacterId));
    applyGameSettings();
    renderCharacterCards();
    syncAllUI();
    bindEvents();
    showScreen(STATES.MENU);
  }

  function applyPortraitVars(imgEl, char) {
    imgEl.src = char.image;
    imgEl.alt = char.name;
    imgEl.style.setProperty('--focal-x', String(char.focalX ?? 0.5));
    imgEl.style.setProperty('--focal-y', String(char.focalY ?? 0.32));
    imgEl.style.setProperty('--img-zoom', String(char.zoom ?? 1.3));
  }

  function applyCharacterTheme(char) {
    const root = document.documentElement;
    root.style.setProperty('--theme-primary', char.colors.primary);
    root.style.setProperty('--theme-secondary', char.colors.secondary);
    root.style.setProperty('--theme-glow', char.colors.glow);
    game.setCharacter(char);
  }

  function applyGameSettings() {
    persisted = storage.getState();
    game.setDifficulty(persisted.difficulty);
    game.setArenaMode(persisted.arenaMode);
    els.boardFrame.classList.toggle('is-portal', persisted.arenaMode === 'portal');
  }

  function syncAllUI() {
    persisted = storage.getState();
    const activeChar = getCharacterById(persisted.selectedCharacterId);
    const previewChar = getCharacterById(pendingCharacterId);
    const diffCfg = DIFFICULTIES[persisted.difficulty] || DIFFICULTIES.medium;
    const modeCfg = ARENA_MODES[persisted.arenaMode] || ARENA_MODES.classic;
    const diffStats = storage.getDifficultyStats(persisted.difficulty);

    // Difficulty & Mode Buttons
    els.difficultyBtns.forEach((btn) => {
      const isSelected = btn.dataset.difficulty === persisted.difficulty;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-checked', String(isSelected));
    });

    els.modeBtns.forEach((btn) => {
      const isSelected = btn.dataset.mode === persisted.arenaMode;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-checked', String(isSelected));
    });

    els.menuBestLabel.textContent = `BEST (${diffCfg.label.toUpperCase()})`;
    els.menuBestScore.textContent = String(diffStats.bestScore);
    els.menuLastScore.textContent =
      diffStats.lastScore !== null ? String(diffStats.lastScore) : '—';
    els.hudBest.textContent = String(diffStats.bestScore);
    els.hudModeLabel.textContent = `${diffCfg.label.toUpperCase()} +${diffCfg.pointsPerFood}`;
    els.countdownModePill.textContent = `${diffCfg.label} (+${diffCfg.pointsPerFood} pt) · ${modeCfg.label}`;

    applyPortraitVars(els.menuCharImg, activeChar);
    els.menuCharName.textContent = activeChar.name;

    applyPortraitVars(els.hudCharImg, activeChar);
    applyPortraitVars(els.countdownCharImg, activeChar);

    applyPortraitVars(els.charPreviewImg, previewChar);
    els.charPreviewName.textContent = previewChar.name;

    const musicOn = persisted.musicEnabled;
    const sfxOn = persisted.sfxEnabled;

    els.menuMusicBtn.classList.toggle('is-on', musicOn);
    els.menuMusicBtn.setAttribute('aria-pressed', String(musicOn));
    els.menuMusicStatus.textContent = musicOn ? 'ON' : 'OFF';

    els.menuSfxBtn.classList.toggle('is-on', sfxOn);
    els.menuSfxBtn.setAttribute('aria-pressed', String(sfxOn));
    els.menuSfxStatus.textContent = sfxOn ? 'ON' : 'OFF';

    els.pauseMusicBtn.classList.toggle('is-on', musicOn);
    els.pauseMusicStatus.textContent = musicOn ? 'ON' : 'OFF';

    els.pauseSfxBtn.classList.toggle('is-on', sfxOn);
    els.pauseSfxStatus.textContent = sfxOn ? 'ON' : 'OFF';

    els.hudMusicBtn.classList.toggle('is-muted', !musicOn);
    els.hudMusicBtn.setAttribute('aria-pressed', String(musicOn));

    els.hudSfxBtn.classList.toggle('is-muted', !sfxOn);
    els.hudSfxBtn.setAttribute('aria-pressed', String(sfxOn));

    const cards = els.charGrid.querySelectorAll('.char-card');
    cards.forEach((card) => {
      const isSel = card.dataset.charId === pendingCharacterId;
      card.classList.toggle('is-selected', isSel);
      card.setAttribute('aria-checked', String(isSel));
    });
  }

  function renderCharacterCards() {
    els.charGrid.innerHTML = '';

    for (const char of CHARACTERS) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'char-card';
      card.dataset.charId = char.id;
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', String(char.id === pendingCharacterId));
      card.style.setProperty('--card-accent', char.colors.primary);
      card.style.setProperty('--card-glow', char.colors.glow);

      const check = document.createElement('span');
      check.className = 'char-card-check';
      check.textContent = '✓';

      const avatarWrap = document.createElement('div');
      avatarWrap.className = 'char-card-avatar';

      const img = document.createElement('img');
      applyPortraitVars(img, char);
      img.loading = 'lazy';
      avatarWrap.appendChild(img);

      const name = document.createElement('span');
      name.className = 'char-card-name';
      name.textContent = char.name;

      const tagline = document.createElement('span');
      tagline.className = 'char-card-tagline';
      tagline.textContent = char.tagline;

      card.append(check, avatarWrap, name, tagline);
      card.addEventListener('click', () => {
        audio.unlockAndStartMusic();
        audio.playClick();
        pendingCharacterId = char.id;
        applyCharacterTheme(char);
        syncAllUI();
      });

      els.charGrid.appendChild(card);
    }
  }

  // ==================== SCREEN & STATE TRANSITIONS ====================

  function clearCountdownTimer() {
    if (countdownTimerId !== null) {
      clearTimeout(countdownTimerId);
      countdownTimerId = null;
    }
  }

  function hideAllOverlays() {
    overlays.countdown.hidden = true;
    overlays.paused.hidden = true;
    overlays.gameover.hidden = true;
  }

  function showScreen(targetState) {
    appState = targetState;
    const inGameView =
      targetState === STATES.COUNTDOWN ||
      targetState === STATES.PLAYING ||
      targetState === STATES.PAUSED ||
      targetState === STATES.GAMEOVER;

    screens.menu.hidden = targetState !== STATES.MENU;
    screens.characters.hidden = targetState !== STATES.CHARACTERS;
    screens.game.hidden = !inGameView;

    document.body.classList.toggle('is-playing', inGameView);

    if (inGameView) {
      global.requestAnimationFrame(() => game.resize());
    }
  }

  function startNewGameWithCountdown() {
    clearCountdownTimer();
    hideAllOverlays();
    els.boardFrame.classList.remove('is-hit');

    const activeChar = getCharacterById(persisted.selectedCharacterId);
    applyCharacterTheme(activeChar);
    applyGameSettings();
    syncAllUI();

    showScreen(STATES.COUNTDOWN);
    game.prepareRound();

    const steps = ['3', '2', '1', 'GO!'];
    let idx = 0;

    const runStep = () => {
      if (appState !== STATES.COUNTDOWN) return;
      const label = steps[idx];
      overlays.countdown.hidden = false;
      els.countdownValue.textContent = label;
      els.countdownValue.style.animation = 'none';
      void els.countdownValue.offsetWidth;
      els.countdownValue.style.animation = '';

      audio.playCountdown(label);

      if (label === 'GO!') {
        countdownTimerId = setTimeout(() => {
          if (appState !== STATES.COUNTDOWN) return;
          overlays.countdown.hidden = true;
          appState = STATES.PLAYING;
          audio.playStart();
          audio.resumeMusic();
          game.start();
        }, 420);
        return;
      }

      idx += 1;
      countdownTimerId = setTimeout(runStep, 650);
    };

    runStep();
  }

  function pauseGame(silent = false) {
    if (appState !== STATES.PLAYING) return;
    appState = STATES.PAUSED;
    game.pause();
    overlays.paused.hidden = false;
    if (!silent) {
      audio.playPause();
    }
  }

  function resumeGame() {
    if (appState !== STATES.PAUSED) return;
    overlays.paused.hidden = true;
    appState = STATES.PLAYING;
    audio.playClick();
    audio.resumeMusic();
    game.resume();
  }

  function handleGameOver(finalScore) {
    appState = STATES.GAMEOVER;
    const result = storage.recordGameResult(finalScore, persisted.difficulty);
    persisted = storage.getState();

    els.boardFrame.classList.add('is-hit');
    els.goRecordBadge.hidden = !result.isNewRecord;
    els.goFinalScore.textContent = String(result.finalScore);
    els.goBestScore.textContent = String(result.bestScore);
    els.goLastScore.textContent = String(result.lastScore);

    syncAllUI();
    overlays.gameover.hidden = false;

    if (result.isNewRecord) {
      audio.playNewRecord();
    } else {
      audio.playGameOver();
    }
  }

  function exitToMenu() {
    clearCountdownTimer();
    game.stop();
    hideAllOverlays();
    syncAllUI();
    showScreen(STATES.MENU);
  }

  // ==================== AUDIO PREFERENCE TOGGLES ====================

  function toggleMusic() {
    const next = !persisted.musicEnabled;
    storage.setMusicEnabled(next);
    persisted = storage.getState();
    audio.setMusicEnabled(next);
    audio.playClick();
    syncAllUI();
  }

  function toggleSfx() {
    const next = !persisted.sfxEnabled;
    storage.setSfxEnabled(next);
    persisted = storage.getState();
    audio.setSfxEnabled(next);
    if (next) {
      audio.playClick();
    }
    syncAllUI();
  }

  // ==================== EVENT BINDINGS ====================

  function bindEvents() {
    const handleFirstGesture = () => {
      audio.unlockAndStartMusic();
      document.removeEventListener('pointerdown', handleFirstGesture);
      document.removeEventListener('keydown', handleFirstGesture);
    };
    document.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    document.addEventListener('keydown', handleFirstGesture);

    // Pre-game Difficulty & Arena Mode selectors
    els.difficultyBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.unlockAndStartMusic();
        audio.playClick();
        storage.setDifficulty(btn.dataset.difficulty);
        applyGameSettings();
        syncAllUI();
      });
    });

    els.modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.unlockAndStartMusic();
        audio.playClick();
        storage.setArenaMode(btn.dataset.mode);
        applyGameSettings();
        syncAllUI();
      });
    });

    document.getElementById('btn-play').addEventListener('click', () => {
      audio.unlockAndStartMusic();
      audio.playClick();
      startNewGameWithCountdown();
    });

    const openCharacterScreen = () => {
      audio.unlockAndStartMusic();
      audio.playClick();
      pendingCharacterId = persisted.selectedCharacterId;
      syncAllUI();
      showScreen(STATES.CHARACTERS);
    };

    document.getElementById('btn-open-characters').addEventListener('click', openCharacterScreen);
    document.getElementById('btn-menu-character-preview').addEventListener('click', openCharacterScreen);

    document.getElementById('btn-char-back').addEventListener('click', () => {
      audio.playClick();
      applyCharacterTheme(getCharacterById(persisted.selectedCharacterId));
      showScreen(STATES.MENU);
    });

    document.getElementById('btn-confirm-character').addEventListener('click', () => {
      audio.unlockAndStartMusic();
      audio.playClick();
      storage.setSelectedCharacter(pendingCharacterId);
      persisted = storage.getState();
      applyCharacterTheme(getCharacterById(persisted.selectedCharacterId));
      syncAllUI();
      startNewGameWithCountdown();
    });

    els.menuMusicBtn.addEventListener('click', toggleMusic);
    els.hudMusicBtn.addEventListener('click', toggleMusic);
    els.pauseMusicBtn.addEventListener('click', toggleMusic);

    els.menuSfxBtn.addEventListener('click', toggleSfx);
    els.hudSfxBtn.addEventListener('click', toggleSfx);
    els.pauseSfxBtn.addEventListener('click', toggleSfx);

    els.pauseBtn.addEventListener('click', () => {
      if (appState === STATES.PLAYING) {
        pauseGame();
      } else if (appState === STATES.PAUSED) {
        resumeGame();
      }
    });

    document.getElementById('btn-resume').addEventListener('click', resumeGame);

    document.getElementById('btn-pause-restart').addEventListener('click', () => {
      audio.unlockAndStartMusic();
      audio.playClick();
      startNewGameWithCountdown();
    });

    document.getElementById('btn-pause-menu').addEventListener('click', () => {
      audio.playClick();
      exitToMenu();
    });

    document.getElementById('btn-restart').addEventListener('click', () => {
      audio.unlockAndStartMusic();
      audio.playClick();
      startNewGameWithCountdown();
    });

    document.getElementById('btn-gameover-menu').addEventListener('click', () => {
      audio.playClick();
      exitToMenu();
    });

    global.addEventListener('keydown', (e) => {
      const dir = KEY_TO_DIRECTION[e.code];
      if (dir) {
        if (appState === STATES.PLAYING || appState === STATES.COUNTDOWN) {
          e.preventDefault();
        }
        if (appState === STATES.PLAYING) {
          game.queueDirection(dir);
        }
        return;
      }

      if (e.code === 'Space' || e.code === 'KeyP' || e.code === 'Escape') {
        if (appState === STATES.PLAYING) {
          e.preventDefault();
          pauseGame();
        } else if (appState === STATES.PAUSED) {
          e.preventDefault();
          resumeGame();
        } else if (appState === STATES.GAMEOVER && e.code === 'Space') {
          e.preventDefault();
          audio.unlockAndStartMusic();
          startNewGameWithCountdown();
        }
      } else if (e.code === 'Enter' && appState === STATES.GAMEOVER) {
        e.preventDefault();
        audio.unlockAndStartMusic();
        startNewGameWithCountdown();
      }
    });

    const dpadButtons = document.querySelectorAll('.dpad-btn[data-dir]');
    dpadButtons.forEach((btn) => {
      let activePointerId = null;

      const releasePress = () => {
        activePointerId = null;
        btn.classList.remove('is-pressed');
      };

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (activePointerId !== null) return;
        activePointerId = e.pointerId;
        btn.classList.add('is-pressed');

        if (appState === STATES.PLAYING) {
          game.queueDirection(btn.dataset.dir);
        }
      });

      btn.addEventListener('pointerup', (e) => {
        if (e.pointerId === activePointerId) releasePress();
      });
      btn.addEventListener('pointercancel', releasePress);
      btn.addEventListener('pointerleave', releasePress);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });

    let swipeState = null;

    els.canvas.addEventListener('pointerdown', (e) => {
      if (appState !== STATES.PLAYING) return;
      e.preventDefault();
      swipeState = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        triggered: false
      };
    });

    els.canvas.addEventListener('pointermove', (e) => {
      if (!swipeState || e.pointerId !== swipeState.pointerId || swipeState.triggered) return;
      if (appState !== STATES.PLAYING) return;

      const dx = e.clientX - swipeState.startX;
      const dy = e.clientY - swipeState.startY;
      const threshold = 24;

      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

      swipeState.triggered = true;
      const dir =
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? 'RIGHT'
            : 'LEFT'
          : dy > 0
            ? 'DOWN'
            : 'UP';
      game.queueDirection(dir);
    });

    const clearSwipe = () => {
      swipeState = null;
    };
    els.canvas.addEventListener('pointerup', clearSwipe);
    els.canvas.addEventListener('pointercancel', clearSwipe);
    els.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener(
      'touchmove',
      (e) => {
        if (appState === STATES.PLAYING || appState === STATES.COUNTDOWN) {
          e.preventDefault();
        }
      },
      { passive: false }
    );

    let resizeRaf = null;
    const handleResize = () => {
      if (resizeRaf !== null) global.cancelAnimationFrame(resizeRaf);
      resizeRaf = global.requestAnimationFrame(() => {
        resizeRaf = null;
        game.resize();
      });
    };
    global.addEventListener('resize', handleResize);
    global.addEventListener('orientationchange', handleResize);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (appState === STATES.PLAYING) {
          pauseGame(true);
        }
        audio.pauseMusic();
      } else if (persisted.musicEnabled) {
        audio.resumeMusic();
      }
    });

    global.addEventListener('pagehide', () => {
      if (appState === STATES.PLAYING) {
        pauseGame(true);
      }
      audio.pauseMusic();
    });
  }

  init();
})(window);
