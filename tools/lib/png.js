const zlib = require('node:zlib');

/**
 * A minimal PNG encoder (8-bit RGBA, no interlacing).
 *
 * Written by hand on purpose: generating the placeholder sprite sheets and the
 * app icons is a build-time nicety, and it is not worth pulling a native image
 * library into a desktop app's dependency tree for it.
 */

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Standard CRC-32 table, built once. */
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c;
  }
  return table;
})();

function crc32(buffer) {
  let crc = -1;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ -1) >>> 0;
}

/** Wrap a payload in a PNG chunk: length, type, data, CRC. */
function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData), 0);
  return Buffer.concat([length, typeAndData, crc]);
}

/**
 * @param {number} width
 * @param {number} height
 * @param {Uint8Array} rgba row-major RGBA bytes, length width * height * 4
 * @returns {Buffer} a complete PNG file
 */
function encodePng(width, height, rgba) {
  const expected = width * height * 4;
  if (rgba.length !== expected) {
    throw new Error(`expected ${expected} bytes of pixel data, received ${rgba.length}`);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // colour type: truecolour with alpha
  header[10] = 0; // deflate
  header[11] = 0; // adaptive filtering
  header[12] = 0; // no interlace

  // Each scanline is prefixed with its filter type; 0 (none) keeps this simple
  // and compresses well enough for flat cartoon art.
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(
      raw,
      y * (stride + 1) + 1,
    );
  }

  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ------------------------------------------------------------------ *
 * Decoding
 * ------------------------------------------------------------------ */

/** Channels per pixel, by PNG colour type. */
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

/**
 * Decode a PNG into 8-bit RGBA.
 *
 * Covers what image tools and AI models actually produce: any colour type,
 * 8 or 16 bits per channel, palettes with transparency, no interlacing.
 * Adam7-interlaced files are rare and rejected with a clear message rather
 * than decoded incorrectly.
 *
 * @param {Buffer} buffer a PNG file
 * @returns {{width: number, height: number, data: Uint8ClampedArray}}
 */
function decodePng(buffer) {
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(SIGNATURE)) {
    throw new Error('not a PNG file');
  }

  let offset = 8;
  let header = null;
  let palette = null;
  let paletteAlpha = null;
  const idat = [];

  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const start = offset + 8;
    const data = buffer.subarray(start, start + length);

    if (type === 'IHDR') {
      header = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        bitDepth: data[8],
        colourType: data[9],
        interlace: data[12],
      };
    } else if (type === 'PLTE') {
      palette = data;
    } else if (type === 'tRNS') {
      paletteAlpha = data;
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }

    offset = start + length + 4; // skip the CRC
  }

  if (!header) throw new Error('PNG has no header chunk');
  if (header.interlace !== 0) throw new Error('interlaced PNGs are not supported - re-save without interlacing');
  if (header.bitDepth !== 8 && header.bitDepth !== 16) {
    throw new Error(`unsupported bit depth ${header.bitDepth} - re-save as 8-bit`);
  }

  const channels = CHANNELS[header.colourType];
  if (!channels) throw new Error(`unsupported colour type ${header.colourType}`);

  const raw = zlib.inflateSync(Buffer.concat(idat));
  const sampleBytes = header.bitDepth / 8;
  const pixelBytes = channels * sampleBytes;
  const stride = header.width * pixelBytes;
  const pixels = unfilter(raw, header.height, stride, pixelBytes);

  return {
    width: header.width,
    height: header.height,
    data: toRgba(pixels, header, channels, sampleBytes, palette, paletteAlpha),
  };
}

/** Reverse the per-scanline filters PNG applies before compression. */
function unfilter(raw, height, stride, pixelBytes) {
  const out = Buffer.alloc(stride * height);

  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride);
    const target = y * stride;
    const above = target - stride;

    for (let i = 0; i < stride; i += 1) {
      const left = i >= pixelBytes ? out[target + i - pixelBytes] : 0;
      const up = y > 0 ? out[above + i] : 0;
      const upLeft = y > 0 && i >= pixelBytes ? out[above + i - pixelBytes] : 0;
      let value = line[i];

      switch (filter) {
        case 0: break;
        case 1: value += left; break;
        case 2: value += up; break;
        case 3: value += (left + up) >> 1; break;
        case 4: value += paeth(left, up, upLeft); break;
        default: throw new Error(`unknown PNG filter ${filter}`);
      }
      out[target + i] = value & 0xff;
    }
  }
  return out;
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

/** Expand whatever the file stored into straight 8-bit RGBA. */
function toRgba(pixels, header, channels, sampleBytes, palette, paletteAlpha) {
  const { width, height, colourType } = header;
  const out = new Uint8ClampedArray(width * height * 4);
  const stride = width * channels * sampleBytes;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      // 16-bit samples are truncated to their high byte; the extra precision
      // is meaningless once the sprite is drawn on a canvas.
      const at = (channel) => pixels[y * stride + (x * channels + channel) * sampleBytes];
      const i = (y * width + x) * 4;

      switch (colourType) {
        case 0: {
          const grey = at(0);
          out[i] = grey;
          out[i + 1] = grey;
          out[i + 2] = grey;
          out[i + 3] = 255;
          break;
        }
        case 2:
          out[i] = at(0);
          out[i + 1] = at(1);
          out[i + 2] = at(2);
          out[i + 3] = 255;
          break;
        case 3: {
          const index = at(0);
          if (!palette) throw new Error('palette PNG without a palette chunk');
          out[i] = palette[index * 3];
          out[i + 1] = palette[index * 3 + 1];
          out[i + 2] = palette[index * 3 + 2];
          out[i + 3] = paletteAlpha && index < paletteAlpha.length ? paletteAlpha[index] : 255;
          break;
        }
        case 4: {
          const grey = at(0);
          out[i] = grey;
          out[i + 1] = grey;
          out[i + 2] = grey;
          out[i + 3] = at(1);
          break;
        }
        default:
          out[i] = at(0);
          out[i + 1] = at(1);
          out[i + 2] = at(2);
          out[i + 3] = at(3);
          break;
      }
    }
  }
  return out;
}

module.exports = { encodePng, decodePng, crc32 };
