/**
 * G0921: Fjord Periscope - Core Game Loop & Screen State Machine
 */
(function (FP) {
  const STATES = {
    MENU: 'MENU',
    LEVEL_SELECT: 'LEVEL_SELECT',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    VICTORY: 'VICTORY',
  };

  class Game {
    constructor() {
      this.canvasEl = document.getElementById('game-canvas');
      this.renderer = new FP.CanvasRenderer(
        this.canvasEl,
        FP.CONFIG.LOGICAL_WIDTH,
        FP.CONFIG.LOGICAL_HEIGHT
      );
      this.state = STATES.MENU;
      this.currentLevelIndex = 0;
      this.elapsedTime = 0;
      this.lastTimestamp = 0;
      this.rafId = null;

      this.environment = FP.Environment ? new FP.Environment() : null;
      this.optics = FP.OpticsEngine ? new FP.OpticsEngine() : null;
      this.lightTrace = { segments: [], hitBeacon: false };
      this.frictionState = FP.CONFIG.FRICTION_STATES.HIGH;
      this.prisms = [];
      this.selectedPrismIndex = 0;
      this.draggingPrismIndex = -1;
      this.input = FP.InputManager
        ? new FP.InputManager(this.canvasEl, this.renderer, {
            onPauseToggle: () => {
              if (this.state === STATES.PLAYING || this.state === STATES.PAUSED) {
                this.togglePause();
              }
            },
            onRestart: () => {
              if (
                this.state === STATES.PLAYING ||
                this.state === STATES.PAUSED ||
                this.state === STATES.GAME_OVER
              ) {
                this.startLevel(this.currentLevelIndex);
              }
            },
            onToggleFriction: () => {
              if (this.state === STATES.PLAYING) {
                this.toggleFrictionState();
              }
            },
            onCyclePrism: (dir) => this.cycleSelectedPrism && this.cycleSelectedPrism(dir),
            onSelectPrismIndex: (idx) => this.selectPrism && this.selectPrism(idx),
            onPointerDown: (pos) => this.handleCanvasPointerDown && this.handleCanvasPointerDown(pos),
            onPointerMove: (pos, isDown) =>
              this.handleCanvasPointerMove && this.handleCanvasPointerMove(pos, isDown),
            onPointerUp: () => this.handleCanvasPointerUp && this.handleCanvasPointerUp(),
          })
        : null;
      this.screens = {
        MENU: document.getElementById('menu-screen'),
        LEVEL_SELECT: document.getElementById('level-select-screen'),
        PAUSED: document.getElementById('pause-screen'),
        LEVEL_COMPLETE: document.getElementById('complete-screen'),
        GAME_OVER: document.getElementById('gameover-screen'),
        VICTORY: document.getElementById('victory-screen'),
      };
      this.hudOverlay = document.getElementById('hud-overlay');

      this.bindMenuButtons();
      this.setState(STATES.MENU);
      this.startLoop();
    }

    bindMenuButtons() {
      const on = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', fn);
      };
      on('btn-play', () => this.startLevel(0));
      on('btn-level-select', () => this.setState(STATES.LEVEL_SELECT));
      on('btn-back-menu', () => this.setState(STATES.MENU));
      on('btn-resume', () => this.setState(STATES.PLAYING));
      on('btn-pause-hud', () => this.togglePause());
      on('btn-pause-levels', () => this.setState(STATES.LEVEL_SELECT));
      on('btn-pause-menu', () => this.setState(STATES.MENU));
      on('btn-restart-hud', () => this.startLevel(this.currentLevelIndex));
      on('btn-restart-pause', () => this.startLevel(this.currentLevelIndex));
      on('btn-retry', () => this.startLevel(this.currentLevelIndex));
      on('btn-gameover-levels', () => this.setState(STATES.LEVEL_SELECT));
      on('btn-gameover-menu', () => this.setState(STATES.MENU));
      on('btn-complete-levels', () => this.setState(STATES.LEVEL_SELECT));
      on('btn-victory-levels', () => this.setState(STATES.LEVEL_SELECT));
      on('btn-victory-menu', () => this.setState(STATES.MENU));
      on('btn-victory-replay', () => this.startLevel(0));
    }

    setState(nextState) {
      this.state = nextState;
      Object.entries(this.screens).forEach(([key, el]) => {
        if (!el) return;
        el.classList.toggle('active', key === nextState);
      });
      if (this.hudOverlay) {
        this.hudOverlay.classList.toggle(
          'hidden',
          nextState !== STATES.PLAYING && nextState !== STATES.PAUSED
        );
      }
    }

    togglePause() {
      if (this.state === STATES.PLAYING) {
        this.setState(STATES.PAUSED);
      } else if (this.state === STATES.PAUSED) {
        this.setState(STATES.PLAYING);
      }
    }

    toggleFrictionState() {
      const { HIGH, ZERO } = FP.CONFIG.FRICTION_STATES;
      this.frictionState = this.frictionState === HIGH ? ZERO : HIGH;
      if (this.environment) {
        this.environment.setFrictionState(this.frictionState);
      }
    }

    startLevel(index) {
      this.currentLevelIndex = index;
      this.elapsedTime = 0;
      this.frictionState = FP.CONFIG.FRICTION_STATES.HIGH;
      this.draggingPrismIndex = -1;
      if (this.input) this.input.clearHeldKeys();
      if (this.environment) {
        this.environment.setTheme(index + 1);
        this.environment.setFrictionState(this.frictionState);
      }
      this.setState(STATES.PLAYING);
    }

    selectPrism(index) {
      if (!this.prisms.length) return;
      const clamped = ((index % this.prisms.length) + this.prisms.length) % this.prisms.length;
      this.selectedPrismIndex = clamped;
      this.prisms.forEach((p, idx) => {
        p.selected = idx === clamped;
      });
    }

    cycleSelectedPrism(dir) {
      if (!this.prisms.length || this.state !== STATES.PLAYING) return;
      this.selectPrism(this.selectedPrismIndex + dir);
    }

    handleCanvasPointerDown(pos) {
      if (this.state !== STATES.PLAYING) return;
      for (let i = 0; i < this.prisms.length; i++) {
        if (this.prisms[i].containsPoint(pos.x, pos.y)) {
          this.selectPrism(i);
          this.draggingPrismIndex = i;
          return;
        }
      }
    }

    handleCanvasPointerMove(pos, isDown) {
      if (this.state !== STATES.PLAYING) return;
      this.prisms.forEach((p) => {
        p.hovered = p.containsPoint(pos.x, pos.y);
      });
      if (!isDown) {
        this.draggingPrismIndex = -1;
      }
    }

    handleCanvasPointerUp() {
      this.draggingPrismIndex = -1;
    }

    startLoop() {
      const step = (timestamp) => {
        if (!this.lastTimestamp) this.lastTimestamp = timestamp;
        const dt = Math.min((timestamp - this.lastTimestamp) / 1000, 0.05);
        this.lastTimestamp = timestamp;
        this.update(dt);
        this.render();
        this.rafId = requestAnimationFrame(step);
      };
      this.rafId = requestAnimationFrame(step);
    }

    update(dt) {
      if (this.environment) {
        this.environment.update(dt);
      }
      if (this.state === STATES.PLAYING) {
        this.elapsedTime += dt;
        const rotDir = this.input ? this.input.getRotationInput() : 0;
        this.prisms.forEach((p, idx) => {
          const isDragged = idx === this.draggingPrismIndex && this.input && this.input.pointer.isDown;
          if (isDragged) {
            p.aimAtPoint(this.input.pointer.x, this.input.pointer.y, dt, this.frictionState);
          }
          p.update(dt, rotDir, this.frictionState, isDragged);
        });
      }
    }

    render() {
      this.renderer.beginFrame();
      const ctx = this.renderer.ctx;
      const w = FP.CONFIG.LOGICAL_WIDTH;
      const h = FP.CONFIG.LOGICAL_HEIGHT;

      if (this.environment) {
        this.environment.render(ctx, w, h);
        for (const p of this.prisms) {
          p.render(ctx, this.frictionState);
        }
        this.environment.renderSnow(ctx);
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#0c2740');
        grad.addColorStop(1, '#04101c');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      this.renderer.endFrame();
    }
  }

  FP.STATES = STATES;
  window.addEventListener('DOMContentLoaded', () => {
    FP.game = new Game();
  });
})((window.FjordPeriscope = window.FjordPeriscope || {}));
