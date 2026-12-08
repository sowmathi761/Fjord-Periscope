/**
 * G0921: Fjord Periscope - DPR-aware Canvas Viewport & Rendering Core
 */
(function (FP) {
  class CanvasRenderer {
    constructor(canvasEl, logicalWidth, logicalHeight) {
      this.canvas = canvasEl;
      this.ctx = canvasEl.getContext('2d');
      this.logicalWidth = logicalWidth;
      this.logicalHeight = logicalHeight;
      this.dpr = 1;
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.dpr = dpr;
      this.canvas.width = Math.round(this.logicalWidth * dpr);
      this.canvas.height = Math.round(this.logicalHeight * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    clear() {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.logicalWidth, this.logicalHeight);
      ctx.restore();
    }

    beginFrame() {
      this.clear();
      this.ctx.save();
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    endFrame() {
      this.ctx.restore();
    }

    /**
     * Converts client mouse coordinates into logical canvas coordinates (0..1200, 0..720).
     */
    clientToLogical(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return { x: 0, y: 0 };
      return {
        x: ((clientX - rect.left) / rect.width) * this.logicalWidth,
        y: ((clientY - rect.top) / rect.height) * this.logicalHeight,
      };
    }
  }

  FP.CanvasRenderer = CanvasRenderer;
})((window.FjordPeriscope = window.FjordPeriscope || {}));
