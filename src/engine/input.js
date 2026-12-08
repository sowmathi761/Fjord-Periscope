/**
 * G0921: Fjord Periscope - Unified Keyboard & Mouse Input Manager
 */
(function (FP) {
  class InputManager {
    constructor(canvasEl, renderer, handlers) {
      this.canvas = canvasEl;
      this.renderer = renderer;
      this.handlers = handlers || {};
      this.keys = new Set();
      this.pointer = {
        x: 0,
        y: 0,
        isDown: false,
      };

      this._onKeyDown = this.handleKeyDown.bind(this);
      this._onKeyUp = this.handleKeyUp.bind(this);
      this._onPointerDown = this.handlePointerDown.bind(this);
      this._onPointerMove = this.handlePointerMove.bind(this);
      this._onPointerUp = this.handlePointerUp.bind(this);

      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      this.canvas.addEventListener('pointerdown', this._onPointerDown);
      window.addEventListener('pointermove', this._onPointerMove);
      window.addEventListener('pointerup', this._onPointerUp);
    }

    handleKeyDown(e) {
      const code = e.code;
      if (
        code === 'Space' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'Tab'
      ) {
        e.preventDefault();
      }

      if (e.repeat) {
        this.keys.add(code);
        return;
      }

      this.keys.add(code);

      if (code === 'Escape' && this.handlers.onPauseToggle) {
        this.handlers.onPauseToggle();
      } else if (code === 'KeyR' && this.handlers.onRestart) {
        this.handlers.onRestart();
      } else if (code === 'Space' && this.handlers.onToggleFriction) {
        this.handlers.onToggleFriction();
      } else if (
        (code === 'Tab' || code === 'ArrowDown' || code === 'KeyS') &&
        this.handlers.onCyclePrism
      ) {
        this.handlers.onCyclePrism(1);
      } else if (
        (code === 'ArrowUp' || code === 'KeyW') &&
        this.handlers.onCyclePrism
      ) {
        this.handlers.onCyclePrism(-1);
      } else if (/^Digit[1-5]$/.test(code) && this.handlers.onSelectPrismIndex) {
        this.handlers.onSelectPrismIndex(Number(code.slice(5)) - 1);
      }
    }

    handleKeyUp(e) {
      this.keys.delete(e.code);
    }

    handlePointerDown(e) {
      const pos = this.renderer.clientToLogical(e.clientX, e.clientY);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this.pointer.isDown = true;
      if (this.handlers.onPointerDown) {
        this.handlers.onPointerDown(pos, e);
      }
    }

    handlePointerMove(e) {
      const pos = this.renderer.clientToLogical(e.clientX, e.clientY);
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      if (this.handlers.onPointerMove) {
        this.handlers.onPointerMove(pos, this.pointer.isDown);
      }
    }

    handlePointerUp() {
      this.pointer.isDown = false;
      if (this.handlers.onPointerUp) {
        this.handlers.onPointerUp();
      }
    }

    getRotationInput() {
      const ccw = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
      const cw = this.keys.has('ArrowRight') || this.keys.has('KeyD');
      if (ccw === cw) return 0;
      return cw ? 1 : -1;
    }

    clearHeldKeys() {
      this.keys.clear();
      this.pointer.isDown = false;
    }
  }

  FP.InputManager = InputManager;
})((window.FjordPeriscope = window.FjordPeriscope || {}));
