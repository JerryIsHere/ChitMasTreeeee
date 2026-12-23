(() => {
// Background night sky, subtle ASCII matrix grid, twinkling stars, and drifting snowfall

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

window.ChristmasApp = window.ChristmasApp || {};
window.ChristmasApp.SnowfallScene = class SnowfallScene {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    const rand = seededRandom(20261225);

    // Distant twinkling background stars
    this.stars = Array.from({ length: 140 }, () => ({
      x: rand() * width,
      y: rand() * height * 0.92,
      size: rand() < 0.78 ? 1.1 : rand() < 0.94 ? 1.7 : 2.3,
      phase: rand() * Math.PI * 2,
      speed: 1.2 + rand() * 2.8,
      baseAlpha: 0.18 + rand() * 0.52,
      tint: rand() < 0.2 ? '#bfe8ff' : rand() < 0.35 ? '#fff3d1' : '#e6f4ff',
    }));

    // Multi-layered falling ASCII snow particles
    const glyphs = ['.', '·', '*', '+'];
    this.flakes = Array.from({ length: 115 }, () => {
      const depth = 0.35 + rand() * 0.65; // 0.35 far .. 1.0 near
      return {
        x: rand() * width,
        y: rand() * height,
        depth,
        vy: 14 + depth * 32,
        swayAmp: 6 + rand() * 14,
        swayFreq: 0.4 + rand() * 0.9,
        phase: rand() * Math.PI * 2,
        glyph: glyphs[Math.floor(rand() * glyphs.length)],
        alpha: 0.22 + depth * 0.58,
      };
    });
  }

  draw(ctx, t, sceneHeight) {
    const w = this.width;
    const h = sceneHeight;

    // Deep midnight sky gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#02060b');
    bg.addColorStop(0.55, '#040d15');
    bg.addColorStop(1, '#06131d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle terminal dot-grid horizon in the lower half of the scene
    const gridTop = Math.floor(h * 0.52);
    const stepX = 7;
    const stepY = 9;
    ctx.fillStyle = 'rgba(72, 130, 152, 0.16)';
    for (let y = gridTop; y < h - 8; y += stepY) {
      const fade = Math.min(1, (y - gridTop) / 90);
      ctx.globalAlpha = 0.08 + fade * 0.14;
      for (let x = 6; x < w - 4; x += stepX) {
        ctx.fillRect(x, y, 1.2, 1.2);
      }
    }
    ctx.globalAlpha = 1;

    // Twinkling stars
    for (const s of this.stars) {
      if (s.y > h - 6) continue;
      const tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
      ctx.globalAlpha = s.baseAlpha * (0.35 + 0.65 * tw);
      ctx.fillStyle = s.tint;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }

    // Falling snow particles
    ctx.font = '10px ui-monospace, Consolas, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.flakes) {
      const y = (f.y + t * f.vy) % (h + 16) - 8;
      const x = (f.x + Math.sin(t * f.swayFreq + f.phase) * f.swayAmp + w) % w;
      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = f.depth > 0.78 ? '#eef9ff' : '#9cc8dc';
      if (f.glyph === '.' || f.glyph === '·') {
        const r = f.depth > 0.75 ? 1.5 : 1.1;
        ctx.fillRect(x, y, r, r);
      } else {
        ctx.fillText(f.glyph, x, y);
      }
    }
    ctx.globalAlpha = 1;
  }
};
})();
