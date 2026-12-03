/**
 * Audio Manager
 * -------------
 * Handles looping background music (HTMLAudioElement) and low-latency arcade
 * sound effects (Web Audio API synthesizer, with optional file overrides).
 * Designed around iPhone Safari autoplay restrictions: audio starts only after
 * explicit player interaction.
 */
(function (global) {
  'use strict';

  const ns = (global.NeonSnake = global.NeonSnake || {});

  const BGM_SOURCE = './assets/music/bgm.mp3';

  // Optional custom file overrides in ./assets/sounds/ (set path string to override synth)
  const SFX_FILES = {
    click: null,
    eat: null,
    start: null,
    pause: null,
    gameover: null,
    highscore: null
  };

  class AudioManager {
    constructor() {
      this.musicEnabled = true;
      this.sfxEnabled = true;
      this.hasUserUnlocked = false;
      this.isMusicPausedByState = false;

      this.ctx = null;
      this.bgm = new Audio(BGM_SOURCE);
      this.bgm.loop = true;
      this.bgm.preload = 'auto';
      this.bgm.volume = 0.45;

      // Guarantee seamless restart if a browser ignores or resets loop on ended
      this.bgm.addEventListener('ended', () => {
        if (this.musicEnabled && !this.isMusicPausedByState) {
          this.bgm.currentTime = 0;
          this.safePlayBgm();
        }
      });

      this.sfxCache = new Map();
    }

    configure({ musicEnabled, sfxEnabled }) {
      this.musicEnabled = Boolean(musicEnabled);
      this.sfxEnabled = Boolean(sfxEnabled);
      this.bgm.muted = !this.musicEnabled;
    }

    ensureAudioContext() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    /**
     * Must be invoked from a direct user gesture (click / pointerup / keydown).
     */
    unlockAndStartMusic() {
      this.hasUserUnlocked = true;
      this.ensureAudioContext();
      if (this.musicEnabled && !this.isMusicPausedByState && this.bgm.paused) {
        this.safePlayBgm();
      }
    }

    safePlayBgm() {
      if (!this.musicEnabled || this.isMusicPausedByState) return;
      try {
        const playPromise = this.bgm.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Blocked by browser policy before user gesture; wait for next interaction.
          });
        }
      } catch {
        // Ignore synchronous playback errors when source is unavailable
      }
    }

    setMusicEnabled(enabled) {
      this.musicEnabled = Boolean(enabled);
      this.bgm.muted = !this.musicEnabled;

      if (this.musicEnabled) {
        this.hasUserUnlocked = true;
        this.isMusicPausedByState = false;
        this.safePlayBgm();
      } else if (!this.bgm.paused) {
        this.bgm.pause();
      }
    }

    setSfxEnabled(enabled) {
      this.sfxEnabled = Boolean(enabled);
      if (this.sfxEnabled) {
        this.ensureAudioContext();
      }
    }

    pauseMusic() {
      this.isMusicPausedByState = true;
      if (!this.bgm.paused) {
        this.bgm.pause();
      }
    }

    resumeMusic() {
      this.isMusicPausedByState = false;
      if (this.musicEnabled && this.hasUserUnlocked) {
        this.safePlayBgm();
      }
    }

    // ==================== SOUND EFFECTS ====================

    playCustomFile(key) {
      const src = SFX_FILES[key];
      if (!src) return false;
      try {
        let template = this.sfxCache.get(key);
        if (!template) {
          template = new Audio(src);
          this.sfxCache.set(key, template);
        }
        const instance = template.cloneNode();
        instance.volume = 0.65;
        instance.play().catch(() => {});
        return true;
      } catch {
        return false;
      }
    }

    playTone({ freq = 440, endFreq = null, duration = 0.08, type = 'sine', gain = 0.14, delay = 0 }) {
      if (!this.sfxEnabled) return;
      const ctx = this.ensureAudioContext();
      if (!ctx) return;

      const startTime = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
      }

      amp.gain.setValueAtTime(0.0001, startTime);
      amp.gain.exponentialRampToValueAtTime(gain, startTime + 0.01);
      amp.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    }

    playClick() {
      if (!this.sfxEnabled) return;
      if (this.playCustomFile('click')) return;
      this.playTone({ freq: 620, endFreq: 780, duration: 0.055, type: 'triangle', gain: 0.1 });
    }

    playEat() {
      if (!this.sfxEnabled) return;
      if (this.playCustomFile('eat')) return;
      this.playTone({ freq: 523.25, duration: 0.07, type: 'sine', gain: 0.14, delay: 0 });
      this.playTone({ freq: 783.99, endFreq: 987.77, duration: 0.1, type: 'triangle', gain: 0.15, delay: 0.045 });
    }

    playCountdown(step) {
      if (!this.sfxEnabled) return;
      const freq = step === 'GO!' ? 880 : 440;
      const duration = step === 'GO!' ? 0.18 : 0.09;
      this.playTone({ freq, duration, type: 'triangle', gain: 0.13 });
    }

    playStart() {
      if (!this.sfxEnabled) return;
      if (this.playCustomFile('start')) return;
      this.playTone({ freq: 392, duration: 0.08, type: 'triangle', gain: 0.12, delay: 0 });
      this.playTone({ freq: 523.25, duration: 0.08, type: 'triangle', gain: 0.12, delay: 0.07 });
      this.playTone({ freq: 783.99, duration: 0.16, type: 'triangle', gain: 0.15, delay: 0.14 });
    }

    playPause() {
      if (!this.sfxEnabled) return;
      if (this.playCustomFile('pause')) return;
      this.playTone({ freq: 520, endFreq: 340, duration: 0.11, type: 'sine', gain: 0.12 });
    }

    playGameOver() {
      if (!this.sfxEnabled) return;
      if (this.playCustomFile('gameover')) return;
      this.playTone({ freq: 360, endFreq: 240, duration: 0.16, type: 'sawtooth', gain: 0.1, delay: 0 });
      this.playTone({ freq: 240, endFreq: 130, duration: 0.28, type: 'sawtooth', gain: 0.1, delay: 0.14 });
    }

    playNewRecord() {
      if (!this.sfxEnabled) return;
      if (this.playCustomFile('highscore')) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        this.playTone({
          freq,
          duration: idx === notes.length - 1 ? 0.24 : 0.1,
          type: 'triangle',
          gain: 0.15,
          delay: idx * 0.075
        });
      });
    }
  }

  ns.BGM_SOURCE = BGM_SOURCE;
  ns.audio = new AudioManager();
})(window);
