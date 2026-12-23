(() => {
const {
  SnowfallScene,
  AsciiTree3D,
  ForegroundSprites,
  CodeEditorPanel,
  SimpleMp4Muxer,
} = window.ChristmasApp;

const WIDTH = 576;
const HEIGHT = 1024;
const SCENE_H_WITH_CODE = 690;

// Even HD 9:16 dimensions for universally playable H.264 MP4 export
const EXPORT_WIDTH = 720;
const EXPORT_HEIGHT = 1280;
const EXPORT_DURATION_SEC = 22;
const EXPORT_BITRATE = 10_000_000; // 10 Mbps (8-12 Mbps target)

const MP4_MEDIA_RECORDER_MIMES = [
  'video/mp4;codecs=avc1.640028',
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4;codecs=avc1',
  'video/mp4',
];

const canvas = document.getElementById('sceneCanvas');
const ctx = canvas.getContext('2d');

// Crisp HiDPI rendering for the interactive display canvas
const dpr = Math.min(window.devicePixelRatio || 1, 2);
canvas.width = WIDTH * dpr;
canvas.height = HEIGHT * dpr;
ctx.scale(dpr, dpr);

// UI controls
const playPauseBtn = document.getElementById('playPauseBtn');
const replayBtn = document.getElementById('replayBtn');
const toggleCodeBtn = document.getElementById('toggleCodeBtn');
const recordBtn = document.getElementById('recordBtn');
const timelineSlider = document.getElementById('timelineSlider');
const timeLabel = document.getElementById('timeLabel');
const recipientInput = document.getElementById('recipientInput');
const exportToast = document.getElementById('exportToast');

// Read optional ?to=Name and ?t=seconds query parameters
// Keep "Boo" default when ?to is absent; if ?to= is explicitly empty, leave cleared!
const params = new URLSearchParams(window.location.search);
if (params.has('to')) {
  recipientInput.value = params.get('to').trim().slice(0, 14);
}
const initialTime = params.has('t') ? Math.max(0, parseFloat(params.get('t')) || 0) : 0;
const exportDurationSec = params.has('exportDuration')
  ? Math.max(0.5, Math.min(30, parseFloat(params.get('exportDuration')) || EXPORT_DURATION_SEC))
  : EXPORT_DURATION_SEC;

const snow = new SnowfallScene(WIDTH, HEIGHT);
const tree = new AsciiTree3D();
const sprites = new ForegroundSprites();
const codePanel = new CodeEditorPanel();

let elapsed = initialTime;
let playing = true;
let showCode = true;
let lastFrameMs = performance.now();
let scrubbing = false;

// Export state
let isExporting = false;
let cancelExportRequested = false;
let activeRecorder = null;
let exportStopTimer = null;
let toastTimer = null;

function showToast(message, isError = false, autoHideMs = 4200) {
  if (!exportToast) return;
  clearTimeout(toastTimer);
  exportToast.textContent = message;
  exportToast.classList.toggle('error', isError);
  exportToast.classList.add('visible');
  if (autoHideMs > 0) {
    toastTimer = setTimeout(() => {
      exportToast.classList.remove('visible');
    }, autoHideMs);
  }
}

function renderSceneToContext(targetCtx, t) {
  // Base canvas fill (dark backdrop behind code panel)
  targetCtx.fillStyle = '#03080e';
  targetCtx.fillRect(0, 0, WIDTH, HEIGHT);

  const sceneH = showCode ? SCENE_H_WITH_CODE : HEIGHT;
  const yShift = showCode ? 0 : 120;

  // Clip top scene area
  targetCtx.save();
  targetCtx.beginPath();
  targetCtx.rect(0, 0, WIDTH, sceneH);
  targetCtx.clip();

  snow.draw(targetCtx, t, sceneH);
  tree.draw(targetCtx, t, 150 + yShift);
  sprites.drawBanner(targetCtx, t, 102 + yShift);
  sprites.drawPresents(targetCtx, t, 654 + yShift);
  // Pass trimmed recipient directly with NO fallback to "Boo" when empty
  sprites.drawCharacters(targetCtx, t, recipientInput.value.trim(), 654 + yShift);

  targetCtx.restore();

  if (showCode) {
    // Subtle horizon divider line
    targetCtx.fillStyle = 'rgba(110, 185, 220, 0.08)';
    targetCtx.fillRect(0, sceneH, WIDTH, 1);
    codePanel.draw(targetCtx, t);
  }
}

function renderFrame(t) {
  renderSceneToContext(ctx, t);
}

function updateHud() {
  if (!scrubbing) {
    timelineSlider.value = Math.min(25, elapsed).toFixed(2);
  }
  timeLabel.textContent = `${elapsed.toFixed(1).padStart(4, '0')}s`;
  playPauseBtn.textContent = playing ? '⏸ Pause' : '▶ Play';
  toggleCodeBtn.classList.toggle('active', showCode);
}

function loop(now) {
  const dt = Math.min(0.05, (now - lastFrameMs) / 1000);
  lastFrameMs = now;

  if (playing && !scrubbing && !isExporting) {
    elapsed += dt;
  }

  if (!isExporting || activeRecorder) {
    renderFrame(elapsed);
    updateHud();
  }
  requestAnimationFrame(loop);
}

// Control handlers
playPauseBtn.addEventListener('click', () => {
  if (isExporting) return;
  playing = !playing;
  updateHud();
});

replayBtn.addEventListener('click', () => {
  if (isExporting) return;
  elapsed = 0;
  playing = true;
  updateHud();
});

toggleCodeBtn.addEventListener('click', () => {
  if (isExporting) return;
  showCode = !showCode;
  renderFrame(elapsed);
  updateHud();
});

recipientInput.addEventListener('input', () => {
  renderFrame(elapsed);
});

timelineSlider.addEventListener('pointerdown', () => {
  scrubbing = true;
});
timelineSlider.addEventListener('input', () => {
  elapsed = parseFloat(timelineSlider.value) || 0;
  renderFrame(elapsed);
  timeLabel.textContent = `${elapsed.toFixed(1).padStart(4, '0')}s`;
});
timelineSlider.addEventListener('pointerup', () => {
  scrubbing = false;
});
timelineSlider.addEventListener('change', () => {
  scrubbing = false;
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (document.activeElement === recipientInput) return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!isExporting) {
      playing = !playing;
      updateHud();
    }
  } else if (e.key === 'r' || e.key === 'R') {
    if (!isExporting) {
      elapsed = 0;
      playing = true;
      updateHud();
    }
  } else if (e.key === 'c' || e.key === 'C') {
    if (!isExporting) {
      showCode = !showCode;
      renderFrame(elapsed);
      updateHud();
    }
  }
});

// ---------------------------------------------------------------------------
// True H.264 MP4 Export Pipeline (MediaRecorder H.264 -> WebCodecs + local muxer)
// ---------------------------------------------------------------------------
function triggerMp4Download(blob, filename = 'ascii-christmas-tree.mp4') {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function detectSupportedMediaRecorderMp4() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return null;
  }
  for (const mime of MP4_MEDIA_RECORDER_MIMES) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return null;
}

async function detectSupportedWebCodecsH264() {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }
  // Prefer High profile @ 60fps, then Baseline/Main @ 60fps or 30fps
  const candidates = [
    { codec: 'avc1.640028', fps: 60 },
    { codec: 'avc1.42001f', fps: 60 },
    { codec: 'avc1.640028', fps: 30 },
    { codec: 'avc1.42001f', fps: 30 },
  ];
  for (const c of candidates) {
    const config = {
      codec: c.codec,
      width: EXPORT_WIDTH,
      height: EXPORT_HEIGHT,
      bitrate: EXPORT_BITRATE,
      framerate: c.fps,
      avc: { format: 'avc' },
    };
    try {
      const res = await VideoEncoder.isConfigSupported(config);
      if (res && res.supported) {
        return { config, fps: c.fps };
      }
    } catch (_) {
      // Try next candidate
    }
  }
  return null;
}

function createExportCanvas() {
  const off = document.createElement('canvas');
  off.width = EXPORT_WIDTH;
  off.height = EXPORT_HEIGHT;
  const offCtx = off.getContext('2d');
  offCtx.scale(EXPORT_WIDTH / WIDTH, EXPORT_HEIGHT / HEIGHT);
  return { off, offCtx };
}

function resetExportUi() {
  isExporting = false;
  cancelExportRequested = false;
  activeRecorder = null;
  clearTimeout(exportStopTimer);
  exportStopTimer = null;
  recordBtn.classList.remove('recording');
  recordBtn.textContent = '⏺ MP4';
}

// Path A: Native H.264 MediaRecorder onto even-dimension 720x1280 canvas
function exportViaMediaRecorder(mimeType, durationSec = EXPORT_DURATION_SEC, autoDownload = true) {
  return new Promise((resolve, reject) => {
    const { off, offCtx } = createExportCanvas();
    if (typeof off.captureStream !== 'function') {
      reject(new Error('Canvas captureStream is not available.'));
      return;
    }

    isExporting = true;
    cancelExportRequested = false;
    elapsed = 0;
    playing = true;

    const chunks = [];
    const stream = off.captureStream(60);
    let recorder;
    try {
      recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: EXPORT_BITRATE,
      });
    } catch (err) {
      resetExportUi();
      reject(err);
      return;
    }

    activeRecorder = recorder;
    recordBtn.classList.add('recording');
    recordBtn.textContent = '⏹ Stop';
    showToast(`Recording H.264 MP4 (${EXPORT_WIDTH}×${EXPORT_HEIGHT})…`, false, 0);

    let rafId = 0;
    let startWall = performance.now();

    const stepRecord = (now) => {
      if (!activeRecorder || activeRecorder.state !== 'recording') return;
      const t = (now - startWall) / 1000;
      elapsed = t;
      renderSceneToContext(offCtx, t);
      renderFrame(t);
      updateHud();

      const pct = Math.min(99, Math.round((t / durationSec) * 100));
      recordBtn.textContent = `⏹ ${pct}%`;

      if (t >= durationSec) {
        recorder.stop();
        return;
      }
      rafId = requestAnimationFrame(stepRecord);
    };

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onerror = (ev) => {
      cancelAnimationFrame(rafId);
      resetExportUi();
      reject(ev.error || new Error('MediaRecorder error during MP4 capture.'));
    };

    recorder.onstop = () => {
      cancelAnimationFrame(rafId);
      const blob = new Blob(chunks, { type: 'video/mp4' });
      const wasCancelled = cancelExportRequested;
      resetExportUi();

      if (wasCancelled) {
        showToast('MP4 export cancelled.', false, 2500);
        resolve(null);
        return;
      }
      if (blob.size === 0) {
        showToast('MP4 export produced an empty file.', true, 4500);
        reject(new Error('Empty MP4 blob.'));
        return;
      }

      if (autoDownload) {
        triggerMp4Download(blob, 'ascii-christmas-tree.mp4');
      }
      showToast(`Exported ascii-christmas-tree.mp4 (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`, false, 4500);
      resolve(blob);
    };

    renderSceneToContext(offCtx, 0);
    recorder.start(250);
    startWall = performance.now();
    rafId = requestAnimationFrame(stepRecord);
  });
}

// Path B: Deterministic WebCodecs VideoEncoder (H.264) + local ISO BMFF MP4 muxer
async function exportViaWebCodecs(durationSec = EXPORT_DURATION_SEC, autoDownload = true) {
  const supported = await detectSupportedWebCodecsH264();
  if (!supported) {
    throw new Error('WEBCODECS_UNSUPPORTED');
  }

  const { config, fps } = supported;
  const totalFrames = Math.max(1, Math.round(durationSec * fps));
  const frameDurationUs = Math.round(1_000_000 / fps);

  const { off, offCtx } = createExportCanvas();
  const muxer = new SimpleMp4Muxer({
    width: EXPORT_WIDTH,
    height: EXPORT_HEIGHT,
    fps,
  });

  isExporting = true;
  cancelExportRequested = false;
  elapsed = 0;
  recordBtn.classList.add('recording');
  recordBtn.textContent = '⏹ 0%';
  showToast(`Encoding H.264 MP4 (${EXPORT_WIDTH}×${EXPORT_HEIGHT} @ ${fps}fps)…`, false, 0);

  let encoderError = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      try {
        muxer.addVideoChunk(chunk, meta);
      } catch (err) {
        encoderError = err;
      }
    },
    error: (err) => {
      encoderError = err;
    },
  });

  encoder.configure(config);

  try {
    for (let i = 0; i < totalFrames; i++) {
      if (cancelExportRequested) {
        encoder.close();
        resetExportUi();
        showToast('MP4 export cancelled.', false, 2500);
        return null;
      }
      if (encoderError) throw encoderError;

      // Backpressure so hardware/software encoder never drops frames
      while (encoder.encodeQueueSize > 8) {
        await new Promise((r) => setTimeout(r, 8));
        if (encoderError) throw encoderError;
      }

      const t = i / fps;
      elapsed = t;
      renderSceneToContext(offCtx, t);

      // Update visible preview periodically without slowing encoding
      if (i % 6 === 0 || i === totalFrames - 1) {
        renderFrame(t);
        updateHud();
        const pct = Math.round(((i + 1) / totalFrames) * 100);
        recordBtn.textContent = `⏹ ${pct}%`;
        // Yield to UI event loop
        await new Promise((r) => setTimeout(r, 0));
      }

      const frame = new VideoFrame(off, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });
      const keyFrame = i % (fps * 2) === 0;
      encoder.encode(frame, { keyFrame });
      frame.close();
    }

    await encoder.flush();
    encoder.close();
    if (encoderError) throw encoderError;

    const blob = muxer.finalize();
    resetExportUi();

    if (autoDownload) {
      triggerMp4Download(blob, 'ascii-christmas-tree.mp4');
    }
    showToast(`Exported ascii-christmas-tree.mp4 (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`, false, 4500);
    return blob;
  } catch (err) {
    try {
      if (encoder.state !== 'closed') encoder.close();
    } catch (_) {
      // ignore
    }
    resetExportUi();
    throw err;
  }
}

async function startMp4Export(durationSec = EXPORT_DURATION_SEC, autoDownload = true) {
  // Click while exporting -> cancel cleanly
  if (isExporting) {
    cancelExportRequested = true;
    if (activeRecorder && activeRecorder.state === 'recording') {
      activeRecorder.stop();
    }
    return null;
  }

  // 1) Check native H.264 MediaRecorder first (exact requested priority order)
  const nativeMime = detectSupportedMediaRecorderMp4();
  if (nativeMime) {
    try {
      return await exportViaMediaRecorder(nativeMime, durationSec, autoDownload);
    } catch (err) {
      // Fall through to WebCodecs H.264 if native MediaRecorder failed at runtime
      console.warn('Native MediaRecorder MP4 failed, falling back to WebCodecs:', err);
    }
  }

  // 2) Reliable WebCodecs VideoEncoder + bundled local ISO BMFF MP4 muxer fallback
  try {
    return await exportViaWebCodecs(durationSec, autoDownload);
  } catch (err) {
    if (err && err.message === 'WEBCODECS_UNSUPPORTED') {
      showToast(
        'MP4 (H.264) export is not supported in this browser (neither H.264 MediaRecorder nor WebCodecs VideoEncoder is available).',
        true,
        6500
      );
      return null;
    }
    console.error('MP4 export error:', err);
    showToast(`MP4 export failed: ${err.message || err}`, true, 6000);
    return null;
  }
}

recordBtn.addEventListener('click', () => {
  startMp4Export(exportDurationSec, true);
});

// Expose simple debug/inspection helper
window.__christmasApp = {
  setTime(sec) {
    elapsed = sec;
    renderFrame(elapsed);
    updateHud();
  },
  pause() {
    playing = false;
    updateHud();
  },
  play() {
    playing = true;
    updateHud();
  },
  setShowCode(flag) {
    showCode = Boolean(flag);
    renderFrame(elapsed);
    updateHud();
  },
  setRecipient(name) {
    recipientInput.value = name;
    renderFrame(elapsed);
  },
  exportMp4Test(durationSec = 1.5, autoDownload = false) {
    return startMp4Export(durationSec, autoDownload);
  },
};

requestAnimationFrame(loop);
})();
