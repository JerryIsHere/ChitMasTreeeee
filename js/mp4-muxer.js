(() => {
// Lightweight, self-contained ISO BMFF (MP4) muxer for H.264 / AVC1 video streams
// encoded via WebCodecs VideoEncoder. Produces fast-start (moov-before-mdat)
// universally playable video/mp4 files with zero external dependencies.

const TIMESCALE = 90000;

function u16(v) {
  return new Uint8Array([(v >>> 8) & 0xff, v & 0xff]);
}

function u32(v) {
  return new Uint8Array([
    (v >>> 24) & 0xff,
    (v >>> 16) & 0xff,
    (v >>> 8) & 0xff,
    v & 0xff,
  ]);
}

function ascii(str) {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
  return out;
}

function concat(parts) {
  let total = 0;
  for (const p of parts) total += p.byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.byteLength;
  }
  return out;
}

function box(type, ...parts) {
  let payloadLen = 0;
  for (const p of parts) payloadLen += p.byteLength;
  const size = 8 + payloadLen;
  return concat([u32(size), ascii(type), ...parts]);
}

function fullBox(type, version, flags, ...parts) {
  const header = new Uint8Array([
    version & 0xff,
    (flags >>> 16) & 0xff,
    (flags >>> 8) & 0xff,
    flags & 0xff,
  ]);
  return box(type, header, ...parts);
}

// Convert Annex-B byte stream (if ever emitted) to 4-byte length-prefixed AVCC
// and extract SPS/PPS for avcC construction if decoderConfig.description was omitted.
function parseAnnexB(data) {
  const nalus = [];
  let i = 0;
  const len = data.length;

  function findStartCode(from) {
    for (let j = from; j < len - 2; j++) {
      if (data[j] === 0 && data[j + 1] === 0) {
        if (data[j + 2] === 1) return { pos: j, len: 3 };
        if (j + 3 < len && data[j + 2] === 0 && data[j + 3] === 1) {
          return { pos: j, len: 4 };
        }
      }
    }
    return null;
  }

  let cur = findStartCode(0);
  while (cur) {
    const start = cur.pos + cur.len;
    const next = findStartCode(start);
    const end = next ? next.pos : len;
    if (end > start) {
      nalus.push(data.subarray(start, end));
    }
    cur = next;
    i = end;
  }
  return nalus;
}

function looksLikeAnnexB(data) {
  if (data.length < 4) return false;
  return (
    (data[0] === 0 && data[1] === 0 && data[2] === 0 && data[3] === 1) ||
    (data[0] === 0 && data[1] === 0 && data[2] === 1)
  );
}

function buildAvcCFromSpsPps(sps, pps) {
  return concat([
    new Uint8Array([
      0x01,
      sps[1] || 0x64,
      sps[2] || 0x00,
      sps[3] || 0x28,
      0xff,
      0xe1,
    ]),
    u16(sps.length),
    sps,
    new Uint8Array([0x01]),
    u16(pps.length),
    pps,
  ]);
}

class SimpleMp4Muxer {
  constructor({ width, height, fps = 60 }) {
    if (width % 2 !== 0 || height % 2 !== 0) {
      throw new Error(`MP4 dimensions must be even (got ${width}x${height}).`);
    }
    this.width = width;
    this.height = height;
    this.fps = fps;
    this.defaultFrameTicks = Math.round(TIMESCALE / fps);
    this.avcC = null;
    this.samples = [];
  }

  addVideoChunk(chunk, meta) {
    if (meta && meta.decoderConfig && meta.decoderConfig.description) {
      const desc = meta.decoderConfig.description;
      this.avcC =
        desc instanceof Uint8Array
          ? new Uint8Array(desc)
          : new Uint8Array(desc instanceof ArrayBuffer ? desc : desc.buffer.slice(desc.byteOffset, desc.byteOffset + desc.byteLength));
    }

    const raw = new Uint8Array(chunk.byteLength);
    chunk.copyTo(raw);

    let payload = raw;
    if (looksLikeAnnexB(raw)) {
      const nalus = parseAnnexB(raw);
      let sps = null;
      let pps = null;
      const avccParts = [];
      for (const nalu of nalus) {
        const nalType = nalu[0] & 0x1f;
        if (nalType === 7) sps = nalu;
        if (nalType === 8) pps = nalu;
        avccParts.push(u32(nalu.length), nalu);
      }
      if (!this.avcC && sps && pps) {
        this.avcC = buildAvcCFromSpsPps(sps, pps);
      }
      payload = concat(avccParts);
    }

    const durationTicks =
      chunk.duration && chunk.duration > 0
        ? Math.max(1, Math.round((chunk.duration / 1_000_000) * TIMESCALE))
        : this.defaultFrameTicks;

    this.samples.push({
      data: payload,
      durationTicks,
      isKey: chunk.type === 'key',
    });
  }

  finalize() {
    if (this.samples.length === 0) {
      throw new Error('No encoded video frames were produced.');
    }
    if (!this.avcC || this.avcC.byteLength < 7) {
      throw new Error('Missing H.264 avcC decoder configuration from VideoEncoder.');
    }

    const sampleCount = this.samples.length;
    let totalDuration = 0;
    let totalMdatPayload = 0;
    const keyIndices = [];

    for (let i = 0; i < sampleCount; i++) {
      totalDuration += this.samples[i].durationTicks;
      totalMdatPayload += this.samples[i].data.byteLength;
      if (this.samples[i].isKey) keyIndices.push(i + 1); // 1-based
    }

    // 1. ftyp box
    const ftyp = box(
      'ftyp',
      ascii('isom'),
      u32(0x00000200),
      ascii('isom'),
      ascii('iso2'),
      ascii('avc1'),
      ascii('mp41')
    );

    // Helper to build moov with a specified mdat data offset
    const buildMoov = (mdatDataOffset) => {
      const unityMatrix = concat([
        u32(0x00010000), u32(0), u32(0),
        u32(0), u32(0x00010000), u32(0),
        u32(0), u32(0), u32(0x40000000),
      ]);

      const mvhd = fullBox(
        'mvhd',
        0,
        0,
        u32(0), // creation_time
        u32(0), // modification_time
        u32(TIMESCALE),
        u32(totalDuration),
        u32(0x00010000), // rate 1.0
        u16(0x0100), // volume 1.0
        new Uint8Array(10), // reserved
        unityMatrix,
        new Uint8Array(24), // pre_defined
        u32(2) // next_track_ID
      );

      const tkhd = fullBox(
        'tkhd',
        0,
        0x000003, // track enabled & in movie
        u32(0),
        u32(0),
        u32(1), // track_ID
        u32(0),
        u32(totalDuration),
        new Uint8Array(8),
        u16(0), // layer
        u16(0), // alternate_group
        u16(0), // volume (video = 0)
        u16(0),
        unityMatrix,
        u32((this.width << 16) >>> 0),
        u32((this.height << 16) >>> 0)
      );

      const mdhd = fullBox(
        'mdhd',
        0,
        0,
        u32(0),
        u32(0),
        u32(TIMESCALE),
        u32(totalDuration),
        u16(0x55c4), // 'und'
        u16(0)
      );

      const hdlr = fullBox(
        'hdlr',
        0,
        0,
        u32(0),
        ascii('vide'),
        new Uint8Array(12),
        ascii('VideoHandler\0')
      );

      const vmhd = fullBox('vmhd', 0, 1, new Uint8Array(8));
      const urlBox = fullBox('url ', 0, 1);
      const dref = fullBox('dref', 0, 0, u32(1), urlBox);
      const dinf = box('dinf', dref);

      // avc1 visual sample entry + avcC + pasp + colr
      const avcCBox = box('avcC', this.avcC);
      const paspBox = box('pasp', u32(1), u32(1));
      const colrBox = box('colr', ascii('nclx'), u16(1), u16(1), u16(1), new Uint8Array([0]));

      const avc1 = box(
        'avc1',
        new Uint8Array(6), // reserved
        u16(1), // data_reference_index
        new Uint8Array(16), // pre_defined + reserved
        u16(this.width),
        u16(this.height),
        u32(0x00480000), // 72 dpi
        u32(0x00480000),
        u32(0),
        u16(1), // frame_count
        new Uint8Array(32), // compressorname
        u16(0x0018), // depth 24
        u16(0xffff),
        avcCBox,
        paspBox,
        colrBox
      );
      const stsd = fullBox('stsd', 0, 0, u32(1), avc1);

      // stts (run-length encoded sample durations)
      const sttsEntries = [];
      let runCount = 1;
      let runDur = this.samples[0].durationTicks;
      for (let i = 1; i < sampleCount; i++) {
        if (this.samples[i].durationTicks === runDur) {
          runCount++;
        } else {
          sttsEntries.push(u32(runCount), u32(runDur));
          runCount = 1;
          runDur = this.samples[i].durationTicks;
        }
      }
      sttsEntries.push(u32(runCount), u32(runDur));
      const stts = fullBox('stts', 0, 0, u32(sttsEntries.length / 2), ...sttsEntries);

      // stss (keyframe sync table)
      const stssParts = keyIndices.map((idx) => u32(idx));
      const stss = fullBox('stss', 0, 0, u32(keyIndices.length), ...stssParts);

      // stsc (all samples contiguous in chunk 1)
      const stsc = fullBox('stsc', 0, 0, u32(1), u32(1), u32(sampleCount), u32(1));

      // stsz (per-sample sizes)
      const stszParts = this.samples.map((s) => u32(s.data.byteLength));
      const stsz = fullBox('stsz', 0, 0, u32(0), u32(sampleCount), ...stszParts);

      // stco (single chunk pointing directly to mdat payload start)
      const stco = fullBox('stco', 0, 0, u32(1), u32(mdatDataOffset));

      const stbl = box('stbl', stsd, stts, stss, stsc, stsz, stco);
      const minf = box('minf', vmhd, dinf, stbl);
      const mdia = box('mdia', mdhd, hdlr, minf);
      const trak = box('trak', tkhd, mdia);
      return box('moov', mvhd, trak);
    };

    // First pass computes exact moov size; second pass patches exact mdat payload offset
    const moovMeasure = buildMoov(0);
    const mdatDataOffset = ftyp.byteLength + moovMeasure.byteLength + 8;
    const moov = buildMoov(mdatDataOffset);

    // 3. mdat box
    const mdatHeader = concat([u32(8 + totalMdatPayload), ascii('mdat')]);
    const chunks = [ftyp, moov, mdatHeader];
    for (const s of this.samples) chunks.push(s.data);

    return new Blob(chunks, { type: 'video/mp4' });
  }
}

window.ChristmasApp = window.ChristmasApp || {};
window.ChristmasApp.SimpleMp4Muxer = SimpleMp4Muxer;
})();
