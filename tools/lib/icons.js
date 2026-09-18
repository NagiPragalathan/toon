/**
 * Builds Windows .ico and macOS .icns containers out of PNG buffers.
 *
 * Both formats accept embedded PNGs on every OS version Electron supports, so
 * a container is just a small header plus the PNGs we already generated.
 */

/**
 * @param {Array<{size: number, png: Buffer}>} images sorted smallest first
 * @returns {Buffer} a .ico file
 */
function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // 1 = icon
  header.writeUInt16LE(images.length, 4);

  const directory = Buffer.alloc(16 * images.length);
  let offset = header.length + directory.length;

  images.forEach((image, index) => {
    const entry = index * 16;
    // 256 is stored as 0 - the field is a single byte.
    directory[entry] = image.size >= 256 ? 0 : image.size;
    directory[entry + 1] = image.size >= 256 ? 0 : image.size;
    directory[entry + 2] = 0; // palette size
    directory[entry + 3] = 0; // reserved
    directory.writeUInt16LE(1, entry + 4); // colour planes
    directory.writeUInt16LE(32, entry + 6); // bits per pixel
    directory.writeUInt32LE(image.png.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += image.png.length;
  });

  return Buffer.concat([header, directory, ...images.map((image) => image.png)]);
}

/** icns type codes by pixel size. */
const ICNS_TYPES = {
  16: 'icp4',
  32: 'icp5',
  128: 'ic07',
  256: 'ic08',
  512: 'ic09',
};

/**
 * @param {Array<{size: number, png: Buffer}>} images
 * @returns {Buffer} a .icns file
 */
function buildIcns(images) {
  const entries = images
    .filter((image) => ICNS_TYPES[image.size])
    .map((image) => {
      const header = Buffer.alloc(8);
      header.write(ICNS_TYPES[image.size], 0, 4, 'ascii');
      header.writeUInt32BE(image.png.length + 8, 4); // length includes the header
      return Buffer.concat([header, image.png]);
    });

  const body = Buffer.concat(entries);
  const header = Buffer.alloc(8);
  header.write('icns', 0, 4, 'ascii');
  header.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([header, body]);
}

module.exports = { buildIco, buildIcns, ICNS_TYPES };
