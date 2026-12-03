/**
 * LocalStorage Manager
 * --------------------
 * Persists device-local game records (per difficulty), selected character,
 * difficulty, arena mode, and audio preferences safely.
 */
(function (global) {
  'use strict';

  const ns = (global.NeonSnake = global.NeonSnake || {});

  const STORAGE_KEY = 'modern_classic_snake_v1';
  const VALID_DIFFICULTIES = ['easy', 'medium', 'hard'];
  const VALID_MODES = ['classic', 'portal'];

  const DEFAULT_DATA = Object.freeze({
    bestScore: 0,
    lastScore: null,
    bestScores: { easy: 0, medium: 0, hard: 0 },
    lastScores: { easy: null, medium: null, hard: null },
    selectedCharacterId: 'char-1',
    difficulty: 'medium',
    arenaMode: 'classic',
    musicEnabled: true,
    sfxEnabled: true
  });

  function sanitizeScore(value, allowNull) {
    if (allowNull && (value === null || value === undefined)) {
      return null;
    }
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) {
      return allowNull ? null : 0;
    }
    return Math.floor(num);
  }

  function sanitizeData(raw) {
    if (!raw || typeof raw !== 'object') {
      return {
        ...DEFAULT_DATA,
        bestScores: { ...DEFAULT_DATA.bestScores },
        lastScores: { ...DEFAULT_DATA.lastScores }
      };
    }

    const legacyBest = sanitizeScore(raw.bestScore, false);
    const legacyLast = sanitizeScore(raw.lastScore, true);

    const rawBestScores = raw.bestScores && typeof raw.bestScores === 'object' ? raw.bestScores : null;
    const rawLastScores = raw.lastScores && typeof raw.lastScores === 'object' ? raw.lastScores : null;

    const bestScores = {
      easy: sanitizeScore(rawBestScores?.easy, false),
      medium: sanitizeScore(rawBestScores ? rawBestScores.medium : legacyBest, false),
      hard: sanitizeScore(rawBestScores?.hard, false)
    };

    const lastScores = {
      easy: sanitizeScore(rawLastScores?.easy, true),
      medium: sanitizeScore(rawLastScores ? rawLastScores.medium : legacyLast, true),
      hard: sanitizeScore(rawLastScores?.hard, true)
    };

    const difficulty = VALID_DIFFICULTIES.includes(raw.difficulty) ? raw.difficulty : DEFAULT_DATA.difficulty;
    const arenaMode = VALID_MODES.includes(raw.arenaMode) ? raw.arenaMode : DEFAULT_DATA.arenaMode;

    return {
      bestScore: Math.max(legacyBest, bestScores.easy, bestScores.medium, bestScores.hard),
      lastScore: lastScores[difficulty] !== null ? lastScores[difficulty] : legacyLast,
      bestScores,
      lastScores,
      selectedCharacterId:
        typeof raw.selectedCharacterId === 'string' && raw.selectedCharacterId.trim()
          ? raw.selectedCharacterId.trim()
          : DEFAULT_DATA.selectedCharacterId,
      difficulty,
      arenaMode,
      musicEnabled: typeof raw.musicEnabled === 'boolean' ? raw.musicEnabled : DEFAULT_DATA.musicEnabled,
      sfxEnabled: typeof raw.sfxEnabled === 'boolean' ? raw.sfxEnabled : DEFAULT_DATA.sfxEnabled
    };
  }

  class StorageManager {
    constructor() {
      this.cache = this.load();
    }

    load() {
      try {
        const serialized = global.localStorage.getItem(STORAGE_KEY);
        if (!serialized) {
          return sanitizeData(null);
        }
        const parsed = JSON.parse(serialized);
        return sanitizeData(parsed);
      } catch {
        return sanitizeData(null);
      }
    }

    save(nextData) {
      const clean = sanitizeData(nextData);
      this.cache = clean;
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      } catch {
        // Ignore quota / private mode write failures while keeping in-memory cache
      }
      return clean;
    }

    getState() {
      return {
        ...this.cache,
        bestScores: { ...this.cache.bestScores },
        lastScores: { ...this.cache.lastScores }
      };
    }

    getDifficultyStats(difficulty = this.cache.difficulty) {
      const diff = VALID_DIFFICULTIES.includes(difficulty) ? difficulty : 'medium';
      return {
        bestScore: this.cache.bestScores[diff] ?? 0,
        lastScore: this.cache.lastScores[diff] ?? null
      };
    }

    setSelectedCharacter(characterId) {
      return this.save({
        ...this.cache,
        selectedCharacterId: characterId
      });
    }

    setDifficulty(difficulty) {
      const diff = VALID_DIFFICULTIES.includes(difficulty) ? difficulty : 'medium';
      return this.save({
        ...this.cache,
        difficulty: diff
      });
    }

    setArenaMode(mode) {
      const arenaMode = VALID_MODES.includes(mode) ? mode : 'classic';
      return this.save({
        ...this.cache,
        arenaMode
      });
    }

    setMusicEnabled(enabled) {
      return this.save({
        ...this.cache,
        musicEnabled: Boolean(enabled)
      });
    }

    setSfxEnabled(enabled) {
      return this.save({
        ...this.cache,
        sfxEnabled: Boolean(enabled)
      });
    }

    recordGameResult(finalScore, difficulty = this.cache.difficulty) {
      const diff = VALID_DIFFICULTIES.includes(difficulty) ? difficulty : 'medium';
      const score = sanitizeScore(finalScore, false);
      const previousBest = this.cache.bestScores[diff] ?? 0;
      const isNewRecord = score > previousBest && score > 0;
      const bestForDiff = Math.max(previousBest, score);

      const nextBestScores = {
        ...this.cache.bestScores,
        [diff]: bestForDiff
      };
      const nextLastScores = {
        ...this.cache.lastScores,
        [diff]: score
      };

      this.save({
        ...this.cache,
        bestScore: Math.max(this.cache.bestScore, bestForDiff),
        lastScore: score,
        bestScores: nextBestScores,
        lastScores: nextLastScores
      });

      return {
        finalScore: score,
        bestScore: bestForDiff,
        lastScore: score,
        isNewRecord
      };
    }
  }

  ns.storage = new StorageManager();
})(window);
