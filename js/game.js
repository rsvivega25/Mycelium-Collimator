(function (global) {
  "use strict";

  const Physics = global.MyceliumPhysics;
  const Levels = global.MyceliumLevels;
  const Audio = global.MyceliumAudio;
  const GUIDES_STORAGE_KEY = "mycelium_collimator_guides_v1";

  class MyceliumGame {
    constructor(canvas) {
      this.canvas = canvas;
      this.renderer = new global.MyceliumRenderer(canvas);

      this.screen = "menu"; // menu | levels | gameplay | paused | victory | gameover
      this.returnModalScreen = "menu";
      this.modalReturnFocus = null;
      this.showGuides = this._loadGuidePreference();

      this.level = null;
      this.trace = null;
      this.selectedId = "collimator";
      this.hoverId = null;

      this.dragState = null; // { type: 'collimator'|'bumperMove'|'bumperRotate', id, offsetX, offsetY }
      this.keysDown = new Set();

      this.simTime = 0;
      this.elapsedTime = 0;
      this.remainingTime = 0;
      this.lockTimer = 0;
      this.victoryAnimTimer = 0;
      this.inVictoryAnim = false;
      this.prevAlignedCount = 0;
      this.lastSporeBurstTime = 0;
      this.lastFrameTime = performance.now();

      this._cacheDom();
      this._bindUiEvents();
      this._bindCanvasEvents();
      this._bindKeyboardEvents();

      this.renderer.resize();
      window.addEventListener("resize", () => this.renderer.resize());

      this._syncSoundIcons();
      this.renderLevelCards();
      this.showScreen("menu");

      this._loop = this._loop.bind(this);
      this.framePending = true;
      requestAnimationFrame(this._loop);
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          this.keysDown.clear();
          if (this.screen === "gameplay") this.togglePause();
          return;
        }
        this.lastFrameTime = performance.now();
        if (!this.framePending) {
          this.framePending = true;
          requestAnimationFrame(this._loop);
        }
      });
    }

    _cacheDom() {
      this.el = {
        screenMenu: document.getElementById("screen-menu"),
        screenLevels: document.getElementById("screen-levels"),
        screenHud: document.getElementById("screen-hud"),
        screenPause: document.getElementById("screen-pause"),
        screenVictory: document.getElementById("screen-victory"),
        screenGameover: document.getElementById("screen-gameover"),
        modalHowto: document.getElementById("modal-howto"),
        modalSettings: document.getElementById("modal-settings"),

        levelCardsGrid: document.getElementById("level-cards-grid"),

        hudLevelTag: document.getElementById("hud-level-tag"),
        hudLevelName: document.getElementById("hud-level-name"),
        hudTimerBox: document.getElementById("hud-timer-box"),
        hudTimerLabel: document.getElementById("hud-timer-label"),
        hudTimerValue: document.getElementById("hud-timer-value"),
        hudBeamPips: document.getElementById("hud-beam-pips"),
        hudProgressText: document.getElementById("hud-progress-text"),
        hudLockBar: document.getElementById("hud-lock-bar"),
        hudBounceInfo: document.getElementById("hud-bounce-info"),
        hudFeedbackBanner: document.getElementById("hud-feedback-banner"),
        hudFeedbackText: document.getElementById("hud-feedback-text"),
        hudSelectedLabel: document.getElementById("hud-selected-label"),

        iconSoundOn: document.getElementById("icon-sound-on"),
        iconSoundOff: document.getElementById("icon-sound-off"),

        toggleAudio: document.getElementById("toggle-audio"),
        sliderVolume: document.getElementById("slider-volume"),
        toggleGuides: document.getElementById("toggle-guides"),

        victoryTitle: document.getElementById("victory-title"),
        victoryMessage: document.getElementById("victory-message"),
        victoryScore: document.getElementById("victory-score"),
        victoryTime: document.getElementById("victory-time"),
        victoryBounces: document.getElementById("victory-bounces"),
        btnVictoryNext: document.getElementById("btn-victory-next")
      };
    }

    _bindUiEvents() {
      const bindClick = (id, fn) => {
        const el = document.getElementById(id);
        if (el) {
          el.addEventListener("click", () => {
            Audio.playClick();
            fn();
          });
        }
      };

      // Main Menu
      bindClick("btn-play", () => {
        this.renderLevelCards();
        this.showScreen("levels");
      });
      bindClick("btn-how-to-play", () => this.openModal("howto", "menu"));
      bindClick("btn-settings", () => this.openModal("settings", "menu"));

      // Level Select
      bindClick("btn-levels-back", () => this.showScreen("menu"));

      // How To Play
      bindClick("btn-howto-close", () => this.closeModal("howto"));
      bindClick("btn-howto-ok", () => this.closeModal("howto"));

      // Settings
      bindClick("btn-settings-close", () => this.closeModal("settings"));
      bindClick("btn-settings-ok", () => this.closeModal("settings"));
      bindClick("btn-reset-progress", () => {
        if (!window.confirm("Reset all saved level progress and best scores?")) return;
        Levels.resetProgress();
        this.renderLevelCards();
      });

      this.el.toggleAudio.checked = Audio.enabled;
      this.el.sliderVolume.value = Math.round(Audio.volume * 100);
      this.el.toggleAudio.addEventListener("change", (e) => {
        Audio.setEnabled(e.target.checked);
        this._syncSoundIcons();
      });
      this.el.sliderVolume.addEventListener("input", (e) => {
        Audio.setVolume(Number(e.target.value) / 100);
      });
      this.el.toggleGuides.checked = this.showGuides;
      this.el.toggleGuides.addEventListener("change", (e) => {
        this.showGuides = Boolean(e.target.checked);
        try {
          localStorage.setItem(GUIDES_STORAGE_KEY, String(this.showGuides));
        } catch (_) {
          // Settings remain usable when browser storage is unavailable.
        }
      });

      // HUD Buttons
      bindClick("btn-hud-levels", () => {
        this.renderLevelCards();
        this.showScreen("levels");
      });
      bindClick("btn-hud-mute", () => {
        Audio.toggleMute();
        this._syncSoundIcons();
      });
      bindClick("btn-hud-restart", () => {
        if (this.level) this.startLevel(this.level.id);
      });
      bindClick("btn-hud-pause", () => this.togglePause());

      bindClick("btn-rotate-ccw", () => this.nudgeSelectedAngle((-2 * Math.PI) / 180));
      bindClick("btn-rotate-cw", () => this.nudgeSelectedAngle((2 * Math.PI) / 180));

      // Pause Screen
      bindClick("btn-pause-resume", () => this.togglePause());
      bindClick("btn-pause-restart", () => {
        if (this.level) this.startLevel(this.level.id);
      });
      bindClick("btn-pause-howto", () => this.openModal("howto", "paused"));
      bindClick("btn-pause-levels", () => {
        this.renderLevelCards();
        this.showScreen("levels");
      });
      bindClick("btn-pause-menu", () => this.showScreen("menu"));

      // Victory Screen
      bindClick("btn-victory-next", () => {
        const nextId = this.level && this.level.id < Levels.LEVELS.length ? this.level.id + 1 : 1;
        this.startLevel(nextId);
      });
      bindClick("btn-victory-replay", () => {
        if (this.level) this.startLevel(this.level.id);
      });
      bindClick("btn-victory-levels", () => {
        this.renderLevelCards();
        this.showScreen("levels");
      });
      bindClick("btn-victory-menu", () => this.showScreen("menu"));

      // Game Over Screen
      bindClick("btn-gameover-retry", () => {
        if (this.level) this.startLevel(this.level.id);
      });
      bindClick("btn-gameover-levels", () => {
        this.renderLevelCards();
        this.showScreen("levels");
      });
      bindClick("btn-gameover-menu", () => this.showScreen("menu"));
    }

    _syncSoundIcons() {
      const on = Audio.enabled;
      this.el.iconSoundOn.classList.toggle("hidden", !on);
      this.el.iconSoundOff.classList.toggle("hidden", on);
      if (this.el.toggleAudio) this.el.toggleAudio.checked = on;
    }

    _loadGuidePreference() {
      try {
        return localStorage.getItem(GUIDES_STORAGE_KEY) !== "false";
      } catch (_) {
        return true;
      }
    }

    showScreen(name) {
      this.screen = name;
      if (name !== "gameplay") {
        this.dragState = null;
        this.canvas.style.cursor = "default";
      }
      const allScreens = [
        this.el.screenMenu,
        this.el.screenLevels,
        this.el.screenPause,
        this.el.screenVictory,
        this.el.screenGameover,
        this.el.modalHowto,
        this.el.modalSettings
      ];
      allScreens.forEach((s) => {
        s.classList.remove("screen--active");
        s.setAttribute("aria-hidden", "true");
      });

      const inPlayHud = name === "gameplay" || name === "paused";
      this.el.screenHud.classList.toggle("hud-layer--active", inPlayHud);
      this.el.screenHud.setAttribute("aria-hidden", String(!inPlayHud));

      const activeScreen = {
        menu: this.el.screenMenu,
        levels: this.el.screenLevels,
        paused: this.el.screenPause,
        victory: this.el.screenVictory,
        gameover: this.el.screenGameover
      }[name];
      if (activeScreen) {
        activeScreen.classList.add("screen--active");
        activeScreen.setAttribute("aria-hidden", "false");
        const firstControl = activeScreen.querySelector("button:not(:disabled)");
        if (firstControl) firstControl.focus();
      } else if (name === "gameplay") {
        document.getElementById("btn-hud-pause").focus();
      }
    }

    openModal(modalName, returnTo) {
      this.returnModalScreen = returnTo;
      this.modalReturnFocus = document.activeElement;
      let modal;
      if (modalName === "howto") {
        modal = this.el.modalHowto;
      } else if (modalName === "settings") {
        modal = this.el.modalSettings;
      }
      if (modal) {
        modal.classList.add("screen--active");
        modal.setAttribute("aria-hidden", "false");
        const firstControl = modal.querySelector("button, input, [tabindex]:not([tabindex='-1'])");
        if (firstControl) firstControl.focus();
      }
    }

    closeModal(modalName) {
      if (modalName === "howto") {
        this.el.modalHowto.classList.remove("screen--active");
        this.el.modalHowto.setAttribute("aria-hidden", "true");
      } else if (modalName === "settings") {
