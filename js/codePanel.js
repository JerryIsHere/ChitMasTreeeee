(() => {
// macOS-style live-typing, syntax-highlighted, auto-scrolling Code Editor panel
// rendered directly onto the Canvas so WebM export captures the full composition.

const SOURCE_LINES = [
  'def frame(',
  '    self, t: float, show_code: bool = SHOW_CODE',
  ') -> Image.Image:',
  '    chars, ink, glow = self.prepare_layers(t)',
  '    self.draw_trunk(t, chars, ink, glow)',
  '    depth = self.tree.foliage(t, chars, ink, glow)',
  '    self.tree.lights(t, depth, chars, ink, glow)',
  '    self.tree.ornaments(t, depth, chars, ink, glow)',
  '    self.tree.crown(t, chars, ink, glow)',
  '    scene = self.card.draw(self.render(*self.layers), t)',
  '    if t >= 17.0:',
  '        draw_boo_message(scene, t)',
  '    if not show_code:',
  '        return scene',
  '    if self.panel is None:',
  '        self.panel = Editor()',
  '    full = self.panel.draw(t)',
  '    full.paste(scene, (0, 0))',
  '    return full',
  '',
  'def prepare_layers(self, t: float) -> tuple[Array, Array, Array]:',
  '    """Clear and reuse three buffers; draw snowfall backdrop."""',
  '    for layer in self.layers:',
  '        layer.fill(0)',
  '    chars, ink, glow = (layer[7:7 + ROWS] for layer in self.layers)',
  '    self.snow.snowfall(t, chars, ink, glow)',
  '    for layer in self.layers:',
  '        layer[:7] = layer[12:19]',
  '        layer[7 + ROWS:] = layer[47:57]',
  '    return chars, ink, glow',
  '',
  'def render(',
  '    self, chars: Array, ink: Array, glow: Array',
  ') -> Image.Image:',
  '    """Convert ASCII grid into RGB image with dual bloom glow."""',
  '    height = len(chars) * CH',
  '    alpha = self.masks[chars].transpose(0, 2, 1, 3)',
  '    alpha = alpha.reshape(height, -1)',
  '    mask = Image.fromarray(alpha).crop(self.crop_box)',
  '',
  '    colors = Image.fromarray(np.uint8(ink.clip(0, 255)))',
  '    colors = colors.resize(',
  '        (COLS * CW, height), Image.Resampling.NEAREST',
  '    )',
  '    colors = colors.crop(self.crop_box)',
  '',
  '    light = Image.fromarray(np.uint8(glow.clip(0, 255)))',
  '    bloom = light.filter(ImageFilter.GaussianBlur(radius=6))',
  '    return ImageChops.screen(colors, bloom)',
];

const KEYWORDS = new Set([
  'def', 'if', 'else', 'for', 'in', 'return', 'not', 'is', 'None', 'True', 'False',
]);
const TYPES = new Set([
  'float', 'bool', 'Image', 'Array', 'tuple', 'Editor', 'ImageFilter', 'ImageChops',
]);
const BUILTINS = new Set(['len', 'SHOW_CODE', 'ROWS', 'COLS', 'CW', 'CH', 'NEAREST']);

function tokenizeLine(line) {
  const trimmed = line.trim();
  if (trimmed.startsWith('"""') || trimmed.startsWith('#')) {
    return [{ text: line, color: '#7ea1b5' }];
  }

  const tokens = [];
  const regex = /(""".*?"""|"[^"]*"|'[^']*'|\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+(?:\.\d+)?\b|[^\sA-Za-z0-9_"']+|\s+)/g;
  let m;
  while ((m = regex.exec(line)) !== null) {
    const text = m[0];
    let color = '#d6e7f5';
    if (text.startsWith('"') || text.startsWith("'")) {
      color = '#86efac';
    } else if (/^\d/.test(text)) {
      color = '#fbbf24';
    } else if (KEYWORDS.has(text)) {
      color = '#ff7b9c';
    } else if (TYPES.has(text)) {
      color = '#5eead4';
    } else if (BUILTINS.has(text)) {
      color = '#fcd34d';
    } else if (text === 'self') {
      color = '#93c5fd';
    } else if (/^[A-Za-z_]/.test(text)) {
      // Check if followed by '(' -> function/method name
      const nextChar = line[m.index + text.length];
      if (nextChar === '(') {
        color = '#60a5fa';
      }
    } else if (/^[=+\-*/:()[\].,<>]+$/.test(text)) {
      color = '#7aa4bf';
    }
    tokens.push({ text, color });
  }
  return tokens;
}

window.ChristmasApp = window.ChristmasApp || {};
window.ChristmasApp.CodeEditorPanel = class CodeEditorPanel {
  constructor() {
    this.lines = SOURCE_LINES;
    this.tokenized = SOURCE_LINES.map(tokenizeLine);

    // Precompute cumulative character counts for smooth typing
    this.cumChars = [];
    let total = 0;
    for (const line of this.lines) {
      total += line.length + 1; // +1 for newline pause
      this.cumChars.push(total);
    }
    this.totalChars = total;
  }

  draw(ctx, t) {
    const x = 44;
    const y = 706;
    const w = 488;
    const h = 252;
    const radius = 14;
    const headerH = 34;

    ctx.save();

    // Window drop shadow & background
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#08141e';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Clip to rounded window
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.clip();

    // Title bar
    ctx.fillStyle = '#112535';
    ctx.fillRect(x, y, w, headerH);

    // Traffic lights
    const dots = [
      { cx: x + 22, color: '#ff5f56' },
      { cx: x + 38, color: '#ffbd2e' },
      { cx: x + 54, color: '#27c93f' },
    ];
    for (const d of dots) {
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.cx, y + headerH / 2, 5.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Centered window title
    ctx.font = '600 12.5px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillStyle = '#d7e8f5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Christmas', x + w / 2, y + headerH / 2 + 0.5);

    // Subtle right-side editor icons (split pane + ellipsis)
    ctx.strokeStyle = 'rgba(180, 215, 238, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x + w - 58, y + 11, 14, 11);
    ctx.beginPath();
    ctx.moveTo(x + w - 51, y + 11);
    ctx.lineTo(x + w - 51, y + 22);
    ctx.stroke();

    ctx.fillStyle = 'rgba(180, 215, 238, 0.55)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x + w - 30 + i * 6, y + headerH / 2, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Typing progress synced to t (~44 chars/sec starting right at t=0)
    const typedChars = Math.min(this.totalChars, Math.floor(80 + t * 44));

    // Find active line & column
    let activeLine = 0;
    let prevTotal = 0;
    let activeCol = 0;
    for (let i = 0; i < this.lines.length; i++) {
      if (typedChars <= this.cumChars[i]) {
        activeLine = i;
        activeCol = Math.min(this.lines[i].length, Math.max(0, typedChars - prevTotal));
        break;
      }
      prevTotal = this.cumChars[i];
      if (i === this.lines.length - 1) {
        activeLine = i;
        activeCol = this.lines[i].length;
      }
    }

    // Smooth auto-scroll keeping active line comfortably visible
    const lineH = 22.5;
    const maxVisibleLines = 8;
    const targetTopLine = Math.max(0, activeLine - (maxVisibleLines - 2));
    const scrollY = targetTopLine * lineH;

    // Code viewport clip
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 6, y + headerH + 6, w - 12, h - headerH - 12);
    ctx.clip();

    ctx.font = '12px ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace';
    ctx.textBaseline = 'middle';

    const codeStartX = x + 52;
    const codeStartY = y + headerH + 20;

    for (let i = 0; i <= activeLine; i++) {
      const ly = codeStartY + i * lineH - scrollY;
      if (ly < y + headerH - 10 || ly > y + h + 10) continue;

      // Line number
      ctx.textAlign = 'right';
      ctx.fillStyle = '#48687e';
      ctx.fillText(String(i + 1), x + 36, ly);

      // Syntax-highlighted tokens (clipped to activeCol on the active line)
      ctx.textAlign = 'left';
      let cx = codeStartX;
      let remaining = i === activeLine ? activeCol : this.lines[i].length;

      for (const tok of this.tokenized[i]) {
        if (remaining <= 0) break;
        const slice = tok.text.slice(0, remaining);
        ctx.fillStyle = tok.color;
        ctx.fillText(slice, cx, ly);
        cx += ctx.measureText(slice).width;
        remaining -= slice.length;
      }

      // Blinking caret at the end of the active line
      if (i === activeLine && Math.floor(t * 2.4) % 2 === 0) {
        ctx.fillStyle = '#e6f6ff';
        ctx.fillRect(cx + 1, ly - 7.5, 1.8, 15);
      }
    }

    ctx.restore();

    // Subtle crisp window border
    ctx.strokeStyle = 'rgba(130, 195, 225, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, radius);
    ctx.stroke();

    ctx.restore();
  }
};
})();
