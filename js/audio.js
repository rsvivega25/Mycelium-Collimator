(function (global) {
  "use strict";

  const STORAGE_AUDIO_KEY = "mycelium_collimator_audio_v1";

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.enabled = true;
      this.volume = 0.7;
      this.musicRunning = false;
      this.droneOscs = [];
      this.shimmerTimer = null;
      this.lastSporeSfxTime = 0;

      this._loadPrefs();
    }

    _loadPrefs() {
      try {
        const raw = localStorage.getItem(STORAGE_AUDIO_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed.enabled === "boolean") this.enabled = parsed.enabled;
          if (typeof parsed.volume === "number") this.volume = Math.max(0, Math.min(1, parsed.volume));
        }
      } catch (_) {
        // Ignore storage errors
      }
    }

    _savePrefs() {
      try {
        localStorage.setItem(
          STORAGE_AUDIO_KEY,
          JSON.stringify({ enabled: this.enabled, volume: this.volume })
        );
      } catch (_) {
        // Ignore storage errors
      }
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.gain.value = 0.34;
      this.sfxGain.gain.value = 0.65;
      this._applyVolume();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      if (this.enabled) {
        this.startAmbient();
      }
    }

    _applyVolume() {
      if (!this.masterGain || !this.ctx) return;
      const target = this.enabled ? this.volume : 0;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
      this._savePrefs();
      if (this.enabled) {
        this.init();
        this.startAmbient();
      }
      this._applyVolume();
    }

    toggleMute() {
      this.setEnabled(!this.enabled);
      return this.enabled;
    }

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, val));
      this._savePrefs();
      this._applyVolume();
    }

    startAmbient() {
      if (!this.ctx || this.musicRunning) return;
      this.musicRunning = true;

      const now = this.ctx.currentTime;
      const freqs = [65.41, 98.0, 146.83, 196.0]; // C2, G2, D3, G3 underground ambient fifths
