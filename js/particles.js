/**
 * Cozy Winter Snow, Golden Bokeh & Interactive Micro-Particles Overlay
 */
(function (global) {
  'use strict';

  class CozyParticles {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.snowEnabled = true;
      this.windX = 0;
      this.targetWindX = 0;

      this.snowflakes = [];
      this.bokehs = [];
      this.bursts = [];

      this.resize();
      this._initAmbient();
      this._lastTime = performance.now();
      this._loop();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = Math.max(1, rect.width);
      this.h = Math.max(1, rect.height);
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    _initAmbient() {
      // Soft drifting snowflakes
      this.snowflakes = [];
      for (let i = 0; i < 42; i++) {
        this.snowflakes.push({
          x: Math.random() * this.w,
          y: Math.random() * this.h,
          r: 1.2 + Math.random() * 2.8,
          vy: 14 + Math.random() * 24,
          phase: Math.random() * Math.PI * 2,
          drift: 8 + Math.random() * 14,
          alpha: 0.16 + Math.random() * 0.42,
        });
      }

      // Warm distant Christmas fairy-light bokeh orbs
      const palette = [
        [255, 206, 128],
        [255, 168, 108],
        [255, 232, 180],
        [232, 112, 92],
      ];
      this.bokehs = [];
      for (let i = 0; i < 14; i++) {
        const col = palette[i % palette.length];
        this.bokehs.push({
          nx: Math.random(),
          ny: 0.06 + Math.random() * 0.68,
          r: 22 + Math.random() * 58,
          phase: Math.random() * Math.PI * 2,
          speed: 0.35 + Math.random() * 0.55,
          col,
          alpha: 0.045 + Math.random() * 0.07,
        });
      }
    }

    setPointerWind(nx) {
      this.targetWindX = nx * 24;
    }

    setSnowEnabled(enabled) {
      this.snowEnabled = !!enabled;
    }

    emit(type, clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      const count = type === 'pat' ? 3 : type === 'sparkle' ? 12 : 10;
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.4;
        const spd = (type === 'pat' ? 32 : 55) + Math.random() * 75;
        let kind = 'star';
        let color = '#ffe5a3';
        if (type === 'heart') {
          kind = 'heart';
          color = Math.random() < 0.5 ? '#ff8b94' : '#ffd1c1';
        } else if (type === 'candy') {
          kind = 'dot';
          const cols = ['#ff6b6b', '#fff5eb', '#4ecdc4', '#ffe66d'];
          color = cols[Math.floor(Math.random() * cols.length)];
        } else if (type === 'snow_burst') {
          kind = 'dot';
          color = '#fffaf4';
        } else if (type === 'pat') {
          kind = Math.random() < 0.35 ? 'heart' : 'star';
          color = kind === 'heart' ? '#ff9aa2' : '#ffe39c';
        }

        this.bursts.push({
          x: x + (Math.random() - 0.5) * 28,
          y: y + (Math.random() - 0.5) * 18,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          size: (kind === 'heart' ? 6 : 4) + Math.random() * 4.5,
          life: 0,
          maxLife: 0.65 + Math.random() * 0.55,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 4,
          kind,
          color,
        });
      }
    }

    _drawStar(ctx, x, y, r, rot, color, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.lineTo(Math.cos(a + Math.PI / 4) * r * 0.3, Math.sin(a + Math.PI / 4) * r * 0.3);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawHeart(ctx, x, y, s, rot, color, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot * 0.25);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.35);
      ctx.bezierCurveTo(-s, -s * 0.35, -s * 0.55, -s * 1.05, 0, -s * 0.45);
      ctx.bezierCurveTo(s * 0.55, -s * 1.05, s, -s * 0.35, 0, s * 0.35);
      ctx.fill();
      ctx.restore();
    }

    _loop() {
      const tick = (now) => {
        const dt = Math.min(0.033, Math.max(0.004, (now - this._lastTime) / 1000));
        this._lastTime = now;
        const t = now * 0.001;

        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.w, this.h);

        this.windX += (this.targetWindX - this.windX) * Math.min(1, dt * 3);

        // 1. Subtle breathing Christmas bokeh (only in warm theme)
        const isWarm = !document.body.dataset.theme || document.body.dataset.theme === 'warm';
        if (isWarm) {
          for (const b of this.bokehs) {
            const pulse = 0.65 + 0.35 * Math.sin(t * b.speed + b.phase);
            const bx = b.nx * this.w + Math.sin(t * 0.2 + b.phase) * 14 - this.windX * 0.4;
            const by = b.ny * this.h + Math.cos(t * 0.18 + b.phase) * 8;
            const grad = ctx.createRadialGradient(bx, by, 0, bx, by, b.r);
            const [r, g, bl] = b.col;
            grad.addColorStop(0, `rgba(${r},${g},${bl},${b.alpha * pulse})`);
            grad.addColorStop(0.55, `rgba(${r},${g},${bl},${b.alpha * 0.35 * pulse})`);
            grad.addColorStop(1, `rgba(${r},${g},${bl},0)`);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(bx, by, b.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 2. Gentle ambient snowflakes
        if (this.snowEnabled) {
          const isLight = document.body.dataset.theme === 'cream';
          for (const f of this.snowflakes) {
            f.y += f.vy * dt;
            f.x += (Math.sin(t * 1.1 + f.phase) * f.drift + this.windX) * dt;
            if (f.y > this.h + 10) {
              f.y = -10;
              f.x = Math.random() * this.w;
            }
            if (f.x < -12) f.x = this.w + 10;
            if (f.x > this.w + 12) f.x = -10;

            ctx.fillStyle = isLight
              ? `rgba(218, 172, 138, ${f.alpha * 0.65})`
              : `rgba(255, 248, 238, ${f.alpha})`;
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 3. Interactive reaction burst particles
        for (let i = this.bursts.length - 1; i >= 0; i--) {
          const p = this.bursts[i];
          p.life += dt;
          if (p.life >= p.maxLife) {
            this.bursts.splice(i, 1);
            continue;
          }
          const prog = p.life / p.maxLife;
          p.vy += 45 * dt;
          p.vx *= 0.96;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;

          const alpha = (1 - prog) * Math.min(1, prog * 5);
          const sc = p.size * (0.7 + 0.4 * Math.sin(prog * Math.PI));

          if (p.kind === 'star') {
            this._drawStar(ctx, p.x, p.y, sc, p.rot, p.color, alpha);
          } else if (p.kind === 'heart') {
            this._drawHeart(ctx, p.x, p.y, sc, p.rot, p.color, alpha);
          } else {
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, sc * 0.55, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  global.CozyParticles = CozyParticles;
})(window);
