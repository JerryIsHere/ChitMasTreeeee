(() => {
// 3D Rotating ASCII Christmas Tree — dark, moody high-contrast aesthetic
// with tiered pine silhouette, 3D perspective base curve, fine point-cloud grid,
// local fairy-light illumination, clustered ruby/gold/cyan ornaments,
// sharp 5-pointed crown star, and slim dark-amber trunk.

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function easeOutCubic(x) {
  const c = clamp(x, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function hash2(a, b) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

// Exact 10-vertex 5-pointed star polygon test (sharp, clean tips pointing up)
function pointInSharpStar(px, py, outerR, innerR) {
  if (outerR <= 0.05) return false;
  let inside = false;
  const n = 10;
  let prevX = 0;
  let prevY = 0;
  const firstAngle = -Math.PI / 2;
  const lastAngle = firstAngle + ((n - 1) * Math.PI) / 5;
  prevX = Math.cos(lastAngle) * innerR;
  prevY = Math.sin(lastAngle) * innerR;

  for (let i = 0; i < n; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = firstAngle + (i * Math.PI) / 5;
    const curX = Math.cos(a) * r;
    const curY = Math.sin(a) * r;

    const intersect =
      (curY > py) !== (prevY > py) &&
      px < ((prevX - curX) * (py - curY)) / (prevY - curY + 1e-9) + curX;
    if (intersect) inside = !inside;

    prevX = curX;
    prevY = curY;
  }
  return inside;
}

// Strict luminance-to-glyph-weight buckets (sparse in dark shadows -> dense when lit)
const GLYPH_DARK = ['.', ':', ',', '-'];
const GLYPH_DIM = [':', '-', '~', '.', ','];
const GLYPH_MID = ['~', '+', '*', 'v', 'x'];
const GLYPH_BRIGHT = ['v', 'x', '*', '+', 'V', '&'];
const GLYPH_LIT = ['%', '&', 'X', '#', 'V'];

function pickGlyphByWeight(lum, randVal) {
  let pool;
  if (lum < 0.22) pool = GLYPH_DARK;
  else if (lum < 0.40) pool = GLYPH_DIM;
  else if (lum < 0.62) pool = GLYPH_MID;
  else if (lum < 0.80) pool = GLYPH_BRIGHT;
  else pool = GLYPH_LIT;
  return pool[Math.floor(randVal * pool.length) % pool.length];
}

window.ChristmasApp = window.ChristmasApp || {};
window.ChristmasApp.AsciiTree3D = class AsciiTree3D {
  constructor() {
    // Higher-resolution finer ASCII grid for crisp point-cloud negative space
    this.cols = 112;
    this.rows = 68;
    this.cw = 4.9;
    this.ch = 6.9;

    this.rowTop = 10;
    this.rowBot = 55;
    this.maxRadius = 33.5; // ~164px half-width -> ~328px full base width

    // Offscreen glow buffer (strictly for lights, ornaments, star, and build wave)
    this.glowCanvas = document.createElement('canvas');
    this.glowCanvas.width = 288;
    this.glowCanvas.height = 360;
    this.glowCtx = this.glowCanvas.getContext('2d');

    const total = this.cols * this.rows;
    this.chars = new Array(total);
    this.inkR = new Uint8Array(total);
    this.inkG = new Uint8Array(total);
    this.inkB = new Uint8Array(total);
    this.glowR = new Uint8Array(total);
    this.glowG = new Uint8Array(total);
    this.glowB = new Uint8Array(total);
    this.zBuf = new Float32Array(total);

    // Foliage metadata buffer so local lights can illuminate nearby dark needles
    this.isFoliage = new Uint8Array(total);
    this.foliageSeed = new Float32Array(total);
    this.foliageBaseLum = new Float32Array(total);

    // Active screen-space light halos drawn with additive radial gradients
    this.lightHalos = [];
    this.activeLights = [];

    // Pre-generate 3D ornaments nestled naturally across the 5 pine tiers
    // Primarily deep crimson/ruby-red with warm gold and icy cyan accents
    this.ornaments = [];
    const crimson = {
      core: [255, 58, 86],
      rim: [176, 22, 46],
      spec: [255, 195, 205],
      glow: [235, 24, 58],
    };
    const ruby = {
      core: [242, 40, 72],
      rim: [152, 16, 40],
      spec: [255, 178, 194],
      glow: [220, 18, 52],
    };
    const gold = {
      core: [255, 212, 78],
      rim: [195, 134, 24],
      spec: [255, 250, 215],
      glow: [245, 176, 36],
    };
    const cyan = {
      core: [96, 226, 255],
      rim: [34, 136, 178],
      spec: [220, 252, 255],
      glow: [48, 188, 245],
    };

    // ~65% crimson/ruby, ~20% gold, ~15% cyan
    const colorCycle = [
      crimson, ruby, crimson, gold, crimson, cyan, ruby, crimson, gold, crimson,
    ];

    const tierCenters = [0.09, 0.21, 0.34, 0.47, 0.60, 0.72, 0.83];
    const countsPerBand = [7, 7, 6, 5, 4, 3, 2];
    let idx = 0;

    for (let b = 0; b < tierCenters.length; b++) {
      const count = countsPerBand[b];
      for (let k = 0; k < count; k++) {
        const u = clamp(
          tierCenters[b] + (hash2(idx, 3) - 0.5) * 0.065,
          0.05,
          0.87
        );
        const theta =
          (k / count) * Math.PI * 2 +
          b * 1.15 +
          (hash2(idx, 7) - 0.5) * 0.35;
        const palette = colorCycle[idx % colorCycle.length];
        this.ornaments.push({
          u,
          theta,
          palette,
          revealT: 4.5 + (1 - u) * 1.3 + hash2(idx, 11) * 1.7,
        });
        idx++;
      }
    }
  }

  // Multi-tiered (5-layer) scalloped pine tree silhouette with organic bough flare
  coneRadius(u, theta0 = 0) {
    const cu = clamp(u, 0, 1);
    const tiers = 5.0;
    const tierPos = cu * tiers;
    const tierIdx = Math.min(4, Math.floor(tierPos));
    const f = tierPos - tierIdx; // 0 = bottom of tier, 1 = top of tier

    // Overall tapered envelope (wider bottom, graceful apex)
    const envelope = Math.pow(1 - cu, 0.92) * 0.78 + 0.035;

    // Scalloped tier bough: flares out near the bottom of each tier and tucks in before the next
    let tierFlare;
    if (f < 0.14) {
      // Smooth rounded bough lip at bottom of tier
      const s = f / 0.14;
      tierFlare = 0.78 + 0.22 * Math.sin(s * Math.PI * 0.5);
    } else {
      // Taper inward smoothly toward the undercut beneath the next tier
      const s = (f - 0.14) / 0.86;
      tierFlare = Math.pow(1 - s, 1.35);
    }

    const flareAmp = 0.255 * (1 - cu * 0.42);
    // Subtle organic branch lobes around circumference
    const lobe = 1 + 0.048 * Math.sin(theta0 * 6 + tierIdx * 2.3);

    return this.maxRadius * (envelope + flareAmp * tierFlare) * lobe;
  }

  // 3D perspective vertical offset so bottom skirt & tiers curve naturally in 3D
  perspectiveRowOffset(u, r, z) {
    const tilt = 2.65 * (1 - u * 0.72);
    return z * (r / this.maxRadius) * tilt;
  }

  clear() {
    this.chars.fill('');
    this.inkR.fill(0);
    this.inkG.fill(0);
    this.inkB.fill(0);
    this.glowR.fill(0);
    this.glowG.fill(0);
    this.glowB.fill(0);
    this.zBuf.fill(-99);
    this.isFoliage.fill(0);
    this.foliageSeed.fill(0);
    this.foliageBaseLum.fill(0);
    this.lightHalos.length = 0;
    this.activeLights.length = 0;
  }

  plot(col, row, z, ch, ir, ig, ib, gr = 0, gg = 0, gb = 0) {
    const c = Math.round(col);
    const r = Math.round(row);
    if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) return -1;
    const idx = r * this.cols + c;
    if (z < this.zBuf[idx]) return -1;
    this.zBuf[idx] = z;
    this.chars[idx] = ch;
    this.inkR[idx] = ir;
    this.inkG[idx] = ig;
    this.inkB[idx] = ib;
    this.glowR[idx] = gr;
    this.glowG[idx] = gg;
    this.glowB[idx] = gb;
    return idx;
  }

  // 7. Slimmer, subtler darker warm brown/amber trunk
  drawTrunk(t) {
    const cx = Math.floor(this.cols / 2);
    const reveal = clamp(t / 0.65, 0, 1);
    const rows = [
      { r: 64, text: 'H|HH|HH' },
      { r: 63, text: 'H|HH|HH' },
      { r: 62, text: ' HH|HH ' },
      { r: 61, text: ' HH|HH ' },
      { r: 60, text: ' HH|HH ' },
      { r: 59, text: ' HH|HH ' },
      { r: 58, text: ' HH|HH ' },
      { r: 57, text: ' HH|HH ' },
    ];
    const visibleCount = Math.ceil(reveal * rows.length);
    for (let i = 0; i < visibleCount; i++) {
      const { r, text } = rows[i];
      const startC = cx - Math.floor(text.length / 2);
      // Slightly darker near top (under the foliage shadow)
      const topShadow = 0.68 + 0.32 * (1 - i / rows.length);
      for (let k = 0; k < text.length; k++) {
        const ch = text[k];
        if (ch === ' ') continue;
        const barShade = ch === '|' ? 0.64 : 1.0;
        const s = barShade * topShadow;
        this.plot(
          startC + k,
          r,
          -0.45,
          ch,
          Math.round(166 * s),
          Math.round(92 * s),
          Math.round(44 * s),
          Math.round(28 * s),
          Math.round(13 * s),
          Math.round(4 * s)
        );
      }
    }
  }

  // Precompute active spiral fairy lights so foliage can receive local illumination
  computeSpiralLights(t, rot) {
    if (t < 3.4) return;
    const reveal = easeOutCubic((t - 3.4) / 3.8);
    const cx = this.cols / 2;
    const span = this.rowBot - this.rowTop;

    // 2 crisp helical bands wrapping 3.8 turns for unmistakable diagonal light ribbons
    const strands = 2;
    const bulbsPerStrand = 78;

    for (let s = 0; s < strands; s++) {
      const strandOffset = s * Math.PI;
      for (let i = 0; i < bulbsPerStrand; i++) {
        const u = 0.04 + (i / (bulbsPerStrand - 1)) * 0.90;
        if (u > reveal) continue;

        const theta0 = u * Math.PI * 7.6 + strandOffset;
        const theta = theta0 + rot;
        const r = this.coneRadius(u, theta0) * 1.028;
        const x = cx + Math.cos(theta) * r;
        const z = Math.sin(theta);
        const row = this.rowBot - u * span + this.perspectiveRowOffset(u, r, z);

        if (z < -0.18) continue;

        const twinkle = 0.72 + 0.28 * Math.sin(t * 4.6 + i * 1.15 + s * 2.7);
        const front = clamp((z + 0.18) / 1.18, 0, 1);
        const energy = Math.pow(front, 1.05) * twinkle;
        if (energy < 0.15) continue;

        // Every 5th bulb is a stronger pinpoint sparkle peak along the spiral
        const isPeak = i % 5 === 0;
        const warm = i % 3 !== 0;
        this.activeLights.push({
          col: x,
          row,
          z,
          energy: clamp(energy * (isPeak ? 1.28 : 0.88), 0, 1.28),
          warm,
          isPeak,
        });
      }
    }
  }

  // 1, 2, 3: Tiered pine foliage with curved base, fine point-cloud density,
  // and dark moody forest/emerald-teal shading with strong Z-depth contrast.
  drawFoliage(t, rot) {
    const cx = this.cols / 2;
    const span = this.rowBot - this.rowTop;
    const buildProgress = easeOutCubic(t / 4.2);

    // Sample vertical slices finely enough to cover curved 3D rows cleanly
    const slices = 74;
    for (let si = 0; si <= slices; si++) {
      const u = si / slices; // 0 bottom .. 1 apex
      if (u > buildProgress) continue;

      const distToWave = buildProgress - u;
      const inWave = buildProgress < 0.995 && distToWave < 0.075;
      const waveIntensity = inWave ? 1 - distToWave / 0.075 : 0;

      // Subtle tier undercut shadow (top of each tier tucked under next bough)
      const tierFrac = (u * 5.0) % 1;
      const undercutShadow = 1 - Math.pow(tierFrac, 2.2) * 0.34;

      const baseR = this.coneRadius(u, 0);
      // Sample around the 3D circumference with slight organic spacing
      const steps = Math.max(14, Math.ceil(2 * Math.PI * baseR * 1.45));

      for (let s = 0; s < steps; s++) {
        const jitterA = (hash2(si * 31 + s, 5) - 0.5) * (Math.PI * 2 / steps) * 0.7;
        const theta0 = (s / steps) * Math.PI * 2 + jitterA;
        const theta = theta0 + rot;

        const r = this.coneRadius(u, theta0);
        const x = cx + Math.cos(theta) * r;
        const z = Math.sin(theta);
        const row = this.rowBot - u * span + this.perspectiveRowOffset(u, r, z);

        // Leave tiny natural gaps near edges/shadows for point-cloud depth
        const h = hash2(si * 17 + s * 7, Math.floor(u * 50));
        if (!inWave && z < -0.25 && h < 0.32) continue;

        if (inWave && waveIntensity > 0.2) {
          const wMix = clamp(waveIntensity * 1.25, 0, 1);
          const ch = waveIntensity > 0.65 ? '*' : waveIntensity > 0.4 ? '+' : '.';
          const ir = Math.round(95 + 160 * wMix);
          const ig = Math.round(225 + 30 * wMix);
          const ib = Math.round(220 + 35 * wMix);
          const gr = Math.round(110 * wMix);
          const gg = Math.round(230 * wMix);
          const gb = Math.round(225 * wMix);
          this.plot(x, row, z, ch, ir, ig, ib, gr, gg, gb);
          continue;
        }

        // Steep Z-depth attenuation so edges & back stay moody while keeping tiers readable
        const zNorm = clamp((z + 0.58) / 1.58, 0, 1);
        const depthAtten = Math.pow(zNorm, 1.82);

        // Subtle upper-tier visibility lift so the upper half stays crisp against midnight sky
        const radialFront = clamp(Math.max(0, z), 0, 1);
        const upperLift = 1 + u * 0.16;
        const microVar = 0.80 + 0.30 * hash2(si * 11, s * 19);

        // Lifted ~30% over previous moody base while keeping dark 3D depth contrast
        const baseLum = clamp(
          (0.12 + 0.56 * depthAtten + 0.10 * radialFront) * undercutShadow * microVar * upperLift,
          0.11,
          0.76
        );

        const glyphSeed = hash2(si * 23 + s, 13);
        const ch = pickGlyphByWeight(baseLum, glyphSeed);

        // Clearer deep-to-medium emerald/pine-green palette — ZERO uniform glow wash
        const ir = Math.round(7 + 36 * baseLum);
        const ig = Math.round(30 + 148 * baseLum);
        const ib = Math.round(28 + 102 * baseLum);

        const idx = this.plot(x, row, z, ch, ir, ig, ib, 0, 0, 0);
        if (idx >= 0) {
          this.isFoliage[idx] = 1;
          this.foliageSeed[idx] = glyphSeed;
          this.foliageBaseLum[idx] = baseLum;
        }
      }
    }
  }

  // 4. Local illumination from spiral fairy lights onto nearby dark needles + crisp light cores
  applyLocalLightingAndDrawLights(t, originX, originY) {
    if (this.activeLights.length === 0) return;

    // A) Expanded soft local lighting falloff on nearby dark-green foliage needles
    const radCol = 7.5;
    const radRow = 5.0;

    for (const light of this.activeLights) {
      const lc = Math.round(light.col);
      const lr = Math.round(light.row);
      const cMin = Math.max(0, lc - Math.ceil(radCol));
      const cMax = Math.min(this.cols - 1, lc + Math.ceil(radCol));
      const rMin = Math.max(0, lr - Math.ceil(radRow));
      const rMax = Math.min(this.rows - 1, lr + Math.ceil(radRow));

      for (let r = rMin; r <= rMax; r++) {
        const dy = (r - light.row) / radRow;
        for (let c = cMin; c <= cMax; c++) {
          const idx = r * this.cols + c;
          if (!this.isFoliage[idx]) continue;
          // Only illuminate needles roughly on the same front hemisphere
          if (Math.abs(this.zBuf[idx] - light.z) > 0.78) continue;

          const dx = (c - light.col) / radCol;
          const dist2 = dx * dx + dy * dy;
          if (dist2 >= 1) continue;

          const falloff = Math.pow(1 - Math.sqrt(dist2), 1.92) * light.energy;
          if (falloff <= 0.02) continue;

          // Brighten nearby needles locally with warm emerald-gold catchlight
          const addR = Math.round((light.warm ? 142 : 110) * falloff);
          const addG = Math.round(176 * falloff);
          const addB = Math.round((light.warm ? 88 : 130) * falloff);

          this.inkR[idx] = Math.min(255, this.inkR[idx] + addR);
          this.inkG[idx] = Math.min(255, this.inkG[idx] + addG);
          this.inkB[idx] = Math.min(255, this.inkB[idx] + addB);

          // Promote ASCII glyph weight locally where illuminated
          const boostedLum = clamp(this.foliageBaseLum[idx] + falloff * 0.72, 0, 1);
          this.foliageBaseLum[idx] = boostedLum;
          this.chars[idx] = pickGlyphByWeight(boostedLum, this.foliageSeed[idx]);

          // Gentle localized glow on immediately adjacent needles
          if (falloff > 0.35) {
            const gAmt = (falloff - 0.35) * 0.85;
            this.glowR[idx] = Math.min(255, this.glowR[idx] + Math.round(70 * gAmt));
            this.glowG[idx] = Math.min(255, this.glowG[idx] + Math.round(115 * gAmt));
            this.glowB[idx] = Math.min(255, this.glowB[idx] + Math.round(70 * gAmt));
          }
        }
      }
    }

    // B) Plot pinpoint pure-white cores & queue warm golden-white radial halos
    for (const light of this.activeLights) {
      const e = clamp(light.energy, 0, 1);
      const ch = light.isPeak && e > 0.55 ? '@' : e > 0.45 ? '*' : 'o';

      // Pure white / warm ivory core
      const ir = 255;
      const ig = Math.round(244 + 11 * e);
      const ib = Math.round((light.warm ? 210 : 235) + (light.warm ? 45 : 20) * e);

      const gr = Math.round(255 * e);
      const gg = Math.round((light.warm ? 215 : 238) * e);
      const gb = Math.round((light.warm ? 120 : 185) * e);

      this.plot(light.col, light.row, light.z + 0.22, ch, ir, ig, ib, gr, gg, gb);

      // Register crisp additive radial bloom at sub-pixel screen position
      if (e > 0.28) {
        const px = originX + (light.col + 0.5) * this.cw;
        const py = originY + (light.row + 0.5) * this.ch;
        this.lightHalos.push({
          x: px,
          y: py,
          radius: (light.isPeak ? 15.5 : 10.0) * (0.65 + 0.45 * e),
          alpha: (light.isPeak ? 0.62 : 0.38) * e,
          coreColor: 'rgba(255, 255, 250, 1)',
          midColor: light.warm
            ? 'rgba(255, 224, 138, 0.55)'
            : 'rgba(235, 248, 255, 0.45)',
        });
      }
    }
  }

  // 5. Rounder, clustered 3D ornaments (primarily deep crimson/ruby + gold & cyan accents)
  drawOrnaments(t, rot, originX, originY) {
    if (t < 4.5) return;
    const cx = this.cols / 2;
    const span = this.rowBot - this.rowTop;

    // Rounded 3x2 / 3x3 bauble cluster template with specular highlight & rim shading
    const cluster = [
      { dx: -1, dy: 0, ch: '0', role: 'spec' },
      { dx: 0, dy: 0, ch: '@', role: 'core' },
      { dx: 1, dy: 0, ch: 'O', role: 'core' },
      { dx: -1, dy: 1, ch: '0', role: 'rim' },
      { dx: 0, dy: 1, ch: 'O', role: 'core' },
      { dx: 1, dy: 1, ch: '0', role: 'rim' },
    ];

    for (const orn of this.ornaments) {
      if (t < orn.revealT) continue;
      const pop = easeOutCubic((t - orn.revealT) / 0.45);
      const r = this.coneRadius(orn.u, orn.theta) * 1.02;
      const theta = orn.theta + rot;
      const x = cx + Math.cos(theta) * r;
      const z = Math.sin(theta);
      if (z < -0.10) continue;

      const row = this.rowBot - orn.u * span + this.perspectiveRowOffset(orn.u, r, z);
      const front = Math.pow(clamp((z + 0.14) / 1.14, 0, 1), 0.9) * pop;
      if (front < 0.15) continue;

      const { core, rim, spec, glow } = orn.palette;

      // Soft localized ornament bounce light on immediately surrounding foliage needles
      const oRadC = 4.6;
      const oRadR = 3.2;
      const oc = Math.round(x);
      const or = Math.round(row + 0.5);
      const cMin = Math.max(0, oc - 5);
      const cMax = Math.min(this.cols - 1, oc + 5);
      const rMin = Math.max(0, or - 4);
      const rMax = Math.min(this.rows - 1, or + 4);
      for (let rr = rMin; rr <= rMax; rr++) {
        const dy = (rr - (row + 0.5)) / oRadR;
        for (let cc = cMin; cc <= cMax; cc++) {
          const fIdx = rr * this.cols + cc;
          if (!this.isFoliage[fIdx]) continue;
          if (Math.abs(this.zBuf[fIdx] - z) > 0.65) continue;
          const dx = (cc - x) / oRadC;
          const d2 = dx * dx + dy * dy;
          if (d2 >= 1) continue;
          const bounce = Math.pow(1 - Math.sqrt(d2), 1.9) * front * 0.42;
          this.inkR[fIdx] = Math.min(255, this.inkR[fIdx] + Math.round(core[0] * bounce));
          this.inkG[fIdx] = Math.min(255, this.inkG[fIdx] + Math.round(core[1] * bounce * 0.85));
          this.inkB[fIdx] = Math.min(255, this.inkB[fIdx] + Math.round(core[2] * bounce * 0.85));
        }
      }

      for (const cell of cluster) {
        let cr, cg, cb;
        if (cell.role === 'spec') {
          cr = Math.round(spec[0] * front);
          cg = Math.round(spec[1] * front);
          cb = Math.round(spec[2] * front);
        } else if (cell.role === 'core') {
          cr = Math.round(core[0] * front);
          cg = Math.round(core[1] * front);
          cb = Math.round(core[2] * front);
        } else {
          cr = Math.round(rim[0] * front);
          cg = Math.round(rim[1] * front);
          cb = Math.round(rim[2] * front);
        }

        const gMul = cell.role === 'rim' ? 0.65 : 1.0;
        this.plot(
          x + cell.dx,
          row + cell.dy,
          z + 0.34,
          cell.ch,
          cr,
          cg,
          cb,
          Math.round(glow[0] * front * gMul),
          Math.round(glow[1] * front * gMul),
          Math.round(glow[2] * front * gMul)
        );
      }

      // Soft colored radial glow centered on each bauble
      if (front > 0.35) {
        const px = originX + (x + 0.5) * this.cw;
        const py = originY + (row + 1.0) * this.ch;
        this.lightHalos.push({
          x: px,
          y: py,
          radius: 13.5 * front,
          alpha: 0.32 * front,
          coreColor: `rgba(${core[0]}, ${core[1]}, ${core[2]}, 0.9)`,
          midColor: `rgba(${glow[0]}, ${glow[1]}, ${glow[2]}, 0.35)`,
        });
      }
    }
  }

  // 6. Sharper, finely detailed 5-pointed crown star with warm white-gold core bloom
  drawCrownStar(t, originX, originY) {
    if (t < 6.4) return;
    const pop = easeOutCubic((t - 6.4) / 1.1);
    const pulse = 0.88 + 0.12 * Math.sin(t * 3.6);
    const cx = this.cols / 2;
    const cy = 5.8;

    // Sharp classic 5-pointed star proportions (outerR / innerR ≈ 2.65)
    const outerR = 6.3 * pop;
    const innerR = 2.35 * pop;

    // Cast warm downward starlight onto the top apex pine needles beneath the star
    for (let r = this.rowTop; r <= this.rowTop + 6; r++) {
      const dy = (r - (cy + 3.2)) / 6.5;
      for (let c = Math.floor(cx - 8); c <= Math.ceil(cx + 8); c++) {
        const idx = r * this.cols + c;
        if (!this.isFoliage[idx]) continue;
        const dx = (c - cx) / 7.5;
        const d = Math.hypot(dx, Math.max(0, dy));
        if (d >= 1) continue;
        const falloff = Math.pow(1 - d, 2.0) * pop * pulse * 0.65;
        this.inkR[idx] = Math.min(255, this.inkR[idx] + Math.round(95 * falloff));
        this.inkG[idx] = Math.min(255, this.inkG[idx] + Math.round(110 * falloff));
        this.inkB[idx] = Math.min(255, this.inkB[idx] + Math.round(45 * falloff));
      }
    }

    for (let row = 0; row <= 13; row++) {
      for (let col = Math.floor(cx - 9); col <= Math.ceil(cx + 9); col++) {
        // Aspect-corrected coordinates matching CW=4.9, CH=6.9
        const dx = (col - cx) * (this.cw / 5.4);
        const dy = (row - cy) * (this.ch / 5.4);
        if (!pointInSharpStar(dx, dy, outerR, innerR)) continue;

        const dist = Math.hypot(dx, dy) / Math.max(0.01, outerR);
        const core = 1 - clamp(dist, 0, 1);

        // Fine, crisp glyphs (no blocky '#' chunks)
        let ch;
        if (core > 0.72) ch = '@';
        else if (core > 0.48) ch = 'o';
        else if (core > 0.28) ch = '*';
        else if (core > 0.14) ch = '+';
        else ch = '.';

        const ir = 255;
        const ig = Math.round(192 + 63 * Math.pow(core, 0.8));
        const ib = Math.round(58 + 192 * Math.pow(core, 1.55));

        const gScale = pulse * (0.45 + 0.55 * core);
        this.plot(
          col,
          row,
          2.0,
          ch,
          ir,
          ig,
          ib,
          Math.round(255 * gScale),
          Math.round(210 * gScale),
          Math.round(88 * gScale)
        );
      }
    }

    // Concentrated warm white-gold core glow at the star center
    if (pop > 0.15) {
      const px = originX + (cx + 0.5) * this.cw;
      const py = originY + (cy + 0.5) * this.ch;
      this.lightHalos.push({
        x: px,
        y: py,
        radius: 34 * pop * pulse,
        alpha: 0.58 * pop * pulse,
        coreColor: 'rgba(255, 253, 232, 0.95)',
        midColor: 'rgba(255, 206, 86, 0.42)',
      });
    }
  }

  draw(ctx, t, originY = 152) {
    this.clear();

    const gridW = this.cols * this.cw;
    const originX = (576 - gridW) / 2;
    const rot = t * 0.65;

    this.drawTrunk(t);
    this.computeSpiralLights(t, rot);
    this.drawFoliage(t, rot);
    this.applyLocalLightingAndDrawLights(t, originX, originY);
    this.drawOrnaments(t, rot, originX, originY);
    this.drawCrownStar(t, originX, originY);

    // 1) Prepare half-res bloom buffer (only lights, ornaments, star, build wave)
    const gCtx = this.glowCtx;
    const gw = this.glowCanvas.width;
    const gh = this.glowCanvas.height;
    gCtx.clearRect(0, 0, gw, gh);

    const sx = gw / 576;
    const sy = gh / 720;

    for (let r = 0; r < this.rows; r++) {
      const py = (originY + r * this.ch) * sy;
      for (let c = 0; c < this.cols; c++) {
        const idx = r * this.cols + c;
        const gr = this.glowR[idx];
        const gg = this.glowG[idx];
        const gb = this.glowB[idx];
        if ((gr | gg | gb) === 0) continue;
        const px = (originX + c * this.cw) * sx;
        gCtx.fillStyle = `rgb(${gr},${gg},${gb})`;
        gCtx.fillRect(px - 0.6, py - 0.6, this.cw * sx + 1.2, this.ch * sy + 1.2);
      }
    }

    // 2) Composite tight + wide additive bloom behind/around glowing elements
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    ctx.filter = 'blur(4px)';
    ctx.globalAlpha = 0.55;
    ctx.drawImage(this.glowCanvas, 0, 0, 576, 720);

    ctx.filter = 'blur(12px)';
    ctx.globalAlpha = 0.34;
    ctx.drawImage(this.glowCanvas, 0, 0, 576, 720);

    ctx.filter = 'none';
    ctx.restore();

    // 3) Render crisp, fine monospace ASCII glyphs with negative space
    ctx.save();
    ctx.font = '400 7px ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let r = 0; r < this.rows; r++) {
      const py = originY + r * this.ch + this.ch * 0.5;
      for (let c = 0; c < this.cols; c++) {
        const idx = r * this.cols + c;
        const ch = this.chars[idx];
        if (!ch) continue;
        const px = originX + c * this.cw + this.cw * 0.5;
        ctx.fillStyle = `rgb(${this.inkR[idx]},${this.inkG[idx]},${this.inkB[idx]})`;
        ctx.fillText(ch, px, py);
      }
    }
    ctx.restore();

    // 4) Additive pinpoint radial halos for spiral fairy lights, ornaments, and crown star
    if (this.lightHalos.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const h of this.lightHalos) {
        ctx.globalAlpha = h.alpha;
        const grad = ctx.createRadialGradient(h.x, h.y, 0.4, h.x, h.y, h.radius);
        grad.addColorStop(0, h.coreColor);
        grad.addColorStop(0.28, h.midColor);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
};
})();
